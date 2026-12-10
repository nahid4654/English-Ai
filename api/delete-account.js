import { applyCors, methodGuard, verifyUser, getAdmin, quotaDocumentKey, jsonError } from '../lib/server-shared.js';

const RECENT_AUTH_WINDOW_SECONDS = 5 * 60;

/** Permanently delete the authenticated learner's Firebase account and cloud data. */
export default async function handler(req, res) {
  try {
    if (applyCors(req, res)) return;
    if (!methodGuard(req, res)) return;

    const user = await verifyUser(req);
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(Number(user.auth_time)) || now - Number(user.auth_time) > RECENT_AUTH_WINDOW_SECONDS) {
      throw Object.assign(new Error('নিরাপত্তার জন্য আগে লগআউট করে আবার লগইন করুন, তারপর অ্যাকাউন্ট মুছুন।'), { status: 401 });
    }
    if (req.body?.confirmation !== 'DELETE') {
      throw Object.assign(new Error('অ্যাকাউন্ট মুছতে নিশ্চিতকরণ প্রয়োজন।'), { status: 400 });
    }

    const { auth, db, bucket } = await getAdmin();
    const account = await auth.getUser(user.uid);
    const photoURL = String(account.photoURL || '');
    const photoIsFirebaseStorage = /(?:firebasestorage\.googleapis\.com|storage\.googleapis\.com)/i.test(photoURL);
    // Never delete the account while leaving an app-managed avatar orphaned.
    if (photoIsFirebaseStorage && !bucket) {
      throw Object.assign(new Error('অ্যাকাউন্টের ছবি মুছতে Vercel-এ FIREBASE_STORAGE_BUCKET সেট করতে হবে। সেটি ঠিক করে আবার চেষ্টা করুন।'), { status: 503 });
    }
    // Remove all files owned by this UID before deleting the account identity.
    if (bucket) await bucket.deleteFiles({ prefix: `avatars/${user.uid}/` });

    // recursiveDelete also removes future nested collections under the user document.
    const userDocument = db.collection('users').doc(user.uid);
    await db.recursiveDelete(userDocument);
    // Remove per-user AI request counters as part of account-data erasure.
    const quotaScopes = ['tutor', 'realtime-session', 'live-search'];
    await Promise.all(quotaScopes.map(scope => db.collection('aiUsage').doc(quotaDocumentKey(scope, user.uid)).delete()));
    await auth.deleteUser(user.uid);

    res.status(200).json({ success: true, message: 'অ্যাকাউন্ট ও ক্লাউডে থাকা তথ্য মুছে ফেলা হয়েছে।' });
  } catch (error) {
    jsonError(res, error);
  }
}
