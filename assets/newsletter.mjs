// The email newsletter sign-up, shared by every page that offers it.
// A page adds an empty <div data-newsletter></div> (or data-newsletter="form-only" where the page already
// has its own heading) and loads this module. The form sends through forms.mjs to the site's form service,
// which emails the person a link to confirm. They join the Brevo newsletter list only after confirming.
// Before sending, the form checks the address for common typing mistakes (emailTypo) and asks the
// person to fix it, or to press Subscribe again to keep it as typed. First name is optional; email is required.
import { sendForm, attachHumanCheck, fixableMessage } from './forms.mjs';
import { emailTypo } from './email-typos.mjs';

export const SENT_MESSAGE = 'Almost done. We sent a link to {email}. Open it to confirm your sign-up. If it does not arrive in a few minutes, check your Spam or Promotions folder.';

// Shows the typo warning in the note, with a button that puts the suggested address in the box.
function showTypo(note, input, typo) {
  note.textContent = 'Please check your email address. ' + typo.message + ' ';
  if (typo.suggestion) {
    const use = document.createElement('button');
    use.type = 'button'; use.className = 'link-button';
    use.textContent = typo.suggestion;
    use.setAttribute('aria-label', 'Use ' + typo.suggestion);
    use.addEventListener('click', () => { input.value = typo.suggestion; note.textContent = 'Address updated. Press Subscribe to continue.'; input.focus(); });
    note.append('Did you mean ', use, '? Tap it to use it. ');
  }
  note.append('If your address is right as typed, press Subscribe again.');
}

export const WHATSAPP_URL = 'https://chat.whatsapp.com/LSOORCNih13GDiMtwgfoce';
const PRIVACY_URL = new URL('../privacy.html', import.meta.url).pathname;

// Builds the sign-up markup. idBase keeps element ids unique when a page has more than one form.
export function newsletterMarkup(idBase = 'newsletter', { formOnly = false, privacyUrl = PRIVACY_URL } = {}) {
  const intro = formOnly ? '' : '<h2>Get job updates by email</h2><p>Deadline reminders, remote starter jobs and jobs in Uganda, once a week. Free.</p>';
  const whatsapp = formOnly ? '' : ` Prefer WhatsApp? <a href="${WHATSAPP_URL}">Join the group.</a>`;
  return intro +
    `<form id="${idBase}-form" class="newsletter-form" method="post">` +
    `<label class="sr-only" for="${idBase}-first-name">First name (optional)</label>` +
    `<input id="${idBase}-first-name" name="FIRSTNAME" type="text" autocomplete="given-name" maxlength="50" placeholder="First name (optional)" />` +
    `<label class="sr-only" for="${idBase}-email">Email address</label>` +
    `<input id="${idBase}-email" name="EMAIL" type="email" autocomplete="email" placeholder="Enter your email address" required />` +
    '<div class="hp-field" aria-hidden="true"><label>Leave this empty<input name="botcheck" tabindex="-1" autocomplete="off"></label></div>' +
    '<button class="btn primary" type="submit">Subscribe</button>' +
    `<p class="form-note" id="${idBase}-note" role="status"></p>` +
    `</form><p class="fine">We only use your email for these alerts. <a href="${privacyUrl}">Privacy policy.</a>${whatsapp}</p>`;
}

let mounted = 0;

// Fills one placeholder with the form and wires it to the form service.
export function mountNewsletter(box) {
  if (!box || box.dataset.newsletterReady) return null;
  box.dataset.newsletterReady = 'true';
  const formOnly = box.dataset.newsletter === 'form-only';
  const idBase = mounted++ ? 'newsletter-' + mounted : 'newsletter';
  if (!formOnly) box.classList.add('newsletter', 'newsletter-band');
  box.innerHTML = newsletterMarkup(idBase, { formOnly });
  const form = box.querySelector('form');
  const note = box.querySelector('.form-note');
  const check = attachHumanCheck(form);
  const emailInput = form.querySelector('input[type=email]');
  let keptAsTyped = '';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.EMAIL = String(data.EMAIL || '').trim();
    const typo = emailTypo(data.EMAIL);
    if (typo && keptAsTyped !== data.EMAIL) { keptAsTyped = data.EMAIL; showTypo(note, emailInput, typo); emailInput.focus(); return; }
    const button = form.querySelector('button');
    button.disabled = true; note.textContent = 'Signing you up…';
    const result = await sendForm({ kind: 'newsletter', data: { firstName: data.FIRSTNAME || '', email: data.EMAIL }, honeypot: data.botcheck, token: await check.getToken() });
    if (result.reason !== 'human-check') check.reset(); // keep a tick that arrived after the wait, so the next press goes through
    button.disabled = false;
    if (result.ok) { form.reset(); keptAsTyped = ''; note.textContent = SENT_MESSAGE.replace('{email}', data.EMAIL); }
    else note.textContent = fixableMessage(result) || 'Sorry, sign-up did not go through. Please try again, or join the Pathway Forum WhatsApp group.';
  });
  return form;
}

export function mountAll(root = globalThis.document) {
  if (!root) return;
  root.querySelectorAll('[data-newsletter]').forEach(mountNewsletter);
}

mountAll();
