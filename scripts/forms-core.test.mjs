import test from 'node:test';
import assert from 'node:assert/strict';
import { handleForm, validate, compose, FormError, makeConfirmToken, readConfirmToken } from '../server/forms-core.mjs';

const ENV = { BREVO_API_KEY: 'test-key', TURNSTILE_SECRET: 'test-secret', BREVO_LIST_ID: '7' };
const ORIGIN = 'https://pathwayforum.com';

// A pretend Cloudflare + Brevo that records every call.
function network({ human = true, brevoOk = true, contact = null } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const body = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, body, headers: init.headers });
    if (url.includes('turnstile')) return { ok: true, json: async () => ({ success: human }) };
    if (init.method === 'GET' && /\/contacts\/[^/?]+$/.test(url)) return contact ? { ok: true, status: 200, text: async () => JSON.stringify(contact) } : { ok: false, status: 404, text: async () => '{}' };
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

const linkIn = text => text.match(/https:\/\/pathwayforum\.com\/newsletter-confirm#t=(\S+)/)?.[1];

test('newsletter sign-up: only a confirmation email goes out; nobody is added to the list yet', async () => {
  const { status, body, calls } = await run({ kind: 'newsletter', token: 't', data: { email: 'sam@example.com' } });
  assert.equal(status, 200); assert.equal(body.confirm, true);
  assert.equal(calls.filter(c => c.url.includes('/contacts')).length, 0);
  const sent = mails(calls);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to[0].email, 'sam@example.com');
  assert.match(sent[0].subject, /confirm/i);
  assert.ok(linkIn(sent[0].textContent), 'the email carries a confirmation link');
  assert.match(sent[0].textContent, /did not sign up, ignore this email/);
});

test('newsletter confirm: the link adds the person to the list, tells the inbox and sends the welcome', async () => {
  const signup = await run({ kind: 'newsletter', token: 't', data: { firstName: 'Nena', email: 'nena@example.com' } });
  const token = linkIn(mails(signup.calls)[0].textContent);
  assert.match(mails(signup.calls)[0].textContent, /^Hi Nena,/);
  const { status, calls } = await run({ kind: 'newsletter-confirm', token });
  assert.equal(status, 200);
  assert.equal(calls.filter(c => c.url.includes('turnstile')).length, 0, 'the signed link needs no human check');
  const add = calls.find(c => c.url.endsWith('/contacts'));
  assert.deepEqual(add.body, { email: 'nena@example.com', listIds: [7], updateEnabled: true, attributes: { FIRSTNAME: 'Nena' } });
  const [inbox, welcome] = mails(calls);
  assert.equal(inbox.to[0].email, 'info@pathwayforum.com');
  assert.match(inbox.textContent, /confirmed/);
  assert.match(inbox.textContent, /First name: Nena/);
  assert.equal(welcome.to[0].email, 'nena@example.com');
  assert.match(welcome.textContent, /^Hi Nena,/);
  assert.match(welcome.textContent, /confirmed/);
  assert.match(welcome.textContent, /unsubscribe/i);
});

test('newsletter confirm: pressing the same link again sends no second welcome, but a new sign-up later still does', async () => {
  const token = await makeConfirmToken(ENV, { email: 'sam@example.com' });
  const again = await run({ kind: 'newsletter-confirm', token }, network({ contact: { listIds: [7], modifiedAt: new Date(Date.now() + 1000).toISOString() } }));
  assert.equal(again.status, 200); assert.equal(again.body.already, true);
  assert.equal(mails(again.calls).length, 0);
  assert.equal(again.calls.filter(c => c.method === 'POST').length, 0);
  const older = await run({ kind: 'newsletter-confirm', token }, network({ contact: { listIds: [7], modifiedAt: '2026-12-01T00:00:00Z' } }));
  assert.equal(mails(older.calls).length, 2, 'an old subscriber who signs up again is welcomed, as before');
});

test('newsletter confirm: a changed, cut, foreign or expired link adds nobody', async () => {
  const token = await makeConfirmToken(ENV, { email: 'sam@example.com' });
  const [body, sig] = token.split('.');
  const other = btoa(JSON.stringify({ e: 'eve@example.com', f: '', x: 9999999999 })).replace(/=+$/, '');
  for (const bad of [other + '.' + sig, body, body + '.' + sig.slice(0, -2), '', 'a.b.c']) {
    const { status, calls } = await run({ kind: 'newsletter-confirm', token: bad });
    assert.equal(status, 400, bad);
    assert.equal(calls.length, 0);
  }
  const fromOtherKey = await makeConfirmToken({ BREVO_API_KEY: 'another-key' }, { email: 'sam@example.com' });
  assert.equal((await run({ kind: 'newsletter-confirm', token: fromOtherKey })).status, 400);
  const old = await makeConfirmToken(ENV, { email: 'sam@example.com' }, Date.now() - 8 * 86400e3);
  const expired = await run({ kind: 'newsletter-confirm', token: old });
  assert.equal(expired.status, 410); assert.match(expired.body.error, /expired/);
  assert.equal((await readConfirmToken(ENV, token)).email, 'sam@example.com');
  assert.equal((await run({ kind: 'newsletter-confirm', token }, network(), ENV, { Origin: 'https://evil.example' })).status, 403);
});

test('newsletter sign-up: if the confirmation email cannot be sent, the visitor is told', async () => {
  const { status, body } = await run({ kind: 'newsletter', token: 't', data: { email: 'sam@example.com' } }, network({ brevoOk: false }));
  assert.equal(status, 502); assert.match(body.error, /confirmation email/);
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
