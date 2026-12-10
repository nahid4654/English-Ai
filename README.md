# FluentAI

FluentAI is a Bengali-first English-learning web app for Beginner, Intermediate and Advanced learners. It includes practice for Speaking, Listening, Reading, Writing, Vocabulary and Grammar.

## Run locally

Use Node.js 22 or newer and a local web server because the app uses JavaScript ES modules, IndexedDB and Service Workers. Install server dependencies first:

```bash
npm install
python -m http.server 8000
```

Open `http://localhost:8000`. The five server API routes require a Node serverless host such as Vercel; a static Python server can run the learning UI but cannot run `/api/*`.

## Current feature set

- Bengali-first responsive dashboard, navigation and learning rooms.
- Email/password and Google Firebase Authentication integration.
- Local-first IndexedDB practice records, six-skill dashboard, streaks, recent activity and achievements.
- UID-bound Firestore sync queue for signed-in learners; guest records are not silently attached to accounts.
- Restore the signed-in learner's entire Firestore learning history on a new device using paginated, UID-checked reads.
- Firebase Storage profile photo upload and permanent account deletion with server-side Firestore/avatar cleanup.
- Weekly and monthly learning reports, previous-period comparison and seven-day study plan.
- Eight starter courses, lesson player, comprehension questions, MCQ quiz and local practice certificates.
- Listening, Speaking, Reading, Grammar and speech-to-text word-match practice.
- Offline rule-based Tutor, opt-in AI Tutor, Writing Coach and Vocabulary Helper.
- WebRTC Live AI Conversation with separate microphone, transcript-history, memory, web-search and Speaking Report consent; plus local Session History and Speaking Progress Dashboard.
- Browser reminders and test notifications, plus Firebase Installation ID-based background Push reminders when FCM and a scheduler are configured.

The rebuilt modules are new implementations based on the earlier roadmap; they are not byte-for-byte recovery of the missing historical code. Course, lesson, quiz and vocabulary material is starter content and requires review and expansion before public release.

## Firebase setup

1. Create a Firebase project and add a Web App.
2. Copy its public Web App configuration into `js/firebase-config.js`.
3. Enable Email/Password and/or Google providers in Firebase Authentication.
4. Enable Cloud Firestore. From the project folder, sign in to the Firebase CLI, select your project, and deploy both included rules files:

```bash
npx firebase-tools login
npx firebase-tools use --add
npx firebase-tools deploy --only firestore:rules,storage
```

5. Add your deployment domain to Firebase Authentication's Authorized domains.
6. Enable Firebase Storage and copy the exact `storageBucket` value from the Web App configuration into `js/firebase-config.js`. Then run the deploy command above again if Storage was enabled after the first rules deployment.
7. In Firebase Project settings, copy `messagingSenderId` into `js/firebase-config.js`. In Firebase Console → Project settings → Cloud Messaging → Web Push certificates, generate a VAPID key pair and copy only its public key to `vapidKey`. Enable the Firebase Cloud Messaging API for the project.
8. Add your Storage bucket name as `FIREBASE_STORAGE_BUCKET` in Vercel so account deletion can remove avatar files.
9. Create a Firebase service account for server-side API token verification, quota writes, and FCM sending. Put its full JSON in the server-only environment variable `FIREBASE_SERVICE_ACCOUNT_JSON`; never add it to browser code or Git.

The app uses Firebase Web SDK 13.4.0 from Google's CDN and Firebase Admin SDK 14.6.0 on the server. Authentication and cloud features require a configured Firebase project and internet access. Server deployment uses Node.js 22 or newer.

Profile pictures are limited to image files smaller than 5 MB and are stored under the signed-in UID. Account deletion requires a recent login (within five minutes); the server then removes that UID's Firestore subtree, Firebase Storage avatar folder (and is safely blocked when an app-managed avatar exists but the server Storage bucket is not configured), and Authentication user.

### Closed-app Push reminders

The app registers a Firebase Installation ID (FID) for each opted-in browser/device, stores it under that learner's private `users/{uid}/pushInstallations` collection, and sends data-only push messages from `GET /api/send-reminders`. FIDs (not legacy FCM registration tokens) are used with Firebase Admin SDK 14+.

