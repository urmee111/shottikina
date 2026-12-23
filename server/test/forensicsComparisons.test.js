const assert = require('node:assert/strict');
const { test } = require('node:test');
const { runCrossDocumentAudit } = require('../services/forensicsEngine');
const { compareNames } = require('../services/nameMatch');

const agencies = [
  { id: 1, license_no: 'DEMO-RL-001', name: 'Demo Padma Recruitment', status: 'verified' },
  { id: 2, license_no: 'DEMO-RL-002', name: 'Demo Meghna Placement', status: 'verified' },
];
const corridors = [{ id: 1, country: 'Malaysia', max_legal_fee_bdt: 78990, min_expected_salary_bdt: 30000, max_expected_salary_bdt: 60000 }];
const doc = (id, type, data) => ({ id, doc_type: type, extraction_status: 'confirmed', extracted_data: { destination_country: 'Malaysia', ...data } });
const audit = documents => runCrossDocumentAudit({ documents, agencies, corridors });
const codes = report => report.mismatches.map(({ code, severity }) => `${code}:${severity}`);

test('name comparison separates spelling and transliteration differences from different names', () => {
  assert.equal(compareNames('Demo Padma Recruitment Ltd.', 'demo padma recruitment'), 'same');
  assert.equal(compareNames('Plantation Workers', 'Plantation Worker'), 'same');
  assert.equal(compareNames('Demo Meghna Placement', 'Demo Megna Placement'), 'variant');
  assert.equal(compareNames('Padma Recruiting Agency', 'Demo Padma Recruitment'), 'variant');
  assert.equal(compareNames('Demo Padma Recruitment', 'Padma Recruiting Agency'), 'variant');
  assert.equal(compareNames('ডেমো পদ্মা রিক্রুটমেন্ট', 'Demo Padma Recruitment'), 'incomparable');
  assert.equal(compareNames('Demo Padma Recruitment', 'Demo Meghna Placement'), 'different');
  assert.equal(compareNames('Kuala Builders', 'Demo Malaysia Plantation Works'), 'different');
  assert.equal(compareNames('', 'Demo Padma Recruitment'), null);
});

test('a valid licence quoted under another agency name is a warning that names both', () => {
  const report = audit([doc(1, 'receipt', { agency_license: 'DEMO-RL-001', agency_name: 'Demo Meghna Placement', total_fee_bdt: 70000 })]);
  assert.deepEqual(codes(report), ['AGENCY_NAME_MISMATCH:warning']);
  assert.equal(report.mismatches[0].registryName, 'Demo Padma Recruitment');
  assert.equal(report.mismatches[0].license, 'DEMO-RL-001');
  assert.match(report.explanationText, /"Demo Meghna Placement", but license DEMO-RL-001 belongs to "Demo Padma Recruitment"/);
});

test('spelling and script differences ask for confirmation instead of reporting fraud', () => {
  const variant = audit([doc(1, 'receipt', { agency_license: 'DEMO-RL-002', agency_name: 'Megna Placements Ltd', total_fee_bdt: 70000 })]);
  assert.deepEqual(codes(variant), ['AGENCY_NAME_UNCONFIRMED:review']);
  assert.match(variant.explanationText, /spelling or transliteration difference/);
  const bangla = audit([doc(1, 'receipt', { agency_license: 'DEMO-RL-001', agency_name: 'ডেমো পদ্মা রিক্রুটমেন্ট', total_fee_bdt: 70000 })]);
  assert.deepEqual(codes(bangla), ['AGENCY_NAME_UNCONFIRMED:review']);
  const exact = audit([doc(1, 'receipt', { agency_license: 'demo rl 001', agency_name: 'DEMO PADMA RECRUITMENT LIMITED', total_fee_bdt: 70000 })]);
  assert.deepEqual(exact.mismatches, []);
});

test('employer and job title are compared across documents', () => {
  const base = { employer_name: 'Demo Malaysia Plantation Works', job_title: 'Plantation Worker', monthly_salary_bdt: 40000 };
  const consistent = audit([
    doc(1, 'job_offer', base),
    doc(2, 'contract', { ...base, employer_name: 'Demo Malaysia Plantation Works Sdn Bhd', job_title: 'Plantation Workers' }),
  ]);
  assert.deepEqual(consistent.mismatches, []);
  const conflicting = audit([
    doc(1, 'job_offer', base),
    doc(2, 'contract', { ...base, employer_name: 'Kuala Builders', job_title: 'Construction Helper' }),
  ]);
  assert.deepEqual(codes(conflicting), ['EMPLOYER_MISMATCH:warning', 'JOB_TITLE_MISMATCH:warning']);
  assert.match(conflicting.explanationText, /different employers.*different job titles/);
  const typo = audit([doc(1, 'job_offer', base), doc(2, 'contract', { ...base, employer_name: 'Demo Malaysia Plantaton Works' })]);
  assert.deepEqual(codes(typo), ['EMPLOYER_NAME_VARIANT:review']);
});

