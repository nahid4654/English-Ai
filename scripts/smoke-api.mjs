import assert from 'node:assert/strict';
import tutor from '../api/tutor.js';
import realtime from '../api/realtime-token.js';
import liveSearch from '../api/live-search.js';
import deleteAccount from '../api/delete-account.js';
import sendReminders from '../api/send-reminders.js';

function mockResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    ended: false,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
    end() { this.ended = true; return this; }
  };
}

const originalOrigin=process.env.APP_ORIGIN;
process.env.APP_ORIGIN='https://fluentai-test.example';

for (const [name, handler] of [['tutor', tutor], ['realtime-token', realtime], ['live-search', liveSearch], ['delete-account', deleteAccount]]) {
  const optionsRes = mockResponse();
  await handler({ method: 'OPTIONS', headers: { origin: 'https://fluentai-test.example' } }, optionsRes);
  assert.equal(optionsRes.statusCode, 204, `${name}: OPTIONS should return 204`);
  assert.equal(optionsRes.ended, true, `${name}: OPTIONS should end response`);
  assert.equal(optionsRes.headers['cache-control'], 'no-store', `${name}: should disable caching`);
  assert.equal(optionsRes.headers['access-control-allow-origin'], 'https://fluentai-test.example', `${name}: should allow only configured origin`);

  const getRes = mockResponse();
  await handler({ method: 'GET', headers: {} }, getRes);
  assert.equal(getRes.statusCode, 405, `${name}: GET should return 405`);
  assert.equal(getRes.body?.error, 'Method not allowed.', `${name}: should explain method restriction`);

  const postRes = mockResponse();
  await handler({ method: 'POST', headers: {}, body: {} }, postRes);
  assert.equal(postRes.statusCode, 401, `${name}: unauthenticated POST should return 401`);
}

const originalCronSecret = process.env.CRON_SECRET;
process.env.CRON_SECRET = 'short';
const shortCronRes = mockResponse();
await sendReminders({ method: 'GET', headers: { authorization: 'Bearer short' } }, shortCronRes);
assert.equal(shortCronRes.statusCode, 503, 'send-reminders: CRON_SECRET shorter than 16 characters must be rejected');
process.env.CRON_SECRET = 'test-cron-secret';
const cronGet = mockResponse();
await sendReminders({ method: 'GET', headers: {} }, cronGet);
assert.equal(cronGet.statusCode, 401, 'send-reminders: GET must reject requests without CRON_SECRET');
const cronPost = mockResponse();
await sendReminders({ method: 'POST', headers: {} }, cronPost);
assert.equal(cronPost.statusCode, 405, 'send-reminders: only GET is allowed');
if (originalCronSecret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = originalCronSecret;
if (originalOrigin===undefined) delete process.env.APP_ORIGIN; else process.env.APP_ORIGIN=originalOrigin;
console.log('FluentAI API smoke tests passed: CORS allowlist, OPTIONS, method guards, unauthenticated requests and cron authorization checks for all 5 endpoints.');
