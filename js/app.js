import { saveProgress, getSavedProgress, isOfflineAvailable } from './offline.js';
import { mountDashboard } from './progress-tracker.js';
import { initializeCloudSync } from './cloud-sync.js';
import { initializeNotifications } from './notifications.js';
import { mountProgressTracker } from './progress-tracker.js';
import { mountStudyPlan } from './study-plan.js';
import { mountCourses } from './courses.js';
import { mountLessonPlayer } from './lesson-player.js';
import { mountQuiz } from './quiz.js';
import { mountCertificates } from './certificate.js';
import { mountPracticeRooms } from './practice-rooms.js';
import { mountTutor } from './tutor.js';
import { mountWritingCoach } from './writing-coach.js';
import { mountVocabulary } from './vocabulary.js';
import { mountLiveConversation } from './live-conversation.js';
import { mountSessionHistory } from './session-history.js';
import { mountLearningReports } from './reports.js';
import { mountReadingGrammar } from './reading-grammar.js';
import { mountPronunciationCoach } from './pronunciation-coach.js';
import { mountProfileSettings } from './profile-settings.js';

const connectionDot = document.querySelector('#connectionDot');
const connectionText = document.querySelector('#connectionText');
const offlineStatus = document.querySelector('#offlineStatus');
const saveButton = document.querySelector('#saveDemo');
const saveMessage = document.querySelector('#saveMessage');

function updateConnection() {
  const online = navigator.onLine;
  connectionDot?.classList.toggle('online', online);
  if (connectionText) connectionText.textContent = online ? 'ইন্টারনেট সংযুক্ত' : 'অফলাইনে আছেন';
  if (offlineStatus) offlineStatus.textContent = online
    ? 'ইন্টারনেট থাকলে নতুন পাঠ লোড হবে; সংরক্ষিত তথ্য এই ডিভাইসেও থাকবে।'
    : 'আপনি অফলাইনে আছেন। আগে সংরক্ষিত তথ্য ব্যবহার করতে পারবেন।';
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    if (offlineStatus) offlineStatus.textContent = 'এই ব্রাউজারে Offline App Cache সমর্থিত নয়; স্থানীয় অগ্রগতি সংরক্ষণ চালু থাকতে পারে।';
    return;
  }
  try {
    await navigator.serviceWorker.register('./sw.js');
  } catch (error) {
    console.error('Service worker registration failed:', error);
    if (offlineStatus) offlineStatus.textContent = 'অফলাইন ক্যাশ চালু করা যায়নি। HTTPS বা localhost-এ চালিয়ে দেখুন।';
  }
}

async function showSavedProgress() {
  try {
    const records = await getSavedProgress();
    if (records.length && saveMessage) saveMessage.textContent = 'আগের সংরক্ষিত অগ্রগতি এই ডিভাইসে পাওয়া গেছে।';
  } catch (error) {
    console.error(error);
    if (offlineStatus) offlineStatus.textContent = 'স্থানীয় ডেটা সংরক্ষণে সমস্যা হয়েছে।';
  }
}

saveButton?.addEventListener('click', async () => {
  saveButton.disabled = true;
  if (saveMessage) saveMessage.textContent = 'সংরক্ষণ হচ্ছে…';
  try {
    await saveProgress({
      id: 'learning-progress',
      completedLessons: 1,
      totalPracticeMinutes: 5,
      source: 'offline-demo'
    });
    if (saveMessage) saveMessage.textContent = 'অগ্রগতি এই ডিভাইসে সংরক্ষিত হয়েছে। ইন্টারনেট এলে Sync Queue-তে পাঠানোর জন্য অপেক্ষা করবে।';
  } catch (error) {
    if (saveMessage) saveMessage.textContent = error.message || 'সংরক্ষণ করা যায়নি।';
  } finally {
    saveButton.disabled = false;
  }
});

window.addEventListener('online', updateConnection);
window.addEventListener('offline', updateConnection);
updateConnection();
registerServiceWorker();
showSavedProgress();

if (!isOfflineAvailable() && offlineStatus) {
  offlineStatus.textContent = 'এই ব্রাউজারে পূর্ণ Offline সুবিধার জন্য IndexedDB ও Service Worker প্রয়োজন।';
}


// Initialize page-specific reconstructed features after ui.js has rendered the current screen.
initializeCloudSync();
initializeNotifications();
for (const setup of [mountDashboard, mountProgressTracker, mountLearningReports, mountStudyPlan, mountCourses, mountLessonPlayer, mountQuiz, mountCertificates, mountPracticeRooms, mountPronunciationCoach, mountReadingGrammar, mountTutor, mountWritingCoach, mountVocabulary, mountLiveConversation, mountSessionHistory, mountProfileSettings]) {
  try { await setup(); } catch (error) { console.error('FluentAI feature initialization failed:', error); }
}
