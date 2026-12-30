// Server side of every website form (contact, newsletter, employer vacancy, job report).
// Runs as a Cloudflare Pages Function (functions/api/forms.js). Nothing here is served as a web page.
// It checks the Cloudflare Turnstile human test, then uses Brevo to (1) email the submission to the
// Pathway Forum inbox, (2) send the visitor an automatic reply, and (3) keep the newsletter list.
// Newsletter sign-ups are double opt-in: the sign-up only emails the person a signed confirmation link.
// They are added to the list, the inbox is told and the welcome goes out only when that link is
// confirmed on newsletter-confirm.html, which sends { kind: 'newsletter-confirm', token } back here.
import { CONTACT_EMAIL, formProblems, emailDomain } from '../assets/employer-checks.mjs';

export const ALLOWED_ORIGINS = new Set(['https://pathwayforum.com', 'https://www.pathwayforum.com']);
export const NEWSLETTER_LIST = 'Pathway Forum newsletter';
const SENDER = { name: 'Pathway Forum', email: CONTACT_EMAIL };
const TOPICS = ['A question', 'A correction to a guide or listing', 'A suggestion', 'Partnership or advertising', 'A privacy request', 'Something else'];
const EMAIL_SHAPE = /^[^\s@<>()]{1,64}@[^\s@<>()]+\.[^\s@<>()]{2,}$/;
export const CONFIRM_PAGE = '/newsletter-confirm';
export const CONFIRM_DAYS = 7;

const clean = (value, max) => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export class FormError extends Error { constructor(status, message) { super(message); this.status = status; } }

// Each kind lists its fields: [key, label, max length, required]. Returns clean data or throws FormError(422).
const KINDS = {
  contact: { fields: [['name', 'Name', 100, true], ['email', 'Email', 150, true], ['topic', 'Topic', 80, true], ['message', 'Message', 2000, true]] },
  newsletter: { fields: [['firstName', 'First name', 50, false], ['email', 'Email', 150, true]] },
  report: { fields: [['title', 'Job title', 140, true], ['employer', 'Employer', 120, false], ['link', 'Link', 500, false], ['reason', 'Concern', 120, true], ['details', 'Details', 1200, false]] },
  vacancy: { fields: [['employer', 'Employer', 100, true], ['website', 'Employer website', 400, true], ['contact', 'Recruiter work email (private)', 150, true], ['title', 'Job title', 120, true], ['location', 'Location', 100, true], ['workplace', 'Work arrangement', 40, false], ['employmentType', 'Employment type', 40, false], ['sector', 'Sector', 60, false], ['experience', 'Experience', 40, false], ['deadline', 'Closing date', 12, true], ['salary', 'Salary', 120, false], ['sourceUrl', 'Official advert', 500, true], ['applicationUrl', 'Application link', 500, true], ['description', 'Role and requirements', 1800, true]] },
};

export function validate(kind, raw) {
  const spec = KINDS[kind];
  if (!spec) throw new FormError(400, 'Unknown form.');
  const data = {};
  for (const [key, , max, required] of spec.fields) {
    data[key] = clean(raw?.[key], max);
    if (required && !data[key]) throw new FormError(422, 'Please fill in every required field.');
  }
  for (const key of ['email', 'contact']) if (data[key] && !EMAIL_SHAPE.test(data[key])) throw new FormError(422, 'That email address does not look right.');
  if (kind === 'contact') {
    if (data.message.length < 10) throw new FormError(422, 'Please write a little more in your message.');
    if (!TOPICS.includes(data.topic)) data.topic = 'Something else';
  }
  // A first name is optional. Anything that looks like a link or an address is dropped, so the box
  // cannot be used to slip a link into the welcome email.
  if (kind === 'newsletter' && /[@<>:\/\\]|www\.|https?/i.test(data.firstName)) data.firstName = '';
  if (kind === 'vacancy') {
    for (const key of ['website', 'sourceUrl', 'applicationUrl']) {
      let url; try { url = new URL(data[key]); } catch {}
      if (!url || url.protocol !== 'https:' || url.username || url.password) throw new FormError(422, 'Use a public HTTPS address for the employer website, advert and application link.');
    }
    if (data.description.length < 40) throw new FormError(422, 'Please describe the role in a little more detail.');
    if (raw?.authorised !== true && raw?.authorised !== 'on' && raw?.authorised !== 'true') throw new FormError(422, 'Please confirm you are authorised to submit this vacancy.');
    const blocked = formProblems(data).filter(p => p.reject);
    if (blocked.length) throw new FormError(422, 'This vacancy cannot be listed as written: ' + blocked.map(p => p.message).join(' '));
  }
  return data;
}

