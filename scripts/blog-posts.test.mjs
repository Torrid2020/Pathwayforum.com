import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {parsePost, renderBody, renderPost, renderIndex, buildBlog, slugify, prettyDate} from './blog-posts.mjs';

const body = 'Intro paragraph about AI resumes. '.repeat(8) + '\n\n## Why it matters\n\n- Keep it short\n- Use real facts <b>only</b>\n\nClosing line & thanks.';
const sample = `title: How to make an AI resume\ndate: 2026-12-21\nsummary: A short summary.\nvideo: https://youtu.be/abc123\n\n${body}`;

test('parsePost reads the header and body, with Uncle Tebo as default author', () => {
  const p = parsePost(sample, 'ai-resume.txt');
  assert.equal(p.title, 'How to make an AI resume');
  assert.equal(p.author, 'Uncle Tebo');
  assert.equal(p.slug, 'ai-resume');
  assert.equal(p.video, 'https://youtu.be/abc123');
});

test('parsePost rejects missing fields, bad dates, non-https video and tiny posts', () => {
  assert.throws(() => parsePost('title: x\n\n' + body, 'a.txt'), /missing "date:"/);
  assert.throws(() => parsePost(sample.replace('2026-12-21', '21/12/2026'), 'a.txt'), /date must look like/);
  assert.throws(() => parsePost(sample.replace('https://youtu.be/abc123', 'http://x.com'), 'a.txt'), /https/);
  assert.throws(() => parsePost('title: x\ndate: 2026-12-21\nsummary: y\n\nshort', 'a.txt'), /very short/);
  assert.throws(() => parsePost('nonsense', 'a.txt'), /header lines/);
});

test('renderBody escapes HTML and builds headings, lists and paragraphs', () => {
  const html = renderBody(body);
  assert.match(html, /<h2>Why it matters<\/h2>/);
  assert.match(html, /<ul><li>Keep it short<\/li><li>Use real facts &lt;b&gt;only&lt;\/b&gt;<\/li><\/ul>/);
  assert.match(html, /<p>Closing line &amp; thanks\.<\/p>/);
  assert.doesNotMatch(html, /<b>/);
});

test('post and index pages carry the byline, canonical address and links', () => {
  const p = parsePost(sample, 'ai-resume.txt');
  const page = renderPost(p);
  assert.match(page, /rel="canonical" href="https:\/\/pathwayforum\.com\/blog\/ai-resume"/);
  assert.match(page, /By <strong>Uncle Tebo<\/strong> \(AI character\) · December 21, 2026/);
  assert.match(page, /AI character created for Pathway Forum/);
  assert.match(page, /Watch the video/);
  const index = renderIndex([p]);
  assert.match(index, /href="blog\/ai-resume\.html"/);
  assert.doesNotMatch(index, /noindex/);
  assert.match(renderIndex([]), /noindex/);
});

test('buildBlog writes pages for each post and an empty noindex list when there are none', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'blog-'));
  assert.equal((await buildBlog({root})).length, 0);
  assert.match(await fs.readFile(path.join(root, 'blog.html'), 'utf8'), /coming soon/);
  await fs.mkdir(path.join(root, 'blog-posts'));
  await fs.writeFile(path.join(root, 'blog-posts', 'ai-resume.txt'), sample);
  await fs.writeFile(path.join(root, 'blog-posts', '_example.txt'), 'ignored');
  assert.equal((await buildBlog({root})).length, 1);
  assert.match(await fs.readFile(path.join(root, 'blog', 'ai-resume.html'), 'utf8'), /How to make an AI resume/);
  await fs.rm(root, {recursive: true, force: true});
});

test('slugify and prettyDate behave', () => {
  assert.equal(slugify('AI & Résumés: 5 Tips!'), 'ai-and-resumes-5-tips');
  assert.equal(prettyDate('2026-01-05'), 'January 5, 2026');
});
