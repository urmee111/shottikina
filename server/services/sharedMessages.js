const crypto = require('node:crypto');
const { maskMessage, maxLength, minLength } = require('./scamDetector');

// Messages people chose to share for a real test set (issue #30). Before anything is stored, numbers, emails,
// links, licence numbers and the names the rules can find are hidden; the person sees the result first and can
// delete a name the rules missed. A shared message is kept with no account, chat or sender, so it cannot be linked
// back to anyone.
const sources = new Set(['web', 'telegram', 'whatsapp']);
const labels = new Set(['scam', 'legit', 'unclear']);

const word = '[A-Z][a-z\']+';
const bnWord = '[^\\s,।!?;:"“”()\\[\\]]+';
const anonymiseRules = [
  // Links keep only their ending, since a throwaway ending such as .tk is itself a warning sign.
  [/\b(?:https?:\/\/|www\.)?((?:[a-z0-9-]+\.)+([a-z]{2,10}))(?:\/[^\s,।!?)]*)?/gi, (all, host, end) => (/^(?:https?:\/\/|www\.)/i.test(all) || /^(?:com|net|org|info|xyz|top|tk|ml|ga|cf|gq|io|me|co|bd|site|online|link|shop)$/i.test(end) ? `[link].${end.toLowerCase()}` : all)],
  [/\+\d[\d\s-]{6,}\d/g, '[phone]'],
  [/\bRL[\s-]?\d{1,5}\b/gi, 'RL [number]'],
  [/\b\d{7,9}\b/g, '[number]'],
  [new RegExp(`\\b(?:Mr|Mrs|Ms|Miss|Dr|Md|Mohd|Mohammad|Mohammed|Muhammad|Mst|Engr)\\.?(?:\\s+${word}){1,3}`, 'g'), '[name]'],
  [new RegExp(`\\b(my\\s+name\\s+is|this\\s+is|amar\\s+na+m(?:\\s+holo)?)\\s+${word}(?:\\s+${word})?`, 'gi'), '$1 [name]'],
  [new RegExp(`\\b(?!(?:Hello|Hi|Dear|Thanks?|Ok|Okay|Yes|No|Bro|Please|Salam|Assalamualaikum)\\b)${word}(?:\\s+${word})?(?=\\s+(?:bhai|vai|bhaiya|vaiya|apa|apu|saheb|shaheb|sir|madam|uncle|mama|chacha|kaka)\\b)`, 'g'), '[name]'],
  [new RegExp(`(?:মোঃ|মো\\.|মোহাম্মদ|মুহাম্মদ|মোছাঃ|মোসাঃ|জনাব|ডাঃ|মিসেস)\\s*${bnWord}(?:\\s+${bnWord})?`, 'g'), '[name]'],
  [new RegExp(`(আমার\\s+নাম)\\s+${bnWord}`, 'g'), '$1 [name]'],
  [new RegExp(`(?<![^\\s,।!?])(?!(?:আমার|আপনার|তোমার|ওর|তার|এক|বড়|ছোট|এই|ওই)\\s)${bnWord}(?=\\s+(?:ভাই|ভাইয়া|আপা|আপু|সাহেব|স্যার|মামা|চাচা|কাকা))`, 'g'), '[name]'],
  // The text is NFC by now (maskMessage), so the Bangla patterns must be too.
].map(([pattern, label]) => [new RegExp(pattern.source.normalize('NFC'), pattern.flags), label]);

function anonymise(text) {
  return anonymiseRules.reduce((masked, [pattern, label]) => masked.replace(pattern, label), maskMessage(String(text ?? '')))
    .replace(/[ \t]+/g, ' ').trim();
}

const hashOf = text => crypto.createHash('sha256').update(text.toLowerCase().replace(/\s+/g, ' ')).digest('hex');
// Half the messages are held out as the test set, decided by the text alone, so nobody chooses which.
const splitOf = hash => (parseInt(hash[0], 16) % 2 ? 'test' : 'dev');

// Stores the message, hidden again here whatever the client sent. The same text is kept once.
async function shareMessage(db, text, source) {
  if (!sources.has(source)) throw new Error(`Unknown source ${source}`);
  const hidden = anonymise(text);
  const length = Array.from(hidden).length;
  if (length < minLength || length > maxLength) return { stored: false, reason: 'length', text: hidden };
  const hash = hashOf(hidden);
  const { rowCount } = await db.query(
    `INSERT INTO probashi_shield.shared_messages (text, text_hash, source, split) VALUES ($1, $2, $3, $4)
     ON CONFLICT (text_hash) DO NOTHING`, [hidden, hash, source, splitOf(hash)],
  );
  return { stored: true, duplicate: rowCount === 0, text: hidden };
}

module.exports = { anonymise, labels, shareMessage, splitOf };
