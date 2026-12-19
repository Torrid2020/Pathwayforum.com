import { sendForm } from './forms.mjs';
(() => {
  const form = document.querySelector('#contact-form'), status = document.querySelector('#contact-status');
  if (!form) return;
  const button = form.querySelector('button[type=submit]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const d = Object.fromEntries(new FormData(form));
    button.disabled = true; status.textContent = 'Sending…';
    const result = await sendForm({ subject: 'Website message: ' + d.topic, replyTo: d.email, honeypot: d.botcheck, fields: { Name: d.name, Email: d.email, Topic: d.topic, Message: d.message } });
    button.disabled = false;
    if (result.ok) { form.reset(); status.textContent = 'Thank you. Your message has been sent and we will reply to the email you gave.'; return; }
    status.innerHTML = '';
    status.append('Sorry, your message could not be sent from this page. Please email us directly at ');
    const a = document.createElement('a'); a.href = 'mailto:info@pathwayforum.com?subject=' + encodeURIComponent('Website message: ' + d.topic) + '&body=' + encodeURIComponent(d.message); a.textContent = 'info@pathwayforum.com'; status.append(a, '.');
  });
})();
