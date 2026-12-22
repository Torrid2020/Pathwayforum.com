// The email newsletter sign-up, shared by every page that offers it.
// A page adds an empty <div data-newsletter></div> (or data-newsletter="form-only" where the page already
// has its own heading) and loads this module. The form sends through forms.mjs to the site's form service,
// which adds the person to the Brevo newsletter list. First name is optional; email is required.
import { sendForm, attachHumanCheck, fixableMessage } from './forms.mjs';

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
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button');
    button.disabled = true; note.textContent = 'Signing you up…';
    const result = await sendForm({ kind: 'newsletter', data: { firstName: data.FIRSTNAME || '', email: data.EMAIL }, honeypot: data.botcheck, token: await check.getToken() });
    check.reset(); button.disabled = false;
    if (result.ok) { form.reset(); note.textContent = 'Thank you. You are on the list for deadline reminders and job updates.'; }
    else note.textContent = fixableMessage(result) || 'Sorry, sign-up did not go through. Please try again, or join the Pathway Forum WhatsApp group.';
  });
  return form;
}

export function mountAll(root = globalThis.document) {
  if (!root) return;
  root.querySelectorAll('[data-newsletter]').forEach(mountNewsletter);
}

mountAll();