Configure these server-only environment variables in Vercel:

- `CRON_SECRET` — a random string of at least 16 characters; Vercel Cron sends it as `Authorization: Bearer ...`.
- `REMINDER_GRACE_MINUTES` — optional late-run window (default 20 minutes, maximum 60).

Run `/api/send-reminders` on a scheduler at least every 10–15 minutes for practical user-selected reminder times. Vercel Cron's Hobby plan runs only once per day and may start anywhere within the hour, so it cannot provide reliable minute-level daily reminders; Pro supports minute-level scheduling. On Pro, you can add this to the `vercel.json` `crons` array and redeploy:

```json
{ "path": "/api/send-reminders", "schedule": "*/10 * * * *" }
```

The endpoint is protected by `CRON_SECRET`, checks each user's saved IANA time zone and selected local time, and suppresses duplicate sends for the same local date. Push delivery still depends on browser/OS support, notification permission, network availability and Firebase project settings.

## AI / Vercel setup

Deploy the project to Vercel or another Node serverless host that supports the included `api/*.js` routes. Run `npm install`, then configure these server environment variables:

- `OPENAI_API_KEY` — server-only OpenAI API key.
- `OPENAI_MODEL` — default text model for Tutor, Writing Review, Vocabulary Help and Speaking Review (`gpt-6-luna`).
- `OPENAI_SEARCH_MODEL` — model used for hosted web search (`gpt-6.2-astra`).
- `OPENAI_REALTIME_MODEL` — default voice model (`gpt-realtime-2.1`).
- `OPENAI_REALTIME_TRANSCRIBE_MODEL` — live transcript model (`gpt-live-transcribe`).
- `FIREBASE_SERVICE_ACCOUNT_JSON` — server-side Firebase service-account JSON string.
- `FIREBASE_STORAGE_BUCKET` — Firebase Storage bucket name, used for profile avatar cleanup during account deletion.
- `APP_ORIGIN` — exact website origin, for example `https://your-app.vercel.app`.

`OPENAI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT_JSON` must never be included in HTML, browser JavaScript, `.env` committed to Git, or an Android package. Use the blank template in `.env.example` only as a reference. AI features require Firebase sign-in and an explicit consent control in the relevant screen. Usage may incur separate API charges. Basic per-user request quotas are implemented, but they are not a billing guarantee or a substitute for monitoring provider usage.

### AI data and session controls

- Tutor messages, writing drafts and vocabulary lists stay local unless the learner explicitly submits content to the AI feature.
- Live voice requires HTTPS (or localhost), browser WebRTC and microphone permission. The learner must explicitly consent before the call starts.
- Raw microphone audio is not saved by the app. Transcript history, report generation and conversation memory have separate consent controls (off by default). Saved transcript/history and conversation memory stay in the current browser profile only; they are not encrypted or automatically synced to another device. Clearing memory also disables future memory saving for that call.
- Session History lets the learner view/delete individual saved sessions or clear all local session records.
- Live voice sessions are capped at 10 minutes in the client and session creation is limited per account on the server to help control cost. Provider-side usage and billing still need monitoring.

## Offline and device notes

The Service Worker caches the browser app shell. Lessons, study plan, drafts, vocabulary and progress are stored locally and can be used offline after the relevant resources have been cached. Firebase authentication, cloud sync, AI services, live voice and hosted web search need an internet connection. Speech Recognition and Text-to-Speech availability varies by browser/device.

## Checks

```bash
npm run check
```

The check runs JavaScript syntax validation, local import checks, JSON/HTML consistency, Service Worker asset checks, API CORS/method-guard smoke tests, learning logic tests, feature coverage tests and reminder time-zone/duplicate-send tests. It does not replace real browser, Firebase, OpenAI, Vercel, microphone, Android or offline-transition testing.

## Current readiness

The reconstructed source set and static/API smoke checks are complete for this working phase. The project is **not yet production-verified**: Firebase credentials, Storage rules, OpenAI key, deployment, live calls, cloud writes and Android/browser behaviour still require owner-side configuration and live testing. See `PROJECT_STATUS.md` for the file inventory and validation boundaries.
