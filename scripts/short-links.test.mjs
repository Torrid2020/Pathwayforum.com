import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {shortCode, assignCodes, writeShortLinks, CODE_PATTERN} from './short-links.mjs';
import {onRequest} from '../functions/j/[code].js';

test('short codes are six letters or digits and stable', () => {
  assert.match(shortCode('uganda/a-job'), CODE_PATTERN);
  assert.equal(shortCode('uganda/a-job'), shortCode('uganda/a-job'));
  assert.notEqual(shortCode('uganda/a-job'), shortCode('remote/a-job'));
});

test('codes already given are kept, closed slugs drop out, clashes get a new code', () => {
  const first = assignCodes('uganda', ['a', 'b']);
  const again = assignCodes('uganda', ['b', 'c'], first);
  const codeB = Object.keys(first).find(c => first[c] === 'b');
  assert.equal(again[codeB], 'b');
  assert.ok(!Object.values(again).includes('a'));
  const clash = {[shortCode('remote/x')]: 'other'};
  const map = assignCodes('remote', ['x'], {}, [clash]);
  assert.equal(Object.keys(map).length, 1);
  assert.ok(!(Object.keys(map)[0] in clash));
});

test('writeShortLinks writes a map per board that the redirect function reads', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-short-'));
  const map = await writeShortLinks('uganda', ['sales-officer-acme'], {root});
  const code = Object.keys(map)[0];
  const files = {'/jobs/uganda/short-links.json': await fs.readFile(path.join(root, 'jobs/uganda/short-links.json'), 'utf8')};
  const env = {ASSETS: {fetch: async u => files[new URL(u).pathname] ? new Response(files[new URL(u).pathname]) : new Response('', {status: 404})}};
  const hit = await onRequest({request: new Request('https://pathwayforum.com/j/' + code), env, params: {code}});
  assert.equal(hit.status, 301);
  assert.equal(hit.headers.get('Location'), 'https://pathwayforum.com/jobs/uganda/sales-officer-acme/');
  const miss = await onRequest({request: new Request('https://pathwayforum.com/j/zzzzzz'), env, params: {code: 'zzzzzz'}});
  assert.equal(miss.status, 302);
  assert.equal(miss.headers.get('Location'), 'https://pathwayforum.com/uganda-jobs.html');
});
