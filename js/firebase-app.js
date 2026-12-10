import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

const FIREBASE_VERSION = '13.4.0';
let appPromise;

/** A single shared Firebase App promise prevents auth/sync startup races. */
export function getFirebaseApp() {
  if (!isFirebaseConfigured) return Promise.reject(new Error('Firebase কনফিগার করা হয়নি।'));
  if (!appPromise) {
    appPromise = import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`)
      .then(sdk => ({ sdk, app: sdk.getApps().length ? sdk.getApp() : sdk.initializeApp(firebaseConfig) }))
      .catch(error => { appPromise = null; throw error; });
  }
  return appPromise;
}
