import { expect, prepareDatabase, test } from './fixtures.js';

// Phone sign-in on screen. CI has no SMS service, so the browser's calls to the phone routes are answered here:
// the route tests on the server (server/test/otp.test.js) cover Twilio and the accounts. The "known number" answer
// is a real session, fetched from the email sign-in, so the page after it is the real one.
test('a worker signs in with a phone number and an SMS code', async ({ newPerson, t, axe }) => {
  const { users } = prepareDatabase();
  const person = await newPerson();
  const sent = [];
  await person.route('**/api/auth/phone', route => route.fulfill({ json: { enabled: true } }));
  await person.route('**/api/auth/phone/start', route => {
    sent.push(route.request().postDataJSON().phone);
    return route.fulfill({ status: 202, json: { sent: true } });
  });
  await person.route('**/api/auth/phone/verify', (route) => {
    if (route.request().postDataJSON().code !== '123456') {
      return route.fulfill({ status: 401, json: { error: 'That code is wrong or has expired.', code: 'otpWrong' } });
    }
    const login = route.request().url().replace('/phone/verify', '/login');
    return route.fetch({ url: login, postData: JSON.stringify({ email: users.rahim.email, password: users.rahim.password }) })
      .then(response => route.fulfill({ response }));
  });

  await person.goto('/login');
  await person.getByRole('tab', { name: t('phone.tab') }).click();
  await person.getByLabel(t('phone.number')).fill('01712345678');
  await axe(person, 'phone sign-in');
  await person.getByRole('button', { name: t('phone.send') }).click();
  await expect(person.getByText(t('phone.sent', { phone: '01712345678' }))).toBeVisible();
  expect(sent).toEqual(['01712345678']);

  await person.getByLabel(t('phone.code')).fill('000000');
  await person.getByRole('button', { name: t('phone.verify') }).click();
  await expect(person.getByText(t('phone.err.otpWrong'))).toBeVisible();
  await person.getByLabel(t('phone.code')).fill('123456');
  await person.getByRole('button', { name: t('phone.verify') }).click();
  await expect(person).toHaveURL(/\/forensics$/);
});
