const DB_NAME = 'fluentai-local';
const DB_VERSION = 1;
const STORE_PROGRESS = 'progress';
const STORE_QUEUE = 'syncQueue';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('এই ব্রাউজারে IndexedDB সমর্থিত নয়।'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROGRESS)) db.createObjectStore(STORE_PROGRESS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('স্থানীয় ডেটাবেস খোলা যায়নি।'));
  });
}

async function storeRecord(storeName, record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => { db.close(); resolve(record); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('ডেটা সংরক্ষণ করা যায়নি।')); };
  });
}

async function getAllRecords(storeName) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const request = tx.objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error('ডেটা পড়া যায়নি।'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveProgress(progress) {
  const record = { id: progress.id || 'learning-progress', ...progress, updatedAt: new Date().toISOString(), syncStatus: 'pending' };
  await storeRecord(STORE_PROGRESS, record);
  await storeRecord(STORE_QUEUE, { type: 'progress', record, createdAt: new Date().toISOString() });
  return record;
}

export async function getSavedProgress() {
  return getAllRecords(STORE_PROGRESS);
}

export async function getPendingSyncItems() {
  return getAllRecords(STORE_QUEUE);
}

export function isOfflineAvailable() {
  return 'serviceWorker' in navigator && 'indexedDB' in window;
}

export async function deletePendingSyncItem(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Sync Queue আপডেট করা যায়নি।')); };
  });
}

export async function deleteProgressRecord(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROGRESS, 'readwrite');
    tx.objectStore(STORE_PROGRESS).delete(id);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('রেকর্ড মুছতে সমস্যা হয়েছে।')); };
  });
}

/** Save a server-owned record locally without creating another outbound sync item. */
export async function upsertRemoteProgress(record) {
  if (!record || typeof record !== 'object' || !record.id) throw new Error('Remote progress record is invalid.');
  const safe = { ...record, syncStatus: 'synced' };
  await storeRecord(STORE_PROGRESS, safe);
  return safe;
}

export async function clearLocalLearningData() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_PROGRESS, STORE_QUEUE], 'readwrite');
    tx.objectStore(STORE_PROGRESS).clear();
    tx.objectStore(STORE_QUEUE).clear();
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('স্থানীয় শেখার তথ্য মুছতে সমস্যা হয়েছে।')); };
  });
}
