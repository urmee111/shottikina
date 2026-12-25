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

// Read aloud (#23): a Bangla answer goes to the server's voice. Without a key the server answers 503, the device's
// own voice is used instead, and the server is not asked again in this session.
test('a Bangla answer is read aloud by the server voice, with the device voice as fallback', async ({ newPerson, t }) => {
  const { users } = prepareDatabase();
  const rahim = await newPerson();
  await signIn(rahim, users.rahim, 'worker');
  const spoken = [];
  await rahim.route('**/api/assistant/speech', route => {
    spoken.push(route.request().postDataJSON().text);
    return route.fulfill({ status: 503, json: { error: 'Read aloud is not set up on this server.', code: 'speechUnavailable' } });
  });
  await rahim.getByRole('button', { name: t('chat.fab') }).click();
  const chat = rahim.getByRole('dialog');
  await chat.getByRole('textbox', { name: t('chat.question'), exact: true }).fill('এজেন্সিকে কত টাকা ফি দিতে হবে?');
  await chat.getByRole('button', { name: t('chat.send') }).click();
  const readAloud = chat.getByRole('button', { name: t('chat.speak') }).last();
  await readAloud.click();
  await expect.poll(() => spoken.length).toBe(1);
  expect(spoken[0]).toMatch(/[\u0980-\u09ff]/);
  await readAloud.click();
  await rahim.waitForTimeout(300);
  expect(spoken.length).toBe(1);
});
