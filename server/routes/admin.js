const express = require('express');
const { pool } = require('../db/pool');
const { inTransaction } = require('../db/transaction');
const { authenticate, requireRole, isRecordId } = require('../middleware/auth');
const { logAudit } = require('../services/auditLogger');
const { changeAgencyStatus } = require('./journeys');
const { cleanText } = require('../services/safetyRecords');
const { reportThreshold } = require('../services/reportedContacts');

const router = express.Router();
// requireRole logs every non-admin attempt as UNAUTHORIZED_ACCESS_ATTEMPT before the 403.
router.use(authenticate, requireRole('admin'));

const auditLogQueryKeys = new Set(['action', 'limit']);
const fraudProbability = `CASE WHEN jsonb_typeof(details->'fraudRisk'->'fraudProbability') = 'number'
  THEN (details->'fraudRisk'->>'fraudProbability')::numeric END`;
const overchargeMultiple = `CASE WHEN jsonb_typeof(details->'overchargeMultiple') = 'number'
  THEN (details->>'overchargeMultiple')::numeric END`;

function countsBy(rows, key) {
  return Object.fromEntries(rows.map(row => [row[key], row.count]));
}

function toNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

router.get('/overview', async (_req, res) => {
  const [users, agencies, audits, auditTotals, overcharge, journeys, alerts] = await Promise.all([
    pool.query('SELECT role, count(*)::int AS count FROM probashi_shield.users GROUP BY role ORDER BY role'),
    pool.query('SELECT status, count(*)::int AS count FROM probashi_shield.agencies GROUP BY status ORDER BY status'),
    pool.query(
      `SELECT COALESCE(details->>'feeVerdict', 'Unassessed') AS fee_verdict, count(*)::int AS count,
              round(avg(${fraudProbability}), 2) AS avg_ml_fraud_probability
       FROM probashi_shield.audit_checks WHERE check_type = 'document_forensics'
       GROUP BY 1 ORDER BY 1`,
    ),
    pool.query(
      `SELECT count(*)::int AS count, round(avg(${fraudProbability}), 2) AS avg_ml_fraud_probability
       FROM probashi_shield.audit_checks WHERE check_type = 'document_forensics'`,
    ),
    pool.query(
      `SELECT details->>'destinationCountry' AS country, count(*)::int AS audits,
              round(avg(${overchargeMultiple}), 2) AS avg_overcharge_multiple,
              round(max(${overchargeMultiple}), 2) AS max_overcharge_multiple
       FROM probashi_shield.audit_checks
       WHERE check_type = 'document_forensics' AND details->>'destinationCountry' IS NOT NULL
       GROUP BY 1 ORDER BY avg_overcharge_multiple DESC NULLS LAST, country`,
    ),
    pool.query(
      `SELECT overall_status, count(*)::int AS count,
              count(*) FILTER (WHERE payment_frozen)::int AS payment_frozen
       FROM probashi_shield.journeys GROUP BY overall_status ORDER BY overall_status`,
    ),
    pool.query(
      `SELECT count(*)::int AS count, max(created_at) AS latest
       FROM probashi_shield.audit_logs WHERE action = 'UNAUTHORIZED_ACCESS_ATTEMPT'`,
    ),
  ]);

  return res.json({
    users: countsBy(users.rows, 'role'),
    agencies: countsBy(agencies.rows, 'status'),
    audits: {
      total: auditTotals.rows[0].count,
      avgMlFraudProbability: toNumber(auditTotals.rows[0].avg_ml_fraud_probability),
      byFeeVerdict: audits.rows.map(row => ({
        feeVerdict: row.fee_verdict,
        count: row.count,
        avgMlFraudProbability: toNumber(row.avg_ml_fraud_probability),
      })),
      overchargeByCountry: overcharge.rows.map(row => ({
        country: row.country,
        audits: row.audits,
        avgOverchargeMultiple: toNumber(row.avg_overcharge_multiple),
        maxOverchargeMultiple: toNumber(row.max_overcharge_multiple),
      })),
    },
    journeys: {
      byOverallStatus: countsBy(journeys.rows, 'overall_status'),
      paymentFrozen: journeys.rows.reduce((total, row) => total + row.payment_frozen, 0),
    },
    security: {
      unauthorizedAccessAttempts: alerts.rows[0].count,
      latestAttemptAt: alerts.rows[0].latest,
    },
    generatedAt: new Date().toISOString(),
  });
});

