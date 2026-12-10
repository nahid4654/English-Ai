import { isFirebaseConfigured } from './firebase-config.js';
import { getFirebaseApp } from './firebase-app.js';
import { getPendingSyncItems, deletePendingSyncItem, upsertRemoteProgress } from './offline.js';

const PREFS_KEY = 'fluentai-profile-preferences-v1';
const NAME_KEY = 'fluentai-profile-name-v1';
const PLAN_KEY = 'fluentai-study-plan-v1';
const ENROLLED_KEY = 'fluentai-enrolled-courses';
let firebasePromise;
let syncInFlight = false;
let syncRequestedAgain = false;

export function isOwnedCloudRecord(record, uid) {
  return Boolean(uid && record && typeof record === 'object' && record.ownerUid === uid);
}

async function firebaseServices() {
  if (!isFirebaseConfigured) throw new Error('Firebase কনফিগার করা নেই।');
  if (!firebasePromise) firebasePromise = (async () => {
    const [{ app }, authSdk, dbSdk] = await Promise.all([
      getFirebaseApp(),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')
    ]);
    return { ...authSdk, ...dbSdk, auth: authSdk.getAuth(app), db: dbSdk.getFirestore(app) };
  })().catch(error => { firebasePromise = null; throw error; });
  return firebasePromise;
}

function readJSON(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch { return fallback; }
}
function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private browsing/quota: leave cloud copy intact. */ } }

async function syncAccountDocument(services, user) {
  const ref = services.doc(services.db, 'users', user.uid);
  const snapshot = await services.getDoc(ref);
  const localPreferences = readJSON(PREFS_KEY, null);
  const localName = readJSON(NAME_KEY, '');
  const localCourses = readJSON(ENROLLED_KEY, null);
  if (!snapshot.exists()) {
    await services.setDoc(ref, {
      uid: user.uid,
      email: user.email || null,
      displayName: localName || user.displayName || '',
      preferences: localPreferences || { level: 'Beginner', accent: 'American English', language: 'বাংলা', goal: 30 },
      enrolledCourses: Array.isArray(localCourses) ? localCourses : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return;
  }
  const remote = snapshot.data() || {};
  await services.setDoc(ref, { uid: user.uid, email: user.email || null }, { merge: true });
  // The device's explicit current values are authoritative once set. Otherwise restore the cloud copy.
  if (localPreferences) {
    await services.setDoc(ref, { preferences: localPreferences, updatedAt: new Date().toISOString() }, { merge: true });
  } else if (remote.preferences && typeof remote.preferences === 'object') {
    writeJSON(PREFS_KEY, remote.preferences);
  }
  if (localName) {
    await services.setDoc(ref, { displayName: localName, updatedAt: new Date().toISOString() }, { merge: true });
  } else if (typeof remote.displayName === 'string' && remote.displayName) {
    writeJSON(NAME_KEY, remote.displayName);
  }
  if (Array.isArray(localCourses)) {
    await services.setDoc(ref, { enrolledCourses: localCourses, updatedAt: new Date().toISOString() }, { merge: true });
  } else if (Array.isArray(remote.enrolledCourses)) {
    writeJSON(ENROLLED_KEY, remote.enrolledCourses);
  }
}

async function syncStudyPlan(services, user) {
  const plan = readJSON(PLAN_KEY, null);
  const ref = services.doc(services.db, 'users', user.uid, 'studyPlans', 'current');
  const remote = await services.getDoc(ref);
  if (plan && typeof plan === 'object') {
    await services.setDoc(ref, { ...plan, ownerUid: user.uid, updatedAt: new Date().toISOString() }, { merge: true });
  } else if (remote.exists()) {
    const data = remote.data() || {};
    const { ownerUid, ...safePlan } = data;
    writeJSON(PLAN_KEY, safePlan);
  }
}

export async function syncPendingLearningData() {
  if (!navigator.onLine || !isFirebaseConfigured) return { synced: 0, skipped: true };
  if (syncInFlight) { syncRequestedAgain = true; return { synced: 0, skipped: true, queued: true }; }
  syncInFlight = true;
  try {
    const services = await firebaseServices();
    const user = services.auth.currentUser;
    if (!user) return { synced: 0, skipped: true };
    await syncAccountDocument(services, user);
    await syncStudyPlan(services, user);
    const queue = await getPendingSyncItems();
    let synced = 0;
    for (const item of queue) {
      const record = item?.record;
      // Guest data is never silently reassigned to an account. Keep the activity in
      // IndexedDB, but discard its unsendable queue item so it cannot accumulate forever.
      if (!record) { await deletePendingSyncItem(item.id); continue; }
      if (record.ownerUid == null || record.ownerUid === '') { await deletePendingSyncItem(item.id); continue; }
      // Items belonging to a different account remain queued for that owner.
      if (record.ownerUid !== user.uid) continue;
      const safeId = String(record.id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      if (!safeId) continue;
      await services.setDoc(services.doc(services.db, 'users', user.uid, 'learningData', safeId), { ...record, syncedAt: new Date().toISOString() }, { merge: true });
      await upsertRemoteProgress({ ...record, syncStatus: 'synced' });
      await deletePendingSyncItem(item.id);
      synced++;
    }
    // Restore every page of this account's records on a new browser/device.
    // Never import a document whose ownership field does not match the UID.
    const learningCollection = services.collection(services.db, 'users', user.uid, 'learningData');
    let cursor = null;
    let restored = 0;
    while (true) {
      const constraints = [services.orderBy(services.documentId())];
      if (cursor) constraints.push(services.startAfter(cursor));
      constraints.push(services.limit(250));
      const remoteSnapshot = await services.getDocs(services.query(learningCollection, ...constraints));
      for (const document of remoteSnapshot.docs) {
        const remoteRecord = document.data() || {};
        if (!isOwnedCloudRecord(remoteRecord, user.uid)) continue;
        const id = String(remoteRecord.id || document.id || '').trim();
        if (!id) continue;
        await upsertRemoteProgress({ ...remoteRecord, id, syncStatus: 'synced' });
        restored++;
      }
      if (remoteSnapshot.docs.length < 250) break;
      cursor = remoteSnapshot.docs[remoteSnapshot.docs.length - 1];
    }
    return { synced, restored, skipped: false };
  } finally {
    syncInFlight = false;
    if (syncRequestedAgain) {
      syncRequestedAgain = false;
      queueMicrotask(() => syncPendingLearningData().catch(error => console.info('FluentAI cloud sync:', error.message)));
    }
  }
}

export function initializeCloudSync() {
  const run = () => syncPendingLearningData().catch(error => console.info('FluentAI cloud sync:', error.message));
  window.addEventListener('online', run);
  window.addEventListener('fluentai:activity-saved', run);
  window.addEventListener('fluentai:preferences-saved', run);
  window.addEventListener('fluentai:profile-saved', run);
  window.addEventListener('fluentai:study-plan-saved', run);
  window.addEventListener('fluentai:course-enrolment-changed', run);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  if (isFirebaseConfigured) {
    firebaseServices().then(({ auth, onAuthStateChanged }) => onAuthStateChanged(auth, user => { if (user) run(); }))
      .catch(() => {});
  }
}
