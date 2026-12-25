// Sign-in by phone number and a one-time SMS code, through Twilio Verify. Twilio makes, sends, expires (10 minutes)
// and checks the code, so no code is ever stored here. Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and
// TWILIO_VERIFY_SID (Render → Environment). Without them the phone option is not offered and email sign-in is unchanged.

// shortcut: Bangladeshi mobile numbers only, which also keeps SMS to costly foreign routes out; widen when workers
// abroad need their local SIM.
function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/[\s\-().]/g, '').replace(/^\+/, '').replace(/^00/, '');
  const local = digits.startsWith('880') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
  return /^1[3-9]\d{8}$/.test(local) ? `+880${local}` : null;
}

function config(env = process.env) {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const serviceSid = env.TWILIO_VERIFY_SID?.trim();
  if (!/^AC[0-9a-f]{32}$/i.test(accountSid ?? '') || !authToken || !/^VA[0-9a-f]{32}$/i.test(serviceSid ?? '')) return null;
  return { accountSid, authToken, serviceSid };
}

async function call(cfg, resource, form, fetchImpl) {
  const response = await fetchImpl(`https://verify.twilio.com/v2/Services/${cfg.serviceSid}/${resource}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  return response;
}

const unavailable = status => Object.assign(new Error('SMS verification failed'), { code: 'OTP_UNAVAILABLE', status });

// Sends a code by SMS. Throws OTP_UNAVAILABLE when Twilio refuses (for example a trial account and an unverified number).
async function send(phone, cfg, fetchImpl = fetch) {
  const response = await call(cfg, 'Verifications', { To: phone, Channel: 'sms' }, fetchImpl);
  if (!response?.ok) throw unavailable(response?.status ?? null);
}

// True only when Twilio approves the code. A wrong code is false; an expired or used-up one (Twilio answers 404) too.
async function check(phone, code, cfg, fetchImpl = fetch) {
  const response = await call(cfg, 'VerificationCheck', { To: phone, Code: code }, fetchImpl);
  if (response?.status === 404) return false;
  if (!response?.ok) throw unavailable(response?.status ?? null);
  const body = await response.json().catch(() => ({}));
  return body.status === 'approved';
}

// Phone accounts need an email for the existing session checks; this one is reserved and can never receive mail.
const phoneEmail = phone => `${phone.slice(1)}@phone.invalid`;

module.exports = { check, config, normalizePhone, phoneEmail, send };
