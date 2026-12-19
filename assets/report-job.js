import {CONTACT_EMAIL} from './employer-checks.mjs';
import {sendForm, attachHumanCheck, fixableMessage} from './forms.mjs';
(() => {
  const form = document.querySelector('#report-form'), status = document.querySelector('#report-status'), panel = document.querySelector('#report-panel'), text = document.querySelector('#report-text');
  document.querySelectorAll('[data-contact-link]').forEach(a => { a.href = 'mailto:' + CONTACT_EMAIL; if (a.dataset.contactLink === 'text') a.textContent = CONTACT_EMAIL; });
  const query = new URLSearchParams(location.search);
  // Prefilled from the "Report this job" link on a job. Values are only ever written into form fields.
  form.elements.title.value = (query.get('t') || '').slice(0, 140);
  form.elements.employer.value = (query.get('e') || '').slice(0, 120);
  const page = query.get('p');
  if (page && !/^[a-z]+:|^\/\//i.test(page)) form.elements.link.value = new URL(page, new URL('./', location.href)).href;
  const check = attachHumanCheck(form);
  form.addEventListener('input', () => { panel.hidden = true; status.textContent = ''; });
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const d = Object.fromEntries(new FormData(form));
    const body = ['PATHWAY FORUM — JOB REPORT', '', 'Job: ' + d.title, 'Employer: ' + (d.employer || 'Not provided'), 'Link: ' + (d.link || 'Not provided'), 'Concern: ' + d.reason, '', d.details || 'No further details.'].join('\n');
    const button = form.querySelector('button[type=submit]'); button.disabled = true; status.textContent = 'Sending…';
    const result = await sendForm({ kind: 'report', data: { title: d.title, employer: d.employer, link: d.link, reason: d.reason, details: d.details }, honeypot: d.botcheck, token: await check.getToken() });
    check.reset(); button.disabled = false;
    { const why = fixableMessage(result); if (why) { status.textContent = why; return; } }
    if (result.ok) { form.reset(); panel.hidden = true; status.textContent = 'Thank you. Your report has been sent. We take the listing down while we check it.'; return; }
    text.value = body; panel.hidden = false;
    document.querySelector('#report-email').href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent('Report job: ' + d.title) + '&body=' + encodeURIComponent(body);
    status.textContent = 'We could not send it from this page. Please use the email draft below, or copy the report into an email to ' + CONTACT_EMAIL + '. Nothing has been stored by this website.';
  });
  document.querySelector('#report-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text.value); status.textContent = 'Report copied. Paste it into an email to ' + CONTACT_EMAIL + ' and send it.'; } catch { text.focus(); text.select(); status.textContent = 'Select and copy the report, then email it to ' + CONTACT_EMAIL + '.'; } });
})();