// The email that asks a new subscriber to confirm. Nothing is added to the list until they do.
export function confirmationEmail(data, link) {
  const hello = data.firstName ? 'Hi ' + data.firstName.split(/\s+/)[0] + ',' : 'Hello,';
  return {
    to: data.email,
    subject: 'Please confirm your Pathway Forum sign-up',
    body: hello + '\n\nSomeone, hopefully you, asked to get Pathway Forum job updates at this email address. To confirm, open this link and press the confirm button:\n\n' + link + '\n\nThe link works for ' + CONFIRM_DAYS + ' days. If you did not sign up, ignore this email and you will not be added to anything.\n\nThe Pathway Forum team\nPathway Forum by Rise & Reasons\nhttps://pathwayforum.com\n',
  };
}

// Signed confirmation tokens: base64url(JSON {e: email, f: first name, x: expiry seconds}) + '.' + HMAC.
// The secret is NEWSLETTER_SECRET when set, otherwise one derived from the Brevo key, which never leaves the server.
const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4)), c => c.charCodeAt(0));
async function hmac(env, text) {
  const secret = env.NEWSLETTER_SECRET || 'pathway-forum-newsletter-confirm:' + env.BREVO_API_KEY;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))));
}
export async function makeConfirmToken(env, { email, firstName = '' }, now = Date.now()) {
  const body = b64url(enc.encode(JSON.stringify({ e: email, f: firstName, x: Math.floor(now / 1000) + CONFIRM_DAYS * 86400 })));
  return body + '.' + await hmac(env, body);
}
export async function readConfirmToken(env, token, now = Date.now()) {
  const [body, sig, extra] = String(token || '').split('.');
  if (!body || !sig || extra !== undefined || body.length > 1200) throw new FormError(400, 'This confirmation link is not complete. Please copy the whole link from the email, or sign up again.');
  const expected = await hmac(env, body);
  let same = expected.length === sig.length;
  for (let i = 0; i < expected.length; i++) same = same && expected[i] === sig[i];
  if (!same) throw new FormError(400, 'This confirmation link is not valid. Please sign up again.');
  let data; try { data = JSON.parse(new TextDecoder().decode(fromB64url(body))); } catch { throw new FormError(400, 'This confirmation link is not valid. Please sign up again.'); }
  if (!data || typeof data.x !== 'number' || data.x * 1000 < now) throw new FormError(410, 'This confirmation link has expired. Please sign up again on pathwayforum.com.');
  return { ...validate('newsletter', { email: data.e, firstName: data.f }), issuedAt: (data.x - CONFIRM_DAYS * 86400) * 1000 };
}

const lines = (kind, data) => KINDS[kind].fields.map(([key, label]) => label + ': ' + (data[key] || 'Not provided')).join('\n');