test('a salary outside the corridor range is flagged for review, labelled as synthetic', () => {
  const low = audit([doc(1, 'job_offer', { monthly_salary_bdt: 18000 })]);
  assert.deepEqual(codes(low), ['SALARY_OUTSIDE_CORRIDOR_RANGE:review']);
  assert.deepEqual(low.mismatches[0].range, { min: 30000, max: 60000 });
  assert.match(low.explanationText, /synthetic demo data/);
  assert.deepEqual(audit([doc(1, 'job_offer', { monthly_salary_bdt: 45000 })]).mismatches, []);
  assert.deepEqual(codes(audit([doc(1, 'job_offer', { monthly_salary_bdt: 250000 })])), ['SALARY_OUTSIDE_CORRIDOR_RANGE:review']);
});

test('documents awaiting confirmation are not compared', () => {
  const pending = { ...doc(2, 'contract', { employer_name: 'Kuala Builders' }), extraction_status: 'needs_confirmation' };
  const report = audit([doc(1, 'job_offer', { employer_name: 'Demo Malaysia Plantation Works' }), pending]);
  assert.deepEqual(report.mismatches, []);
  assert.equal(report.needsConfirmation, true);
});

test('a receipt for more than the fee in the contract is a warning; a smaller instalment is not', () => {
  const hidden = audit([
    doc(1, 'contract', { total_fee_bdt: 70000, monthly_salary_bdt: 45000 }),
    doc(2, 'receipt', { total_fee_bdt: 250000 }),
  ]);
  assert.deepEqual(codes(hidden), ['RECEIPT_ABOVE_AGREED_FEE:warning']);
  assert.deepEqual(hidden.mismatches[0].claims.map(({ documentIds }) => documentIds), [[1], [2]]);
  assert.match(hidden.explanationText, /more than the 70,000 BDT written in the employment document/);
  assert.equal(hidden.chargedFeeBdt, 250000, 'the receipt still drives the fee verdict');

  const instalment = audit([
    doc(1, 'contract', { total_fee_bdt: 70000, monthly_salary_bdt: 45000 }),
    doc(2, 'receipt', { total_fee_bdt: 30000 }),
  ]);
  assert.deepEqual(instalment.mismatches, []);
  assert.deepEqual(audit([doc(2, 'receipt', { total_fee_bdt: 250000 })]).mismatches, [], 'nothing to compare without an agreed fee');
});

test('visa expiry is checked against the departure date: expired, before departure, or too close after', () => {
  const { runCrossDocumentAudit: audit, normalizeDocumentData } = require('../services/forensicsEngine');
  const now = new Date('2026-12-14T12:00:00Z');
  const docs = (visa, flight) => [
    { id: 1, doc_type: 'visa', extraction_status: 'confirmed', extracted_data: { visa_expiry_date: visa } },
    { id: 2, doc_type: 'other', extraction_status: 'confirmed', extracted_data: { departure_date: flight } },
  ];
  const visaCheck = report => report.mismatches.find(m => m.field === 'visa_expiry_date');

  const before = audit({ documents: docs('2027-01-10', '2027-01-20'), now });
  assert.equal(visaCheck(before).code, 'VISA_EXPIRES_BEFORE_DEPARTURE');
  assert.equal(visaCheck(before).severity, 'warning');
  assert.deepEqual(visaCheck(before).claims.map(c => c.value), ['2027-01-10', '2027-01-20']);
  assert.match(before.explanationText, /visa expires on 2027-01-10, before the 2027-01-20 departure/);

  const close = audit({ documents: docs('2027-02-01', '2027-01-20'), now });
  assert.equal(visaCheck(close).code, 'VISA_EXPIRES_SOON_AFTER_DEPARTURE');
  assert.equal(visaCheck(close).severity, 'review');
  assert.equal(visaCheck(close).marginDays, 12);

  assert.equal(visaCheck(audit({ documents: docs('2027-06-01', '2027-01-20'), now })), undefined);
  assert.equal(visaCheck(audit({ documents: docs('2026-12-01', null), now })).code, 'VISA_EXPIRED');
  assert.equal(visaCheck(audit({ documents: docs(null, '2027-01-20'), now })), undefined);
  // A visa awaiting the worker's confirmation is not used.
  const pending = docs('2027-01-10', '2027-01-20');
  pending[0].extraction_status = 'needs_confirmation';
  assert.equal(visaCheck(audit({ documents: pending, now })), undefined);

  assert.equal(normalizeDocumentData({ visa_expiry_date: '২০২৭-০১-১০' }).visa_expiry_date, '2027-01-10');
  assert.throws(() => normalizeDocumentData({ departure_date: '2027-02-30' }), /YYYY-MM-DD/);
  assert.throws(() => normalizeDocumentData({ departure_date: '20/01/2027' }), /YYYY-MM-DD/);
});

