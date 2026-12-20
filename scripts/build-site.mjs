// Copies the public website into dist/ for Cloudflare Pages (build command: node scripts/build-site.mjs).
// Scripts, tests, internal docs and reports stay out of the published site.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {addGoogleTag} from './google-analytics.mjs';

const PUBLIC_DIRS = ['assets', 'blog', 'data', 'guides', 'jobs'];
const PUBLIC_FILES = ['sitemap.xml', 'robots.txt', '_headers'];

export async function buildSite({root = fileURLToPath(new URL('../', import.meta.url)), out = path.join(root, 'dist')} = {}) {
  await fs.rm(out, {recursive: true, force: true});
  await fs.mkdir(out, {recursive: true});
  for (const entry of await fs.readdir(root, {withFileTypes: true})) {
    const wanted = entry.isDirectory() ? PUBLIC_DIRS.includes(entry.name) : entry.name.endsWith('.html') || PUBLIC_FILES.includes(entry.name);
    if (wanted) await fs.cp(path.join(root, entry.name), path.join(out, entry.name), {recursive: true});
  }
  // Every published page gets the Google Analytics tag in its <head>.
  for (const file of await fs.readdir(out, {recursive: true})) {
    if (!file.endsWith('.html')) continue;
    const page = path.join(out, file);
    const html = await fs.readFile(page, 'utf8');
    const tagged = addGoogleTag(html);
    if (tagged !== html) await fs.writeFile(page, tagged);
  }
  // Cloudflare Pages serves page.html at /page, so list the address visitors actually get.
  const map = path.join(out, 'sitemap.xml');
  try { await fs.writeFile(map, (await fs.readFile(map, 'utf8')).replace(/\.html<\/loc>/g, '</loc>')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { await buildSite(); console.log('Site built in dist/'); }
