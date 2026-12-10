import { $, getLocalJSON, setLocalJSON, showStatus } from './feature-utils.js';
import { getCurrentUser } from './auth.js';
import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';
import { getFirebaseApp } from './firebase-app.js';

const KEY = 'fluentai-notification-settings';
const PUSH_REGISTRATION_KEY = 'fluentai-push-registration-v1';
const FIREBASE_VERSION = '13.4.0';
let reminderTimer = null;

function settings() {
  return getLocalJSON(KEY, { enabled: false, time: '20:00', lessonAlerts: true, backgroundPush: false });
}
function nextReminder(time) {
  const [h, m] = String(time || '20:00').split(':').map(Number);
  const now = new Date();
  const next = new Date();
  next.setHours(Number.isFinite(h) ? h : 20, Number.isFinite(m) ? m : 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next;
}
function scheduleReminder() {
  clearTimeout(reminderTimer);
  const prefs = settings();
  if (!prefs.enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const delay = nextReminder(prefs.time).getTime() - Date.now();
  reminderTimer = setTimeout(async () => {
    try {
      if (Notification.permission === 'granted' && 'serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification('FluentAI — আজকের অনুশীলন', {
          body: 'আজকের ইংরেজি শেখার লক্ষ্য পূরণ করতে ১০ মিনিট অনুশীলন করুন।',
          icon: './icons/icon-192.png',
          badge: './icons/icon-192.png',
          data: { url: './study-plan.html' },
          tag: 'fluentai-daily-reminder'
        });
      } else if (Notification.permission === 'granted') {
        new Notification('FluentAI — আজকের অনুশীলন', { body: 'আজকের ইংরেজি শেখার লক্ষ্য পূরণ করতে ১০ মিনিট অনুশীলন করুন।' });
      }
    } catch (error) {
      console.info('FluentAI reminder was not shown:', error.message);
    } finally {
      scheduleReminder();
    }
  }, Math.min(delay, 2147480000));
}

