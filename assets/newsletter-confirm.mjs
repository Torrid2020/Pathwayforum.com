// The page people reach from the newsletter confirmation email (newsletter-confirm.html#t=...).
// Pressing the button sends the signed token to /api/forms, which adds them to the list and sends the welcome.
// The token sits after # so it never reaches server logs or visitor counting; it is cleared from the address bar once read.
import { FORM_ENDPOINT } from './forms.mjs';

// Reads the email address out of the token, only to show it on the page. The server checks the token itself.
export function tokenEmail(token) {
  try {
    const body = String(token || '').split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(body + '==='.slice((body.length + 3) % 4)), c => c.charCodeAt(0));
    const email = JSON.parse(new TextDecoder().decode(bytes)).e;
    return typeof email === 'string' && email.length < 160 ? email : '';
  } catch { return ''; }
}

export function readToken(hash) {
  return new URLSearchParams(String(hash || '').replace(/^#/, '')).get('t') || '';
}

function start(doc = globalThis.document) {
  const button = doc?.getElementById('confirm-button');
  if (!button) return;
  const note = doc.getElementById('confirm-note');
  const text = doc.getElementById('confirm-text');
  const title = doc.getElementById('confirm-title');
  const token = readToken(location.hash);
  if (token) history.replaceState(null, '', location.pathname);
  if (!token) {
    button.hidden = true;
    text.textContent = 'Open the link in your Pathway Forum confirmation email to finish signing up. If the link does not open this page fully, copy the whole link from the email into your browser.';
    return;
  }
  const email = tokenEmail(token);
  if (email) text.textContent = 'Press the button below to start getting Pathway Forum job updates at ' + email + '.';
  button.addEventListener('click', async () => {
    button.disabled = true; note.textContent = 'Confirming…';
    let body = {}, ok = false;
    try {
      const res = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ kind: 'newsletter-confirm', token }) });
      body = await res.json().catch(() => ({}));
      ok = res.ok && body.ok;
    } catch {}
    if (ok) {
      button.hidden = true;
      title.textContent = 'You are on the list';
      text.textContent = 'Thank you. Your sign-up is confirmed, and a welcome email is on its way. You will get deadline reminders, remote starter jobs and jobs in Uganda.';
      note.textContent = '';
      const links = doc.createElement('p');
      links.innerHTML = '<a href="/uganda-jobs.html">Jobs in Uganda</a> · <a href="/jobs.html">Remote jobs</a> · <a href="/scholarships.html">Scholarships</a>';
      note.after(links);
    } else {
      button.disabled = false;
      note.textContent = body.error || 'Sorry, confirming did not go through. Please try again in a moment.';
    }
  });
}

start();
