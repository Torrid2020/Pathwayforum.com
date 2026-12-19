// One place that sends every website form (contact, newsletter, employer vacancy, job report)
// to our own form service at /api/forms. That service checks the Cloudflare Turnstile human test,
// emails the Pathway Forum inbox, sends the visitor an automatic reply and keeps the newsletter list.
// The site key below is public by design; the secret half lives only in Cloudflare.
export const FORM_ENDPOINT = '/api/forms';
export const TURNSTILE_SITE_KEY = '0x4AAAAAAG354eG7fqFHokHU';
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// kind: 'contact' | 'newsletter' | 'report' | 'vacancy'. data: plain object of field name -> text.
// honeypot: value of the hidden trap field; bots fill it, people never see it. token: Turnstile result.
export async function sendForm({ kind, data, token = '', honeypot = '', endpoint = FORM_ENDPOINT, fetchImpl = globalThis.fetch }) {
  if (honeypot) return { ok: true, trapped: true };
  if (!token) return { ok: false, reason: 'human-check', message: 'Please wait a moment for the human check to finish, then try again.' };
  try {
    const res = await fetchImpl(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ kind, data, token }) });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.ok) return { ok: true };
    return { ok: false, reason: 'rejected', status: res.status, message: body.error || '' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

// A visitor-facing message when the server explained a problem it expects people to fix (a 4xx answer).
export const fixableMessage = result => (result && result.reason !== 'network' && (result.status || 0) < 500 && result.message) || '';

let scriptPromise;
function loadTurnstile() {
  if (globalThis.turnstile) return Promise.resolve(globalThis.turnstile);
  scriptPromise ||= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = TURNSTILE_SCRIPT; tag.async = true;
    tag.onload = () => resolve(globalThis.turnstile);
    tag.onerror = () => { scriptPromise = null; reject(new Error('Turnstile could not load')); };
    document.head.append(tag);
  });
  return scriptPromise;
}

// Adds the human check to a form. The check only loads when someone starts using the form, and it shows
// a tick box only if Cloudflare cannot be sure the visitor is a person. Returns { getToken, reset }.
export function attachHumanCheck(form, siteKey = TURNSTILE_SITE_KEY) {
  const slot = document.createElement('div');
  slot.className = 'turnstile-slot';
  (form.querySelector('button[type=submit]') || form.lastElementChild).before(slot);
  let widget = null, token = '', waiting = [];
  const settle = value => { token = value; waiting.splice(0).forEach(resolve => resolve(value)); };
  const start = () => loadTurnstile().then(turnstile => {
    if (widget !== null) return;
    widget = turnstile.render(slot, { sitekey: siteKey, appearance: 'interaction-only', callback: settle, 'expired-callback': () => { token = ''; }, 'error-callback': () => settle('') });
  }).catch(() => settle(''));
  form.addEventListener('focusin', start, { once: true });
  form.addEventListener('pointerdown', start, { once: true });
  // Start as soon as the form scrolls into view, so the check is usually finished before anyone presses send.
  if (globalThis.IntersectionObserver) { const seen = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { seen.disconnect(); start(); } }, { rootMargin: '300px' }); seen.observe(form); }
  return {
    getToken() {
      start();
      if (token) return Promise.resolve(token);
      return new Promise(resolve => { waiting.push(resolve); setTimeout(() => resolve(token), 20000); });
    },
    reset() { token = ''; if (widget !== null && globalThis.turnstile) globalThis.turnstile.reset(widget); },
  };
}