export function compose(kind, data) {
  const visitor = data.email || data.contact || '';
  const firstName = (data.name || data.firstName || '').split(/\s+/)[0] || 'there';
  const signoff = '\n\nThe Pathway Forum team\nPathway Forum by Rise & Reasons\nhttps://pathwayforum.com\n';
  const notify = {
    contact: { subject: 'Website message: ' + data.topic, body: lines(kind, data) },
    report: { subject: 'Report job: ' + data.title, body: lines(kind, data) },
    vacancy: { subject: 'Uganda vacancy review: ' + data.title + ' — ' + data.employer, body: 'EMPLOYER VACANCY FOR REVIEW (submitted by the form, not yet verified)\n\n' + lines(kind, data) + '\n\nAuthorised: Yes, applicants will not be charged fees' },
    newsletter: { subject: 'Newsletter sign-up confirmed', body: 'New subscriber (confirmed by email): ' + data.email + (data.firstName ? '\nFirst name: ' + data.firstName : '') },
  }[kind];
  const reply = {
    contact: { subject: 'We received your message', body: 'Hi ' + firstName + ',\n\nThank you for contacting Pathway Forum. We have received your message and usually reply within a few days.\n\nYour message:\n' + data.message + '\n\nIf you did not write to us, you can ignore this email.' + signoff },
    vacancy: { subject: 'We received your vacancy for review', body: 'Hello,\n\nThank you for sending the vacancy "' + data.title + '" to Pathway Forum. It is now waiting for review. We confirm your work email, check your organisation and read the advert before anything is listed, and sending a vacancy does not guarantee that it will be published. We will write to this address once the check is done.\n\nPathway Forum never charges applicants, and we never publish recruiter contact details.\n\nIf you did not send this, you can ignore this email.' + signoff },
    newsletter: { subject: 'Welcome to the Pathway Forum list', body: (data.firstName ? 'Hi ' + firstName + ',' : 'Hello,') + '\n\nYour sign-up is confirmed. Thank you for joining the Pathway Forum email list. We will send deadline reminders, remote starter jobs and jobs in Uganda.\n\nTo stop receiving emails at any time, reply to this message with the word "unsubscribe" and we will remove you.\n\nIf you did not sign up, you can ignore this email and you will not be added to anything else.' + signoff },
  }[kind];
  return { notify, reply: reply && visitor ? { ...reply, to: visitor } : null, replyTo: visitor && kind !== 'newsletter' ? visitor : '' };
}

async function brevo(env, fetchImpl, path, body, method = 'POST') {
  const res = await fetchImpl('https://api.brevo.com/v3' + path, { method, headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text().catch(() => '');
  let data = {}; try { data = text ? JSON.parse(text) : {}; } catch {}
  return { ok: res.ok, status: res.status, data };
}

const sendMail = (env, fetchImpl, { to, subject, body, replyTo }) =>
  brevo(env, fetchImpl, '/smtp/email', { sender: SENDER, to: [{ email: to }], subject, textContent: body, ...(replyTo ? { replyTo: { email: replyTo } } : {}) });

let listIdCache = null;
export async function ensureList(env, fetchImpl) {
  if (env.BREVO_LIST_ID) return Number(env.BREVO_LIST_ID);
  if (listIdCache) return listIdCache;
  const found = await brevo(env, fetchImpl, '/contacts/lists?limit=50&offset=0', null, 'GET');
  const hit = found.ok && (found.data.lists || []).find(l => l.name === NEWSLETTER_LIST);
  if (hit) return (listIdCache = hit.id);
  const folders = await brevo(env, fetchImpl, '/contacts/folders?limit=10&offset=0', null, 'GET');
  const folderId = folders.ok && folders.data.folders?.[0]?.id;
  const made = await brevo(env, fetchImpl, '/contacts/lists', { name: NEWSLETTER_LIST, folderId: folderId || 1 });
  if (!made.ok) throw new FormError(502, 'The email list is not available right now.');
  return (listIdCache = made.data.id);
}

export async function verifyHuman(env, fetchImpl, token, ip) {
  if (!env.TURNSTILE_SECRET) throw new FormError(503, 'Forms are not switched on yet.');
  if (!token) throw new FormError(403, 'Please complete the human check and try again.');
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token).slice(0, 2100) });
  if (ip) body.set('remoteip', ip);
  const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  if (!data.success) throw new FormError(403, 'The human check did not pass. Please try again.');
}

