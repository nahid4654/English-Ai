/**
 * FluentAI Firebase Web App configuration.
 * Copy the values exactly from Firebase Project settings > Your apps > SDK setup.
 * storageBucket is used for profile photo upload; messagingSenderId and vapidKey enable Web Push.
 * Never place Firebase Admin service-account credentials in this file.
 */
export const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_FIREBASE_APP_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_FIREBASE_MESSAGING_SENDER_ID",
  vapidKey: "YOUR_FIREBASE_WEB_PUSH_VAPID_PUBLIC_KEY"
};

export const isFirebaseConfigured =
  Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId) &&
  ![firebaseConfig.apiKey, firebaseConfig.authDomain, firebaseConfig.projectId, firebaseConfig.appId]
    .some(value => String(value).startsWith('YOUR_'));

export const isFirebaseStorageConfigured =
  isFirebaseConfigured && Boolean(firebaseConfig.storageBucket) &&
  !String(firebaseConfig.storageBucket).startsWith('YOUR_');
