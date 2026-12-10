import { $, getLocalJSON, setLocalJSON, showStatus } from './feature-utils.js';
import { getCurrentUser, updateCurrentUserDisplayName, updateCurrentUserPhotoURL, getFirebaseIdToken } from './auth.js';
import { getFirebaseApp } from './firebase-app.js';
import { isFirebaseStorageConfigured } from './firebase-config.js';
import { clearLocalLearningData } from './offline.js';

const KEY = 'fluentai-profile-preferences-v1';
const PHOTO_PATH_KEY = 'fluentai-profile-photo-path-v1';
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function renderAvatar(element, photoURL, displayName = '') {
  if (!element) return;
  element.replaceChildren();
  element.style.overflow = 'hidden';
  element.style.display = 'inline-flex';
  element.style.alignItems = 'center';
  element.style.justifyContent = 'center';
  if (photoURL) {
    const image = document.createElement('img');
    image.src = photoURL;
    image.alt = 'প্রোফাইল ছবি';
    image.style.cssText = 'width:100%;height:100%;object-fit:cover;';
    image.onerror = () => { image.remove(); element.textContent = displayName.trim().charAt(0).toUpperCase() || 'S'; };
    element.append(image);
  } else {
    element.textContent = displayName.trim().charAt(0).toUpperCase() || 'S';
  }
}

async function uploadAvatar(file, user) {
  if (!isFirebaseStorageConfigured) {
    throw new Error('প্রোফাইল ছবি চালু করতে Firebase Web config-এ সঠিক storageBucket বসান এবং Firebase Storage চালু করুন।');
  }
  if (!file || !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) throw new Error('JPG, PNG, WebP অথবা AVIF ছবি নির্বাচন করুন।');
  if (file.size <= 0 || file.size > MAX_PHOTO_BYTES) throw new Error('ছবির আকার ৫ MB-এর কম হতে হবে।');
  const { app } = await getFirebaseApp();
  const storageSdk = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js');
  const storage = storageSdk.getStorage(app);
  const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'jpg';
  const path = `avatars/${user.uid}/profile-${Date.now()}.${extension}`;
  const destination = storageSdk.ref(storage, path);
  const oldPath = localStorage.getItem(PHOTO_PATH_KEY) || '';
  const oldPhotoURL = user.photoURL || '';
  await storageSdk.uploadBytes(destination, file, { contentType: file.type, cacheControl: 'private, max-age=3600' });
  let photoURL;
  try {
    photoURL = await storageSdk.getDownloadURL(destination);
    await updateCurrentUserPhotoURL(photoURL);
  } catch (error) {
    try { await storageSdk.deleteObject(destination); } catch { /* Best-effort rollback of an unreferenced upload. */ }
    throw error;
  }
  localStorage.setItem(PHOTO_PATH_KEY, path);
  const pathsToRemove = new Set();
  if (oldPath.startsWith(`avatars/${user.uid}/`) && oldPath !== path) pathsToRemove.add(oldPath);
  if (/(?:firebasestorage\.googleapis\.com|storage\.googleapis\.com)/i.test(oldPhotoURL)) {
    try {
      const oldRef = storageSdk.refFromURL(storage, oldPhotoURL);
      if (oldRef.fullPath.startsWith(`avatars/${user.uid}/`) && oldRef.fullPath !== path) pathsToRemove.add(oldRef.fullPath);
    } catch { /* The prior URL may be expired or belong to a different storage provider. */ }
  }
  await Promise.all([...pathsToRemove].map(async oldAvatarPath => {
    try { await storageSdk.deleteObject(storageSdk.ref(storage, oldAvatarPath)); } catch { /* A stale/missing previous image must not undo a successful upload. */ }
  }));
  return photoURL;
}

function clearFluentAILocalState() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('fluentai-')) localStorage.removeItem(key);
  }
}

