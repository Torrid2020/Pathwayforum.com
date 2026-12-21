// Short job links: https://pathwayforum.com/j/<code> opens a job page.
// Each board keeps its map in jobs/<board>/short-links.json ({code: slug}); the
// Cloudflare Pages Function in functions/j/[code].js reads it and redirects.
// Codes are 6 letters/digits made from the job's page path, and never change once given.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const SHORT_BASE = 'https://pathwayforum.com/j/';
export const BOARDS = ['uganda', 'remote'];
export const CODE_PATTERN = /^[a-z0-9]{6}$/;

// FNV-1a (32-bit) of the text, written as 6 base-36 characters.
export function shortCode(text) {
  let h = 0x811c9dc5;
  for (const ch of Buffer.from(String(text), 'utf8')) { h ^= ch; h = Math.imul(h, 0x01000193) >>> 0; }
  return (h % 36 ** 6).toString(36).padStart(6, '0');
}

export const mapFile = (root, board) => path.join(root, 'jobs', board, 'short-links.json');

async function readMap(file) {
  try { const data = JSON.parse(await fs.readFile(file, 'utf8')); return data && typeof data === 'object' && !Array.isArray(data) ? data : {}; }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
}

// Gives every slug of a board a code, keeping codes already given. Codes are unique across both boards.
export function assignCodes(board, slugs, previous = {}, otherBoards = []) {
  const taken = new Set(otherBoards.flatMap(map => Object.keys(map)));
  const keep = new Set(slugs), map = {};
  for (const [code, slug] of Object.entries(previous)) if (keep.has(slug) && CODE_PATTERN.test(code) && !taken.has(code)) map[code] = slug;
  const has = new Set(Object.values(map));
  for (const slug of slugs) {
    if (has.has(slug)) continue;
    let code, n = 0;
    do code = shortCode(board + '/' + slug + (n ? '#' + n : '')), n++; while (map[code] || taken.has(code));
    map[code] = slug; has.add(slug);
  }
  return Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
}

export async function writeShortLinks(board, slugs, {root = fileURLToPath(new URL('../', import.meta.url))} = {}) {
  if (!BOARDS.includes(board)) throw Error('Unknown job board ' + board);
  const others = await Promise.all(BOARDS.filter(b => b !== board).map(b => readMap(mapFile(root, b))));
  const map = assignCodes(board, slugs, await readMap(mapFile(root, board)), others);
  await fs.mkdir(path.dirname(mapFile(root, board)), {recursive: true});
  await fs.writeFile(mapFile(root, board), JSON.stringify(map, null, 1) + '\n');
  return map;
}

// node scripts/short-links.mjs          -> rebuilds both maps from data/job-pages-*.json
// node scripts/short-links.mjs <url>    -> prints the short link for a job page
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const arg = process.argv[2];
  if (arg) {
    const m = arg.match(/jobs\/(uganda|remote)\/([a-z0-9-]+)/);
    if (!m) { console.error('Not a job page link'); process.exit(1); }
    const map = await readMap(mapFile(root, m[1]));
    const code = Object.keys(map).find(c => map[c] === m[2]);
    if (!code) { console.error('No short link yet for ' + m[2]); process.exit(1); }
    console.log(SHORT_BASE + code);
  } else {
    for (const board of BOARDS) {
      const {entries} = JSON.parse(await fs.readFile(path.join(root, 'data', 'job-pages-' + board + '.json'), 'utf8'));
      const map = await writeShortLinks(board, entries.map(e => e.slug), {root});
      console.log(board + ': ' + Object.keys(map).length + ' short links');
    }
  }
}
