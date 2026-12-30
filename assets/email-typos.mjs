// Spots common mistakes in an email address before a sign-up is sent, such as "gmail.com.com",
// "gmial.com" or "yahoocom", and suggests the address the person most likely meant.
// It only warns: the person can fix the address or press Subscribe again to keep it as typed.

const PROVIDERS = [
  'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'hotmail.com', 'outlook.com', 'live.com',
  'icloud.com', 'aol.com', 'protonmail.com', 'proton.me', 'mail.com', 'gmx.com', 'zoho.com',
  'yahoo.co.uk', 'hotmail.co.uk', 'msn.com', 'me.com',
];
// Endings people type by mistake, mapped to the ending they meant.
const ENDING_FIXES = { con: 'com', cmo: 'com', ocm: 'com', comm: 'com', coom: 'com', vom: 'com', xom: 'com', cpm: 'com', copm: 'com', ckm: 'com' };

// How many single-letter changes turn a into b (a swap of two letters next to each other counts as one).
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const nearestProvider = domain => {
  let best = null, bestScore = 3;
  for (const p of PROVIDERS) {
    const d = distance(domain, p);
    const limit = p.length <= 8 ? 1 : 2;
    if (d <= limit && d < bestScore) { best = p; bestScore = d; }
  }
  return best;
};

// Returns null when the address looks fine, or { suggestion, message } when it probably has a mistake.
// suggestion is the corrected address, or '' when there is no single obvious fix.
export function emailTypo(input) {
  const email = String(input || '').trim();
  const at = email.lastIndexOf('@');
  if (at < 1) return null;                         // the browser's own email check handles a missing @
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase().replace(/\.+$/, '');
  if (!domain) return null;
  const say = (fixed, why) => ({ suggestion: fixed ? local + '@' + fixed : '', message: why });

  if (PROVIDERS.includes(domain)) return null;

  // "gmail.com.com", "mak.ac.ug.ug": the same ending typed twice
  const doubled = domain.match(/^(.+?)((?:\.[a-z]{2,4}){1,2})\2$/);
  if (doubled) return say(doubled[1] + doubled[2], 'The ending "' + doubled[2] + '" is typed twice.');

  if (domain.includes('..')) return say(domain.replace(/\.{2,}/g, '.'), 'The address has two dots in a row.');

  // "gmailcom", "yahoo" with no dot at all
  if (!domain.includes('.')) {
    const joined = PROVIDERS.find(p => p.replace(/\./g, '') === domain || p.split('.')[0] === domain);
    return say(joined || '', joined ? 'The address is missing a dot.' : 'The part after @ is missing a dot, like gmail.com.');
  }

  const parts = domain.split('.');
  const ending = parts[parts.length - 1];
  if (ENDING_FIXES[ending] && parts.length >= 2) {
    const fixed = parts.slice(0, -1).join('.') + '.' + ENDING_FIXES[ending];
    const known = PROVIDERS.includes(fixed) ? fixed : nearestProvider(fixed);
    return say(known || fixed, 'The ending ".' + ending + '" looks like a typing mistake.');
  }

  const near = nearestProvider(domain);
  if (near) return say(near, '"' + domain + '" looks like a typing mistake.');

  return null;
}
