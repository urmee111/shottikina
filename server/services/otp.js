const { randomInt, timingSafeEqual } = require('node:crypto');

// Sign-in by phone number and a one-time SMS code. Two ways to send it (Render → Environment):
// - textbee (TEXTBEE_API_KEY, optional TEXTBEE_DEVICE_ID): an Android phone sends the SMS from its own SIM. This
//   server makes the code and keeps it only in memory, for 10 minutes and 5 tries; never in the database or logs.
// - Twilio Verify (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID): Twilio makes, sends and checks the code.
// textbee is used when both are set. With neither, the phone option is not offered and email sign-in is unchanged.

// shortcut: Bangladeshi mobile numbers only, which also keeps SMS to costly foreign routes out; widen when workers
// abroad need their local SIM.
function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/[\s\-().]/g, '').replace(/^\+/, '').replace(/^00/, '');
  const local = digits.startsWith('880') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
  return /^1[3-9]\d{8}$/.test(local) ? `+880${local}` : null;
}

function config(env = process.env) {
  const apiKey = env.TEXTBEE_API_KEY?.trim();
  if (apiKey) {
    const deviceId = env.TEXTBEE_DEVICE_ID?.trim() || null;
    if (deviceId && !/^[A-Za-z0-9_-]{1,64}$/.test(deviceId)) return null;
    return { provider: 'textbee', apiKey, deviceId };
  }
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const serviceSid = env.TWILIO_VERIFY_SID?.trim();
  if (!/^AC[0-9a-f]{32}$/i.test(accountSid ?? '') || !authToken || !/^VA[0-9a-f]{32}$/i.test(serviceSid ?? '')) return null;
  return { provider: 'twilio', accountSid, authToken, serviceSid };
}

const unavailable = status => Object.assign(new Error('SMS verification failed'), { code: 'OTP_UNAVAILABLE', status });

// --- Codes made here (textbee) ---
// shortcut: in memory, so a restart or a second server instance forgets pending codes (the person asks again);
// move to the database if the API ever runs on more than one instance.
const codeLifetimeMs = 10 * 60 * 1000;
const maxTries = 5;
const pending = new Map();

function remember(phone, code, now = Date.now()) {
  pending.delete(phone);
  while (pending.size >= 10_000) pending.delete(pending.keys().next().value);
  pending.set(phone, { code, expires: now + codeLifetimeMs, tries: 0 });
}

function matches(phone, code, now = Date.now()) {
  const entry = pending.get(phone);
  if (!entry || entry.expires <= now) {
    pending.delete(phone);
    return false;
  }
  entry.tries += 1;
  const ok = code.length === entry.code.length && timingSafeEqual(Buffer.from(code), Buffer.from(entry.code));
  if (ok || entry.tries >= maxTries) pending.delete(phone);
  return ok;
}

const message = code => `সত্যি কিনা কোড: ${code}। ১০ মিনিটের মধ্যে লিখুন। এই কোড কাউকে বলবেন না। ShottiKina code: ${code}`;

async function sendTextbee(phone, cfg, fetchImpl) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const response = await fetchImpl('https://api.textbee.dev/api/v1/gateway/send-sms', {
    method: 'POST',
    headers: { 'x-api-key': cfg.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipients: [phone], message: message(code), ...(cfg.deviceId && { deviceId: cfg.deviceId }) }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!response?.ok) throw unavailable(response?.status ?? null);
  // Kept only once textbee has queued the SMS, so a failed send leaves no code to guess.
  remember(phone, code);
}

// --- Twilio Verify ---
async function twilio(cfg, resource, form, fetchImpl) {
  return fetchImpl(`https://verify.twilio.com/v2/Services/${cfg.serviceSid}/${resource}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
}

// Sends a code by SMS. Throws OTP_UNAVAILABLE when the service refuses or cannot be reached.
async function send(phone, cfg, fetchImpl = fetch) {
  if (cfg.provider === 'textbee') return sendTextbee(phone, cfg, fetchImpl);
  const response = await twilio(cfg, 'Verifications', { To: phone, Channel: 'sms' }, fetchImpl);
  if (!response?.ok) throw unavailable(response?.status ?? null);
  return undefined;
}

// True only for the right, unexpired code. A wrong code is false; so is an expired or used-up one.
async function check(phone, code, cfg, fetchImpl = fetch) {
  if (cfg.provider === 'textbee') return matches(phone, code);
  const response = await twilio(cfg, 'VerificationCheck', { To: phone, Code: code }, fetchImpl);
  if (response?.status === 404) return false;
  if (!response?.ok) throw unavailable(response?.status ?? null);
  const body = await response.json().catch(() => ({}));
  return body.status === 'approved';
}

// Phone accounts need an email for the existing session checks; this one is reserved and can never receive mail.
const phoneEmail = phone => `${phone.slice(1)}@phone.invalid`;

module.exports = { check, config, normalizePhone, phoneEmail, send };
