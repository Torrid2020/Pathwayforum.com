// Cloudflare Pages Function: pathwayforum.com/j/<code> -> the job page it stands for.
// Maps live in jobs/<board>/short-links.json and are written by scripts/short-links.mjs.
const BOARDS = ['uganda', 'remote'];

export async function onRequest({request, env, params}) {
  const url = new URL(request.url);
  const code = String(params.code || '').toLowerCase();
  if (/^[a-z0-9]{6}$/.test(code)) {
    for (const board of BOARDS) {
      try {
        const res = await env.ASSETS.fetch(new URL('/jobs/' + board + '/short-links.json', url.origin));
        if (!res.ok) continue;
        const slug = (await res.json())[code];
        if (typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
          return new Response(null, {status: 301, headers: {Location: url.origin + '/jobs/' + board + '/' + slug + '/', 'Cache-Control': 'public, max-age=3600'}});
        }
      } catch {}
    }
  }
  // Unknown or expired code: send people to the job lists instead of an error page.
  return new Response(null, {status: 302, headers: {Location: url.origin + '/uganda-jobs.html', 'Cache-Control': 'no-store'}});
}
