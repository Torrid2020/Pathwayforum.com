import test from 'node:test';
import assert from 'node:assert/strict';
import { handleForm, validate, compose, FormError } from '../server/forms-core.mjs';

const ENV = { BREVO_API_KEY: 'test-key', TURNSTILE_SECRET: 'test-secret', BREVO_LIST_ID: '7' };
const ORIGIN = 'https://pathwayforum.com';

// A pretend Cloudflare + Brevo that records every call.
function network({ human = true, brevoOk = true } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const body = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, body, headers: init.headers });
    if (url.includes('turnstile')) return { ok: true, json: async () => ({ success: human }) };
    return { ok: brevoOk, status: brevoOk ? 201 : 400, text: async () => '{}' };
  };
  return { calls, fetchImpl };
}
const post = (payload, headers = { Origin: ORIGIN }) => new Request('https://pathwayforum.com/api/forms', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(payload) });
const run = async (payload, net = network(), env = ENV, headers) => { const res = await handleForm({ request: post(payload, headers), env, fetchImpl: net.fetchImpl }); return { status: res.status, body: await res.json(), calls: net.calls }; };
const contact = { kind: 'contact', token: 'tok', data: { name: 'Amina Okello', email: 'amina@example.com', topic: 'A question', message: 'How do I apply for the scholarship?' } };
const mails = calls => calls.filter(c => c.url.endsWith('/smtp/email')).map(c => c.body);

test('contact form: inbox gets the message with the visitor as reply-to, and the visitor gets an auto-reply', async () => {
  const { status, body, calls } = await run(contact);
  assert.equal(status, 200); assert.equal(body.ok, true);
  const [inbox, auto] = mails(calls);
  assert.equal(inbox.to[0].email, 'info@pathwayforum.com');
  assert.equal(inbox.replyTo.email, 'amina@example.com');
  assert.match(inbox.textContent, /How do I apply/);
  assert.equal(auto.to[0].email, 'amina@example.com');
  assert.equal(auto.sender.email, 'info@pathwayforum.com');
  assert.match(auto.textContent, /Hi Amina/);
  assert.equal(calls.find(c => c.url.includes('turnstile')).body.secret, 'test-secret');
  assert.equal(calls.find(c => c.url.endsWith('/smtp/email')).headers['api-key'], 'test-key');
});

test('newsletter: adds the person to the list, tells the inbox, thanks the subscriber', async () => {
  const { status, calls } = await run({ kind: 'newsletter', token: 't', data: { email: 'sam@example.com' } });
  assert.equal(status, 200);
  const add = calls.find(c => c.url.endsWith('/contacts'));
  assert.deepEqual(add.body, { email: 'sam@example.com', listIds: [7], updateEnabled: true });
  const [inbox, thanks] = mails(calls);
  assert.equal(inbox.to[0].email, 'info@pathwayforum.com');
  assert.equal(thanks.to[0].email, 'sam@example.com');
  assert.match(thanks.textContent, /unsubscribe/i);
});

test('newsletter: an optional first name is saved to Brevo and used in the welcome email', async () => {
  const { status, calls } = await run({ kind: 'newsletter', token: 't', data: { firstName: 'Nena', email: 'nena@example.com' } });
  assert.equal(status, 200);
  const add = calls.find(c => c.url.endsWith('/contacts'));
  assert.deepEqual(add.body, { email: 'nena@example.com', listIds: [7], updateEnabled: true, attributes: { FIRSTNAME: 'Nena' } });
  const [inbox, thanks] = mails(calls);
  assert.match(inbox.textContent, /First name: Nena/);
  assert.match(thanks.textContent, /^Hi Nena,/);
});

test('newsletter: a first name that looks like a link is dropped', () => {
  assert.equal(validate('newsletter', { firstName: 'visit https://spam.example', email: 'a@b.co' }).firstName, '');
  assert.equal(validate('newsletter', { firstName: 'www.spam.example', email: 'a@b.co' }).firstName, '');
  assert.equal(validate('newsletter', { email: 'a@b.co' }).firstName, '');
});

