const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');

// Phone sign-in: the Twilio calls, and the whole route flow with a fake database and a fake Twilio.
process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:9/probashi_test';
process.env.JWT_SECRET = 'otp-test-secret-that-is-long-enough-for-hs256';
process.env.GEMINI_API_KEY = '';
process.env.TWILIO_ACCOUNT_SID = `AC${'a'.repeat(32)}`;
process.env.TWILIO_AUTH_TOKEN = 'token';
process.env.TWILIO_VERIFY_SID = `VA${'b'.repeat(32)}`;

const otp = require('../services/otp');
const { pool } = require('../db/pool');

test('only Bangladeshi mobile numbers are accepted, in any common spelling', () => {
  for (const input of ['01712345678', '+8801712345678', '8801712345678', '008801712345678', '017-1234 5678', '1712345678']) {
    assert.equal(otp.normalizePhone(input), '+8801712345678', input);
  }
  for (const input of ['01212345678', '0171234567', '+15017122661', '+971501234567', 'abc', '', null, 1712345678]) {
    assert.equal(otp.normalizePhone(input), null, String(input));
  }
  assert.equal(otp.phoneEmail('+8801712345678'), '8801712345678@phone.invalid');
});

test('config needs all three Twilio values in their real shapes', () => {
  assert.equal(otp.config({}), null);
  assert.equal(otp.config({ TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't', TWILIO_VERIFY_SID: `VA${'b'.repeat(32)}` }), null);
  assert.equal(otp.config({ TWILIO_ACCOUNT_SID: `AC${'a'.repeat(32)}`, TWILIO_AUTH_TOKEN: '', TWILIO_VERIFY_SID: `VA${'b'.repeat(32)}` }), null);
  assert.ok(otp.config(process.env));
});

test('send and check call Twilio Verify with basic auth and a form body', async () => {
  const cfg = otp.config(process.env);
  const calls = [];
  const fake = status => async (url, options) => {
    calls.push({ url, options });
    return { ok: status < 300, status, json: async () => ({ status: status === 200 ? 'approved' : 'pending' }) };
  };
  await otp.send('+8801712345678', cfg, fake(201));
  assert.equal(calls[0].url, `https://verify.twilio.com/v2/Services/${cfg.serviceSid}/Verifications`);
  assert.equal(calls[0].options.headers.Authorization, `Basic ${Buffer.from(`${cfg.accountSid}:token`).toString('base64')}`);
  assert.equal(calls[0].options.body, 'To=%2B8801712345678&Channel=sms');
  assert.equal(await otp.check('+8801712345678', '123456', cfg, fake(200)), true);
  assert.match(calls[1].url, /\/VerificationCheck$/);
  assert.equal(calls[1].options.body, 'To=%2B8801712345678&Code=123456');
  assert.equal(await otp.check('+8801712345678', '000000', cfg, async () => ({ ok: true, status: 200, json: async () => ({ status: 'pending' }) })), false);
  assert.equal(await otp.check('+8801712345678', '123456', cfg, fake(404)), false, 'expired or used up');
  await assert.rejects(otp.send('+8801712345678', cfg, fake(400)), { code: 'OTP_UNAVAILABLE', status: 400 });
  await assert.rejects(otp.check('+8801712345678', '1', cfg, async () => { throw new Error('network'); }), { code: 'OTP_UNAVAILABLE' });
});

test('textbee is chosen when its key is set, and a device id must look like one', () => {
  assert.deepEqual(otp.config({ TEXTBEE_API_KEY: ' key ' }), { provider: 'textbee', apiKey: 'key', deviceId: null });
  assert.equal(otp.config({ ...process.env, TEXTBEE_API_KEY: 'key' }).provider, 'textbee', 'textbee wins over Twilio');
  assert.equal(otp.config({ TEXTBEE_API_KEY: 'key', TEXTBEE_DEVICE_ID: '../x' }), null);
  assert.equal(otp.config({ TEXTBEE_API_KEY: 'key', TEXTBEE_DEVICE_ID: '66b1f2c3a4d5' }).deviceId, '66b1f2c3a4d5');
});

