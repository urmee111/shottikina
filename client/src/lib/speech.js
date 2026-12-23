import api from '@/api';

// Voice for the assistant. Speech recognition is done by the browser's speech service (Chrome sends the audio to
// Google), which the chat says while listening. Bangla is read aloud by our server with an Azure neural voice,
// since many devices have no Bangla voice; without it (no key on the server, or Azure is down) the device's own
// voices are used, as they are for English.

const Recognition = typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;

export const canListen = Boolean(Recognition);
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const canPlay = typeof window !== 'undefined' && typeof window.Audio === 'function';
export const canReadAloud = canSpeak || canPlay;

// Chat language (auto, en, bn, banglish) and the app language → a BCP 47 tag. Banglish is spoken Bangla.
export function speechLang(chatLanguage, appLanguage) {
  const bangla = chatLanguage === 'bn' || chatLanguage === 'banglish' || (chatLanguage === 'auto' && appLanguage === 'bn');
  return bangla ? 'bn-BD' : 'en-US';
}

// Starts one recognition; calls onText with the final transcript. Returns a function that stops it.
export function listen({ lang, onText, onEnd, onError }) {
  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const text = Array.from(event.results).map(result => result[0].transcript).join(' ').trim();
    if (text) onText(text);
  };
  recognition.onerror = event => onError?.(event.error);
  recognition.onend = () => onEnd?.();
  recognition.start();
  return () => recognition.abort();
}

function voiceFor(lang) {
  const prefix = lang.slice(0, 2).toLowerCase();
  return window.speechSynthesis.getVoices().find(voice => voice.lang.replace('_', '-').toLowerCase().startsWith(prefix)) ?? null;
}

// Reads text aloud. Returns false when the device has no voice for the language, so the caller can say so
// instead of reading Bangla with an English voice.
export function speak(text, lang) {
  if (!canSpeak) return false;
  const voice = voiceFor(lang);
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  window.speechSynthesis.speak(utterance);
  return true;
}

// The same limit as the server's; a longer answer is read up to it.
const serverMax = 1500;
let serverVoice = canPlay;
let player = null;
let turn = 0;

// Reads text aloud: Bangla with the server's voice when it has one, otherwise as speak() does. Resolves to false
// when nothing can read it. After a 503 the server's voice is not asked again until the page is reloaded.
export async function speakAloud(text, lang) {
  stopSpeaking();
  const mine = turn;
  if (lang === 'bn-BD' && serverVoice) {
    try {
      const { data } = await api.post('/assistant/speech', { text: Array.from(text).slice(0, serverMax).join('') }, { responseType: 'blob' });
      if (mine !== turn) return true;
      const url = URL.createObjectURL(data);
      const audio = new window.Audio(url);
      audio.addEventListener('ended', () => URL.revokeObjectURL(url));
      player = { audio, url };
      await audio.play();
      return true;
    } catch (error) {
      if (mine !== turn) return true;
      if (error?.response?.status === 503) serverVoice = false;
      stopAudio();
    }
  }
  return speak(text, lang);
}

function stopAudio() {
  if (!player) return;
  player.audio.pause();
  URL.revokeObjectURL(player.url);
  player = null;
}

export function stopSpeaking() {
  turn += 1;
  stopAudio();
  if (canSpeak) window.speechSynthesis.cancel();
}
