const express = require('express');
const { pool } = require('../db/pool');
const { authenticate, requireRole } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { logAudit } = require('../services/auditLogger');
const { requestError } = require('../services/safetyRecords');
const { parseAmount, salaryCurrencies, signedSalaries } = require('../services/forensicsEngine');
const { wageLog } = require('../services/wageLog');

// The worker's own wage log after arrival. Rows are only ever read or written for the signed-in worker.
const router = express.Router();
router.use(authenticate, requireRole('worker'));
const writeLimit = rateLimit({ limit: 60, windowMs: 15 * 60 * 1000, key: req => req.user.id });
const currencies = new Set(['BDT', ...salaryCurrencies]);
const noteLength = 200;

async function load(workerId) {
  const [{ rows: entries }, { rows: documents }] = await Promise.all([
    pool.query(
      `SELECT to_char(month, 'YYYY-MM') AS month, amount, currency, note FROM probashi_shield.wage_entries
       WHERE worker_id = $1 ORDER BY month`, [workerId],
    ),
    pool.query(
      `SELECT id, document_type AS doc_type, extraction_status, extracted_data AS extracted_json
       FROM probashi_shield.documents WHERE worker_id = $1 ORDER BY id`, [workerId],
    ),
  ]);
  return wageLog(entries, signedSalaries(documents));
}

// YYYY-MM, from 2000 up to the current month.
function monthOf(value) {
  if (typeof value !== 'string' || !/^(\d{4})-(0[1-9]|1[0-2])$/.test(value)) throw requestError(400, 'Write the month as YYYY-MM.', 'wageMonth');
  if (value < '2000-01' || value > new Date().toISOString().slice(0, 7)) throw requestError(400, 'The month cannot be in the future.', 'wageMonth');
  return `${value}-01`;
}

router.get('/', async (req, res) => res.json(await load(req.user.id)));

router.put('/:month', writeLimit, async (req, res) => {
  const month = monthOf(req.params.month);
  const { amount: rawAmount, currency, note: rawNote } = req.body ?? {};
  const amount = parseAmount(rawAmount);
  if (amount === null) throw requestError(400, 'Enter the amount paid, or 0 if nothing was paid.', 'wageAmount');
  if (!currencies.has(currency)) throw requestError(400, 'Choose the currency of the pay.', 'wageCurrency');
  let note = null;
  if (rawNote != null && rawNote !== '') {
    note = typeof rawNote === 'string' ? rawNote.normalize('NFC').replace(/\s+/g, ' ').trim() : null;
    if (!note || Array.from(note).length > noteLength || /[\u0000-\u001f\u007f]/.test(note)) {
      throw requestError(400, `The note can be at most ${noteLength} characters.`, 'wageNote');
    }
  }
  const { rows: [entry] } = await pool.query(
    `INSERT INTO probashi_shield.wage_entries (worker_id, month, amount, currency, note) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (worker_id, month) DO UPDATE SET amount = EXCLUDED.amount, currency = EXCLUDED.currency,
       note = EXCLUDED.note, updated_at = now() RETURNING id`,
    [req.user.id, month, amount, currency, note],
  );
  await logAudit({
    actorId: req.user.id, targetUserId: req.user.id, action: 'WAGE_ENTRY_SAVED', entityType: 'wage_entry', entityId: entry.id,
    details: { month: req.params.month },
  });
  return res.json(await load(req.user.id));
});

router.delete('/:month', writeLimit, async (req, res) => {
  const month = monthOf(req.params.month);
  const { rows: [entry] } = await pool.query(
    'DELETE FROM probashi_shield.wage_entries WHERE worker_id = $1 AND month = $2 RETURNING id', [req.user.id, month],
  );
  if (!entry) throw requestError(404, 'No pay is recorded for that month.', 'recordUnavailable');
  await logAudit({
    actorId: req.user.id, targetUserId: req.user.id, action: 'WAGE_ENTRY_DELETED', entityType: 'wage_entry', entityId: entry.id,
    details: { month: req.params.month },
  });
  return res.json(await load(req.user.id));
});

module.exports = router;