test('a failed human check stops everything before any email is sent', async () => {
  const { status, calls } = await run(contact, network({ human: false }));
  assert.equal(status, 403);
  assert.equal(mails(calls).length, 0);
});

test('requests from other websites, wrong methods and a missing key are refused', async () => {
  assert.equal((await run(contact, network(), ENV, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await run(contact, network(), ENV, {})).status, 403);
  assert.equal((await run(contact, network(), { TURNSTILE_SECRET: 'x' })).status, 503);
  const get = await handleForm({ request: new Request('https://pathwayforum.com/api/forms'), env: ENV, fetchImpl: network().fetchImpl });
  assert.equal(get.status, 405);
});

test('the hidden trap field pretends to succeed and sends nothing', async () => {
  const { status, calls } = await run({ ...contact, botcheck: 'spam' });
  assert.equal(status, 200);
  assert.equal(calls.length, 0);
});

test('bad input is rejected with a plain message', async () => {
  assert.throws(() => validate('contact', { name: '', email: 'a@b.co', topic: 'x', message: 'long enough message' }), FormError);
  assert.throws(() => validate('contact', { name: 'A', email: 'not-an-email', topic: 'x', message: 'long enough message' }), /email/);
  assert.throws(() => validate('contact', { name: 'A', email: 'a@b.co', topic: 'x', message: 'short' }), /more/);
  assert.throws(() => validate('nope', {}), /Unknown/);
  assert.equal(validate('contact', { name: 'A', email: 'a@b.co', topic: 'Not a topic', message: 'long enough message' }).topic, 'Something else');
});

test('visitor text cannot add extra recipients or headers', () => {
  assert.throws(() => validate('newsletter', { email: 'a@b.co\nBcc: x@y.com' }), FormError);
  assert.throws(() => validate('newsletter', { email: 'a@b.co, c@d.co' }), FormError);
  const { notify } = compose('contact', validate('contact', { name: 'Eve\u0000', email: 'eve@example.com', topic: 'A question', message: 'Hello there, friend' }));
  assert.doesNotMatch(notify.body, /\u0000/);
});

test('vacancy: needs https links and the authorised tick; a blocked vacancy is explained', () => {
  const ok = { employer: 'Acme Uganda', website: 'https://acme.co.ug', contact: 'hr@acme.co.ug', title: 'Field Officer', location: 'Kampala, Uganda', deadline: '2027-02-01', sourceUrl: 'https://acme.co.ug/careers/1', applicationUrl: 'https://acme.co.ug/apply', description: 'Visit communities and report on health programmes across the district weekly.', authorised: true };
  assert.equal(validate('vacancy', ok).employer, 'Acme Uganda');
  assert.throws(() => validate('vacancy', { ...ok, website: 'http://acme.co.ug' }), /HTTPS/);
  assert.throws(() => validate('vacancy', { ...ok, authorised: false }), /authorised/);
  assert.throws(() => validate('vacancy', { ...ok, applicationUrl: 'https://random-site.example/apply' }), /cannot be listed/);
});

test('vacancy and report get a tailored auto-reply only when there is an address to send to', () => {
  const vac = compose('vacancy', { employer: 'A', title: 'Field Officer', contact: 'hr@acme.co.ug', website: 'https://acme.co.ug' });
  assert.equal(vac.reply.to, 'hr@acme.co.ug');
  assert.match(vac.reply.body, /Field Officer/);
  assert.equal(compose('report', { title: 'x' }).reply, null);
});

test('an auto-reply that fails does not make the form fail', async () => {
  let n = 0;
  const fetchImpl = async url => {
    if (url.includes('turnstile')) return { ok: true, json: async () => ({ success: true }) };
    n++; return n === 1 ? { ok: true, status: 201, text: async () => '{}' } : { ok: false, status: 400, text: async () => '{}' };
  };
  const res = await handleForm({ request: post(contact), env: ENV, fetchImpl });
  assert.equal(res.status, 200);
});

test('if the inbox email cannot be sent, the visitor is told it failed', async () => {
  const { status } = await run(contact, network({ brevoOk: false }));
  assert.equal(status, 502);
});