test("an agent's spoken promise is set against the papers: a worse paper is a finding, a match is not", () => {
  const promise = data => doc(9, 'verbal_promise', data);
  const ringgit = amount => ({ monthly_salary_foreign: amount, salary_currency: 'MYR' });
  const lower = audit([promise({ ...ringgit(1500), promise_date: '2026-11-02' }), doc(1, 'contract', ringgit(1000))]);
  assert.deepEqual(codes(lower), ['PROMISE_SALARY_LOWER:warning']);
  assert.deepEqual(lower.mismatches[0].claims, [{ value: '1,500 MYR', documentIds: [9] }, { value: '1,000 MYR', documentIds: [1] }]);
  assert.equal(lower.promiseChecks[0].saidOn, '2026-11-02');
  assert.deepEqual(lower.promiseChecks[0].rows.map(({ field, result }) => [field, result]),
    [['monthly_salary_foreign', 'broken'], ['destination_country', 'match']]);

  assert.deepEqual(codes(audit([promise(ringgit(1500)), doc(1, 'contract', ringgit(1500))])), []);
  assert.deepEqual(codes(audit([promise(ringgit(1500)), doc(1, 'contract', ringgit(1800))])), [], 'better than promised');
  // Different currencies are never compared.
  const sar = audit([promise(ringgit(1500)), doc(1, 'contract', { monthly_salary_foreign: 1000, salary_currency: 'SAR' })]);
  assert.deepEqual(codes(sar), []);
  assert.equal(sar.promiseChecks[0].rows[0].result, 'not_found');

  const rest = audit([
    promise({ destination_country: 'মালয়েশিয়া', total_fee_bdt: 70000, job_title: 'Electrician' }),
    doc(1, 'contract', { destination_country: 'Cambodia', job_title: 'Construction Helper' }),
    doc(2, 'receipt', { destination_country: 'Cambodia', total_fee_bdt: 250000 }),
  ]);
  assert.deepEqual(codes(rest), ['PROMISE_FEE_HIGHER:warning', 'PROMISE_COUNTRY_DIFFERENT:warning', 'PROMISE_JOB_DIFFERENT:warning']);
});

test('a promise never counts as a paper: no fee verdict, salary conflict or licence check comes from it', () => {
  const report = audit([doc(9, 'verbal_promise', { total_fee_bdt: 450000, agency_license: 'RL-9911', monthly_salary_bdt: 40000 }), doc(1, 'contract', { monthly_salary_bdt: 45000 })]);
  assert.equal(report.chargedFeeBdt, null);
  assert.equal(report.feeVerdict, null);
  assert.deepEqual(report.agencyChecks, []);
  assert.deepEqual(report.mismatches, []);
});

test('promise and foreign salary fields are validated, and absent ones leave the stored data unchanged', () => {
  const { normalizeDocumentData } = require('../services/forensicsEngine');
  const data = normalizeDocumentData({ monthly_salary_foreign: '১,৫০০', salary_currency: 'myr', promise_text: ' ১৫০০ রিঙ্গিত\nবলেছে ', promise_date: '2026-11-02' });
  assert.deepEqual([data.monthly_salary_foreign, data.salary_currency, data.promise_text, data.promise_date], [1500, 'MYR', '১৫০০ রিঙ্গিত বলেছে', '2026-11-02']);
  assert.equal('promise_text' in normalizeDocumentData({ job_title: 'Cook' }), false);
  assert.throws(() => normalizeDocumentData({ monthly_salary_foreign: 1500 }), /together with its currency/);
  assert.throws(() => normalizeDocumentData({ monthly_salary_foreign: 1500, salary_currency: 'XYZ' }), /together with its currency/);
  assert.throws(() => normalizeDocumentData({ promise_text: 'x'.repeat(1001) }), /at most 1000/);
  assert.throws(() => normalizeDocumentData({ promise_date: '2026-11-02' }), /at least one field/);
});

