// Turns plain-text posts in blog-posts/*.txt into blog/<slug>.html and rebuilds blog.html.
// Post format (blank line after the header lines, then the body):
//   title: How to make an AI resume that passes the screen
//   date: 2026-12-21
//   summary: One or two sentences shown on the blog list and in search results.
//   author: Uncle Tebo            (optional, default Uncle Tebo)
//   video: https://youtu.be/...   (optional, adds a "Watch the video" button)
//
//   Normal paragraphs are separated by a blank line.
//   ## A heading starts a section.
//   - Lines starting with "- " make a bullet list.
// Run: node scripts/blog-posts.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SITE = 'https://pathwayforum.com';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function prettyDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function slugify(text) {
  return String(text).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

function safeUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}

export function parsePost(text, file = 'post') {
  const normal = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const split = normal.search(/\n\s*\n/);
  if (split < 0) throw Error(`${file}: needs header lines, a blank line, then the post text`);
  const head = {};
  for (const line of normal.slice(0, split).split('\n')) {
    const m = line.match(/^(title|date|summary|author|video)\s*:\s*(.+)$/i);
    if (!m) throw Error(`${file}: unrecognised header line "${line}"`);
    head[m[1].toLowerCase()] = m[2].trim();
  }
  for (const key of ['title', 'date', 'summary']) if (!head[key]) throw Error(`${file}: missing "${key}:" line`);
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(head.date) || Number.isNaN(Date.parse(head.date))) throw Error(`${file}: date must look like 2026-12-21`);
  if (head.video && !safeUrl(head.video)) throw Error(`${file}: video must be an https:// link`);
  const body = normal.slice(split).trim();
  if (body.length < 200) throw Error(`${file}: the post text is very short (${body.length} characters)`);
  return {title: head.title, date: head.date, summary: head.summary, author: head.author || 'Uncle Tebo', video: head.video ? safeUrl(head.video) : null, body, slug: slugify(file.replace(/\.txt$/i, '')) || slugify(head.title)};
}

export function renderBody(body) {
  const html = [];
  for (const block of body.split(/\n\s*\n/)) {
    const lines = block.split('\n').map(l => l.trimEnd()).filter(Boolean);
    if (!lines.length) continue;
    if (/^##\s+/.test(lines[0])) {
      html.push(`<h2>${esc(lines[0].replace(/^##\s+/, ''))}</h2>`);
      lines.shift();
      if (!lines.length) continue;
    }
    if (lines.every(l => /^-\s+/.test(l))) html.push('<ul>' + lines.map(l => `<li>${esc(l.replace(/^-\s+/, ''))}</li>`).join('') + '</ul>');
    else html.push(`<p>${lines.map(esc).join('<br>')}</p>`);
  }
  return html.join('\n    ');
}

const NAV = prefix => `<header class="pf-header"><a class="pf-brand" href="${prefix}index.html"><span class="pf-mark"><svg viewBox="0 0 64 48" aria-hidden="true"><path d="M7 41V7h14c16 0 16 21 0 21H7m14 0 12 13" fill="none" stroke="#075bea" stroke-width="7"/><path d="M33 41V7h12c16 0 16 21 0 21H33m12 0 12 13" fill="none" stroke="#b34408" stroke-width="7"/></svg></span><span>Pathway Forum<small>by Rise &amp; Reasons</small></span></a><nav class="pf-nav" id="primary-nav" data-pf-nav aria-label="Primary navigation"><a href="${prefix}guides.html">BYU-Pathway</a><a href="${prefix}scholarships.html">Scholarships</a><details class="jobs-menu"><summary>Jobs</summary><div><a href="${prefix}jobs.html">Remote jobs</a><a href="${prefix}uganda-jobs.html">Jobs in Uganda</a></div></details><a href="${prefix}blog.html">Blog</a><a href="https://www.youtube.com/@torridcourts">Videos</a><a href="${prefix}about.html">About</a><a href="${prefix}contact.html">Contact</a></nav><div class="pf-actions"><button class="pf-menu" data-pf-menu aria-controls="primary-nav" aria-expanded="false" type="button">Menu</button></div></header>`;
const FOOT = prefix => `<footer class="pf-footer"><div><strong>Pathway Forum by Rise &amp; Reasons</strong><p>Independent resource. Not affiliated with BYU-Pathway Worldwide, Brigham Young University, BYU–Idaho or Ensign College.</p></div><nav aria-label="Footer navigation"><a href="${prefix}guides.html">Guides</a><a href="${prefix}blog.html">Blog</a><a href="${prefix}scholarships.html">Scholarships</a><a href="${prefix}jobs.html">Remote jobs</a><a href="${prefix}uganda-jobs.html">Jobs in Uganda</a><a href="${prefix}trust.html">How we check information</a><a href="${prefix}privacy.html">Privacy</a><a href="${prefix}about.html">About</a><a href="${prefix}contact.html">Contact</a><a href="https://www.youtube.com/@torridcourts">Rise &amp; Reasons on YouTube</a><a href="https://chat.whatsapp.com/LSOORCNih13GDiMtwgfoce">WhatsApp community</a></nav></footer>
<script src="${prefix}assets/site-shell.js"></script>`;

