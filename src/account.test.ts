import { expect, test } from 'vitest';
import { accountError } from './account';

const say = (code: string) => accountError({ code });

test('a sign-in that stops half way is never silent', () => {
  expect(say('auth/popup-closed-by-user')).toMatch(/وقف الدخول/);
  expect(say('auth/user-cancelled')).toMatch(/وقف الدخول/);
  expect(say('SIGN_IN_CANCELED')).toMatch(/وقف الدخول/); // the Android app's word for it
  expect(say('slow')).toMatch(/النت بطيء/);
  expect(say('anything-else')).toBeTruthy();
});

test('a second tap that replaces the first says nothing', () => {
  expect(say('auth/cancelled-popup-request')).toBeNull();
});