test('two papers with different salaries in the same foreign currency disagree', () => {
  const report = audit([
    doc(1, 'job_offer', { monthly_salary_foreign: 1500, salary_currency: 'MYR' }),
    doc(2, 'contract', { monthly_salary_foreign: 1000, salary_currency: 'MYR' }),
  ]);
  assert.deepEqual(codes(report), ['SALARY_MISMATCH:warning']);
});

test('a contract handed over abroad is set against the one signed in Bangladesh: worse terms are a contract switch', () => {
  const signed = { employer_name: 'Demo Malaysia Plantation Works', job_title: 'Plantation Worker', monthly_salary_foreign: 1700, salary_currency: 'MYR', work_hours_per_day: 8 };
  const abroad = data => doc(9, 'contract_abroad', { ...signed, ...data });
  const switched = audit([
    doc(1, 'contract', signed),
    abroad({ employer_name: 'Kuala Builders', job_title: 'Construction Helper', monthly_salary_foreign: 1200, work_hours_per_day: 12 }),
  ]);
  assert.deepEqual(codes(switched), ['CONTRACT_SALARY_LOWER:warning', 'CONTRACT_HOURS_LONGER:warning', 'CONTRACT_JOB_DIFFERENT:warning', 'CONTRACT_EMPLOYER_DIFFERENT:warning']);
  assert.deepEqual(switched.mismatches[0].claims, [{ value: '1,700 MYR', documentIds: [1] }, { value: '1,200 MYR', documentIds: [9] }]);
  assert.deepEqual(switched.mismatches[1].claims.map(({ value }) => value), ['8 h', '12 h']);
  assert.match(switched.explanationText, /contract given abroad \(#9\) says "1,200 MYR"/);

  assert.deepEqual(codes(audit([doc(1, 'contract', signed), abroad({})])), [], 'the same terms');
  assert.deepEqual(codes(audit([doc(1, 'contract', signed), abroad({ monthly_salary_foreign: 1900, work_hours_per_day: 7 })])), [], 'better terms');
  const spelled = audit([doc(1, 'contract', signed), abroad({ employer_name: 'Demo Malaysia Plantaton Works' })]);
  assert.deepEqual(codes(spelled), [], 'a spelling difference asks for a check, it is not a finding');
  assert.equal(spelled.switchChecks[0].rows.find(({ field }) => field === 'employer_name').result, 'unclear');
});

test('without a contract from home, the other employment papers are what was signed; the contract abroad feeds no other check', () => {
  const report = audit([
    doc(1, 'job_offer', { monthly_salary_bdt: 45000, agency_license: 'DEMO-RL-001' }),
    doc(9, 'contract_abroad', { monthly_salary_bdt: 30000, agency_license: 'DEMO-RL-002', employer_name: 'Kuala Builders' }),
  ]);
  assert.deepEqual(codes(report), ['CONTRACT_SALARY_LOWER:warning']);
  assert.deepEqual(report.agencyChecks.map(({ license }) => license), ['DEMO-RL-001']);
  assert.equal(report.switchChecks[0].rows.find(({ field }) => field === 'employer_name').result, 'not_found');
  assert.deepEqual(audit([doc(9, 'contract_abroad', { monthly_salary_bdt: 30000 })]).switchChecks[0].rows.map(({ result }) => result), ['not_found']);
});

test('working hours are kept to half hours from 0.5 to 24', () => {
  const { normalizeDocumentData } = require('../services/forensicsEngine');
  assert.equal(normalizeDocumentData({ work_hours_per_day: '৮' }).work_hours_per_day, 8);
  assert.equal(normalizeDocumentData({ work_hours_per_day: 9.5 }).work_hours_per_day, 9.5);
  assert.equal('work_hours_per_day' in normalizeDocumentData({ job_title: 'Cook' }), false);
  for (const hours of [0, 25, 8.25, 'eight']) assert.throws(() => normalizeDocumentData({ job_title: 'Cook', work_hours_per_day: hours }), /work_hours_per_day/);
  assert.equal('work_hours_per_day' in normalizeDocumentData({ ...Object.fromEntries(['employer_name', 'agency_name', 'agency_license', 'destination_country', 'job_title', 'monthly_salary_bdt', 'total_fee_bdt', 'visa_expiry_date', 'departure_date', 'has_salary_clause'].map(key => [key, null])), job_title: 'Cook', is_blurry_or_unclear: false, work_hours_per_day: 30 }, true), false, 'a model answer out of range is dropped');
});