function page({prefix, title, description, canonical, robots, type, main}) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} — Pathway Forum</title><link rel="canonical" href="${canonical}">
  <meta name="description" content="${esc(description)}" />${robots ? `\n  <meta name="robots" content="${robots}">` : ''}
  <link rel="icon" href="${prefix}assets/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400..900&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${prefix}assets/site-shell.css">
<meta property="og:title" content="${esc(title)} — Pathway Forum"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${SITE}/assets/og-image.png"><meta property="og:type" content="${type}"><meta name="twitter:card" content="summary_large_image"></head>
<body>
  ${NAV(prefix)}

${main}

  ${FOOT(prefix)}</body>
</html>
`;
}

const byline = p => `<p class="meta" style="display:flex;align-items:center;gap:12px"><img src="../assets/uncle-tebo.jpg" width="48" height="48" alt="${esc(p.author)}" style="border-radius:50%;object-fit:cover"><span>By <strong>${esc(p.author)}</strong>${p.author === 'Uncle Tebo' ? ' (AI character)' : ''} · ${prettyDate(p.date)}</span></p>`;

export function renderPost(p) {
  const main = `  <main class="article">
    <p class="crumbs"><a href="../blog.html">← All blog posts</a></p>
    <span class="eyebrow">Blog</span>
    <h1>${esc(p.title)}</h1>
    <p class="lede">${esc(p.summary)}</p>
    ${byline(p)}
    ${p.video ? `<p><a class="button" href="${esc(p.video)}" rel="noopener">Watch the video →</a></p>\n    ` : ''}${renderBody(p.body)}

    <div class="callout">
      <p>${p.author === 'Uncle Tebo' ? 'Uncle Tebo is an AI character created for Pathway Forum and the Rise &amp; Reasons videos. He is not a real person, and the advice here is general guidance. ' : ''}Pathway Forum is an independent resource and cannot guarantee any job or interview.</p>
    </div>

    <div class="next">
      <p>Looking for work right now?</p>
      <a href="../uganda-jobs.html">See current jobs in Uganda →</a>
    </div>
  </main>`;
  return page({prefix: '../', title: p.title, description: p.summary, canonical: `${SITE}/blog/${p.slug}`, type: 'article', main});
}

export function renderIndex(posts) {
  const cards = posts.map(p => `      <article class="card" style="padding:22px;border:1px solid #d9e2f1;border-radius:14px;margin-bottom:18px">
        <p class="meta">${prettyDate(p.date)} · By ${esc(p.author)}</p>
        <h2 style="margin:6px 0 8px"><a href="blog/${p.slug}.html">${esc(p.title)}</a></h2>
        <p>${esc(p.summary)}</p>
        <a class="read-link" href="blog/${p.slug}.html">Read the post →</a>
      </article>`).join('\n');
  const main = `  <main>
    <div class="page-intro">
      <p class="eyebrow">Blog</p>
      <h1>AI, resumes and jobs, from Uncle Tebo.</h1>
      <p>Practical posts for students and graduates who want better CVs and better job applications. Uncle Tebo is an AI character created for Pathway Forum, not a real person.</p>
    </div>
    <section style="max-width:820px;margin:0 auto;padding:36px max(6vw,20px)">
${cards || '      <p>The first posts are coming soon.</p>'}
    </section>
  </main>`;
  return page({prefix: '', title: 'Blog: AI, resumes and jobs', description: 'Practical posts on AI resumes, job applications and finding work, written by Uncle Tebo for students and graduates.', canonical: `${SITE}/blog`, robots: posts.length ? '' : 'noindex, follow', type: 'website', main});
}

export async function buildBlog({root = fileURLToPath(new URL('../', import.meta.url))} = {}) {
  const srcDir = path.join(root, 'blog-posts'), outDir = path.join(root, 'blog');
  let files = [];
  try { files = (await fs.readdir(srcDir)).filter(f => f.endsWith('.txt') && !f.startsWith('_')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const posts = [];
  for (const f of files) posts.push(parsePost(await fs.readFile(path.join(srcDir, f), 'utf8'), f));
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  const seen = new Set();
  for (const p of posts) { if (seen.has(p.slug)) throw Error(`Two posts share the address "${p.slug}"`); seen.add(p.slug); }
  await fs.rm(outDir, {recursive: true, force: true});
  if (posts.length) await fs.mkdir(outDir, {recursive: true});
  for (const p of posts) await fs.writeFile(path.join(outDir, p.slug + '.html'), renderPost(p));
  await fs.writeFile(path.join(root, 'blog.html'), renderIndex(posts));
  return posts;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const posts = await buildBlog();
  console.log(`Blog built: ${posts.length} post(s).`);
}
