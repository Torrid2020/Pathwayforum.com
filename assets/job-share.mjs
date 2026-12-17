// Sharing for job pages, category hubs and job lists.
// Pure helpers work in Node (page generation) and the browser; bind* helpers need a DOM.
import {normalizeDeadline} from './uganda-data.mjs';
import {checkedDate} from './job-trust.mjs';

// Change this one value when the site moves to pathwayforum.com.
export const SITE = 'https://pathwayforum.com/';
export const OG_IMAGE = SITE + 'assets/og-image.png';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const enc = encodeURIComponent;
const X_LIMIT = 280, X_URL_LENGTH = 23; // X counts every link as 23 characters

export const jobUrl = job => !job.pagePath && job.eligibility ? SITE + 'jobs?job=' + encodeURIComponent(job.id) : SITE + String(job.pagePath || '').replace(/^\/+/, '');
const employerOf = job => job.employer || job.company || '';
const placeOf = job => job.location || (job.eligibility?.label ? 'Remote (' + job.eligibility.label + ')' : '');

// Absolute date ("Closes 14 Nov 2026") so shared text never goes stale.
export function shareDeadline(job, now = Date.now()) {
  const value = normalizeDeadline(job.deadline || job.expiresAt, now);
  if (!value) return 'Check the official deadline';
  return Date.parse(value) <= now ? 'Closed' : 'Closes ' + checkedDate(value);
}

export function shareDescription(job, now = Date.now()) {
  return [placeOf(job), job.level].filter(Boolean).join(' · ') + ' · ' + shareDeadline(job, now) + ' — Free, verified job listing on Pathway Forum';
}

function lines(job, now) {
  const where = [placeOf(job), job.level].filter(Boolean).join(' · ');
  return [job.title + (employerOf(job) ? ' at ' + employerOf(job) : ''), where && '📍 ' + where, '⏰ ' + shareDeadline(job, now)].filter(Boolean);
}

export function shareText(job, url = jobUrl(job), now = Date.now()) {
  return [...lines(job, now), 'Details and how to apply: ' + url, 'Free and verified — never pay to apply.'].join('\n');
}

export function xText(job, now = Date.now()) {
  const tail = ' · ' + shareDeadline(job, now) + ' #JobsInUganda';
  const room = X_LIMIT - X_URL_LENGTH - 1 - tail.length;
  let head = job.title + (employerOf(job) ? ' at ' + employerOf(job) : '');
  if (head.length > room) head = head.slice(0, room - 1).trimEnd() + '…';
  return head + tail;
}

