import assert from 'node:assert/strict';
import { summarizeActivities } from '../js/progress-tracker.js';
import { escapeHTML } from '../js/feature-utils.js';
import { buildMonthlyBuckets } from '../js/reports.js';
import { makePlan, recommendSkill } from '../js/study-plan.js';
import { offlineAnswer } from '../js/tutor.js';
import { isOwnedCloudRecord } from '../js/cloud-sync.js';
import { quotaDocumentKey } from '../lib/server-shared.js';
import { saveConversationSession, getConversationSessions, deleteConversationSession, clearConversationSessions } from '../js/session-history.js';

const now = new Date();
const todayAtNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).toISOString();
const summary = summarizeActivities([
  { id: 'practice-1', skill: 'Speaking', minutes: 12, score: null, createdAt: todayAtNoon, activityType: 'speaking-practice' },
  { id: 'report-1', skill: 'Speaking', minutes: 0, score: null, createdAt: todayAtNoon, activityType: 'speaking-review' },
  { id: 'enrol-1', skill: 'Grammar', minutes: 0, score: null, createdAt: todayAtNoon, activityType: 'course-enrolment' }
]);
assert.equal(summary.sessions, 1, 'zero-minute admin events should not inflate practice sessions');
assert.equal(summary.minutes, 12, 'practice minutes should be summed');
assert.equal(summary.averageScore, null, 'missing scores must not be treated as zero');
assert.equal(summary.streak, 1, 'today practice should start a one-day streak');
assert.equal(summary.perSkill.Speaking.sessions, 1, 'skill session count should include actual practice only');

const withScore = summarizeActivities([
  { id: 'quiz-1', skill: 'Grammar', minutes: 0, score: 80, createdAt: todayAtNoon, activityType: 'quiz-result' }
]);
assert.equal(withScore.sessions, 1, 'a scored assessment is a practice record');
assert.equal(withScore.averageScore, 80, 'scored assessments should be averaged correctly');
assert.equal(escapeHTML('<script>"x" & y</script>'), '&lt;script&gt;&quot;x&quot; &amp; y&lt;/script&gt;');
assert.equal(isOwnedCloudRecord({ ownerUid: 'user-a', id: 'a' }, 'user-a'), true, 'cloud restore must accept the signed-in owner record');
assert.equal(isOwnedCloudRecord({ ownerUid: 'user-b', id: 'b' }, 'user-a'), false, 'cloud restore must never import another user record');
assert.equal(isOwnedCloudRecord({ id: 'guest-record' }, 'user-a'), false, 'cloud restore must reject records without owner UID');
assert.match(quotaDocumentKey('tutor', 'user-a'), /^[a-f0-9]{64}$/, 'quota document identifiers must be non-reversible SHA-256 keys');
assert.notEqual(quotaDocumentKey('tutor', 'user-a'), quotaDocumentKey('tutor', 'user-b'), 'AI quota keys must be isolated by user');

const month = new Date(2026, 11, 10);
const buckets = buildMonthlyBuckets([
  { skill: 'Speaking', minutes: 15, score: null, createdAt: new Date(2026, 11, 1, 12).toISOString() },
  { skill: 'Listening', minutes: 20, score: null, createdAt: new Date(2026, 11, 7, 12).toISOString() },
  { skill: 'Reading', minutes: 5, score: null, createdAt: new Date(2026, 10, 30, 12).toISOString() }
], month);
assert.equal(buckets[0].minutes, 15, 'the first monthly calendar-week bucket should exclude the previous month');
assert.equal(buckets[1].minutes, 20, 'a Monday-starting next week should create a separate monthly bucket');
assert.equal(buckets.every(bucket => bucket.start >= '2026-12-01' && bucket.end <= '2027-01-01'), true, 'monthly buckets should be clipped to calendar-month boundaries');

assert.equal(recommendSkill([{ skill: 'Speaking', minutes: 30 }, { skill: 'Writing', minutes: 10 }]), 'Listening', 'automatic study plan should recommend the least-practiced skill');
assert.equal(recommendSkill([]), 'Speaking', 'automatic plan should default to Speaking when there is no learning history');
const weeklyPlan = makePlan('Beginner', 30, 'Auto', 'Grammar');
assert.equal(weeklyPlan.length, 7, 'study plan should cover seven days');
assert.equal(weeklyPlan.every(day => day.items.length === 2 && day.items[0].skill !== day.items[1].skill && day.items.every(item => item.minutes === 15)), true, 'each day should have two different skill sessions with half the daily goal each');

assert.match(offlineAnswer('I am agree with you'), /I agree/, 'offline Tutor should correct a common agree/verb mistake');
assert.match(offlineAnswer('She go to school'), /She goes/, 'offline Tutor should correct third-person singular verbs');
assert.match(offlineAnswer('I have 25 years old'), /I am 25 years old/, 'offline Tutor should correct age expressions');

const storage = new Map();
globalThis.localStorage = { getItem: key => storage.has(key) ? storage.get(key) : null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) };
clearConversationSessions();
const firstSession = saveConversationSession({ id: 'test-session-1', topic: 'Travel', durationSeconds: 90, transcript: 'Learner: Hello' });
assert.equal(getConversationSessions()[0].id, firstSession.id, 'session history should save and read an individual session');
for (let index = 0; index < 55; index++) saveConversationSession({ id: `test-session-${index + 2}`, topic: `Topic ${index}`, transcript: 'sample' });
assert.equal(getConversationSessions().length, 50, 'session history should retain at most 50 sessions');
deleteConversationSession('test-session-56');
assert.equal(getConversationSessions().some(row => row.id === 'test-session-56'), false, 'a selected session should be deletable');
clearConversationSessions();
assert.equal(getConversationSessions().length, 0, 'all session history should be clearable');

console.log('FluentAI learning logic tests passed: progress, nullable scores, streaks, monthly buckets, auto study plans, offline Tutor corrections, session history and HTML escaping, cloud account ownership and quota-key checks.');
