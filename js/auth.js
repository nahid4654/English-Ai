import { isFirebaseConfigured } from './firebase-config.js';
import { getFirebaseApp } from './firebase-app.js';

let firebaseAuth = null;
let firebaseReady = false;
let authLoadError = '';

async function getAuthService() {
  if (firebaseReady) return firebaseAuth;
  if (!isFirebaseConfigured) throw new Error('Firebase সেটআপ করা হয়নি। আগে js/firebase-config.js ফাইলে Firebase config বসান।');
  try {
    const [{ app }, authSdk] = await Promise.all([
      getFirebaseApp(),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js')
    ]);
    firebaseAuth = { ...authSdk, auth: authSdk.getAuth(app) };
    firebaseReady = true;
    return firebaseAuth;
  } catch (error) {
    authLoadError = error?.message || 'Firebase SDK লোড করা যায়নি।';
    throw new Error(`Firebase চালু করা যায়নি: ${authLoadError}`);
  }
}

function showMessage(element, message, type = 'info') {
  if (!element) return;
  element.textContent = message;
  element.dataset.type = type;
  element.hidden = false;
}

function setBusy(buttons, busy, busyText = 'অপেক্ষা করুন…') {
  buttons.forEach(button => {
    if (!button) return;
    if (busy) {
      button.dataset.originalText = button.textContent;
      button.textContent = busyText;
    } else if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
    button.disabled = busy;
  });
}

function friendlyError(error) {
  const code = error?.code || '';
  const messages = {
    'auth/email-already-in-use': 'এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।',
    'auth/invalid-email': 'সঠিক ইমেইল ঠিকানা লিখুন।',
    'auth/weak-password': 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    'auth/user-not-found': 'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
    'auth/wrong-password': 'পাসওয়ার্ড সঠিক নয়।',
    'auth/invalid-credential': 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।',
    'auth/popup-closed-by-user': 'Google লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।',
    'auth/popup-blocked': 'ব্রাউজার পপ-আপ আটকে দিয়েছে। আবার Google লগইন চাপুন।',
    'auth/too-many-requests': 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    'auth/network-request-failed': 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন.'
  };
  return messages[code] || error?.message || 'কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।';
}

export async function setupAuthPage(isSignup) {
  const form = document.querySelector('#authForm');
  const emailInput = document.querySelector('#authEmail');
  const passwordInput = document.querySelector('#authPassword');
  const confirmInput = document.querySelector('#authConfirmPassword');
  const displayNameInput = document.querySelector('#authDisplayName');
  const googleButton = document.querySelector('#googleAuthButton');
  const submitButton = document.querySelector('#authSubmitButton');
  const message = document.querySelector('#authMessage');
  const forgotButton = document.querySelector('#forgotPasswordButton');

  if (!form) return;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (isSignup && password !== confirmInput.value) {
      showMessage(message, 'দুই জায়গায় একই পাসওয়ার্ড লিখুন।', 'error');
      confirmInput.focus();
      return;
    }
    setBusy([submitButton, googleButton], true, isSignup ? 'অ্যাকাউন্ট তৈরি হচ্ছে…' : 'লগইন হচ্ছে…');
    try {
      const sdk = await getAuthService();
      if (isSignup) {
        const credential = await sdk.createUserWithEmailAndPassword(sdk.auth, email, password);
        const displayName = displayNameInput?.value.trim();
        if (displayName) await sdk.updateProfile(credential.user, { displayName });
      } else await sdk.signInWithEmailAndPassword(sdk.auth, email, password);
      showMessage(message, isSignup ? 'অ্যাকাউন্ট তৈরি হয়েছে। ড্যাশবোর্ডে নেওয়া হচ্ছে…' : 'লগইন সফল। ড্যাশবোর্ডে নেওয়া হচ্ছে…', 'success');
      window.location.replace('index.html');
    } catch (error) {
      showMessage(message, friendlyError(error), 'error');
      setBusy([submitButton, googleButton], false);
    }
  });

  googleButton?.addEventListener('click', async () => {
    setBusy([submitButton, googleButton], true, 'Google সংযোগ হচ্ছে…');
    try {
      const sdk = await getAuthService();
      const provider = new sdk.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await sdk.signInWithPopup(sdk.auth, provider);
      window.location.replace('index.html');
    } catch (error) {
      if (error?.code === 'auth/popup-blocked') {
        try {
          const sdk = await getAuthService();
          await sdk.signInWithRedirect(sdk.auth, new sdk.GoogleAuthProvider());
          return;
        } catch (redirectError) {
          showMessage(message, friendlyError(redirectError), 'error');
        }
      } else showMessage(message, friendlyError(error), 'error');
      setBusy([submitButton, googleButton], false);
    }
  });

  forgotButton?.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    if (!email) {
      showMessage(message, 'পাসওয়ার্ড রিসেট লিংক পেতে আগে ইমেইল লিখুন।', 'error');
      emailInput.focus();
      return;
    }
    try {
      const sdk = await getAuthService();
      await sdk.sendPasswordResetEmail(sdk.auth, email);
      showMessage(message, 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।', 'success');
    } catch (error) {
      showMessage(message, friendlyError(error), 'error');
    }
  });

  // Resolve a pending Google redirect after returning from the provider.
  try {
    const sdk = await getAuthService();
    const result = await sdk.getRedirectResult(sdk.auth);
    if (result?.user) window.location.replace('index.html');
  } catch (error) {
    if (error?.code !== 'auth/no-auth-event') showMessage(message, friendlyError(error), 'error');
  }
}

