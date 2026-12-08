// Pure checks shared by the public submission form (browser) and the review scripts (Node).
// Nothing here makes a network request. The form uses it only to warn; people make the decision.
export const CONTACT_EMAIL = 'james.torrid1805@gmail.com'; // change here when pathwayforum.com mail exists

export const FREE_MAIL = new Set(['gmail.com','googlemail.com','yahoo.com','yahoo.co.uk','ymail.com','hotmail.com','outlook.com','live.com','msn.com','icloud.com','me.com','aol.com','proton.me','protonmail.com','mail.com','gmx.com','zoho.com','yandex.com','rocketmail.com']);

// Hiring systems that many real employers use. An apply link on one of these is normal.
export const KNOWN_ATS = ['myworkdayjobs.com','smartrecruiters.com','greenhouse.io','jobvite.com','icims.com','oraclecloud.com','successfactors.com','successfactors.eu','pageuppeople.com','taleo.net','lever.co','workable.com','ashbyhq.com','bamboohr.com','recruitee.com','teamtailor.com','applytojob.com','trakstar.com','hire.trakstar.com','jobs.lever.co','zohorecruit.com','breezy.hr','rippling.com','dayforcehcm.com','ukg.com','eightfold.ai','phenompeople.com'];

const SECOND_LEVEL = new Set(['co','or','ac','go','ne','sc','com','org','gov','edu','ngo','net','info','ltd']);

export function hostOf(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  try { return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : 'https://' + text).hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, ''); } catch { return ''; }
}

// Registrable domain without a public-suffix list: handles co.ug, or.ug, ac.ug, go.ug, co.ke, org.uk etc.
export function registrableDomain(host) {
  const parts = hostOf(host).split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const [last, second] = [parts[parts.length - 1], parts[parts.length - 2]];
  return (last.length === 2 && SECOND_LEVEL.has(second) ? parts.slice(-3) : parts.slice(-2)).join('.');
}

export function emailDomain(email) {
  const match = String(email || '').trim().toLowerCase().match(/^[^\s@]+@([^\s@]+\.[^\s@]+)$/);
  return match ? match[1] : '';
}
export const isFreeMail = email => FREE_MAIL.has(emailDomain(email));

// Same organisation if registrable domains match, or one is a sub-domain of the other.
export function emailMatchesWebsite(email, website) {
  const mail = registrableDomain(emailDomain(email)), site = registrableDomain(hostOf(website));
  return Boolean(mail && site && mail === site);
}

export function isKnownAts(host) {
  const h = hostOf(host);
  return KNOWN_ATS.some(ats => h === ats || h.endsWith('.' + ats));
}

// Application link must be on the employer's own domain or on a known hiring system.
export function applyLinkAllowed(applicationUrl, website, sourceUrl = '') {
  const host = hostOf(applicationUrl);
  if (!host) return false;
  if (isKnownAts(host)) return true;
  const mine = registrableDomain(host);
  return [website, sourceUrl].some(site => site && registrableDomain(hostOf(site)) === mine);
}

