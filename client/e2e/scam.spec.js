import { expect, prepareDatabase, signIn, test } from './fixtures.js';

// The scam message check in the browser, with the page's own synthetic examples: a scam is high risk with its
// warning signs, a fair offer from a verified agency is low risk, and a nominee can use the check too.
test('the scam check flags a scam message and passes a fair offer', async ({ newPerson, t, axe }) => {
  const { users } = prepareDatabase();
  const rahim = await newPerson();
  await signIn(rahim, users.rahim, 'worker');
  await rahim.getByRole('link', { name: t('nav.scam') }).filter({ visible: true }).first().click();
  await expect(rahim.getByRole('heading', { name: t('scam.title') })).toBeVisible();
  await axe(rahim, 'scam check, empty');

  await rahim.getByRole('button', { name: t('scam.example.bn') }).click();
  await rahim.getByRole('button', { name: t('scam.check') }).click();
  await expect(rahim.getByRole('heading', { name: t('scam.level.high') })).toBeVisible();
  for (const code of ['guarantee', 'advancePayment', 'passportRetention', 'feeAboveCap']) {
    await expect(rahim.getByText(t(`scam.code.${code}`), { exact: true })).toBeVisible();
  }
  await expect(rahim.getByText('01700000000')).toHaveCount(0);
  await rahim.getByText(t('trace.show')).click();
  await expect(rahim.getByText(t('trace.scamNotStored'))).toBeVisible();
  await axe(rahim, 'scam check, high risk');
  await rahim.screenshot({ path: test.info().outputPath('scam-high.png'), fullPage: true });

  // Reporting the message's numbers needs consent; only a masked hint comes back (the other project may report first).
  const reportButton = rahim.getByRole('button', { name: t('scam.reportContacts.send') });
  await reportButton.click();
  await expect(rahim.getByText(t('scam.reportContacts.needConsent'))).toBeVisible();
  await rahim.getByLabel(t('scam.reportContacts.consent')).check();
  await reportButton.click();
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reported = new RegExp(`${escape(t('scam.reportContacts.done', { list: '01•••••••00' }))}|${escape(t('scam.reportContacts.already'))}`);
  await expect(rahim.getByRole('status').filter({ hasText: reported })).toBeVisible();
  await expect(rahim.getByText('01700000000')).toHaveCount(0);

  // Being asked later whether they paid is the worker's own choice; nothing is kept until they press it.
  await rahim.getByRole('button', { name: t('followUp.offer') }).click();
  const askLater = new RegExp(escape(t('followUp.set', { date: 'DATE' })).replace('DATE', '.+'));
  await expect(rahim.getByRole('status').filter({ hasText: askLater })).toBeVisible();

  await rahim.getByRole('button', { name: t('scam.example.legit') }).click();
  await rahim.getByRole('button', { name: t('scam.check') }).click();
  await expect(rahim.getByRole('heading', { name: t('scam.level.low') })).toBeVisible();
  await expect(rahim.getByText(t('scam.positive.licenceVerified'))).toBeVisible();

  // A screenshot needs consent before it is sent; with no Gemini key in CI the reader asks for the text instead.
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  await rahim.getByLabel(t('scam.shot.file')).setInputFiles({ name: 'ad.png', mimeType: 'image/png', buffer: png });
  await rahim.getByRole('button', { name: t('scam.shot.read') }).click();
  await expect(rahim.getByRole('alert').filter({ hasText: t('scam.shot.consent') })).toBeVisible();
  await rahim.getByLabel(t('scam.shot.consent')).check();
  await rahim.getByRole('button', { name: t('scam.shot.read') }).click();
  await expect(rahim.getByText(t('scam.shot.error.screenshotUnreadable'))).toBeVisible();
  await axe(rahim, 'scam check, screenshot reader');

  const fatema = await newPerson();
  await signIn(fatema, users.fatema, 'nominee');
  await expect(fatema.getByRole('link', { name: t('nav.scam') }).filter({ visible: true }).first()).toBeVisible();
});

// A follow-up that is due is asked on whatever page the worker opens, and the answer shows in the public totals,
// where demo accounts are not counted.
test('a worker is asked whether they paid after a high-risk check, and the method page counts the answer', async ({ newPerson, t, axe }) => {
  const { users } = prepareDatabase();
  const worker = await newPerson();
  await signIn(worker, users.reporterA, 'worker');
  const prompt = worker.getByRole('region', { name: t('followUp.question') });
  await expect(prompt).toBeVisible();
  await axe(worker, 'follow-up question');
  await worker.goto('/method');
  await expect(worker.getByText(t('method.followUpTotals', { asked: 1, notPaid: 0, paid: 0, skipped: 0 }))).toBeVisible();

  await prompt.getByRole('button', { name: t('followUp.answer.not_paid') }).click();
  await expect(worker.getByRole('status').filter({ hasText: t('followUp.thanks.not_paid') })).toBeVisible();
  await expect(prompt).toHaveCount(0);
  await worker.reload();
  await expect(worker.getByText(t('method.followUpTotals', { asked: 1, notPaid: 1, paid: 0, skipped: 0 }))).toBeVisible();
  await expect(worker.getByRole('region', { name: t('followUp.question') })).toHaveCount(0);
});