export function mountProfileSettings() {
  if (!location.pathname.endsWith('profile.html')) return;
  const wrap = $('.page-wrap');
  if (!wrap) return;
  const accountCard = wrap.querySelector('.card');
  if (accountCard) {
    const nameInput = accountCard.querySelector('input:not([type]),input[type="text"]');
    const saveButton = accountCard.querySelector('.btn');
    const avatar = accountCard.querySelector('.avatar');
    const accountGrid = accountCard.querySelector('.grid');

    if (saveButton && nameInput) {
      saveButton.id = 'saveProfileName';
      const status = document.createElement('p');
      status.id = 'profileNameStatus';
      status.className = 'muted';
      saveButton.after(status);
      saveButton.addEventListener('click', async () => {
        const name = nameInput.value.trim();
        try {
          let user = null;
          try { user = await getCurrentUser(); } catch { /* Guest profile remains local. */ }
          if (name.length < 2 || name.length > 60) throw new Error('নাম ২ থেকে ৬০ অক্ষরের মধ্যে লিখুন।');
          if (user) await updateCurrentUserDisplayName(name);
          setLocalJSON('fluentai-profile-name-v1', name);
          window.dispatchEvent(new CustomEvent('fluentai:profile-saved'));
          const heading = accountCard.querySelector('h2');
          if (heading) heading.textContent = name;
          renderAvatar(avatar, user?.photoURL || '', name);
          showStatus(status, user ? 'অ্যাকাউন্টের নাম পরিবর্তন হয়েছে।' : 'নাম এই ডিভাইসে সংরক্ষণ হয়েছে। Firebase সেটআপ করলে অ্যাকাউন্টে সংরক্ষণ করা যাবে।', 'success');
        } catch (error) { showStatus(status, error.message, 'error'); }
      });
      const localName = getLocalJSON('fluentai-profile-name-v1', '');
      if (localName && !nameInput.value) nameInput.value = localName;
    }

    const photoPanel = document.createElement('section');
    photoPanel.className = 'card';
    photoPanel.style.cssText = 'margin-top:16px;background:var(--canvas, #f7f8fc);';
    photoPanel.innerHTML = `<div class="section-title"><h2>প্রোফাইল ছবি</h2><span class="pill">সর্বোচ্চ ৫ MB</span></div><div class="field"><label for="profilePhotoFile">নতুন ছবি নির্বাচন করুন</label><input id="profilePhotoFile" type="file" accept="image/*"></div><p id="profilePhotoStatus" class="muted" aria-live="polite">ছবি শুধু আপনার নিজের Firebase অ্যাকাউন্টের avatar ফোল্ডারে সংরক্ষিত হবে।</p>`;
    if (accountGrid) accountGrid.after(photoPanel); else accountCard.append(photoPanel);
    $('#profilePhotoFile', photoPanel).addEventListener('change', async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      const input = event.target;
      input.disabled = true;
      showStatus($('#profilePhotoStatus', photoPanel), 'ছবি আপলোড হচ্ছে…');
      try {
        const user = await getCurrentUser();
        if (!user) throw new Error('প্রোফাইল ছবি আপলোড করতে আগে লগইন করুন।');
        const url = await uploadAvatar(file, user);
        renderAvatar(avatar, url, user.displayName || nameInput?.value || '');
        showStatus($('#profilePhotoStatus', photoPanel), 'প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে।', 'success');
      } catch (error) { showStatus($('#profilePhotoStatus', photoPanel), error.message, 'error'); }
      finally { input.disabled = false; input.value = ''; }
    });

    const dangerPanel = document.createElement('section');
    dangerPanel.className = 'card';
    dangerPanel.style.cssText = 'margin-top:16px;border:1px solid #d97777;';
    dangerPanel.innerHTML = `<h2>অ্যাকাউন্ট স্থায়ীভাবে মুছুন</h2><p class="muted">এতে Firebase অ্যাকাউন্ট, ক্লাউডে সংরক্ষিত শেখার রেকর্ড এবং avatar ফাইল মুছে যাবে। এই কাজ ফিরিয়ে নেওয়া যাবে না। এই ব্রাউজারের FluentAI স্থানীয় তথ্যও মুছে দেওয়া হবে।</p><button id="deleteFluentAIAccount" class="btn secondary" type="button" hidden>আমার অ্যাকাউন্ট মুছুন</button><p id="deleteAccountStatus" class="muted" aria-live="polite"></p>`;
    wrap.append(dangerPanel);
    $('#deleteFluentAIAccount', dangerPanel).addEventListener('click', async buttonEvent => {
      const button = buttonEvent.currentTarget;
      if (!confirm('আপনি কি নিশ্চিত? আপনার Firebase অ্যাকাউন্ট ও ক্লাউডের শেখার তথ্য স্থায়ীভাবে মুছে যাবে।')) return;
      if (!confirm('শেষবার নিশ্চিত করুন: এই কাজ আর ফেরত আনা যাবে না।')) return;
      button.disabled = true;
      showStatus($('#deleteAccountStatus', dangerPanel), 'অ্যাকাউন্ট মুছে ফেলা হচ্ছে…');
      try {
        const token = await getFirebaseIdToken();
        const response = await fetch('/api/delete-account', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmation: 'DELETE' })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'অ্যাকাউন্ট মুছে ফেলা যায়নি।');
        try { await clearLocalLearningData(); } catch { /* Continue clearing other local state after server deletion. */ }
        clearFluentAILocalState();
        try {
          const { signOutCurrentUser } = await import('./auth.js');
          await signOutCurrentUser(false, false);
        } catch { /* Server-side deletion has already succeeded; continue to the login screen. */ }
        alert(data.message || 'অ্যাকাউন্ট মুছে ফেলা হয়েছে।');
        window.location.replace('login.html');
      } catch (error) {
        showStatus($('#deleteAccountStatus', dangerPanel), error.message, 'error');
        button.disabled = false;
      }
    });

    getCurrentUser().then(user => {
      if (!user) {
        $('#deleteFluentAIAccount', dangerPanel).hidden = true;
        $('#deleteAccountStatus', dangerPanel).textContent = 'অ্যাকাউন্ট মুছতে আগে লগইন করুন। অতিথি ব্যবহারকারীর স্থানীয় তথ্য ব্রাউজারের সেটিংস থেকে মুছতে পারবেন।';
        return;
      }
      $('#deleteFluentAIAccount', dangerPanel).hidden = false;
      if (nameInput && user.displayName) nameInput.value = user.displayName;
      if (user.photoURL) renderAvatar(avatar, user.photoURL, user.displayName || nameInput?.value || '');
    }).catch(() => {
      $('#deleteFluentAIAccount', dangerPanel).hidden = true;
      $('#deleteAccountStatus', dangerPanel).textContent = 'Firebase সেটআপ না থাকায় অ্যাকাউন্ট ম্যানেজমেন্ট এখন বন্ধ।';
    });
  }

  const card = document.createElement('section');
  card.className = 'card';
  card.style.marginTop = '18px';
  card.innerHTML = `<div class="section-title"><h2>শেখার পছন্দ ও লক্ষ্য</h2><span class="pill">Preferences</span></div><div class="grid two"><div class="field"><label for="prefLevel">ইংরেজির লেভেল</label><select id="prefLevel"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div class="field"><label for="prefAccent">পছন্দের Accent</label><select id="prefAccent"><option>American English</option><option>British English</option></select></div><div class="field"><label for="prefLanguage">ব্যাখ্যার ভাষা</label><select id="prefLanguage"><option>বাংলা</option><option>English</option><option>বাংলা + English</option></select></div><div class="field"><label for="prefGoal">দৈনিক লক্ষ্য (মিনিট)</label><select id="prefGoal"><option>10</option><option>20</option><option>30</option><option>45</option><option>60</option></select></div></div><button id="savePreferences" class="btn">পছন্দ সংরক্ষণ</button><p id="preferenceStatus" class="muted"></p>`;
  wrap.append(card);
  const saved = getLocalJSON(KEY, { level: 'Beginner', accent: 'American English', language: 'বাংলা', goal: 30 });
  $('#prefLevel', card).value = saved.level;
  $('#prefAccent', card).value = saved.accent;
  $('#prefLanguage', card).value = saved.language;
  $('#prefGoal', card).value = String(saved.goal);
  $('#savePreferences', card).onclick = () => {
    const value = {
      level: $('#prefLevel', card).value,
      accent: $('#prefAccent', card).value,
      language: $('#prefLanguage', card).value,
      goal: Number($('#prefGoal', card).value),
      updatedAt: new Date().toISOString()
    };
    setLocalJSON(KEY, value);
    window.dispatchEvent(new CustomEvent('fluentai:preferences-saved'));
    showStatus($('#preferenceStatus', card), 'আপনার শেখার পছন্দ সংরক্ষিত হয়েছে।', 'success');
  };
}
