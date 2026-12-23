const express = require('express');
const { pool } = require('../db/pool');
const { inTransaction } = require('../db/transaction');
const { authenticate, requireRole, isRecordId } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { logAudit } = require('../services/auditLogger');
const { requestError, cleanText } = require('../services/safetyRecords');
const { maskDeep } = require('../services/sensitiveData');
const { loadWageLog } = require('../services/wageLog');

// Ask an expert: a worker asks, a volunteer (a caseworker account) answers. Workers see only their own questions;
// volunteers and administrators see the queue. The volunteer's name and organisation reach the worker only when
// the volunteer allowed it.
const router = express.Router();
router.use(authenticate, requireRole('worker', 'caseworker', 'admin'));
const askLimit = rateLimit({ limit: 5, windowMs: 24 * 60 * 60_000, key: req => req.user.id });
const staff = requireRole('caseworker', 'admin');

// The worker's evidence summary at asking time: the latest document audit and what the wage log says is owed.
// Masked, and only the facts a volunteer needs; no document, file or message text.
async function packFor(workerId) {
  const [{ rows: [audit] }, wages] = await Promise.all([
    pool.query(
      `SELECT a.details, a.created_at FROM probashi_shield.audit_checks a JOIN probashi_shield.documents d ON d.id = a.document_id
       WHERE d.worker_id = $1 AND a.check_type = 'document_forensics' ORDER BY a.id DESC LIMIT 1`, [workerId],
    ),
    loadWageLog(pool, workerId),
  ]);
  const report = audit?.details;
  return maskDeep({
    audit: report ? {
      checkedAt: audit.created_at,
      destinationCountry: report.destinationCountry ?? null,
      chargedFeeBdt: report.chargedFeeBdt ?? null,
      legalCapBdt: report.corridor?.max_legal_fee_bdt == null ? null : Number(report.corridor.max_legal_fee_bdt),
      feeVerdict: report.feeVerdict ?? null,
      agencyLicence: report.agencyLicenseClaimed ?? null,
      findings: Array.isArray(report.mismatches) ? report.mismatches.map(({ code }) => code) : [],
    } : null,
    wagesOwed: wages.owed,
    monthsLogged: wages.entries.length,
  });
}

function view(row, role) {
  const shown = row.status === 'answered' && (row.show_answerer || role !== 'worker');
  return {
    id: row.id, question: row.question, pack: row.pack, status: row.status, answer: row.answer,
    answeredAt: row.answered_at, createdAt: row.created_at,
    answerer: shown ? { name: row.answerer_name, organisation: row.answerer_organisation } : null,
    answererShown: row.show_answerer,
    ...(role === 'worker' ? {} : { worker: row.worker_name }),
  };
}

const select = `SELECT q.*, u.name AS answerer_name, w.name AS worker_name FROM probashi_shield.expert_questions q
  LEFT JOIN probashi_shield.users u ON u.id = q.answered_by JOIN probashi_shield.users w ON w.id = q.worker_id`;

router.get('/', async (req, res) => {
  const worker = req.user.role === 'worker';
  const { rows } = await pool.query(
    `${select} ${worker ? 'WHERE q.worker_id = $1' : ''}
     ORDER BY ${worker ? '' : "(q.status = 'open') DESC,"} q.id DESC LIMIT 100`,
    worker ? [req.user.id] : [],
  );
  return res.json({ questions: rows.map(row => view(row, req.user.role)) });
});

router.post('/', requireRole('worker'), askLimit, async (req, res) => {
  const { question: input, sharePack } = req.body ?? {};
  const question = cleanText(input, 10, 1000);
  if (!question || (sharePack !== undefined && typeof sharePack !== 'boolean')) {
    throw requestError(400, 'Write your question in 10 to 1000 characters.', 'questionInput');
  }
  const pack = sharePack ? await packFor(req.user.id) : null;
  const { rows: [row] } = await pool.query(
    `INSERT INTO probashi_shield.expert_questions (worker_id, question, pack) VALUES ($1, $2, $3) RETURNING id`,
    [req.user.id, question, pack && JSON.stringify(pack)],
  );
  await logAudit({ actorId: req.user.id, targetUserId: req.user.id, action: 'EXPERT_QUESTION_ASKED', entityType: 'expert_question',
    entityId: row.id, details: { packShared: Boolean(pack) } });
  return res.status(201).json({ id: row.id });
});

router.post('/:id/answer', staff, async (req, res) => {
  if (!isRecordId(req.params.id)) throw requestError(400, 'Invalid question identifier.');
  const { answer: input, showName, organisation: org } = req.body ?? {};
  const answer = cleanText(input, 10, 3000);
  const organisation = org === undefined || org === '' ? null : cleanText(org, 2, 120);
  if (!answer || typeof showName !== 'boolean' || (org && !organisation)) {
    throw requestError(400, 'Write an answer of 10 to 3000 characters and say whether your name may be shown.', 'answerInput');
  }
  await inTransaction(async client => {
    const { rows: [question] } = await client.query(
      'SELECT id, worker_id, status FROM probashi_shield.expert_questions WHERE id = $1 FOR UPDATE', [req.params.id],
    );
    if (!question) throw requestError(404, 'Question unavailable.', 'recordUnavailable');
    if (question.status !== 'open') throw requestError(409, 'This question is already answered.', 'questionAnswered');
    await client.query(
      `UPDATE probashi_shield.expert_questions SET status = 'answered', answer = $2, answered_by = $3, show_answerer = $4,
         answerer_organisation = $5, answered_at = now() WHERE id = $1`,
      [question.id, answer, req.user.id, showName, showName ? organisation : null],
    );
    await logAudit({ actorId: req.user.id, targetUserId: question.worker_id, action: 'EXPERT_QUESTION_ANSWERED',
      entityType: 'expert_question', entityId: question.id, details: { nameShown: showName } }, client);
  });
  return res.json({ status: 'answered' });
});

module.exports = router;
