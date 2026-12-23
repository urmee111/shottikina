const assert = require('node:assert/strict');
const { test } = require('node:test');
const { signedSalaries } = require('../services/forensicsEngine');
const { wageLog } = require('../services/wageLog');

const doc = (id, type, data, status = 'confirmed') => ({ id, doc_type: type, extraction_status: status, extracted_json: data });

test('the salary signed for is the highest a home paper states per currency; promises, contracts abroad and unconfirmed papers do not count', () => {
  const salaries = signedSalaries([
    doc(1, 'contract', { monthly_salary_foreign: 1700, salary_currency: 'MYR', monthly_salary_bdt: 52000 }),
    doc(2, 'contract', { monthly_salary_foreign: 1500, salary_currency: 'MYR' }),
    doc(3, 'job_offer', { monthly_salary_foreign: 2000, salary_currency: 'MYR' }),
    doc(4, 'contract_abroad', { monthly_salary_foreign: 1100, salary_currency: 'MYR' }),
    doc(5, 'verbal_promise', { monthly_salary_foreign: 2500, salary_currency: 'MYR' }),
    doc(6, 'contract', { monthly_salary_foreign: 3000, salary_currency: 'MYR' }, 'needs_confirmation'),
  ]);
  assert.deepEqual(salaries, [{ currency: 'BDT', amount: 52000, documentId: 1 }, { currency: 'MYR', amount: 1700, documentId: 1 }]);
  // Without a contract, the other employment papers are what was signed.
  assert.deepEqual(signedSalaries([doc(3, 'job_offer', { monthly_salary_foreign: 2000, salary_currency: 'MYR' })]),
    [{ currency: 'MYR', amount: 2000, documentId: 3 }]);
  assert.deepEqual(signedSalaries([]), []);
});

test('each month is paid, short or unpaid against the signed salary in its own currency, and the shortfalls add up', () => {
  const salaries = [{ currency: 'MYR', amount: 1700, documentId: 1 }];
  const log = wageLog([
    { month: '2026-09', amount: '1700.00', currency: 'MYR' },
    { month: '2026-10', amount: '1200.50', currency: 'MYR', note: 'Housing deducted' },
    { month: '2026-11', amount: '0.00', currency: 'MYR' },
    { month: '2026-12', amount: '1800.00', currency: 'MYR' },
    { month: '2026-12', amount: '30000.00', currency: 'BDT' },
  ], salaries);
  assert.deepEqual(log.entries.map(({ month, status, shortfall }) => [month, status, shortfall]), [
    ['2026-09', 'paid', 0], ['2026-10', 'short', 499.5], ['2026-11', 'unpaid', 1700], ['2026-12', 'paid', 0], ['2026-12', 'no_salary', null],
  ]);
  assert.equal(log.entries[1].note, 'Housing deducted');
  assert.equal(log.entries[1].documentId, 1);
  assert.deepEqual(log.owed, [{ currency: 'MYR', amount: 2199.5 }]);
  assert.deepEqual(wageLog([], salaries), { entries: [], salaries, owed: [] });
});
