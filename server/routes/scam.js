const express = require('express');
const multer = require('multer');
const { pool } = require('../db/pool');
const { authenticate, authenticateOptional, requireRole } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { logAudit } = require('../services/auditLogger');
const { countPublicCheck } = require('../services/publicChecks');
const { checkMessage, maxLength, minLength } = require('../services/scamDetector');
const { readScreenshotText } = require('../services/forensicsEngine');
const { contactsIn, hashContact, reportedContacts } = require('../services/reportedContacts');

const router = express.Router();

const signedInLimit = rateLimit({ limit: 30, windowMs: 60_000, key: req => req.user.id });
const publicLimit = rateLimit({ limit: 10, windowMs: 60_000 });

// Checks a pasted recruitment message, with or without signing in. The message is never stored. For a signed-in
// person the audit log records that a check ran, its level, the indicator codes and whether AI was used; for
// anyone else only the day's total goes up.
router.post('/check', authenticateOptional, (req, res, next) => (req.user ? signedInLimit : publicLimit)(req, res, next), async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const length = Array.from(text).length;
  if (Object.keys(body).some(key => key !== 'text' && key !== 'useAi') || (body.useAi !== undefined && typeof body.useAi !== 'boolean')) {
    return res.status(400).json({ error: 'Send text and, optionally, useAi (true or false).' });
  }
  if (length < minLength || length > maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
    return res.status(400).json({ error: `text must contain ${minLength} to ${maxLength} printable characters.` });
  }
  // Gemini has a shared quota, so it is kept for accounts.
  if (body.useAi && !req.user) {
    return res.status(401).json({ error: 'Sign in to ask Gemini for a second opinion.', code: 'aiNeedsSignIn' });
  }
  const [{ rows: agencies }, { rows: corridors }] = await Promise.all([
    pool.query('SELECT id, name, license_no, status FROM probashi_shield.agencies ORDER BY id'),
    pool.query(`SELECT id, country, max_legal_fee_bdt, min_expected_salary_bdt, max_expected_salary_bdt
                FROM probashi_shield.corridors ORDER BY id`),
  ]);
  const result = await checkMessage(text, { agencies, corridors, useAi: body.useAi === true });
  result.reported = await reportedContacts(pool, text);
  if (req.user) {
    await logAudit({
      actorId: req.user.id, targetUserId: req.user.id, action: 'SCAM_CHECK_RUN', entityType: 'user', entityId: req.user.id,
      details: { level: result.level, indicators: result.indicators.map(item => item.code), aiUsed: result.ai.used, aiStatus: result.ai.status },
    });
  } else {
    await countPublicCheck('scam', result.level);
  }
  return res.json(result);
});

const reportLimit = rateLimit({ limit: 10, windowMs: 60 * 60_000, key: req => req.user.id });

// A worker who chose to report a scam message: its phone numbers and links are kept as keyed hashes with a masked
// hint, one row per contact and reporter. The message itself is not stored.
router.post('/report', authenticate, requireRole('worker'), reportLimit, async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (body.consent !== true) return res.status(400).json({ error: 'Agree to report the numbers and links first.', code: 'consentRequired' });
  if (Array.from(text).length < minLength || Array.from(text).length > maxLength) {
    return res.status(400).json({ error: `text must contain ${minLength} to ${maxLength} characters.` });
  }
  const contacts = contactsIn(text).slice(0, 10);
  if (!contacts.length) return res.status(422).json({ error: 'No phone number or link was found in this message.', code: 'noContacts' });
  const { rowCount } = await pool.query(
    `INSERT INTO probashi_shield.scam_contact_reports (contact_hash, reporter_id, kind, hint)
     SELECT * FROM unnest($1::text[], array_fill($2::bigint, ARRAY[$4::int]), $3::text[], $5::text[])
     ON CONFLICT (contact_hash, reporter_id) DO NOTHING`,
    [contacts.map(hashContact), req.user.id, contacts.map(({ kind }) => kind), contacts.length, contacts.map(({ hint }) => hint)],
  );
  await logAudit({
    actorId: req.user.id, targetUserId: req.user.id, action: 'SCAM_CONTACTS_REPORTED', entityType: 'user', entityId: req.user.id,
    details: { found: contacts.length, added: rowCount },
  });
  return res.status(201).json({ contacts: contacts.map(({ kind, hint }) => ({ kind, hint })), added: rowCount });
});

const screenshotLimit = rateLimit({ limit: 10, windowMs: 15 * 60_000, key: req => req.user.id });
const screenshotUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, parts: 2 } }).single('file');

// Reads the text of a screenshot with Gemini and hands it back for the person to look over and check. Numbers in
// an image cannot be hidden first, so it needs an account (shared Gemini quota) and explicit consent; without it
// the person pastes the text. Neither the image nor the text is stored or logged.
router.post('/screenshot', authenticate, screenshotLimit, (req, res, next) => screenshotUpload(req, res, error => {
  if (!error) return next();
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Screenshots must be 5 MB or smaller.' });
  return res.status(400).json({ error: 'Send one screenshot as multipart form data.' });
}), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Send one screenshot as multipart form data.' });
  if (req.body?.allowExternalProcessing !== 'true') {
    return res.status(400).json({ error: 'Agree to send the screenshot to Google Gemini, or paste the text instead.', code: 'consentRequired' });
  }
  try {
    const text = await readScreenshotText(req.file.buffer, req.file.mimetype);
    return res.json({ text: Array.from(text).slice(0, maxLength).join('') });
  } catch (error) {
    if (error.code === 'INVALID_SCREENSHOT') return res.status(400).json({ error: error.message, code: 'invalidScreenshot' });
    if (error.code === 'MANUAL_INPUT_REQUIRED') return res.status(503).json({ error: 'The screenshot could not be read now. Paste the text instead.', code: 'screenshotUnreadable' });
    throw error;
  }
});

module.exports = router;
