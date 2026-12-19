import { sendForm, attachHumanCheck, fixableMessage } from './forms.mjs';
(() => {
  const form = document.querySelector('#contact-form'), status = document.querySelector('#contact-status');
  if (!form) return;
  const button = form.querySelector('button[type=submit]'), check = attachHumanCheck(form);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const d = Object.fromEntries(new FormData(form));
    button.disabled = true; status.textContent = 'Sending…';
    const result = await sendForm({ kind: 'contact', data: { name: d.name, email: d.email, topic: d.topic, message: d.message }, honeypot: d.botcheck, token: await check.getToken() });
    check.reset(); button.disabled = false;
    if (result.ok) { form.reset(); status.textContent = 'Thank you. Your message has been sent, and a confirmation is on its way to your email. We will reply to the email you gave.'; return; }
    { const why = fixableMessage(result); if (why) { status.textContent = why; return; } }
    status.innerHTML = '';
    status.append('Sorry, your message could not be sent from this page. Please email us directly at ');
    const a = document.createElement('a'); a.href = 'mailto:info@pathwayforum.com?subject=' + encodeURIComponent('Website message: ' + d.topic) + '&body=' + encodeURIComponent(d.message); a.textContent = 'info@pathwayforum.com'; status.append(a, '.');
  });
})();
