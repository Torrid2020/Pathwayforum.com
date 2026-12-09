import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {generateSitemap,isIndexable,pageUrl} from './generate-sitemap.mjs';

test('noindex pages and redirects are left out of the sitemap',()=>{
  assert.equal(isIndexable('<meta name="robots" content="noindex, follow">'),false);
  assert.equal(isIndexable('<meta http-equiv="refresh" content="0;url=x">'),false);
  assert.equal(isIndexable('<title>Guide</title>'),true);
});

test('folder index pages get clean URLs',()=>{
  assert.equal(pageUrl('index.html','https://x.test/'),'https://x.test/');
  assert.equal(pageUrl('jobs/uganda/categories/it/index.html','https://x.test/'),'https://x.test/jobs/uganda/categories/it/');
  assert.equal(pageUrl('guides/cv.html','https://x.test/'),'https://x.test/guides/cv.html');
});

test('sitemap lists only indexable published pages',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'sitemap-'));
  const write=async(f,html)=>{await fs.mkdir(path.dirname(path.join(root,f)),{recursive:true});await fs.writeFile(path.join(root,f),html)};
  await write('index.html','<title>Home</title>');
  await write('guides/a.html','<title>A</title>');
  await write('jobs/uganda/some-job/index.html','<meta name="robots" content="noindex, follow">');
  await write('scripts/fixtures/x.html','<title>fixture</title>');
  const urls=await generateSitemap({root,site:'https://x.test/'});
  assert.deepEqual(urls,['https://x.test/guides/a.html','https://x.test/']);
  assert.match(await fs.readFile(path.join(root,'sitemap.xml'),'utf8'),/<loc>https:\/\/x\.test\/guides\/a\.html<\/loc>/);
});

test('published sitemap matches the current pages',async()=>{
  const xml=await fs.readFile(new URL('../sitemap.xml',import.meta.url),'utf8');
  assert.match(xml,/uganda-jobs\.html/);
  assert.doesNotMatch(xml,/\/jobs\/remote\//);
});
