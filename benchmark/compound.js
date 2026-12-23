// Issue #32: the scam-compound pattern, measured on its own Gemini-written sets so the frozen final2 result is left
// alone. `node compound.js dev` shows every dev message (the set the rules are tuned on); `node compound.js final`
// measures the held-out set once and writes compound.json. Rules and the trained model only, no Gemini.
const fs = require('node:fs');
const path = require('node:path');
const { checkMessage } = require('../server/services/scamDetector');

const split = process.argv[2];
if (!['dev', 'final'].includes(split)) throw new Error('Usage: node compound.js dev|final');
const file = name => path.join(__dirname, name);
const reference = JSON.parse(fs.readFileSync(file('reference.json'), 'utf8'));
const messages = fs.readFileSync(file(`compound-${split}.jsonl`), 'utf8').trim().split('\n').map(line => JSON.parse(line));

(async () => {
  const rows = [];
  for (const message of messages) {
    const result = await checkMessage(message.text, reference);
    rows.push({ ...message, level: result.level, codes: result.indicators.map(item => item.code) });
  }
  const count = (label, level) => rows.filter(row => row.label === label && row.level === level).length;
  const summary = Object.fromEntries(['scam', 'legit'].map(label => [label,
    { total: rows.filter(row => row.label === label).length, high: count(label, 'high'), medium: count(label, 'medium'), low: count(label, 'low') }]));
  if (split === 'dev') {
    for (const row of rows) console.log(`${row.label}\t${row.level}\t${row.codes.join(',')}\t${row.text.slice(0, 140).replace(/\s+/g, ' ')}`);
  } else {
    fs.writeFileSync(file('compound.json'), `${JSON.stringify({ measuredOn: new Date().toISOString().slice(0, 10), models: [...new Set(messages.map(message => message.model))], ...summary }, null, 1)}\n`);
  }
  console.log(JSON.stringify(summary));
})();
