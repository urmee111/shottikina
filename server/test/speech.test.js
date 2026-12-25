const test = require('node:test');
const assert = require('node:assert/strict');
const speech = require('../services/speech');

test('speech config needs a key and a plain region name', () => {
  assert.equal(speech.config({}), null);
  assert.equal(speech.config({ AZURE_SPEECH_KEY: 'k' }), null);
  assert.equal(speech.config({ AZURE_SPEECH_KEY: 'k', AZURE_SPEECH_REGION: 'evil.example.com/' }), null);
  assert.deepEqual(speech.config({ AZURE_SPEECH_KEY: ' k ', AZURE_SPEECH_REGION: 'SoutheastAsia' }), { key: 'k', region: 'southeastasia' });
});

test('synthesize sends masked, escaped Bangla SSML to the region endpoint', async () => {
  let sent;
  const fetchImpl = async (url, options) => {
    sent = { url, options };
    return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
  };
  const audio = await speech.synthesize('ফি <১০০০> & কল করুন 01712345678', { key: 'secret', region: 'southeastasia' }, fetchImpl);
  assert.deepEqual([...audio], [1, 2, 3]);
  assert.equal(sent.url, 'https://southeastasia.tts.speech.microsoft.com/cognitiveservices/v1');
  assert.equal(sent.options.headers['Ocp-Apim-Subscription-Key'], 'secret');
  assert.equal(sent.options.headers['Content-Type'], 'application/ssml+xml');
  assert.match(sent.options.headers['X-Microsoft-OutputFormat'], /mp3/);
  assert.match(sent.options.body, /<voice name="bn-BD-NabanitaNeural">/);
  assert.match(sent.options.body, /&lt;1000&gt; &amp; কল করুন \[phone\]/);
  assert.doesNotMatch(sent.options.body, /01712345678/);
});

test('synthesize fails with a code when Azure does not answer with audio', async () => {
  const cfg = { key: 'k', region: 'eastus' };
  await assert.rejects(speech.synthesize('হ্যালো', cfg, async () => ({ ok: false, status: 401 })), { code: 'SPEECH_UNAVAILABLE', status: 401 });
  await assert.rejects(speech.synthesize('হ্যালো', cfg, async () => { throw new Error('network'); }), { code: 'SPEECH_UNAVAILABLE', status: null });
});
