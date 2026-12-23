// Writes scam-compound messages (issue #32) with Gemini: `node generate-compound.js dev` for the set the rules are
// tuned on, and `node generate-compound.js final` once the rules are frozen, for the one honest measurement.
// Gemini is told what kind of message to write, never which words the rules look for.
const fs = require('node:fs');
const path = require('node:path');
require('../server/node_modules/dotenv').config({ path: path.join(__dirname, '../server/.env'), quiet: true });
const { generateWithGemini } = require('../server/services/forensicsEngine');

const split = process.argv[2];
if (!['dev', 'final'].includes(split)) throw new Error('Usage: node generate-compound.js dev|final');
const languages = { bn: 'Bangla script', banglish: 'Banglish (Bangla written in Latin letters, the way people text)', en: 'simple English' };
const kinds = {
  scam: 'a recruitment lure used by trafficking gangs that run online-scam compounds in Southeast Asia. It offers a Bangladeshi an easy, well-paid office, computer, typing, customer-service, marketing, casino or translation job, often in a country near Myanmar, Thailand, Laos or Cambodia, sometimes saying the person will first fly somewhere else. Vary the destination, the job title, the tone and the length. Some should be blatant, and some should sound like an ordinary job post from a friend or a company',
  legit: 'an honest message a Bangladeshi could receive or send about work, study or travel in Southeast Asia or about office jobs abroad: a real hotel or factory job through a licensed agency, a family holiday in Thailand, a university admission, an IT job at home, a friend asking advice, or a news or government warning about job scams in Myanmar or Cambodia',
};
const schema = { type: 'object', required: ['messages'], properties: { messages: { type: 'array', items: { type: 'string' } } } };

(async () => {
  const out = path.join(__dirname, `compound-${split}.jsonl`);
  // Saved after every batch; a run that stops resumes where it stopped, and a complete set is never rewritten.
  const lines = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) : [];
  for (const label of Object.keys(kinds)) {
    for (const [lang, name] of Object.entries(languages)) {
      const count = 8;
      if (lines.some(line => line.label === label && line.lang === lang)) continue;
      const prompt = `Write ${count} different short chat messages in ${name}. Each one is ${kinds[label]}. This is test data for a tool that protects workers from fraud. Do not use real company names, real people or real phone numbers; write a phone number as 01XXXXXXXXX. Return only the messages.`;
      const { text, model } = await generateWithGemini([{ text: prompt }], { responseMimeType: 'application/json', responseSchema: schema, temperature: 1, timeoutMs: 170000 });
      JSON.parse(text).messages.slice(0, count).forEach((message, index) => lines.push({
        id: `compound-${split}-${label}-${lang}-${index + 1}`, split: `compound_${split}`, label, lang, model, text: message.trim(),
      }));
      fs.writeFileSync(out, lines.map(line => `${JSON.stringify(line)}\n`).join(''));
      console.log(label, lang, lines.length, model);
    }
  }
})().catch(error => { console.error(error.reason || error.message); process.exitCode = 1; });
