const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

// After a high-risk check a worker may ask to be asked, a few days later, whether they paid (issue #34). The check
// itself is not stored, so the result hands back a short-lived signed note of it: who checked, the fee the message
// asked for, and a one-time id. It is signed with a key derived from JWT_SECRET, never JWT_SECRET itself, so it
// can never pass as a sign-in token.
const followUpDays = 3;
const audience = 'scam-followup';
const maxFee = 100_000_000;

const key = () => crypto.createHmac('sha256', process.env.JWT_SECRET).update('shottikina scam follow-up').digest();

function signFollowUp(userId, fee) {
  const feeBdt = Number.isFinite(fee) && fee > 0 && fee <= maxFee ? Math.round(fee) : null;
  return jwt.sign({ sub: String(userId), fee: feeBdt }, key(), { algorithm: 'HS256', audience, expiresIn: '1h', jwtid: crypto.randomUUID() });
}

// The note's fee and check id, or null when it is not a valid, unexpired note for this user.
function readFollowUp(token, userId) {
  if (typeof token !== 'string' || token.length > 1000) return null;
  try {
    const claims = jwt.verify(token, key(), { algorithms: ['HS256'], audience, subject: String(userId) });
    return { checkId: claims.jti, feeBdt: claims.fee ?? null };
  } catch {
    return null;
  }
}

module.exports = { followUpDays, readFollowUp, signFollowUp };