router.get('/audit-logs', async (req, res) => {
  const { action, limit = '50' } = req.query;
  if (Object.keys(req.query).some(key => !auditLogQueryKeys.has(key))) {
    return res.status(400).json({ error: 'Supported query parameters are action and limit.' });
  }
  if (action !== undefined && (typeof action !== 'string' || !/^[A-Z][A-Z_]{0,99}$/.test(action))) {
    return res.status(400).json({ error: 'action must be an uppercase action name such as UNAUTHORIZED_ACCESS_ATTEMPT.' });
  }
  if (typeof limit !== 'string' || !/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 200) {
    return res.status(400).json({ error: 'limit must be an integer from 1 to 200.' });
  }

  const { rows } = await pool.query(
    `SELECT l.id, l.action, l.entity_type, l.entity_id, l.target_user_id, l.details, l.created_at,
            (l.actor_id IS NOT NULL AND l.entity_type = 'risk_report'
             AND l.action <> 'RISK_REPORT_REVIEWED') AS actor_redacted,
            u.id AS actor_id, u.name AS actor_name, u.email AS actor_email, u.role AS actor_role
     FROM probashi_shield.audit_logs l
     LEFT JOIN probashi_shield.users u ON u.id = l.actor_id
       AND (l.entity_type <> 'risk_report' OR l.action = 'RISK_REPORT_REVIEWED')
     WHERE $1::text IS NULL OR l.action = $1
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT $2`,
    [action ?? null, Number(limit)],
  );
  return res.json({
    logs: rows.map(({ actor_id: id, actor_name: name, actor_email: email, actor_role: role, ...log }) => ({
      ...log,
      actor: id === null ? null : { id, name, email, role },
    })),
  });
});

// Corridor fee rules: admins correct a cap, risk level, source or effective date. Every change is
// written to the audit log with before/after values, and later audits and pathways use it at once.
const corridorFields = {
  maxLegalFeeBdt: 'max_legal_fee_bdt',
  corridorRiskLevel: 'corridor_risk_level',
  ruleSource: 'rule_source',
  effectiveDate: 'effective_date',
};
const corridorReturning = `id, country, job_category, max_legal_fee_bdt, corridor_risk_level, rule_source,
  to_char(effective_date, 'YYYY-MM-DD') AS effective_date`;

function validateCorridorPatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Send a JSON object.' };
  const keys = Object.keys(body);
  if (!keys.length || keys.some(key => !corridorFields[key])) {
    return { error: `Send at least one of: ${Object.keys(corridorFields).join(', ')}.` };
  }
  const values = {};
  if ('maxLegalFeeBdt' in body) {
    const fee = body.maxLegalFeeBdt;
    if (fee !== null && !(typeof fee === 'number' && Number.isFinite(fee) && fee >= 0 && fee <= 10_000_000
        && Math.round(fee * 100) === fee * 100)) {
      return { error: 'maxLegalFeeBdt must be null or a BDT amount from 0 to 10,000,000 with at most 2 decimals.' };
    }
    values.max_legal_fee_bdt = fee;
  }
  if ('corridorRiskLevel' in body) {
    if (!['low', 'medium', 'high'].includes(body.corridorRiskLevel)) return { error: 'corridorRiskLevel must be low, medium or high.' };
    values.corridor_risk_level = body.corridorRiskLevel;
  }
  if ('ruleSource' in body) {
    const source = typeof body.ruleSource === 'string' ? body.ruleSource.trim() : '';
    if (!source || source.length > 500 || /[\u0000-\u001f\u007f]/.test(source)) {
      return { error: 'ruleSource must be 1 to 500 characters of plain text.' };
    }
    values.rule_source = source;
  }
  if ('effectiveDate' in body) {
    const date = body.effectiveDate;
    const valid = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
    if (!valid) return { error: 'effectiveDate must be a real calendar date in YYYY-MM-DD format.' };
    values.effective_date = date;
  }
  return { values };
}

