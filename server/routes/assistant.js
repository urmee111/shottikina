const express = require('express');
const { pool } = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { answer, languages } = require('../services/ragAssistant');
const speech = require('../services/speech');

const router = express.Router();

router.post('/chat', authenticate, rateLimit({ limit: 60, windowMs: 60_000, key: req => req.user.id }), async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const { message, language = 'auto' } = body;
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text || Array.from(text).length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
    return res.status(400).json({ error: 'message must contain 1 to 1000 printable characters.' });
  }
  if (!languages.has(language)) {
    return res.status(400).json({ error: 'language must be auto, en, bn, or banglish.' });
  }

  try {
    return res.json(await answer({ db: pool, userId: req.user.id, message: text, language }));
  } catch (error) {
    // The assistant degrades instead of failing: answer with the helpline only.
    console.error('Assistant failed', error.code || error.name);
    return res.json({
      reply: 'The assistant could not load its data right now. For help or to report fraud, call the expatriate helpline 16135.',
      citations: [{ type: 'static', id: 'helpline', label: 'Expatriate helpline 16135', source: 'Government expatriate welfare helpline',
        url: 'https://probashi.gov.bd/pages/static-pages/694032d735ce18e1c056340d' }],
      mode: 'deterministic_rag',
      retrievedCount: 0,
      degraded: true,
    });
  }
});

// Bangla read aloud for the assistant's answers. 503 with speechUnavailable tells the client to use the browser's
// voice instead: no key is set, or Azure did not answer. Nothing is stored or logged but an error code.
const speechLimit = rateLimit({ limit: 20, windowMs: 10 * 60_000, key: req => req.user.id });
router.post('/speech', authenticate, speechLimit, async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || Array.from(text).length > speech.maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
    return res.status(400).json({ error: `text must contain 1 to ${speech.maxLength} characters.`, code: 'speechLength' });
  }
  const cfg = speech.config();
  if (!cfg) return res.status(503).json({ error: 'Read aloud is not set up on this server.', code: 'speechUnavailable' });
  try {
    const audio = await speech.synthesize(text, cfg);
    return res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' }).send(audio);
  } catch (error) {
    console.error('Speech failed', error.code || error.name, error.status ?? '');
    return res.status(503).json({ error: 'Read aloud is not available right now.', code: 'speechUnavailable' });
  }
});

module.exports = router;
