import crypto from 'node:crypto';
import { getAdmin } from '../lib/server-shared.js';

function authorized(req) {
  const expected = process.env.CRON_SECRET || '';
  const header = req.headers.authorization || '';
  const supplied = header.match(/^Bearer\s+(.+)$/i)?.[1] || '';
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function getLocalClock(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}

export function normalizeGraceMinutes(value) {
  const parsed = Number(value);
  return Math.min(60, Math.max(10, Number.isFinite(parsed) && parsed > 0 ? parsed : 20));
}

export function isReminderDue(now, preference, graceMinutes = 20) {
  if (!preference?.dailyReminderEnabled || !/^\d{2}:\d{2}$/.test(preference.time || '')) return null;
  const [hour, minute] = preference.time.split(':').map(Number);
  if (hour > 23 || minute > 59) return null;
  let clock;
  try { clock = getLocalClock(now, preference.timeZone || 'Asia/Dhaka'); }
  catch { return null; }
  const lateness = clock.minutes - (hour * 60 + minute);
  if (lateness < 0 || lateness > graceMinutes) return null;
  if (preference.lastSentDate === clock.date) return null;
  return clock.date;
}

async function claimReminder(db, userRef, date, now, graceMinutes) {
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(userRef);
    if (!snapshot.exists) return false;
    const preferences = snapshot.data().notificationPreferences || {};
    if (preferences.lastSentDate === date || isReminderDue(now, preferences, graceMinutes) !== date) return false;
    const lastAttempt = Date.parse(preferences.lastAttemptAt || '');
    if (Number.isFinite(lastAttempt) && now.getTime() - lastAttempt < 10 * 60 * 1000) return false;
    transaction.update(userRef, { 'notificationPreferences.lastAttemptAt': now.toISOString() });
    return true;
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 16) return res.status(503).json({ error: 'Reminder scheduler requires a CRON_SECRET of at least 16 characters.' });
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized.' });

  try {
    const { db, messaging } = await getAdmin();
    const now = new Date();
    const graceMinutes = normalizeGraceMinutes(process.env.REMINDER_GRACE_MINUTES);
    const users = await db.collection('users')
      .where('notificationPreferences.dailyReminderEnabled', '==', true)
      .get();
    let due = 0;
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const userSnapshot of users.docs) {
      const userRef = userSnapshot.ref;
      const preferences = userSnapshot.data().notificationPreferences || {};
      const date = isReminderDue(now, preferences, graceMinutes);
      if (!date) { skipped += 1; continue; }
      const installationSnapshot = await userRef.collection('pushInstallations').get();
      const installations = installationSnapshot.docs
        .map(document => ({ ref: document.ref, fid: document.data().fid }))
        .filter(item => typeof item.fid === 'string' && item.fid.length > 10);
      if (!installations.length) { skipped += 1; continue; }
      due += 1;
      const claimed = await claimReminder(db, userRef, date, now, graceMinutes);
      if (!claimed) { skipped += 1; continue; }

      let successCount = 0;
      try {
        for (let index = 0; index < installations.length; index += 500) {
          const batch = installations.slice(index, index + 500);
          const result = await messaging.sendEachForMulticast({
            fids: batch.map(item => item.fid),
            data: {
              title: 'FluentAI — আজকের অনুশীলন',
              body: 'আজকের ইংরেজি শেখার লক্ষ্য পূরণ করতে ১০ মিনিট অনুশীলন করুন।',
              url: '/study-plan.html',
              tag: `fluentai-daily-${date}`
            },
            webpush: { headers: { Urgency: 'high', TTL: '86400' } }
          });
          successCount += result.successCount;
          const invalid = [];
          result.responses.forEach((response, offset) => {
            const code = response.error?.code || '';
            if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(code)) invalid.push(batch[offset].ref);
          });
          if (invalid.length) await Promise.all(invalid.map(ref => ref.delete().catch(() => {})));
        }
        if (successCount > 0) {
          await userRef.update({
            'notificationPreferences.lastSentDate': date,
            'notificationPreferences.lastSentAt': now.toISOString(),
            'notificationPreferences.lastAttemptAt': null
          });
          sent += 1;
        } else {
          await userRef.update({ 'notificationPreferences.lastAttemptAt': null });
          failed += 1;
        }
      } catch (error) {
        await userRef.update({ 'notificationPreferences.lastAttemptAt': null }).catch(() => {});
        failed += 1;
        console.error('FluentAI push send failed for one account:', error?.code || 'unknown');
      }
    }

    return res.status(200).json({ ok: true, checked: users.size, due, sent, skipped, failed });
  } catch (error) {
    console.error('FluentAI reminder scheduler failed:', error?.message || 'unknown error');
    return res.status(500).json({ error: 'Reminder scheduler failed.' });
  }
}
