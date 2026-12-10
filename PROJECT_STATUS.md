# FluentAI — Project Status (Reconstructed Phase 23)

This document distinguishes code available in this workspace from items that require owner configuration or runtime testing. The missing historical Phase 3–22 source modules were not found among the available attachments and ZIPs. The modules listed below are newly reconstructed implementations based on the earlier project roadmap; they are not byte-for-byte recovered originals.

## Existing baseline retained

- 18 application HTML pages and shared Bengali-first interface shell; the PWA now includes 192×192 and 512×512 install icons.
- Existing CSS, Firebase Web App configuration placeholder, Authentication module, offline IndexedDB foundation and service worker.
- Phase 1 scaffold ZIP and Phase 2 account-system ZIP retained separately as historical references. The Phase 1 ZIP contains placeholder files; it is not a complete implementation.

## Newly reconstructed browser modules

- `js/feature-utils.js`: common rendering, safe text helpers, local JSON persistence and request helpers.
- `js/firebase-app.js`: shared singleton Firebase Web App bootstrap to prevent duplicate initialization races.
- `js/cloud-sync.js`: Firestore sync for records associated with the currently signed-in Firebase UID, including paginated, UID-checked read-back of the full cloud learning history for that account. Guest records are never silently assigned to an account; queued items sync on sign-in, reconnect and new activity.
- `js/notifications.js`: permission request, test notification, foreground reminders and opt-in Firebase Installation ID registration for closed-app push reminders.
- `js/progress-tracker.js`: unique IndexedDB activity records, skill totals, session minutes, streak estimate and achievements.
- `js/reports.js`: Monday-to-Sunday weekly report, month report with calendar-week buckets, and comparisons with the previous periods.
- `js/study-plan.js`: seven-day local study plan with level, daily goal and focus-skill settings; seeds defaults from saved profile preferences.
- `js/courses.js`: eight sample courses, enrolment and lesson links.
- `js/lesson-player.js`: individual content for all 24 starter lessons, Bengali translation, browser speech controls and comprehension checks.
- `js/quiz.js`: 48 MCQs (16 general plus four for each of eight courses), filters, course-specific tests, answer review, explanations and saved results. These are starter questions, not a validated proficiency exam.
- `js/certificate.js`: local course-completion certificates with print / Save as PDF. They are practice certificates, not externally accredited awards.
- `js/practice-rooms.js`: ten Listening exercises with selectable speech, comprehension and optional dictation; eight Speaking prompts with speech recognition/manual transcript, sample playback, timing and learner self-ratings.
- `js/reading-grammar.js`: reading comprehension and grammar topic practice.
- `js/pronunciation-coach.js`: speech-to-text word-match estimate. It does not analyze actual pronunciation acoustics.
- `js/profile-settings.js`: locally stored learning preferences, display-name update, Firebase Storage avatar upload (5 MB image limit), and confirmed account deletion through the server API.
- `js/tutor.js`: curated offline Tutor and explicit-consent AI mode.
- `js/writing-coach.js`: local draft editor and consent-gated AI writing feedback.
- `js/vocabulary.js`: 50-entry starter vocabulary bank, rotating daily word, meaning quiz, saved/custom words, flashcards, known-word tracking and consent-gated AI helper.
- `js/live-conversation.js`: WebRTC Realtime voice UI, user-selected topic/style/corrections/voice/speed, explicit microphone consent, optional web-search function and transcript-based post-session report.
- `js/session-history.js`: Phase 23 session history, transcript/report review, individual and bulk delete. Transcripts and optional conversation memory are stored on the current browser only; the two storage consents are separate.

## Newly reconstructed server/API modules

- `api/tutor.js`: authenticated Responses API modes for Tutor, Writing Review, Vocabulary Help and Speaking Review.
- `api/realtime-token.js`: authenticated Realtime ephemeral client-secret minting with voice/speed allowlists, server-owned prompt templates, current `gpt-live-transcribe` input transcription and a five-session daily creation quota. The client enforces a 10-minute maximum session length.
- `api/live-search.js`: authenticated Responses API web search executor with citations.
- `api/delete-account.js`: recent-authenticated account deletion with recursive Firestore cleanup, user AI quota cleanup and Storage avatar cleanup when the bucket is configured.
- `lib/server-shared.js`: Firebase Admin initialization, ID-token verification, hashed safety identifier, Firestore quota transactions, server-only OpenAI helper and CORS/method guards.
- `firestore.rules`, `storage.rules`, `package.json`, `vercel.json`, `.env.example`: per-user Firestore/Storage security and deployment configuration templates.