export function editDistance(a, b) {
  a = String(a); b = String(b);
  const row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

// Near-misses of a known employer's domain (one or two letters different) are classic impersonation.
export function lookalikes(domain, knownDomains) {
  const name = label => registrableDomain(label).split('.')[0];
  const mine = registrableDomain(domain);
  return [...new Set(knownDomains.map(registrableDomain))].filter(known => {
    if (!known || known === mine) return false;
    const a = name(mine), b = name(known);
    if (a === b) return true; // same name, different ending (mtn.com vs mtn.co.ug): flagged for a person to look at
    const [short, long] = a.length <= b.length ? [a, b] : [b, a];
    if (short.length >= 3 && long.split('-').includes(short)) return true; // brand plus filler words: mtn-uganda-jobs vs mtn
    if (short.length >= 5 && long.includes(short)) return true; // brand glued to extra letters: ugandabreweriesjobs vs ugandabreweries
    const limit = Math.min(a.length, b.length) >= 8 ? 2 : 1;
    return Math.min(a.length, b.length) >= 4 && editDistance(a, b) <= limit;
  });
}

// Wording that is never acceptable, or that needs a closer look. `reject` means: do not publish.
const RULES = [
  {id: 'fee', reject: true, text: 'Asks applicants to pay something. Pathway Forum never lists jobs that charge fees.',
    test: /\b(?:application|processing|training|recruitment|registration|interview|medical|visa|uniform|equipment|insurance)\s+fees?\b|\bpay\s+(?:a\s+|an\s+|the\s+)?(?:fee|deposit|ugx|usd|\$)|\bsend\s+(?:money|ugx|mobile money)|\bmobile money\b[^.!?\n]{0,40}\b(?:to apply|before|first)\b|\brefundable\b/i},
  {id: 'messaging-only', reject: true, text: 'Applications by WhatsApp or Telegram only. Real employers use an email or an application page on their own site.',
    test: /\b(?:apply|applications?|send|submit|contact|cvs?)\b[^.!?\n]{0,100}\b(?:whatsapp|telegram)\b|\b(?:whatsapp|telegram)\s+only\b|\bonly\s+(?:via|through|on)\s+(?:whatsapp|telegram)\b/i},
  {id: 'documents', reject: true, text: 'Asks for ID, passport or bank details at application stage.',
    test: /\b(?:send|submit|provide|attach|share)\b[^.!?\n]{0,60}\b(?:passport|national id|nin|bank (?:account|details|statement)|atm|card number|pin)\b/i},
  {id: 'overseas', reject: true, text: 'Overseas or agency recruitment. Pathway Forum lists jobs based in Uganda only.',
    test: /\b(?:overseas|abroad|labou?r export|work in (?:dubai|qatar|saudi|kuwait|oman|bahrain|uae|canada|usa|uk|europe)|(?:dubai|qatar|saudi arabia|kuwait|oman|bahrain)\b[^.!?\n]{0,40}\b(?:vacanc|job|hiring|recruit)|visa sponsorship|recruitment agency)\b/i},
  {id: 'vague-pay', reject: false, text: 'Pay described as "earn per day/week" or "easy money". Ask for the real salary and role.',
    test: /\b(?:earn|make)\s+(?:up to\s+)?(?:ugx|usd|\$|shs?\.?)?\s*[\d,.]+\s*(?:k|m)?\s*(?:per|a|\/)\s*(?:day|week)\b|\beasy money\b|\bguaranteed (?:income|job|salary)\b|\bno (?:experience|qualifications?) (?:needed|required) .{0,40}\bhigh (?:pay|salary)\b/i},
  {id: 'urgent', reject: false, text: 'Pressure wording such as "apply immediately or lose the slot".',
    test: /\b(?:limited slots?|act (?:now|fast)|hurry|only \d+ (?:slots?|positions?) left|apply today or)\b/i}
];

export function redFlags(text) {
  const body = String(text || '');
  // Ignore an employer's own anti-fraud notice ("we never ask for fees"), sentence by sentence.
  const sentences = body.match(/[^.!?\n]+(?:[.!?]|$)/g) || [body];
  const found = new Map();
  for (const sentence of sentences) {
    if (/\b(?:never|do not|don't|does not|doesn't|beware|fraud|scam|free of charge|no fees?)\b/i.test(sentence)) continue;
    for (const rule of RULES) if (!found.has(rule.id) && rule.test.test(sentence)) found.set(rule.id, {id: rule.id, reject: rule.reject, message: rule.text});
  }
  return [...found.values()];
}

// Everything the form can say before the person sends their email. `reject` problems block the draft.
export function formProblems(data) {
  const problems = [];
  const add = (id, reject, message, field) => problems.push({id, reject, message, field});
  if (isFreeMail(data.contact)) add('free-mail', false, 'Please use an email on your organisation\'s own domain (for example name@yourorganisation.org). We cannot verify a Gmail, Yahoo or Hotmail address, and the job will not be published until we have confirmed your organisation from a work email.', 'contact');
  else if (data.contact && data.website && !emailMatchesWebsite(data.contact, data.website)) add('email-mismatch', false, 'Your email domain (' + emailDomain(data.contact) + ') does not match the employer website (' + registrableDomain(hostOf(data.website)) + '). That is fine if you can explain it in your email, but expect extra checks.', 'contact');
  if (data.applicationUrl && data.website && !applyLinkAllowed(data.applicationUrl, data.website, data.sourceUrl)) add('apply-link', true, 'The application link must be on your organisation\'s own website or a known hiring system (for example Workday, SmartRecruiters or Greenhouse). Links to forms, social media or messaging apps cannot be listed.', 'applicationUrl');
  for (const flag of redFlags([data.title, data.description, data.salary, data.experience].filter(Boolean).join('. '))) add(flag.id, flag.reject, flag.message, 'description');
  if (data.location && !/\buganda\b/i.test(data.location) && !/\b(?:kampala|entebbe|jinja|gulu|mbale|mbarara|arua|lira|fort portal|masaka|soroti|kabale|kasese|hoima|tororo|mukono|wakiso)\b/i.test(data.location)) add('location', false, 'Please include "Uganda" in the duty station so job seekers can see the job is based here.', 'location');
  return problems;
}
