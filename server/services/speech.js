const { maskText } = require('./sensitiveData');

// Bangla read aloud with an Azure neural voice (issue #23), since most phones have no Bangla voice of their own.
// Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION (Render → Environment, Free F0 tier). Without them the website uses
// the browser's own voice. Phone numbers, emails and ID numbers are masked before the text leaves the server; the
// text and the audio are never stored or logged.
const voice = { name: 'bn-BD-NabanitaNeural', lang: 'bn-BD' };
const maxLength = 1500;

function config(env = process.env) {
  const key = env.AZURE_SPEECH_KEY?.trim();
  const region = env.AZURE_SPEECH_REGION?.trim().toLowerCase();
  if (!key || !region || !/^[a-z0-9]+$/.test(region)) return null;
  return { key, region };
}

const escapeXml = text => text.replace(/[<>&'"]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[char]);

// The MP3 audio for the text, or an error with code SPEECH_UNAVAILABLE when Azure does not answer with audio.
async function synthesize(text, cfg, fetchImpl = fetch) {
  const ssml = `<speak version="1.0" xml:lang="${voice.lang}"><voice name="${voice.name}">${escapeXml(maskText(text))}</voice></speak>`;
  const response = await fetchImpl(`https://${cfg.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': cfg.key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'shottikina',
    },
    body: ssml,
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!response?.ok) throw Object.assign(new Error('Speech synthesis failed'), { code: 'SPEECH_UNAVAILABLE', status: response?.status ?? null });
  return Buffer.from(await response.arrayBuffer());
}

module.exports = { config, maxLength, synthesize, voice };
