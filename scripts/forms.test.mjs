import test from 'node:test';
import assert from 'node:assert/strict';
import { sendForm, formsReady, FORM_ENDPOINT } from '../assets/forms.mjs';

const KEY = '3c7ee2c1-1111-4222-8333-444455556666';
const okFetch = (log) => async (url, init) => { log.push({ url, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({ success: true }) }; };

test('formsReady only accepts a real-looking access key', () => {
  assert.equal(formsReady(''), false);
  assert.equal(formsReady('not-a-key'), false);
  assert.equal(formsReady(KEY), true);
});

test('sendForm posts the fields and the visitor email as reply address', async () => {
  const log = [];
  const result = await sendForm({ subject: 'Hello', fields: { Name: 'Amina', Message: 'Hi' }, replyTo: 'amina@example.com', key: KEY, fetchImpl: okFetch(log) });
  assert.deepEqual(result, { ok: true });
  assert.equal(log[0].url, FORM_ENDPOINT);
  assert.equal(log[0].body.access_key, KEY);
  assert.equal(log[0].body.subject, 'Hello');
  assert.equal(log[0].body.email, 'amina@example.com');
  assert.equal(log[0].body.Name, 'Amina');
});

test('a filled honeypot looks like success but sends nothing', async () => {
  const log = [];
  const result = await sendForm({ subject: 'x', fields: {}, honeypot: 'spam', key: KEY, fetchImpl: okFetch(log) });
  assert.equal(result.ok, true);
  assert.equal(log.length, 0);
});

test('without an access key nothing is sent and the caller is told', async () => {
  const log = [];
  const result = await sendForm({ subject: 'x', fields: {}, key: '', fetchImpl: okFetch(log) });
  assert.deepEqual(result, { ok: false, reason: 'not-configured' });
  assert.equal(log.length, 0);
});

test('network and service failures are reported, not thrown', async () => {
  const down = await sendForm({ subject: 'x', fields: {}, key: KEY, fetchImpl: async () => { throw new Error('offline'); } });
  assert.deepEqual(down, { ok: false, reason: 'network' });
  const refused = await sendForm({ subject: 'x', fields: {}, key: KEY, fetchImpl: async () => ({ ok: false, json: async () => ({ success: false, message: 'Invalid key' }) }) });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'rejected');
  assert.equal(refused.message, 'Invalid key');
});

test('very long fields are cut before sending', async () => {
  const log = [];
  await sendForm({ subject: 'x', fields: { Message: 'a'.repeat(9000) }, key: KEY, fetchImpl: okFetch(log) });
  assert.equal(log[0].body.Message.length, 5000);
});
