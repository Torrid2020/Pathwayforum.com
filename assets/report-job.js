import {CONTACT_EMAIL} from './employer-checks.mjs';
(() => {
  const form = document.querySelector('#report-form'), status = document.querySelector('#report-status'), panel = document.querySelector('#report-panel'), text = document.querySelector('#report-text');
  document.querySelectorAll('[data-contact-link]').forEach(a => { a.href = 'mailto:' + CONTACT_EMAIL; if (a.dataset.contactLink === 'text') a.textContent = CONTACT_EMAIL; });
  const query = new URLSearchParams(location.search);
  // Prefilled from the "Report this job" link on a job. Values are only ever written into form fields.
  form.elements.title.value = (query.get('t') || '').slice(0, 140);
  form.elements.employer.value = (query.get('e') || '').slice(0, 120);
  const page = query.get('p');
  if (page && !/^[a-z]+:|^\/\//i.test(page)) form.elements.link.value = new URL(page, new URL('./', location.href)).href;
  form.addEventListener('input', () => { panel.hidden = true; status.textContent = ''; });
  form.addEventListener('submit', event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const d = Object.fromEntries(new FormData(form));
    const body = ['PATHWAY FORUM — JOB REPORT', '', 'Job: ' + d.title, 'Employer: ' + (d.employer || 'Not provided'), 'Link: ' + (d.link || 'Not provided'), 'Concern: ' + d.reason, '', d.details || 'No further details.'].join('\n');
    text.value = body; panel.hidden = false;
    document.querySelector('#report-email').href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent('Report job: ' + d.title) + '&body=' + encodeURIComponent(body);
    status.textContent = 'Your report is ready. Open the email draft below and send it. Nothing has been sent or stored by this website.';
  });
  document.querySelector('#report-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text.value); status.textContent = 'Report copied. Paste it into an email to ' + CONTACT_EMAIL + ' and send it.'; } catch { text.focus(); text.select(); status.textContent = 'Select and copy the report, then email it to ' + CONTACT_EMAIL + '.'; } });
})();
