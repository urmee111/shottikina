const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET ||= 'test-secret';
const { contactsIn, hashContact, reportedContacts } = require('../services/reportedContacts');

test('one number however it is written, plus WhatsApp, Telegram and web links; official sites are left out', () => {
  const found = contactsIn('Call +880 1712-345678 or ০১৭১২৩৪৫৬৭৮, bKash 01812345678. https://wa.me/8801712345678 '
    + 'or t.me/JobAgentBD, apply at www.easy-visa-bd.com/form. Check https://www.bmet.gov.bd first.');
  assert.deepEqual(found.map(({ kind, value }) => `${kind}:${value}`).sort(), [
    'link:easy-visa-bd.com', 'link:t.me/jobagentbd', 'phone:01712345678', 'phone:01812345678',
  ]);
  const phone = found.find(({ value }) => value === '01712345678');
  assert.equal(phone.hint, '01•••••••78');
  assert.ok(!found.some(({ hint }) => /\d{5}/.test(hint)), 'no hint carries the number');
});

test('long ID numbers and messages without contacts give nothing', () => {
  assert.deepEqual(contactsIn('NID 19901712345678901, fee 450000 taka'), []);
  assert.deepEqual(contactsIn('Malaysia job, salary 1500 ringgit'), []);
});

test('the hash is keyed and stable, and the warning lookup sends only hashes', async () => {
  const [contact] = contactsIn('01712345678');
  assert.match(hashContact(contact), /^[0-9a-f]{64}$/);
  assert.equal(hashContact(contact), hashContact({ ...contact }));
  assert.notEqual(hashContact(contact), require('node:crypto').createHash('sha256').update('phone:01712345678').digest('hex'));
  const seen = [];
  const db = { async query(sql, params) { seen.push(params); return { rows: [{ contact_hash: hashContact(contact), reporters: 3 }] }; } };
  assert.deepEqual(await reportedContacts(db, 'Pay to 01712345678 now'), [{ kind: 'phone', hint: '01•••••••78', reporters: 3 }]);
  assert.ok(!JSON.stringify(seen).includes('01712345678'));
  assert.deepEqual(await reportedContacts(db, 'no contacts here'), []);
});

test('before the migration the scam check still answers, with no warnings', async () => {
  const missing = { async query() { throw Object.assign(new Error('relation does not exist'), { code: '42P01' }); } };
  assert.deepEqual(await reportedContacts(missing, 'Pay to 01712345678 now'), []);
  const broken = { async query() { throw new Error('connection lost'); } };
  await assert.rejects(reportedContacts(broken, 'Pay to 01712345678 now'), /connection lost/);
});
