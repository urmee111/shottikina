process.env.DATABASE_URL ||= 'postgres://test:test@127.0.0.1:9/probashi_test';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { anonymise, shareMessage, splitOf } = require('../services/sharedMessages');
const chat = require('../services/chatBot');

test('numbers, emails, links, licence numbers and the names the rules can find are hidden before a message is kept', () => {
  assert.equal(
    anonymise('Md. Karim Uddin bhai bolse +60 12-345 6789 e call koro, www.fast-visa.com, RL 1234, t.me/agentx, cheap-visa.tk, karim@example.test'),
    '[name] bhai bolse [phone] e call koro, [link].com, RL [number], [link].me, [link].tk, [email]',
  );
  assert.equal(anonymise('আমার নাম রফিক, মোঃ আব্দুল করিম সাহেবের এজেন্সি, ০১৭১২৩৪৫৬৭৮। করিম ভাই বলেছে, আমার ভাই যাবে'),
    'আমার নাম [name], [name] সাহেবের এজেন্সি, [phone]। [name] ভাই বলেছে, আমার ভাই যাবে');
  assert.equal(anonymise('Hello bhai, my name is Selim Khan. File 12345678, NID 1234567890123'), 'Hello bhai, my name is [name]. File [number], NID [id number]');
  // What the check needs is kept: amounts, countries, the words of the offer.
  assert.equal(anonymise('Malaysia factory job, khoroch 4,50,000 taka, advance 50000 bKash e.'), 'Malaysia factory job, khoroch 4,50,000 taka, advance 50000 bKash e.');
});

test('a shared message is hidden again on the server, kept once, and half of all texts are held out by their hash', async () => {
  const stored = [];
  const db = { async query(sql, params) { const fresh = !stored.some(row => row[1] === params[1]); if (fresh) stored.push(params); return { rowCount: fresh ? 1 : 0 }; } };
  const first = await shareMessage(db, 'Visa guarantee, call Karim bhai 01712345678 today', 'web');
  assert.deepEqual(first, { stored: true, duplicate: false, text: 'Visa guarantee, call [name] bhai [phone] today' });
  assert.equal((await shareMessage(db, 'visa guarantee,   call Karim bhai 01812345678 today', 'web')).duplicate, true, 'the same hidden text is kept once');
  assert.equal(stored[0][0], first.text);
  assert.match(stored[0][1], /^[0-9a-f]{64}$/);
  assert.deepEqual((await shareMessage(db, 'short', 'web')).stored, false);
  await assert.rejects(shareMessage(db, 'A long enough message to keep', 'email'));
  const splits = Array.from({ length: 16 }, (_, digit) => splitOf(digit.toString(16)));
  assert.deepEqual([splits.filter(split => split === 'test').length, splits.filter(split => split === 'dev').length], [8, 8]);
});

test('the bot offers to share after an answer, shows the hidden copy, and keeps it only after yes', async () => {
  const kept = [];
  const db = {
    async query(sql, params) {
      if (sql.includes('shared_messages')) { kept.push(params); return { rowCount: 1 }; }
      return { rows: [] };
    },
  };
  const scam = 'Malaysia job 100% visa guarantee, Karim bhai ke advance 50000 taka bKash koren 01712345678';
  const reply = await chat.answer({ key: 'tg:share', text: scam }, { db }, 1000);
  assert.ok(reply.endsWith(chat.shareOffer));
  const preview = await chat.answer({ key: 'tg:share', text: 'শেয়ার' }, { db }, 2000);
  assert.match(preview, /\[name\] bhai ke advance 50000 taka bKash koren \[phone\]/);
  assert.doesNotMatch(preview, /Karim|01712345678/);
  assert.deepEqual(kept, [], 'nothing is kept before yes');
  assert.equal(await chat.answer({ key: 'tg:share', text: 'হ্যাঁ' }, { db }, 3000), chat.shareThanks);
  assert.equal(kept.length, 1);
  assert.deepEqual([kept[0][0].includes('Karim'), kept[0][2]], [false, 'telegram']);

  // Any other reply, or the ten minutes passing, drops the offer.
  await chat.answer({ key: 'wa:late', text: scam }, { db }, 1000);
  assert.equal(await chat.answer({ key: 'wa:late', text: 'share' }, { db }, 1000 + 11 * 60_000), chat.help);
  await chat.answer({ key: 'wa:other', text: scam }, { db }, 1000);
  await chat.answer({ key: 'wa:other', text: 'share' }, { db }, 2000);
  assert.equal(await chat.answer({ key: 'wa:other', text: 'na thak' }, { db }, 3000), chat.help);
  assert.equal(kept.length, 1);
});