test('with textbee the server makes a 6-digit code, sends it once, and accepts it once, for 10 minutes and 5 tries', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const cfg = otp.config({ TEXTBEE_API_KEY: 'secret', TEXTBEE_DEVICE_ID: 'phone1' });
  const sent = [];
  const fake = async (url, options) => {
    sent.push({ url, options, body: JSON.parse(options.body) });
    return { ok: true, status: 200 };
  };
  const codeOf = request => request.body.message.match(/\d{6}/)[0];

  await otp.send('+8801712345678', cfg, fake);
  assert.equal(sent[0].url, 'https://api.textbee.dev/api/v1/gateway/send-sms');
  assert.equal(sent[0].options.headers['x-api-key'], 'secret');
  assert.deepEqual(sent[0].body.recipients, ['+8801712345678']);
  assert.equal(sent[0].body.deviceId, 'phone1');
  const code = codeOf(sent[0]);
  assert.equal(await otp.check('+8801712345678', code === '000000' ? '111111' : '000000', cfg), false);
  assert.equal(await otp.check('+8801799999999', code, cfg), false, 'only for the number it was sent to');
  assert.equal(await otp.check('+8801712345678', code, cfg), true);
  assert.equal(await otp.check('+8801712345678', code, cfg), false, 'used once');

  await otp.send('+8801712345678', cfg, fake);
  const second = codeOf(sent[1]);
  t.mock.timers.tick(10 * 60 * 1000);
  assert.equal(await otp.check('+8801712345678', second, cfg), false, 'expired');

  await otp.send('+8801712345678', cfg, fake);
  const third = codeOf(sent[2]);
  const wrong = third === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i += 1) assert.equal(await otp.check('+8801712345678', wrong, cfg), false);
  assert.equal(await otp.check('+8801712345678', third, cfg), false, 'locked after 5 wrong tries');

  await assert.rejects(otp.send('+8801712345678', cfg, async () => ({ ok: false, status: 429 })), { code: 'OTP_UNAVAILABLE', status: 429 });
});

// The fake database knows one worker and one administrator by phone, and records what is inserted.
const known = {
  '+8801811111111': { id: 7, name: 'Phone Worker', email: '8801811111111@phone.invalid', role: 'worker', session_version: 0 },
  '+8801911111111': { id: 8, name: 'Staff', email: 'staff@example.test', role: 'admin', session_version: 0 },
};
const inserted = [];
pool.query = async (sql, params = []) => {
  const text = typeof sql === 'string' ? sql : sql.text;
  if (/FROM probashi_shield\.users WHERE phone = \$1/.test(text)) return { rows: known[params[0]] ? [known[params[0]]] : [] };
  if (/INSERT INTO probashi_shield\.users \(name, email, password_hash, role, phone\)/.test(text)) {
    inserted.push(params);
    return { rows: [{ id: 9, name: params[0], email: params[1], role: 'worker', session_version: 0 }] };
  }
  return { rows: [] };
};

// Twilio answers "approved" only for code 123456, and records every number it was asked to text.
const texted = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (!String(url).startsWith('https://verify.twilio.com/')) return realFetch(url, options);
  const form = new URLSearchParams(options.body);
  if (String(url).endsWith('/Verifications')) {
    texted.push(form.get('To'));
    return { ok: true, status: 201, json: async () => ({ status: 'pending' }) };
  }
  return { ok: true, status: 200, json: async () => ({ status: form.get('Code') === '123456' ? 'approved' : 'pending' }) };
};

const app = require('../index');
let server;
let base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => server.close(resolve)));

const post = async (path, body) => {
  const response = await realFetch(`${base}/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: response.status, json: await response.json().catch(() => null) };
};

test('a new number gets a code, proves it, picks a name and is signed in as a worker', async () => {
  assert.deepEqual(await (await realFetch(`${base}/api/auth/phone`)).json(), { enabled: true });
  assert.equal((await post('/phone/start', { phone: '+15017122661' })).status, 400, 'foreign numbers are refused');
  assert.equal((await post('/phone/start', { phone: '017 1234 5678' })).status, 202);
  assert.deepEqual(texted, ['+8801712345678']);

  assert.equal((await post('/phone/verify', { phone: '01712345678', code: '999999' })).status, 401);
  const verified = await post('/phone/verify', { phone: '01712345678', code: '123456' });
  assert.equal(verified.status, 200);
  assert.equal(verified.json.needsName, true);
  assert.equal(verified.json.token, undefined, 'no session before a name');

  assert.equal((await post('/phone/register', { ticket: 'forged', name: 'Rina' })).status, 400);
  const created = await post('/phone/register', { ticket: verified.json.ticket, name: ' Rina ' });
  assert.equal(created.status, 201);
  assert.equal(created.json.user.role, 'worker');
  assert.ok(created.json.token);
  assert.deepEqual([inserted[0][0], inserted[0][1], inserted[0][3]], ['Rina', '8801712345678@phone.invalid', '+8801712345678']);

  // The signup ticket is not a session token.
  const me = await realFetch(`${base}/api/auth/me`, { headers: { authorization: `Bearer ${verified.json.ticket}` } });
  assert.equal(me.status, 401);
});

test('a known number signs straight in; a staff account must use email', async () => {
  const worker = await post('/phone/verify', { phone: '01811111111', code: '123456' });
  assert.equal(worker.status, 200);
  assert.equal(worker.json.user.id, 7);
  assert.ok(worker.json.token);
  const staff = await post('/phone/verify', { phone: '01911111111', code: '123456' });
  assert.equal(staff.status, 403);
  assert.equal(staff.json.token, undefined);
});

test('codes are limited per number, and the reserved email domain cannot be registered by email', async () => {
  const statuses = [];
  for (let i = 0; i < 4; i += 1) statuses.push((await post('/phone/start', { phone: '01555555555' })).status);
  assert.deepEqual(statuses, [202, 202, 202, 429]);
  const taken = await post('/register', { name: 'X', email: '8801555555555@phone.invalid', password: 'long-enough-password' });
  assert.equal(taken.status, 400);
});