export function shareLinks(job, url = jobUrl(job), now = Date.now()) {
  const text = shareText(job, url, now), short = lines(job, now).join('\n') + '\nFree and verified — never pay to apply.';
  return [
    {id: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/?text=' + enc(text)},
    {id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/sharer/sharer.php?u=' + enc(url)},
    {id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(url)},
    {id: 'x', label: 'X', href: 'https://twitter.com/intent/tweet?text=' + enc(xText(job, now)) + '&url=' + enc(url)},
    {id: 'telegram', label: 'Telegram', href: 'https://t.me/share/url?url=' + enc(url) + '&text=' + enc(short)},
    {id: 'email', label: 'Email', href: 'mailto:?subject=' + enc('Job: ' + job.title + (employerOf(job) ? ' at ' + employerOf(job) : '')) + '&body=' + enc(text)},
    {id: 'sms', label: 'SMS', href: 'sms:?&body=' + enc(text)}
  ];
}

const ICONS = {
  share: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></g>',
  whatsapp: '<path d="M4 20l1.3-3.8A8 8 0 1 1 8 19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 9.5c.3 2 2 3.8 4.5 4.6l1.2-1.2 1.8.9-.4 1.4c-3.6.2-7.4-3.3-7.6-7l1.4-.5.9 1.7z" fill="currentColor"/>',
  facebook: '<path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21z" fill="currentColor"/>',
  linkedin: '<path d="M5 9h3v11H5zM6.5 4a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4zM10 9h2.9v1.5c.4-.8 1.5-1.7 3.1-1.7 3.2 0 3.9 2.1 3.9 4.9V20h-3v-5.5c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V20H10z" fill="currentColor"/>',
  x: '<path d="M4 4h4.2l4.1 5.6L17.2 4H20l-6.4 7.4L20.4 20h-4.2l-4.5-6.1L6.4 20H3.6l6.8-7.8z" fill="currentColor"/>',
  telegram: '<path d="M3 11.5 20.5 4.5l-3 15.5-5.2-4.1-2.8 2.6.4-4.4 7-6.6-8.8 5.4L3.6 12z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  email: '<path d="M3.5 6h17v12h-17zM3.5 6.5 12 13l8.5-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  sms: '<path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'
};
export const icon = name => `<svg class="share-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

// Full share row for a job page.
export function shareRowMarkup(job, url = jobUrl(job), now = Date.now()) {
  const links = shareLinks(job, url, now).map(l => {
    const external = l.id !== 'email' && l.id !== 'sms';
    return `<a class="share-btn share-${l.id}${l.id === 'sms' ? ' share-mobile-only' : ''}" href="${esc(l.href)}"${external ? ' target="_blank" rel="noopener"' : ''}>${icon(l.id)}<span>${esc(l.label)}</span></a>`;
  }).join('');
  return `<nav class="job-share" id="job-share" aria-label="Share this job"><h2 class="share-heading">Share this job</h2><div class="share-buttons"><button type="button" class="share-btn share-native" id="share-native" hidden>${icon('share')}<span>Share…</span></button>${links}<button type="button" class="share-btn share-copy" id="copy-job-link">${icon('copy')}<span>Copy link</span></button></div><span id="copy-status" class="share-status" role="status"></span></nav>`;
}

// Small share button for a job card in a list.
export function cardShareButton(job, now = Date.now()) {
  if (!job.pagePath && !job.eligibility) return '';
  const url = jobUrl(job);
  return `<button type="button" class="share-card" data-share-url="${esc(url)}" data-share-title="${esc(job.title + (employerOf(job) ? ' at ' + employerOf(job) : ''))}" data-share-text="${esc(lines(job, now).join('\n'))}" aria-label="Share ${esc(job.title)}">${icon('share')}<span>Share</span></button>`;
}

// Open the phone's share menu, or copy the link where that isn't available.
// Returns 'shared', 'copied', 'cancelled' or 'failed'.
export async function shareOrCopy({title, text, url}) {
  if (navigator.share) {
    try { await navigator.share({title, text, url}); return 'shared'; }
    catch (error) { if (error?.name === 'AbortError') return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; }
  catch { return 'failed'; }
}

// One delegated listener for every card share button inside container.
export function bindCardShares(container) {
  if (!container || container.dataset.shareBound) return;
  container.dataset.shareBound = '1';
  container.addEventListener('click', async event => {
    const button = event.target.closest('[data-share-url]');
    if (!button || !container.contains(button)) return;
    event.preventDefault();
    event.stopPropagation();
    const result = await shareOrCopy({title: button.dataset.shareTitle, text: button.dataset.shareText, url: button.dataset.shareUrl});
    const label = button.querySelector('span');
    if (result === 'copied' || result === 'failed') {
      label.textContent = result === 'copied' ? 'Link copied' : 'Copy failed';
      setTimeout(() => { label.textContent = 'Share'; }, 2000);
    }
  });
}

// Wire up the native share and copy buttons on a job page.
export function bindShareRow({url, title, text}) {
  const native = document.querySelector('#share-native'), copy = document.querySelector('#copy-job-link'), status = document.querySelector('#copy-status');
  if (native && navigator.share) {
    native.hidden = false;
    native.addEventListener('click', () => shareOrCopy({title, text, url}));
  }
  copy?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); status.textContent = 'Link copied.'; }
    catch { status.textContent = 'Copy this page address from your browser.'; }
  });
}