## Phase 23 — Session History and Speaking Progress Dashboard

Implemented in the rebuilt workspace:
- Save session start/end time, duration, topic, style, voice, transcript and optional Speaking Report on the current browser, only when the session-history option is enabled.
- Open earlier sessions and review transcript and report.
- Delete a single session or clear all saved sessions.
- Progress dashboard summarizes speaking sessions, saved minutes and transcript-based Speaking Reports; the dashboard does not claim acoustic pronunciation scoring.
- Transcript retention and local memory are separate opt-in controls. Raw microphone audio is not saved by this app.

## Validation performed in this workspace

- `node --check` run for browser modules and server API modules.
- JSON parsing checked for package, Vercel and manifest configuration.
- HTML parsing and static project-reference checks are provided by `npm run check`.
- API method guards and CORS preflight can be smoke-tested locally without credentials.
- Local import paths are checked, and each browser JavaScript module must be listed in the offline Service Worker app shell.

## Not yet verified / owner setup required

- No live Firebase project, service-account credentials, OpenAI API key, Vercel deployment or actual cloud writes were available during reconstruction. The new avatar upload, cloud read-back and delete-account paths have static/API tests only; they have not been tested against a real Firebase project. If the user has a Firebase Storage avatar, account deletion is blocked until the server Storage bucket is configured, so it does not leave an orphaned avatar.
- No real browser UI test, Android microphone permission test, WebRTC live call, push-notification test, or device/offline transition test has been performed.
- Speech recognition and browser Text-to-Speech availability/quality depend on browser, device, network and language service.
- Live AI features require the server environment variables in `.env.example`. Usage may incur OpenAI charges and should be budget-limited before public release.
- Local session history, drafts, vocabulary and memory are browser-profile specific, are not encrypted by this app and do not automatically migrate to another device.
- Starter course/lesson/question/vocabulary content must be reviewed and expanded before public release.

## Next work

Run the browser app on HTTPS/localhost, verify Firebase Authentication, Firestore and Storage rules, test profile photo upload and account deletion with a test account, deploy and test API routes, then test each learning flow on the target Android device. Only after those tests should the project be treated as production-ready.

## Reconstructed roadmap coverage (Phase 1–23)

| Phase | Rebuilt scope | Current boundary |
|---|---|---|
| 1 | Bengali-first responsive app shell, navigation, shared styles and page routing | Browser layout still needs visual QA on target devices. |
| 2 | Firebase email/password and Google authentication, password reset and account UI | Requires the owner's Firebase Web App configuration and enabled providers. |
| 3 | UID-bound Firestore profile/preferences/study-plan sync, activity upload queue and paginated full cloud learning-record read-back | Guest records are not reassigned. Cloud sync requires owner Firebase configuration and must be live-tested. |
| 4 | Editable learner name, level, accent, explanation language, daily goal, Firebase Storage profile photo upload and confirmed account deletion API | Requires Firebase Storage setup/rules and fresh authentication for account deletion; owner-side live test is pending. |
| 5 | Notification permission, foreground reminder and opt-in Firebase Installation ID background push | Closed-app delivery requires the public VAPID key, Firebase Admin service account and a scheduler that runs every 10–15 minutes. |
| 6 | Six-skill progress, minutes, sessions, local-day streak, recent records and six achievements | Local-first progress is now restored from the signed-in account cloud collection during paginated sync. |
| 7 | Monday–Sunday weekly report, calendar-week monthly chart, prior-period comparisons and submitted-score averages | Reports use records currently available on this device. |
| 8 | Seven-day plan, two different skill sessions per day, 10–60 minute daily target and least-practiced-skill recommendation | Rule-based recommendation, not AI-generated. |
| 9 | Eight sample courses across six skills and three learner levels; enrolment and lesson completion | Starter curriculum only. |
| 10 | Twenty-four individual lesson texts, Bengali translations, browser TTS controls and comprehension checks | TTS is generated by the device; content needs curriculum review. |
| 11 | General quiz flow, filters, navigation, scoring, explanations and result review | Starter MCQ bank; not a validated proficiency exam. |
| 12 | Course completion certificate, local IndexedDB storage and A4 print/PDF | Practice completion certificate only; not externally accredited. |
| 13 | Thirty-two course-specific questions (four per course), in addition to sixteen general questions | Course MCQs do not independently certify language proficiency. |
| 14 | Ten Listening exercises and eight guided Speaking prompts, TTS, optional dictation, speech-to-text and learner self-ratings | Recognition quality varies by browser/device. Self-ratings are not objective speaking scores. |
| 15 | Guided phrase reading and ordered word-match feedback | Transcript word matching is not acoustic pronunciation evaluation. |
| 16 | Offline Bengali/English grammar Tutor and common error corrections | Curated rule-based assistant; arbitrary questions need the AI service. |
| 17 | Authenticated server-side AI Tutor route, Firebase Admin verification and usage quotas | Needs server credentials, OpenAI key and deployment. |
| 18 | Writing Studio, draft storage, word/character limits and consent-gated AI review | Drafts remain in the current browser profile. |
| 19 | Fifty-word starter bank, daily word, meaning quiz, custom/saved words, flashcards and AI helper | Not a complete dictionary; personal word bank is local. |
| 20 | Realtime WebRTC voice conversation, microphone consent, selectable style/level and ten-minute client limit | Needs HTTPS, Firebase, OpenAI Realtime access and live browser/device testing. |
| 21 | Separate Live Web Search consent and optional local conversation memory | Search and memory are opt-in; local memory is not encrypted. |
| 22 | Ten Realtime voices, four response-speed choices and separate transcript-based Speaking Report | Report cannot evaluate the original audio's accent, stress or pronunciation. |
| 23 | Local session history, transcript/report view, individual/bulk deletion and Speaking Progress Dashboard | Session transcript/history is local-only and opt-in; not synced or encrypted. |

