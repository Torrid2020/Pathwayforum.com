import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {SITE, OG_IMAGE, jobUrl, shareDeadline, shareText, xText, shareLinks, shareRowMarkup, cardShareButton, shareDescription} from '../assets/job-share.mjs';
import {renderJobPage, ogTags} from './job-page-template.mjs';
import {generateJobHubs} from './job-hubs.mjs';

const NOW = Date.parse('2026-12-07T09:00:00Z');
const job = {
  id: 'educate:1', title: 'Finance Officer', employer: 'Educate!', location: 'Kampala, Uganda', level: 'Entry level',
  deadline: '2026-12-20T20:59:59Z', pagePath: 'jobs/uganda/finance-officer-educate/', applicationUrl: 'https://example.org/apply',
  summary: 'Keeps financial records.', sourceUrl: 'https://example.org/job', lastCheckedAt: '2026-12-07T08:00:00Z'
};

test('job URLs are absolute and built from the site constant', () => {
  assert.equal(SITE, 'https://torrid2020.github.io/Pathwayforum.com/');
  assert.equal(jobUrl(job), SITE + 'jobs/uganda/finance-officer-educate/');
  assert.equal(jobUrl({...job, pagePath: '/jobs/x/'}), SITE + 'jobs/x/');
  assert.equal(OG_IMAGE, SITE + 'assets/og-image.png');
});

test('share deadline is an absolute date, never stale relative text', () => {
  assert.equal(shareDeadline(job, NOW), 'Closes 20 Dec 2026');
  assert.equal(shareDeadline({...job, deadline: null}, NOW), 'Check the official deadline');
  assert.equal(shareDeadline({...job, deadline: '2026-12-01T00:00:00Z'}, NOW), 'Closed');
});

test('share text carries title, place, level, deadline, link and the no-fees line', () => {
  const text = shareText(job, jobUrl(job), NOW);
  for (const part of ['Finance Officer at Educate!', '📍 Kampala, Uganda · Entry level', '⏰ Closes 20 Dec 2026', 'Details and how to apply: ' + jobUrl(job), 'never pay to apply']) assert.ok(text.includes(part), part);
});

test('every share link is correctly encoded and points to an absolute job page', () => {
  const links = Object.fromEntries(shareLinks(job, jobUrl(job), NOW).map(l => [l.id, l.href]));
  assert.deepEqual(Object.keys(links), ['whatsapp', 'facebook', 'linkedin', 'x', 'telegram', 'email', 'sms']);
  const enc = encodeURIComponent(jobUrl(job));
  assert.ok(links.facebook.endsWith('u=' + enc));
  assert.ok(links.linkedin.endsWith('url=' + enc));
  assert.ok(links.x.includes('&url=' + enc));
  assert.ok(links.telegram.includes('url=' + enc));
  assert.ok(links.whatsapp.startsWith('https://wa.me/?text=') && links.whatsapp.includes(encodeURIComponent(jobUrl(job))));
  assert.ok(links.email.startsWith('mailto:?subject=') && links.email.includes('&body='));
  assert.ok(links.sms.startsWith('sms:?&body='));
  for (const href of Object.values(links)) assert.ok(!/[\s"<>]/.test(href), 'unencoded character in ' + href);
});

test('text for X stays within 280 characters even for a very long title', () => {
  const long = {...job, title: 'Senior Programme Management and Monitoring Evaluation Learning Specialist '.repeat(8), employer: 'A Very Long Organisation Name '.repeat(5)};
  const text = xText(long, NOW);
  assert.ok(text.length + 1 + 23 <= 280, 'X text too long: ' + (text.length + 24));
  assert.ok(text.includes('…') && text.includes('Closes 20 Dec 2026'));
  assert.ok(xText(job, NOW).length + 24 <= 280);
});

test('hostile titles cannot break out of share links or markup', () => {
  const hostile = {...job, title: '"><script>alert(1)</script> & more', employer: "O'Brien <b>"};
  const html = shareRowMarkup(hostile, jobUrl(hostile), NOW) + cardShareButton(hostile, NOW);
  assert.ok(!html.includes('<script>') && !html.includes('<b>'));
  for (const l of shareLinks(hostile, jobUrl(hostile), NOW)) assert.ok(!/[<>"]/.test(l.href));
});

test('share row has native share, copy, and all networks; SMS is mobile only', () => {
  const html = shareRowMarkup(job, jobUrl(job), NOW);
  for (const id of ['share-native', 'copy-job-link', 'share-whatsapp', 'share-facebook', 'share-linkedin', 'share-x', 'share-telegram', 'share-email', 'share-sms']) assert.ok(html.includes(id), id);
  assert.ok(html.includes('id="share-native" hidden'));
  assert.ok(/share-sms share-mobile-only|share-mobile-only/.test(html));
  assert.equal((html.match(/target="_blank" rel="noopener"/g) || []).length, 5);
});

test('card share button needs a page URL and carries what the share menu needs', () => {
  assert.equal(cardShareButton({...job, pagePath: ''}, NOW), '');
  const html = cardShareButton(job, NOW);
  assert.ok(html.includes('data-share-url="' + jobUrl(job) + '"') && html.includes('data-share-title="Finance Officer at Educate!"'));
});

test('generated job pages carry link-preview tags and a share row; closed pages do not share', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-share-'));
  try {
    const open = await renderJobPage({board: 'uganda', job, jobs: [job], index: 0, root, now: NOW});
    assert.ok(open.includes('property="og:title" content="Finance Officer — Educate!"'));
    assert.ok(open.includes('property="og:description" content="' + shareDescription(job, NOW)));
    assert.ok(open.includes('property="og:image" content="' + OG_IMAGE + '"'));
    assert.ok(open.includes('name="twitter:card" content="summary_large_image"'));
    assert.ok(open.includes('property="og:url" content="' + jobUrl(job) + '"'));
    assert.ok(open.includes('name="robots" content="noindex, follow"'));
    assert.ok(open.includes('id="job-share"'));
    const closed = await renderJobPage({board: 'uganda', job, jobs: [job], index: 0, root, now: NOW, closedAt: '2026-12-01T00:00:00Z'});
    assert.ok(!closed.includes('id="job-share"'));
  } finally { assert.equal(path.dirname(root), os.tmpdir()); await fs.rm(root, {recursive: true}); }
});

test('og tags escape hostile values', () => {
  const html = ogTags({title: '"><img src=x onerror=1>', description: "a'b<c", url: SITE});
  assert.ok(!html.includes('<img') && !html.includes('onerror=1>') && html.includes('&quot;&gt;'));
});

test('category hubs carry link-preview tags and a share button per job', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-hubshare-'));
  try {
    await generateJobHubs([{...job, category: 'Finance'}], {root, now: NOW});
    const html = await fs.readFile(path.join(root, 'jobs/uganda/categories/finance/index.html'), 'utf8');
    assert.ok(html.includes('property="og:title" content="Finance jobs in Uganda"'));
    assert.ok(html.includes('rel="canonical" href="' + SITE + 'jobs/uganda/categories/finance/"'));
    assert.ok(html.includes('data-share-url="' + jobUrl(job) + '"'));
  } finally { assert.equal(path.dirname(root), os.tmpdir()); await fs.rm(root, {recursive: true}); }
});
