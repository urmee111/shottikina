import { expect, prepareDatabase, signIn, test } from './fixtures.js';

// Ask an expert: a worker asks with an evidence summary, a volunteer (caseworker) answers and allows their name.
test('a worker asks an expert and a volunteer answers', async ({ newPerson, t, axe }) => {
  const { users } = prepareDatabase();
  const question = `Can the agent keep my passport after the visa? (synthetic, ${test.info().project.name})`;

  const rahim = await newPerson();
  await signIn(rahim, users.rahim, 'worker');
  await rahim.goto('/ask');
  await expect(rahim.getByRole('heading', { name: t('ask.title') })).toBeVisible();
  await rahim.locator('#ask-question').fill(question);
  await rahim.getByLabel(t('ask.sharePack')).check();
  await rahim.getByRole('button', { name: t('ask.send') }).click();
  await expect(rahim.getByText(t('s.questionSent'))).toBeVisible();
  await expect(rahim.getByRole('listitem').filter({ hasText: question })).toContainText(t('ask.status.open'));
  await axe(rahim, 'ask an expert');

  const volunteer = await newPerson();
  await signIn(volunteer, users.caseworker, 'caseworker');
  await volunteer.goto('/ask');
  const item = volunteer.getByRole('listitem').filter({ hasText: question });
  await expect(item).toContainText(t('ask.pack'));
  await item.getByLabel(t('ask.answer'), { exact: true }).fill('No. Keeping a passport is not allowed. Ask for it back in writing and call the embassy.');
  await item.getByLabel(t('ask.showName')).check();
  await item.getByLabel(t('ask.organisation'), { exact: true }).fill('Synthetic NGO');
  await item.getByRole('button', { name: t('ask.sendAnswer') }).click();
  await expect(item).toContainText(t('ask.status.answered'));
  await axe(volunteer, 'expert queue');

  await rahim.reload();
  await expect(rahim.getByRole('listitem').filter({ hasText: question }))
    .toContainText(t('ask.answeredBy', { name: `${users.caseworker.name}, Synthetic NGO` }));
});
