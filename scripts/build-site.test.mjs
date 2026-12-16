import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';

test('build publishes only the website and lists clean addresses in the sitemap', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-build-'));
  try {
    for (const [file, body] of Object.entries({'index.html': 'home', 'assets/a.css': 'x', 'jobs/uganda/a/index.html': 'job', 'scripts/s.mjs': 'x', 'docs/d.md': 'x', 'README.md': 'x', 'sitemap.xml': '<loc>https://pathwayforum.com/about.html</loc><loc>https://pathwayforum.com/jobs/uganda/a/</loc>'})) {
      await fs.mkdir(path.dirname(path.join(root, file)), {recursive: true});
      await fs.writeFile(path.join(root, file), body);
    }
    const out = path.join(root, 'dist');
    await buildSite({root, out});
    const has = file => fs.access(path.join(out, file)).then(() => true, () => false);
    for (const file of ['index.html', 'assets/a.css', 'jobs/uganda/a/index.html']) assert.ok(await has(file), file);
    for (const file of ['scripts', 'docs', 'README.md']) assert.ok(!await has(file), file);
    const map = await fs.readFile(path.join(out, 'sitemap.xml'), 'utf8');
    assert.ok(map.includes('<loc>https://pathwayforum.com/about</loc>') && map.includes('/jobs/uganda/a/</loc>'));
  } finally { assert.equal(path.dirname(root), os.tmpdir()); await fs.rm(root, {recursive: true}); }
});