// Runs when someone presses the button on the confirmation page: adds them to the list, tells the inbox, sends the welcome.
async function confirmNewsletter(env, fetchImpl, token) {
  const data = await readConfirmToken(env, token);
  const listId = await ensureList(env, fetchImpl);
  // The same link pressed again (or opened on a second device) must not send another welcome. If Brevo shows the
  // person on the list and their record changed after this link was made, this link was already used.
  const known = await brevo(env, fetchImpl, '/contacts/' + encodeURIComponent(data.email), null, 'GET');
  if (known.ok && (known.data.listIds || []).includes(listId) && Date.parse(known.data.modifiedAt) >= data.issuedAt) return json(200, { ok: true, email: data.email, already: true });
  const added = await brevo(env, fetchImpl, '/contacts', { email: data.email, listIds: [listId], updateEnabled: true, ...(data.firstName ? { attributes: { FIRSTNAME: data.firstName } } : {}) });
  if (!added.ok && added.status !== 204) throw new FormError(502, 'Confirming did not go through. Please try again in a moment.');
  const mail = compose('newsletter', data);
  await sendMail(env, fetchImpl, { to: CONTACT_EMAIL, subject: mail.notify.subject, body: mail.notify.body }).catch(() => {});
  await sendMail(env, fetchImpl, { ...mail.reply, replyTo: CONTACT_EMAIL }).catch(() => {});
  return json(200, { ok: true, email: data.email });
}

export async function handleForm({ request, env, fetchImpl = fetch }) {
  try {
    if (request.method !== 'POST') return json(405, { ok: false, error: 'Use POST.' });
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.has(origin)) return json(403, { ok: false, error: 'This form can only be sent from pathwayforum.com.' });
    if (!env.BREVO_API_KEY) return json(503, { ok: false, error: 'Forms are not switched on yet.' });
    let payload;
    try { payload = await request.json(); } catch { return json(400, { ok: false, error: 'Bad request.' }); }
    if (payload.botcheck) return json(200, { ok: true });          // hidden trap field: pretend success, send nothing
    if (payload.kind === 'newsletter-confirm') return await confirmNewsletter(env, fetchImpl, payload.token);
    await verifyHuman(env, fetchImpl, payload.token, request.headers.get('CF-Connecting-IP'));
    const kind = String(payload.kind || '');
    const data = validate(kind, { ...(payload.data || {}), authorised: payload.data?.authorised });
    if (kind === 'newsletter') {
      // Double opt-in: only the confirmation email goes out now. The list, the inbox and the welcome wait for the click.
      const link = origin + CONFIRM_PAGE + '#t=' + await makeConfirmToken(env, data);
      const sent = await sendMail(env, fetchImpl, { ...confirmationEmail(data, link), replyTo: CONTACT_EMAIL });
      if (!sent.ok) throw new FormError(502, 'We could not send the confirmation email right now. Please try again.');
      return json(200, { ok: true, confirm: true });
    }
    const mail = compose(kind, data);
    const inbox = await sendMail(env, fetchImpl, { to: CONTACT_EMAIL, subject: mail.notify.subject, body: mail.notify.body, replyTo: mail.replyTo });
    if (!inbox.ok) throw new FormError(502, 'Your message could not be sent right now.');
    if (mail.reply) await sendMail(env, fetchImpl, { ...mail.reply, replyTo: CONTACT_EMAIL }).catch(() => {}); // an auto-reply that fails must not fail the form
    return json(200, { ok: true });
  } catch (error) {
    if (error instanceof FormError) return json(error.status, { ok: false, error: error.message });
    return json(500, { ok: false, error: 'Something went wrong. Please try again.' });
  }
}