async function firebaseModules() {
  if (!isFirebaseConfigured) throw new Error('আগে js/firebase-config.js-এ Firebase Web App config বসাতে হবে।');
  const [{ app }, firestore, messaging] = await Promise.all([
    getFirebaseApp(),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-messaging.js`)
  ]);
  if (!(await messaging.isSupported())) throw new Error('এই ব্রাউজার Firebase Web Push সমর্থন করে না। Chrome/Edge-এর HTTPS সাইটে চেষ্টা করুন।');
  return { app, firestore, messaging, db: firestore.getFirestore(app) };
}

async function fidDocumentId(fid) {
  const bytes = new TextEncoder().encode(fid);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function registerFirebaseInstallation(messagingSdk, instance, options) {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    let settled = false;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      unsubscribe();
      callback(value);
    };
    const timeout = setTimeout(() => finish(reject, new Error('Firebase Installation ID পাওয়া যায়নি। আবার চেষ্টা করুন।')), 20000);
    unsubscribe = messagingSdk.onRegistered(instance, fid => finish(resolve, fid));
    messagingSdk.register(instance, options).catch(error => finish(reject, error));
  });
}

async function saveInstallationForUser(firestore, db, user, fid) {
  const id = await fidDocumentId(fid);
  await firestore.setDoc(firestore.doc(db, 'users', user.uid, 'pushInstallations', id), {
    fid,
    platform: 'web',
    updatedAt: new Date().toISOString()
  }, { merge: true });
  return id;
}

async function enableBackgroundPush(user, prefs) {
  if (!firebaseConfig.messagingSenderId || String(firebaseConfig.messagingSenderId).startsWith('YOUR_')) {
    throw new Error('Firebase config-এ messagingSenderId বসাতে হবে।');
  }
  if (!firebaseConfig.vapidKey || String(firebaseConfig.vapidKey).startsWith('YOUR_')) {
    throw new Error('Firebase Console থেকে Web Push VAPID public key নিয়ে js/firebase-config.js-এ বসাতে হবে।');
  }
  if (!user) throw new Error('অ্যাপ বন্ধ থাকলেও রিমাইন্ডার পেতে আগে অ্যাকাউন্টে লগইন করুন।');
  if (!('serviceWorker' in navigator) || !('Notification' in window)) throw new Error('এই ব্রাউজারে Push Notification সমর্থিত নয়।');
  if (Notification.permission !== 'granted') {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('নোটিফিকেশনের অনুমতি দেওয়া হয়নি।');
  }
  const { app, firestore, messaging, db } = await firebaseModules();
  const registration = await navigator.serviceWorker.register('./firebase-messaging-sw.js', { scope: './firebase-messaging-scope/' });
  const instance = messaging.getMessaging(app);
  const fid = await registerFirebaseInstallation(messaging, instance, {
    vapidKey: firebaseConfig.vapidKey,
    serviceWorkerRegistration: registration
  });
  const previous = getLocalJSON(PUSH_REGISTRATION_KEY, null);
  if (previous?.uid && previous.uid !== user.uid && previous.fid) {
    const previousId = await fidDocumentId(previous.fid);
    await firestore.deleteDoc(firestore.doc(db, 'users', previous.uid, 'pushInstallations', previousId)).catch(() => {});
  } else if (previous?.uid === user.uid && previous.fid && previous.fid !== fid) {
    const previousId = await fidDocumentId(previous.fid);
    await firestore.deleteDoc(firestore.doc(db, 'users', user.uid, 'pushInstallations', previousId)).catch(() => {});
  }
  await saveInstallationForUser(firestore, db, user, fid);
  setLocalJSON(PUSH_REGISTRATION_KEY, { uid: user.uid, fid });
  const now = new Date().toISOString();
  await firestore.setDoc(firestore.doc(db, 'users', user.uid), {
    notificationPreferences: {
      dailyReminderEnabled: Boolean(prefs.enabled || prefs.backgroundPush),
      time: prefs.time,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka',
      updatedAt: now
    }
  }, { merge: true });
}

export async function disableBackgroundPush(user, preferences = null) {
  const saved = getLocalJSON(PUSH_REGISTRATION_KEY, null);
  if (!isFirebaseConfigured) {
    localStorage.removeItem(PUSH_REGISTRATION_KEY);
    return;
  }
  const { app, firestore, messaging, db } = await firebaseModules();
  const instance = messaging.getMessaging(app);
  if (user && saved?.uid === user.uid && saved.fid) {
    const id = await fidDocumentId(saved.fid);
    await firestore.deleteDoc(firestore.doc(db, 'users', user.uid, 'pushInstallations', id)).catch(() => {});
  }
  await messaging.unregister(instance).catch(() => {});
  if (user) {
    await firestore.setDoc(firestore.doc(db, 'users', user.uid), {
      notificationPreferences: {
        dailyReminderEnabled: Boolean(preferences?.enabled),
        ...(preferences ? { time: preferences.time, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka' } : {}),
        updatedAt: new Date().toISOString()
      }
    }, { merge: true });
  }
  localStorage.removeItem(PUSH_REGISTRATION_KEY);
}

export async function notifyLesson(title = 'নতুন পাঠ প্রস্তুত') {
  const prefs = settings();
  if (typeof Notification === 'undefined' || !prefs.lessonAlerts || Notification.permission !== 'granted') return false;
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification('FluentAI', {
      body: `${title} — এখন অনুশীলন শুরু করুন।`,
      icon: './icons/icon-192.png',
      data: { url: './courses.html' }
    });
  } else new Notification('FluentAI', { body: title });
  return true;
}

export function initializeNotifications() {
  scheduleReminder();
  const savedPreferences = settings();
  if (savedPreferences.backgroundPush && isFirebaseConfigured && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    getCurrentUser().then(user => user && enableBackgroundPush(user, savedPreferences)).catch(error => console.info('FluentAI push registration refresh:', error.message));
  }
  if (!location.pathname.endsWith('profile.html')) return;
  const container = $('.page-wrap');
  if (!container) return;

  const card = document.createElement('section');
  card.className = 'card';
  card.style.marginTop = '18px';
  card.innerHTML = `
    <div class="section-title"><h2>রিমাইন্ডার ও নোটিফিকেশন</h2><span class="pill">Notifications</span></div>
    <p class="muted">ব্রাউজার খোলা থাকলে লোকাল রিমাইন্ডার কাজ করবে। অ্যাপ বন্ধ থাকলেও দৈনিক Push পেতে লগইন, Notification permission, Firebase Cloud Messaging, VAPID key ও সার্ভার scheduler কনফিগার করতে হবে।</p>
    <div class="grid two">
      <label class="choice"><input id="reminderEnabled" type="checkbox"> দৈনিক রিমাইন্ডার চালু</label>
      <div class="field"><label for="reminderTime">রিমাইন্ডারের সময়</label><input id="reminderTime" type="time" value="20:00"></div>
    </div>
    <label class="choice"><input id="lessonAlerts" type="checkbox" checked> নতুন পাঠের নোটিফিকেশন</label>
    <label class="choice" style="margin-top:10px"><input id="backgroundPush" type="checkbox"> অ্যাপ বন্ধ থাকলেও Push রিমাইন্ডার চালু (লগইন প্রয়োজন)</label>
    <div class="grid two" style="margin-top:12px">
      <button class="btn" id="saveReminder" type="button">সেটিংস সংরক্ষণ</button>
      <button class="btn secondary" id="testNotification" type="button">পরীক্ষামূলক নোটিফিকেশন</button>
    </div>
    <p id="notificationStatus" class="muted" aria-live="polite"></p>`;
  container.append(card);

  const prefs = settings();
  $('#reminderEnabled', card).checked = Boolean(prefs.enabled);
  $('#reminderTime', card).value = prefs.time || '20:00';
  $('#lessonAlerts', card).checked = prefs.lessonAlerts !== false;
  $('#backgroundPush', card).checked = Boolean(prefs.backgroundPush);

  $('#saveReminder', card).addEventListener('click', async () => {
    const button = $('#saveReminder', card);
    button.disabled = true;
    try {
      if (typeof Notification === 'undefined') throw new Error('এই ব্রাউজারে Notification API সমর্থিত নয়।');
      const wantsBrowserReminder = $('#reminderEnabled', card).checked;
      const wantsPush = $('#backgroundPush', card).checked;
      if ((wantsBrowserReminder || wantsPush) && Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('নোটিফিকেশনের অনুমতি দেওয়া হয়নি।');
      }
      const next = {
        enabled: wantsBrowserReminder,
        time: $('#reminderTime', card).value || '20:00',
        lessonAlerts: $('#lessonAlerts', card).checked,
        backgroundPush: wantsPush
      };
      const user = await getCurrentUser().catch(() => null);
      if (wantsPush) await enableBackgroundPush(user, next);
      else if (settings().backgroundPush) await disableBackgroundPush(user, next);
      setLocalJSON(KEY, next);
      scheduleReminder();
      showStatus($('#notificationStatus', card), wantsPush
        ? 'সেটিংস ও এই ডিভাইসের Push নিবন্ধন সংরক্ষিত হয়েছে। সার্ভার scheduler চালু হলে অ্যাপ বন্ধ থাকলেও রিমাইন্ডার আসবে।'
        : 'রিমাইন্ডার সেটিংস সংরক্ষিত হয়েছে।', 'success');
    } catch (error) {
      showStatus($('#notificationStatus', card), error.message || 'সেটিংস সংরক্ষণ করা যায়নি।', 'error');
    } finally {
      button.disabled = false;
    }
  });

  $('#testNotification', card).addEventListener('click', async () => {
    try {
      if (typeof Notification === 'undefined') throw new Error('এই ব্রাউজারে Notification API সমর্থিত নয়।');
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('নোটিফিকেশনের অনুমতি প্রয়োজন।');
      }
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification('FluentAI পরীক্ষামূলক নোটিফিকেশন', {
          body: 'আপনার ব্রাউজার নোটিফিকেশন ঠিকভাবে কাজ করছে।',
          icon: './icons/icon-192.png',
          data: { url: './profile.html' }
        });
      } else new Notification('FluentAI পরীক্ষামূলক নোটিফিকেশন', { body: 'আপনার নোটিফিকেশন ঠিকভাবে কাজ করছে।' });
      showStatus($('#notificationStatus', card), 'পরীক্ষামূলক নোটিফিকেশন দেখানো হয়েছে।', 'success');
    } catch (error) {
      showStatus($('#notificationStatus', card), error.message || 'পরীক্ষামূলক নোটিফিকেশন দেখানো যায়নি।', 'error');
    }
  });
}