export async function setupAuthHeader() {
  const avatar = document.querySelector('.app-header .avatar');
  const headerActions = document.querySelector('.app-header .header-actions');
  if (!headerActions) return;
  try {
    const sdk = await getAuthService();
    sdk.onAuthStateChanged(sdk.auth, user => {
      if (avatar) {
        avatar.textContent = user?.displayName?.trim()?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'S';
        avatar.title = user?.displayName || user?.email || 'প্রোফাইল';
      }
      let accountAction = document.querySelector('#headerAccountAction');
      if (!accountAction) {
        accountAction = document.createElement('a');
        accountAction.id = 'headerAccountAction';
        accountAction.className = 'btn secondary';
        accountAction.style.padding = '9px 12px';
        headerActions.append(accountAction);
      }
      accountAction.href = user ? 'profile.html' : 'login.html';
      accountAction.textContent = user ? 'অ্যাকাউন্ট' : 'লগইন';
    });
  } catch (error) {
    // The public learning preview remains usable until the owner configures Firebase.
    console.info('FluentAI authentication is not configured yet:', error.message);
  }
}

export async function signOutCurrentUser(redirect = true, cleanupPush = true) {
  const sdk = await getAuthService();
  const user = sdk.auth.currentUser;
  if (cleanupPush && user) {
    try {
      const notifications = await import('./notifications.js');
      await notifications.disableBackgroundPush(user);
    } catch (error) {
      console.info('FluentAI push sign-out cleanup:', error.message);
    }
  }
  await sdk.signOut(sdk.auth);
  if (redirect) window.location.replace('login.html');
}

export async function setupProfileAuthUI() {
  if (!location.pathname.endsWith('profile.html')) return;
  try {
    const sdk = await getAuthService();
    sdk.onAuthStateChanged(sdk.auth, user => {
      const card = document.querySelector('.main-content .card');
      if (!card) return;
      const heading = card.querySelector('h2');
      const emailInput = card.querySelector('input[type="email"]');
      const nameInput = card.querySelector('input:not([type])');
      if (heading) heading.textContent = user?.displayName || 'শিক্ষার্থী';
      if (emailInput) { emailInput.value = user?.email || ''; emailInput.readOnly = true; }
      if (nameInput && user?.displayName) nameInput.value = user.displayName;
      let signOutButton = card.querySelector('#signOutButton');
      if (!signOutButton) {
        signOutButton = document.createElement('button');
        signOutButton.id = 'signOutButton';
        signOutButton.type = 'button';
        signOutButton.className = 'btn secondary';
        signOutButton.textContent = 'লগআউট';
        signOutButton.style.marginLeft = '10px';
        card.querySelector('.btn')?.after(signOutButton);
        signOutButton.addEventListener('click', async () => {
          signOutButton.disabled = true;
          try { await signOutCurrentUser(true); }
          catch (error) { signOutButton.disabled = false; alert(friendlyError(error)); }
        });
      }
      if (!user) {
        signOutButton.hidden = true;
        if (heading) heading.textContent = 'অতিথি শিক্ষার্থী';
      } else signOutButton.hidden = false;
    });
  } catch (error) {
    console.info('Profile account details are unavailable until Firebase is configured:', error.message);
  }
}

// Shared authenticated-session helpers used by cloud sync and protected AI requests.
export async function getCurrentUser() {
  const sdk = await getAuthService();
  if (sdk.auth.currentUser) return sdk.auth.currentUser;
  return new Promise(resolve => {
    let settled = false;
    const finish = user => {
      if (settled) return;
      settled = true;
      unsubscribe?.();
      resolve(user || null);
    };
    let unsubscribe = sdk.onAuthStateChanged(sdk.auth, finish);
    setTimeout(() => finish(sdk.auth.currentUser), 2500);
  });
}

export async function getFirebaseIdToken() {
  const user = await getCurrentUser();
  if (!user) throw new Error('এই সুবিধা ব্যবহার করতে আগে লগইন করুন।');
  return user.getIdToken();
}


export async function updateCurrentUserDisplayName(displayName) {
  const name = String(displayName || '').trim();
  if (name.length < 2 || name.length > 60) throw new Error('নাম ২ থেকে ৬০ অক্ষরের মধ্যে লিখুন।');
  const sdk = await getAuthService();
  const user = sdk.auth.currentUser || await getCurrentUser();
  if (!user) throw new Error('অ্যাকাউন্টের নাম পরিবর্তন করতে আগে লগইন করুন।');
  await sdk.updateProfile(user, { displayName: name });
  return user;
}

export async function updateCurrentUserPhotoURL(photoURL) {
  const url = String(photoURL || '').trim();
  if (url.length > 2048 || (url && !/^https:\/\//i.test(url))) throw new Error('ছবির ঠিকানাটি সঠিক নয়।');
  const sdk = await getAuthService();
  const user = sdk.auth.currentUser || await getCurrentUser();
  if (!user) throw new Error('প্রোফাইল ছবি পরিবর্তন করতে আগে লগইন করুন।');
  await sdk.updateProfile(user, { photoURL: url || null });
  return user;
}
