import assert from 'node:assert/strict';
import { getLocalClock, isReminderDue, normalizeGraceMinutes } from '../api/send-reminders.js';

const sample = new Date('2026-12-10T14:05:00.000Z'); // 20:05 in Asia/Dhaka
assert.deepEqual(getLocalClock(sample, 'Asia/Dhaka'), { date: '2026-12-10', minutes: 20 * 60 + 5 });
assert.equal(isReminderDue(sample, { dailyReminderEnabled: true, time: '20:00', timeZone: 'Asia/Dhaka' }), '2026-12-10');
assert.equal(isReminderDue(sample, { dailyReminderEnabled: true, time: '20:06', timeZone: 'Asia/Dhaka' }), null);
assert.equal(isReminderDue(sample, { dailyReminderEnabled: true, time: '20:00', timeZone: 'Asia/Dhaka', lastSentDate: '2026-12-10' }), null);
assert.equal(isReminderDue(sample, { dailyReminderEnabled: false, time: '20:00', timeZone: 'Asia/Dhaka' }), null);
assert.equal(isReminderDue(sample, { dailyReminderEnabled: true, time: '25:99', timeZone: 'Asia/Dhaka' }), null);
assert.equal(isReminderDue(sample, { dailyReminderEnabled: true, time: '20:00', timeZone: 'Not/AZone' }), null);
assert.equal(normalizeGraceMinutes(undefined), 20);
assert.equal(normalizeGraceMinutes('5'), 10);
assert.equal(normalizeGraceMinutes('120'), 60);
assert.equal(normalizeGraceMinutes('-1'), 20);
console.log('FluentAI reminder scheduler tests passed: timezone conversion, due-window, invalid preference and duplicate-day protection.');