// Agencies with their licence status, the active journeys a change would reach and the latest status change.
router.get('/agencies', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.name, a.license_no, a.status,
            (SELECT count(*)::int FROM probashi_shield.journeys j
             WHERE j.agency_id = a.id AND j.overall_status <> 'completed') AS active_journeys,
            (SELECT json_build_object('from', e.from_status, 'to', e.to_status, 'reason', e.reason, 'source', e.source,
                                      'journeysAffected', e.journeys_affected, 'createdAt', e.created_at)
             FROM probashi_shield.agency_status_events e WHERE e.agency_id = a.id ORDER BY e.id DESC LIMIT 1) AS last_change
     FROM probashi_shield.agencies a ORDER BY a.name, a.id`,
  );
  return res.json({ agencies: rows });
});

const licenceStatuses = new Set(['verified', 'flagged', 'revoked', 'suspended']);

// Records a licence status change and runs the threat response on every journey before departure.
router.patch('/agencies/:id/status', async (req, res) => {
  if (!isRecordId(req.params.id)) return res.status(400).json({ error: 'Agency ID must be a valid record ID.' });
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const keys = Object.keys(body);
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (keys.some(key => key !== 'status' && key !== 'reason') || !licenceStatuses.has(body.status)) {
    return res.status(400).json({ error: 'status must be verified, flagged, revoked or suspended, with a reason.' });
  }
  if (reason.length < 10 || reason.length > 500 || reason.includes('\0')) {
    return res.status(400).json({ error: 'reason must be 10 to 500 characters.' });
  }
  const result = await inTransaction(client => changeAgencyStatus(client, {
    agencyId: req.params.id, status: body.status, reason, source: 'administrator', actorId: req.user.id,
  }));
  if (!result) return res.status(404).json({ error: 'Not Found' });
  if (result.unchanged) return res.status(409).json({ error: `The agency is already "${body.status}".` });
  return res.json(result);
});

router.patch('/corridors/:id', async (req, res) => {
  if (!isRecordId(req.params.id)) return res.status(400).json({ error: 'Corridor ID must be a valid record ID.' });
  const { error, values } = validateCorridorPatch(req.body);
  if (error) return res.status(400).json({ error });

  const result = await inTransaction(async (client) => {
    const { rows: [before] } = await client.query(
      `SELECT ${corridorReturning} FROM probashi_shield.corridors WHERE id = $1 FOR UPDATE`,
      [req.params.id],
    );
    if (!before) return null;
    const columns = Object.keys(values);
    const { rows: [after] } = await client.query(
      `UPDATE probashi_shield.corridors SET ${columns.map((column, index) => `${column} = $${index + 2}`).join(', ')}
       WHERE id = $1 RETURNING ${corridorReturning}`,
      [req.params.id, ...columns.map(column => values[column])],
    );
    const changes = Object.fromEntries(columns
      .filter(column => String(before[column]) !== String(after[column]))
      .map(column => [column, { from: before[column], to: after[column] }]));
    if (Object.keys(changes).length) {
      await logAudit({
        actorId: req.user.id,
        targetUserId: null,
        action: 'CORRIDOR_RULE_UPDATED',
        entityType: 'corridor',
        entityId: after.id,
        details: { country: after.country, changes },
      }, client);
    }
    return { corridor: after, changed: Object.keys(changes) };
  });
  if (!result) return res.status(404).json({ error: 'Not Found' });
  return res.json(result);
});

// Contacts reported from scam messages, grouped by contact. Only the masked hint is ever shown, never the number.
router.get('/scam-contacts', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT r.contact_hash AS id, min(r.kind) AS kind, min(r.hint) AS hint, count(DISTINCT r.reporter_id)::int AS reporters,
            max(r.created_at) AS last_reported_at, v.status, v.reason, v.reviewed_at
     FROM probashi_shield.scam_contact_reports r
     LEFT JOIN probashi_shield.scam_contact_reviews v ON v.contact_hash = r.contact_hash
     GROUP BY r.contact_hash, v.status, v.reason, v.reviewed_at
     ORDER BY (v.status IS NULL) DESC, reporters DESC, last_reported_at DESC LIMIT 100`,
  );
  return res.json({ contacts: rows, threshold: reportThreshold });
});

