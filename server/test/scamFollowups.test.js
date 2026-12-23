const assert = require('node:assert/strict');
const { test } = require('node:test');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'scam-follow-up-test-secret-that-is-long-enough';
const { readFollowUp, signFollowUp } = require('../services/scamFollowups');

test('a follow-up note is read back only by the worker it was made for, with the fee the message asked for', () => {
  const note = readFollowUp(signFollowUp(7, 450000.4), 7);
  assert.equal(note.feeBdt, 450000);
  assert.match(note.checkId, /^[0-9a-f-]{36}$/);
  assert.notEqual(readFollowUp(signFollowUp(7, null), 7).checkId, note.checkId, 'every check gets its own id');
  assert.equal(readFollowUp(signFollowUp(7, null), 7).feeBdt, null);
  assert.equal(readFollowUp(signFollowUp(7, -5), 7).feeBdt, null);
  assert.equal(readFollowUp(signFollowUp(7, 1e12), 7).feeBdt, null);
  assert.equal(readFollowUp(signFollowUp(7, 5000), 8), null, 'another worker cannot use it');
  for (const bad of [undefined, 42, '', 'x'.repeat(2000), signFollowUp(7, 5000).slice(0, -2)]) assert.equal(readFollowUp(bad, 7), null);
});

test('a follow-up note is no sign-in token, and a sign-in token is no follow-up note', () => {
  const note = signFollowUp(7, 5000);
  assert.throws(() => jwt.verify(note, process.env.JWT_SECRET, { algorithms: ['HS256'] }));
  const session = jwt.sign({ sub: '7', fee: 5000, aud: 'scam-followup', jti: '11111111-1111-4111-8111-111111111111' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  assert.equal(readFollowUp(session, 7), null);
});

test('a follow-up note expires within the hour', t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const note = signFollowUp(7, 5000);
  t.mock.timers.tick(61 * 60_000);
  assert.equal(readFollowUp(note, 7), null);
});
