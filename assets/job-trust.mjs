import {normalizeDeadline} from './uganda-data.mjs';
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function addedTime(value) {
 const date=new Date(value);
 return value && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Africa/Kampala'}).format(date)+' (Kampala time)' : '';
}
export function checkedDate(value) {
 const date=new Date(value);
 return value && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date) : 'Not recorded';
}
const reportQuery = job => new URLSearchParams({t: String(job.title || '').slice(0, 120), e: String(job.employer || job.company || '').slice(0, 100), p: String(job.pagePath || '')}).toString().replace(/&/g, '&amp;');
export function trustMarkup(job, prefix = '') {
 const deadline=normalizeDeadline(job.deadline||job.expiresAt);
 const checked=job.lastCheckedAt||job.lastSeenAt||job.verification?.checkedAt;
 const source=job.source==='Himalayas'?'<a href="https://himalayas.app" target="_blank" rel="noopener">via Himalayas</a>':esc(job.source);
 return `<div class="job-trust"><p><span class="job-source">Source: ${source}</span> · Last checked ${esc(checkedDate(checked))} · ${deadline?'Deadline: '+esc(checkedDate(deadline)):'Check the official deadline'}</p><p>Pathway Forum never charges fees. Never pay to apply.</p><a class="report-job" href="${esc(prefix)}report-job.html?${reportQuery(job)}">Report this job</a></div>`;
}
