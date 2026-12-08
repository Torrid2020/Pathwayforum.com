// Automatic first-pass checks on an employer submission. Prints a report and, with --checklist-out, writes a
// blank checklist for the human checks. It publishes nothing and stores nothing in this repository.
//   node scripts/verify-employer.mjs --input PRIVATE/submission.json [--checklist-out PRIVATE/checklist.json]
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {applyLinkAllowed, emailDomain, emailMatchesWebsite, formProblems, hostOf, isFreeMail, lookalikes, registrableDomain} from '../assets/employer-checks.mjs';
import {CHECKLIST} from './employer-verification.mjs';
import {ageDays, hasMx, registeredOn} from './employer-lookups.mjs';
import {employerSources} from './uganda-source-registry.mjs';
import {suspiciousRecruitment} from './recruitment-language.mjs';

const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? '' : process.argv[i + 1]; };
const input = arg('--input'), out = arg('--checklist-out');
if (!input) { console.error('Usage: node scripts/verify-employer.mjs --input PATH_TO_SUBMISSION_JSON [--checklist-out PATH]'); process.exit(1); }
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
for (const file of [input, out].filter(Boolean)) { const rel = path.relative(root, path.resolve(file)); if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) throw Error(file + ' is inside the public repository; use a private folder outside it.'); }

const s = JSON.parse(await fs.readFile(input, 'utf8'));
const lines = [], mark = (ok, text) => lines.push((ok === true ? '[ OK ] ' : ok === false ? '[FAIL] ' : '[ ?? ] ') + text);
const siteDomain = registrableDomain(hostOf(s.website)), mailDomain = registrableDomain(emailDomain(s.contact));

mark(!isFreeMail(s.contact) && Boolean(mailDomain), 'Sender uses a work email (' + (emailDomain(s.contact) || 'none') + ')');
mark(emailMatchesWebsite(s.contact, s.website), 'Email domain matches website (' + mailDomain + ' vs ' + siteDomain + ')');
mark(applyLinkAllowed(s.applicationUrl, s.website, s.sourceUrl), 'Application link on employer domain or known hiring system (' + hostOf(s.applicationUrl) + ')');
const similar = lookalikes(siteDomain, employerSources.map(x => hostOf(x.url)));
mark(similar.length === 0, similar.length ? 'LOOK-ALIKE of a known employer: ' + similar.join(', ') + ' (could be the same organisation or an impersonator)' : 'Not a look-alike of any of the ' + employerSources.length + ' known employers');
try {
  const registered = await registeredOn(siteDomain);
  if (registered === 'not-registered') mark(false, 'Website domain ' + siteDomain + ' is NOT registered anywhere - the website does not exist');
  else {
  const age = registered && ageDays(registered);
  mark(age === null ? null : age >= 365, registered ? 'Website domain registered ' + registered + ' (' + age + ' days old)' + (age < 180 ? ' - VERY NEW, treat as high risk' : '') : 'Domain registration date not found');
  }
} catch (error) { mark(null, 'Domain age lookup failed: ' + error.message); }
{ const mx = await hasMx(mailDomain); mark(mx, mx === null ? 'Could not check whether the email domain can receive mail' : 'Email domain can receive mail (MX record)'); }
for (const p of formProblems(s)) mark(p.reject ? false : null, p.message);
mark(!suspiciousRecruitment([s.title, s.summary, s.description].join('. '), {strictCheck: true}), 'Strict scam-wording check');
console.log('\nAutomatic checks for ' + s.employer + ' - ' + s.title + '\n' + lines.join('\n'));
console.log('\nThese checks only narrow the field. You still must: confirm registration (URSB / NGO Bureau), phone the number on the official website, and confirm the advert on the employer\'s own site.');
if (out) {
  await fs.writeFile(out, JSON.stringify({reviewedOn: '', items: Object.fromEntries(Object.keys(CHECKLIST).map(k => [k, false])), notes: ''}, null, 2) + '\n');
  console.log('Blank checklist written to ' + out + '. Set each confirmed item to true and reviewedOn to today (YYYY-MM-DD).');
}
