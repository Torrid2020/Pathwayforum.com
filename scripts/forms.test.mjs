import test from 'node:test';
import assert from 'node:assert/strict';
import { sendForm, fixableMessage, FORM_ENDPOINT } from '../assets/forms.mjs';

const reply = (status, body) => async (url, init) => ({ ok: status < 400, status, json: async () => body, _url: url, _init: init });

test('sendForm posts kind, data and the human-check token to our own endpoint', async () => {
  const log = [];
  const result = await sendForm({ kind: 'contact', data: { name: 'Amina' }, token: 'tok', fetchImpl: async (url, init) => { log.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => ({ ok: true }) }; } });
  assert.deepEqual(result, { ok: true });
  assert.equal(log[0].url, FORM_ENDPOINT);
  assert.deepEqual(log[0].body, { kind: 'contact', data: { name: 'Amina' }, token: 'tok' });
});

test('a filled honeypot looks like success but sends nothing', async () => {
  let called = 0;
  const result = await sendForm({ kind: 'contact', data: {}, honeypot: 'spam', token: 't', fetchImpl: async () => { called++; } });
  assert.equal(result.ok, true);
  assert.equal(called, 0);
});

test('no human-check token means nothing is sent', async () => {
  let called = 0;
  const result = await sendForm({ kind: 'contact', data: {}, token: '', fetchImpl: async () => { called++; } });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'human-check');
  assert.equal(called, 0);
});

test('server problems and network failures are reported', async () => {
  const bad = await sendForm({ kind: 'contact', data: {}, token: 't', fetchImpl: reply(422, { ok: false, error: 'Please fill in every required field.' }) });
  assert.deepEqual([bad.ok, bad.reason, bad.status], [false, 'rejected', 422]);
  assert.equal(fixableMessage(bad), 'Please fill in every required field.');
  const down = await sendForm({ kind: 'contact', data: {}, token: 't', fetchImpl: reply(500, { ok: false, error: 'Something went wrong.' }) });
  assert.equal(fixableMessage(down), '', 'a server fault is not something the visitor can fix');
  const offline = await sendForm({ kind: 'contact', data: {}, token: 't', fetchImpl: async () => { throw new Error('offline'); } });
  assert.equal(offline.reason, 'network');
  assert.equal(fixableMessage(offline), '');
});
