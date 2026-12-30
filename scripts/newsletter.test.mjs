import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {newsletterMarkup} from '../assets/newsletter.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

test('newsletter form: name optional, email required, trap field kept, ids follow the base', () => {
  const html = newsletterMarkup('newsletter-2');
  assert.match(html, /<h2>Get job updates by email<\/h2>/);
  assert.match(html, /id="newsletter-2-form"/);
  assert.match(html, /<input id="newsletter-2-first-name" name="FIRSTNAME" type="text"[^>]*\/>/);
  assert.doesNotMatch(html.match(/<input id="newsletter-2-first-name"[^>]*>/)[0], /required/);
  assert.match(html.match(/<input id="newsletter-2-email"[^>]*>/)[0], /name="EMAIL" type="email"[^>]*required/);
  assert.match(html, /name="botcheck"/);
  assert.match(html, /href="[^"]*\/privacy\.html"/);
  assert.doesNotMatch(newsletterMarkup('newsletter', {formOnly: true}), /<h2>/);
});

test('pages with a sign-up box load the newsletter script; contact, report and privacy pages do not', async () => {
  const pages = ['index.html', 'jobs.html', 'uganda-jobs.html', 'guides.html', 'scholarships.html', 'blog.html'];
  for (const f of await fs.readdir(path.join(root, 'guides'))) if (f.endsWith('.html')) pages.push('guides/' + f);
  for (const f of await fs.readdir(path.join(root, 'blog'))) if (f.endsWith('.html')) pages.push('blog/' + f);
  for (const page of pages) {
    const html = await fs.readFile(path.join(root, page), 'utf8');
    const prefix = page.includes('/') ? '../' : '';
    assert.match(html, /data-newsletter/, page);
    assert.ok(html.includes(`<script type="module" src="${prefix}assets/newsletter.mjs"></script>`), page);
  }
  for (const page of ['contact.html', 'report-job.html', 'privacy.html']) assert.doesNotMatch(await fs.readFile(path.join(root, page), 'utf8'), /data-newsletter|newsletter\.mjs/, page);
});

test('the confirmation page is not indexed and loads its script', async () => {
  const html = await fs.readFile(path.join(root, 'newsletter-confirm.html'), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /id="confirm-button"/);
  assert.ok(html.includes('<script type="module" src="/assets/newsletter-confirm.mjs"></script>'));
});