### Privacy defaults

- Microphone permission/consent, transcript history, conversation memory, Live Web Search, AI Tutor, AI Writing Review, AI Vocabulary Help and post-session Speaking Report are separate user choices.
- Transcript history, memory, and Speaking Report consent controls are unchecked by default. Clearing memory also disables memory retention for the current call.
- The app itself does not save raw microphone audio. Active Realtime audio is sent to the configured provider to operate the call.
- Local drafts, vocabulary, session history and memory stay in the current browser profile unless the learner explicitly sends a selected item to an AI endpoint. They are not encrypted by this app.

### Latest automated checks

`npm run check` now runs:
- JavaScript syntax checks, local import checks, page-initializer checks, navigation-route checks, Service Worker app-shell checks and JSON/HTML validation.
- API smoke tests for CORS, OPTIONS, allowed HTTP methods, unauthenticated request rejection and reminder cron authorization across all five API routes.
- Learning logic tests for progress totals, missing-score handling, streaks, calendar-week monthly reporting, automatic study-plan selection, offline Tutor corrections, session-history save/delete/clear and safe HTML escaping.
- Roadmap content tests for eight courses, 48 quiz items, 24 lesson records, ten Listening exercises, eight Speaking prompts and the opt-in defaults for privacy-sensitive controls.
- Import tests for 23 browser feature modules.

A local static HTTP smoke check returned HTTP 200 for all 18 HTML pages and every referenced JavaScript, CSS and PWA asset. Chromium headless rendering was attempted but hung in this environment, so no browser UI pass is claimed. These checks do not replace a real browser or provider test.

## Latest completion update (December 10, 2026)

Additional code-level work completed:
- Firebase Web SDK updated to 13.4.0; Firebase Admin SDK updated to 14.6.0; Vercel CLI updated to 68.9.0; Node.js runtime requirement is 22+.
- FCM background reminders now use the current Firebase Installation ID (FID) registration API (`register` / `onRegistered`) rather than deprecated registration-token APIs. FIDs are stored per-account and sent with Admin SDK FID multicast.
- Added independent Firebase Messaging service worker, secure per-user `pushInstallations` rules, timezone-aware server reminder endpoint, CRON_SECRET authorization, duplicate-day suppression, invalid-installation cleanup, and opt-in profile controls.
- Sign-out unregisters the FID so a previously signed-in learner does not keep receiving another account's reminders.
- Profile image upload restricted to JPEG/PNG/WebP/AVIF; Storage Rules use the same whitelist.
- Automated tests now include reminder timezone, normalized grace-window, duplicate-day logic, cron authorization, FID security-rule wiring and Writing Studio draft-delete control checks.

The npm registry was unreachable from this build environment (DNS `EAI_AGAIN`), so dependencies and `package-lock.json` could not be generated here; run `npm install` after obtaining the source.

Remaining owner-side tasks: fill in the real Firebase Web App fields and public VAPID key; enable Cloud Messaging; install Node 22+ dependencies; set server-only Firebase/OpenAI/Storage/CRON secrets in Vercel; deploy Firebase rules and Vercel production; attach an every-10-to-15-minute scheduler (Vercel Hobby daily cron is not precise enough); test login, photo, account deletion, real FCM on Android/desktop, AI, Realtime voice and cloud restore with the actual project. A browser UI test and real device test have not passed/been run in this environment.
