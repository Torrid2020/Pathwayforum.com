import test from 'node:test';
import assert from 'node:assert/strict';
import { emailTypo } from '../assets/email-typos.mjs';
import { tokenEmail, readToken } from '../assets/newsletter-confirm.mjs';
import { makeConfirmToken } from '../server/forms-core.mjs';

const fix = email => emailTypo(email)?.suggestion;

test('typo check: a doubled ending is caught and fixed', () => {
  assert.equal(fix('nenabunlele@gmail.com.com'), 'nenabunlele@gmail.com');
  assert.equal(fix('a@mak.ac.ug.ug'), 'a@mak.ac.ug');
  assert.equal(fix('a@gmail..com'), 'a@gmail.com');
});

test('typo check: common misspellings of big email providers are caught', () => {
  for (const [typed, meant] of [['gmial.com', 'gmail.com'], ['gmal.com', 'gmail.com'], ['gamil.com', 'gmail.com'], ['gnail.com', 'gmail.com'], ['gmail.co', 'gmail.com'], ['gmail.con', 'gmail.com'], ['yaho.com', 'yahoo.com'], ['hotmial.com', 'hotmail.com'], ['hotmail.cm', 'hotmail.com'], ['outlok.com', 'outlook.com'], ['icloud.co', 'icloud.com']]) assert.equal(fix('a@' + typed), 'a@' + meant, typed);
});

test('typo check: a missing dot is caught', () => {
  assert.equal(fix('a@gmailcom'), 'a@gmail.com');
  assert.equal(fix('a@yahoo'), 'a@yahoo.com');
  assert.ok(emailTypo('a@somecompany'));
  assert.equal(fix('a@company.con'), 'a@company.com');
});

test('typo check: correct addresses, including Ugandan ones, are left alone', () => {
  for (const ok of ['a@gmail.com', 'a@yahoo.com', 'a@ymail.com', 'a@mail.com', 'a@live.com', 'a@me.com', 'a@yahoo.co.uk', 'a@mak.ac.ug', 'a@stud.mak.ac.ug', 'a@ucu.ac.ug', 'a@mtn.co.ug', 'a@unicef.org', 'a@gmx.com', 'a@company.cm', 'a@pathwayforum.com', 'A.Name+jobs@Gmail.com', '', 'no-at-sign']) assert.equal(emailTypo(ok), null, ok);
});

test('confirmation page reads the token after # and shows the address', async () => {
  const token = await makeConfirmToken({ BREVO_API_KEY: 'k' }, { email: 'sam@example.com', firstName: 'Sam' });
  assert.equal(readToken('#t=' + token), token);
  assert.equal(readToken(''), '');
  assert.equal(tokenEmail(token), 'sam@example.com');
  assert.equal(tokenEmail('garbage'), '');
});