router.patch('/scam-contacts/:id', async (req, res) => {
  const { status, reason: input } = req.body ?? {};
  const reason = cleanText(input, 10, 500);
  if (!/^[0-9a-f]{64}$/.test(req.params.id)) return res.status(400).json({ error: 'Invalid contact identifier.' });
  if (!['approved', 'dismissed', 'pending'].includes(status) || !reason) {
    return res.status(400).json({ error: 'Choose approved, dismissed or pending and add a reason (10 to 500 characters).', code: 'reviewInput' });
  }
  const found = await inTransaction(async client => {
    const { rows: [contact] } = await client.query(
      `SELECT count(DISTINCT reporter_id)::int AS reporters, min(id) AS first_id FROM probashi_shield.scam_contact_reports WHERE contact_hash = $1`, [req.params.id],
    );
    if (!contact.reporters) return false;
    if (status === 'pending') await client.query('DELETE FROM probashi_shield.scam_contact_reviews WHERE contact_hash = $1', [req.params.id]);
    else {
      await client.query(
        `INSERT INTO probashi_shield.scam_contact_reviews (contact_hash, status, reviewer_id, reason) VALUES ($1, $2, $3, $4)
         ON CONFLICT (contact_hash) DO UPDATE SET status = $2, reviewer_id = $3, reason = $4, reviewed_at = now()`,
        [req.params.id, status, req.user.id, reason],
      );
    }
    await logAudit({ actorId: req.user.id, action: 'SCAM_CONTACT_REVIEWED', entityType: 'scam_contact_report', entityId: contact.first_id,
      details: { status, reason, reporters: contact.reporters } }, client);
    return true;
  });
  if (!found) return res.status(404).json({ error: 'Contact unavailable.' });
  return res.json({ status });
});

// Fees on each route (destination and the licence the papers name), from each worker's latest document audit.
// A route is flagged when its average fee in the last 30 days is a quarter or more above the 180 days before.
router.get('/route-fees', async (_req, res) => {
  const { rows } = await pool.query(
    `WITH latest AS (
       SELECT DISTINCT ON (d.worker_id, a.details->>'destinationCountry', upper(a.details->>'agencyLicenseClaimed'))
              a.details->>'destinationCountry' AS country, upper(a.details->>'agencyLicenseClaimed') AS licence,
              (a.details->>'chargedFeeBdt')::numeric AS fee, ${overchargeMultiple} AS multiple, a.created_at
       FROM probashi_shield.audit_checks a JOIN probashi_shield.documents d ON d.id = a.document_id
       WHERE a.check_type = 'document_forensics' AND jsonb_typeof(a.details->'chargedFeeBdt') = 'number'
         AND a.details->>'destinationCountry' IS NOT NULL
       ORDER BY d.worker_id, a.details->>'destinationCountry', upper(a.details->>'agencyLicenseClaimed'), a.created_at DESC)
     SELECT country, licence, count(*)::int AS audits, round(avg(multiple), 2)::float AS avg_multiple,
            count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS recent,
            round(avg(fee) FILTER (WHERE created_at > now() - interval '30 days'))::float AS recent_avg_fee,
            round(avg(fee) FILTER (WHERE created_at <= now() - interval '30 days' AND created_at > now() - interval '210 days'))::float AS earlier_avg_fee
     FROM latest GROUP BY country, licence ORDER BY avg_multiple DESC NULLS LAST, audits DESC LIMIT 50`,
  );
  return res.json({ routes: rows.map(row => ({
    ...row,
    rising: row.recent >= 2 && row.earlier_avg_fee > 0 && row.recent_avg_fee >= 1.25 * row.earlier_avg_fee,
  })) });
});

module.exports = router;
