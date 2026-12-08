import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {applyLinkAllowed, emailDomain, emailMatchesWebsite, formProblems, isFreeMail, isKnownAts, lookalikes, redFlags, registrableDomain} from '../assets/employer-checks.mjs';
import {CHECKLIST, MAX_LISTING_DAYS, checklistProblems, listingProblem, verificationRecord} from './employer-verification.mjs';
import {hasMx, parseWhoisRegistered, registeredOn, ageDays} from './employer-lookups.mjs';
const run = promisify(execFile);
const NOW = Date.parse('2026-12-08T09:00:00Z');
const DAY = 86400000;

test('registrable domains handle Ugandan second-level names', () => {
  assert.equal(registrableDomain('https://careers.mtn.co.ug/jobs'), 'mtn.co.ug');
  assert.equal(registrableDomain('www.ura.go.ug'), 'ura.go.ug');
  assert.equal(registrableDomain('hr.oneacrefund.org'), 'oneacrefund.org');
  assert.equal(emailDomain('A.B@Mtn.co.ug'), 'mtn.co.ug');
  assert.equal(emailDomain('not an email'), '');
});

test('free mail is detected and email must match the website', () => {
  assert.ok(isFreeMail('x@gmail.com') && isFreeMail('x@Yahoo.com'));
  assert.ok(!isFreeMail('x@mtn.co.ug'));
  assert.ok(emailMatchesWebsite('hr@mtn.co.ug', 'https://www.mtn.co.ug/careers'));
  assert.ok(emailMatchesWebsite('hr@mail.mtn.co.ug', 'https://mtn.co.ug'));
  assert.ok(!emailMatchesWebsite('hr@mtn-jobs.com', 'https://mtn.co.ug'));
  assert.ok(!emailMatchesWebsite('', 'https://mtn.co.ug'));
});

test('apply link must be on employer domain or a known hiring system', () => {
  assert.ok(isKnownAts('acme.wd3.myworkdayjobs.com') && isKnownAts('jobs.smartrecruiters.com'));
  assert.ok(!isKnownAts('evilmyworkdayjobs.com'));
  assert.ok(applyLinkAllowed('https://careers.acme.org/apply', 'https://www.acme.org'));
  assert.ok(applyLinkAllowed('https://acme.wd3.myworkdayjobs.com/x', 'https://acme.org'));
  assert.ok(applyLinkAllowed('https://acme.org/apply', 'https://other.org', 'https://acme.org/job'));
  for (const bad of ['https://wa.me/256700', 'https://forms.gle/abc', 'https://t.me/jobs', 'https://acme.org.evil.com/apply']) assert.ok(!applyLinkAllowed(bad, 'https://acme.org'), bad);
});

test('look-alike domains are flagged, legitimate ones are not', () => {
  const known = ['https://www.mtn.co.ug/careers/', 'https://www.dfcugroup.com/careers/', 'https://ura.go.ug', 'https://ugandabreweries.com'];
  assert.deepEqual(lookalikes('mtn-uganda-jobs.com', known), ['mtn.co.ug']);
  assert.deepEqual(lookalikes('dfcugr0up.com', known), ['dfcugroup.com']);
  assert.deepEqual(lookalikes('mtn.co.ug', known), []);
  assert.deepEqual(lookalikes('totally-different.org', known), []);
  assert.ok(lookalikes('ugandabreweriesjobs.com', known).includes('ugandabreweries.com'));
});

test('red flags: fees, messaging-only, documents, overseas are rejected; anti-fraud notices are not', () => {
  const id = text => redFlags(text).map(f => f.id);
  assert.deepEqual(id('Pay a processing fee of UGX 50,000 to apply.'), ['fee']);
  assert.ok(id('Apply via WhatsApp only.').includes('messaging-only'));
  assert.ok(id('Send your passport copy and bank details to apply.').includes('documents'));
  assert.ok(id('Urgent hiring in Dubai, visa sponsorship provided.').includes('overseas'));
  assert.ok(id('Earn UGX 100,000 per day from home').includes('vague-pay'));
  assert.ok(redFlags('Pay a processing fee.').every(f => f.reject));
  assert.deepEqual(id('We never ask applicants for application fees. Beware of fraud.'), []);
  assert.deepEqual(id('Finance Officer. Bachelor\'s degree and 2 years experience. Submit your CV via our careers page.'), []);
});

test('form problems combine free mail, link, wording and location', () => {
  const good = {contact: 'hr@acme.org', website: 'https://acme.org', applicationUrl: 'https://acme.org/apply', sourceUrl: 'https://acme.org/job', title: 'Officer', location: 'Kampala, Uganda', description: 'Handle accounts. Degree required.'};
  assert.deepEqual(formProblems(good), []);
  const free = formProblems({...good, contact: 'acme@gmail.com'});
  assert.ok(free.some(p => p.id === 'free-mail' && !p.reject));
  assert.ok(formProblems({...good, applicationUrl: 'https://wa.me/256700000000'}).some(p => p.id === 'apply-link' && p.reject));
  assert.ok(formProblems({...good, description: 'Pay an application fee of UGX 20000'}).some(p => p.id === 'fee' && p.reject));
  assert.ok(formProblems({...good, location: 'Nairobi'}).some(p => p.id === 'location'));
  assert.ok(formProblems({...good, contact: 'hr@other.org'}).some(p => p.id === 'email-mismatch'));
});

const checklist = (over = {}) => ({reviewedOn: '2026-12-07', items: Object.fromEntries(Object.keys(CHECKLIST).map(k => [k, true])), ...over});

test('a checklist must be complete and recent', () => {
  const realNow = Date.now; Date.now = () => NOW;
  try {
    assert.deepEqual(checklistProblems(checklist()), []);
    assert.equal(checklistProblems(checklist({items: {...checklist().items, callbackDone: false}})).length, 1);
    assert.ok(checklistProblems({items: {}, reviewedOn: ''}).length > Object.keys(CHECKLIST).length);
    assert.ok(checklistProblems(checklist({reviewedOn: '2026-10-01'})).some(p => /14 days/.test(p)));
    assert.ok(checklistProblems(null).length);
  } finally { Date.now = realNow; }
});

test('verification record stores only dates and check ids, with a six-month re-check', () => {
  const record = verificationRecord(checklist());
  assert.equal(record.level, 'verified-employer');
  assert.equal(record.verifiedAt, '2026-12-07T00:00:00.000Z');
  assert.equal(Date.parse(record.recheckBy) - Date.parse(record.verifiedAt), 183 * DAY);
  assert.deepEqual(Object.keys(record).sort(), ['checks', 'level', 'recheckBy', 'verifiedAt']);
});

const entry = (over = {}) => ({id: 'x', status: 'approved', approvedBy: 'James Ocora', approvedAt: '2026-12-01T00:00:00Z', closesAt: '2027-01-30T00:00:00Z', sourceUrl: 'https://a.org/j', applicationUrl: 'https://a.org/a', verification: verificationRecord(checklist()), ...over});

test('listings expire at 60 days, at the closing date, or when the employer check is stale', () => {
  assert.equal(listingProblem(entry(), NOW), '');
  assert.match(listingProblem(entry({approvedAt: '2026-09-01T00:00:00Z'}), NOW), /older than 60 days/);
  assert.equal(MAX_LISTING_DAYS, 60);
  assert.match(listingProblem(entry({closesAt: '2026-12-01T00:00:00Z'}), NOW), /closing date/);
  assert.match(listingProblem(entry({verification: undefined}), NOW), /no employer verification/);
  assert.match(listingProblem(entry({verification: {...entry().verification, recheckBy: '2026-12-01T00:00:00Z'}}), NOW), /re-check/);
  assert.match(listingProblem(entry({status: 'pending'}), NOW), /not approved/);
  assert.match(listingProblem(entry({applicationUrl: 'http://a.org'}), NOW), /HTTPS/);
});

test('lookups: whois date, RDAP date, missing domains, MX with fallback', async () => {
  assert.equal(parseWhoisRegistered('Domain Name: MTN.CO.UG\nRegistered On: 1998-10-01\nExpires On: 2030-01-01'), '1998-10-01');
  assert.equal(parseWhoisRegistered('No match'), null);
  assert.equal(ageDays('2026-12-01', NOW), 7);
  assert.equal(await registeredOn('www.mtn.co.ug', {whois: async (server, name) => { assert.equal(server, 'whois.co.ug'); assert.equal(name, 'mtn.co.ug'); return 'Registered On: 1998-10-01'; }}), '1998-10-01');
  const respond = body => ({ok: true, status: 200, json: async () => body});
  const fetchImpl = async url => url.includes('iana') ? respond({services: [[['com'], ['https://rdap.example/']]]})
    : url.endsWith('domain/known.com') ? respond({events: [{eventAction: 'registration', eventDate: '2002-05-01T00:00:00Z'}]}) : {ok: false, status: 404};
  assert.equal(await registeredOn('shop.known.com', {fetchImpl}), '2002-05-01');
  assert.equal(await registeredOn('nothere.com', {fetchImpl}), 'not-registered');
  assert.equal(await hasMx('a.org', {resolver: {resolveMx: async () => [{exchange: 'mx'}]}}), true);
  assert.equal(await hasMx('a.org', {resolver: {resolveMx: async () => { throw Object.assign(Error('x'), {code: 'ENODATA'}); }}}), false);
  const timeout = {resolveMx: async () => { throw Object.assign(Error('x'), {code: 'ETIMEOUT'}); }};
  assert.equal(await hasMx('a.org', {resolver: timeout, fetchImpl: async () => respond({Status: 0, Answer: [{type: 15}]})}), true);
  assert.equal(await hasMx('a.org', {resolver: timeout, fetchImpl: async () => { throw Error('offline'); }}), null);
});

test('approve script requires a complete checklist, strips personal fields and refuses in-repo files', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-approve-'));
  const store = new URL('../data/employer-jobs-approved.json', import.meta.url);
  const before = await fs.readFile(store, 'utf8');
  const submission = {id: 'acme-officer-test', title: 'Finance Officer', employer: 'Acme', website: 'https://acme.org', location: 'Kampala, Uganda', closesAt: new Date(Date.now() + 30 * DAY).toISOString(), summary: 'Handles accounts.', sourceUrl: 'https://acme.org/job', applicationUrl: 'https://acme.org/apply', contact: 'secret.person@acme.org', phone: '0700000000', notes: 'private'};
  const today = new Date().toISOString().slice(0, 10);
  try {
    await fs.writeFile(path.join(dir, 's.json'), JSON.stringify(submission));
    await fs.writeFile(path.join(dir, 'bad.json'), JSON.stringify({reviewedOn: today, items: {}}));
    await fs.writeFile(path.join(dir, 'good.json'), JSON.stringify(checklist({reviewedOn: today})));
    const script = fileURLToPath(new URL('./approve-employer-job.mjs', import.meta.url));
    await assert.rejects(run('node', [script, '--input', path.join(dir, 's.json'), '--checklist', path.join(dir, 'bad.json'), '--approve']), /Not confirmed/);
    assert.equal(await fs.readFile(store, 'utf8'), before);
    await assert.rejects(run('node', [script, '--input', fileURLToPath(new URL('../package.json', import.meta.url)), '--checklist', path.join(dir, 'good.json'), '--approve']), /inside the public repository/);
    await run('node', [script, '--input', path.join(dir, 's.json'), '--checklist', path.join(dir, 'good.json'), '--approve']);
    const saved = JSON.parse(await fs.readFile(store, 'utf8')).jobs.find(j => j.id === 'acme-officer-test');
    assert.equal(saved.verification.level, 'verified-employer');
    assert.equal(listingProblem(saved), '');
    const text = JSON.stringify(saved);
    for (const secret of ['secret.person', '0700000000', 'private', 'website']) assert.ok(!text.includes(secret), secret);
  } finally { await fs.writeFile(store, before); await fs.rm(dir, {recursive: true}); }
});

test('employer-verified jobs show the verification date on their page; official ones do not', async () => {
  const {renderJobPage} = await import('./job-page-template.mjs');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-verified-'));
  const job = {id: 'employer:x', title: 'Finance Officer', employer: 'Acme', location: 'Kampala, Uganda', level: 'Entry level', deadline: '2027-01-20T20:59:59Z', pagePath: 'jobs/uganda/finance-officer-acme/', applicationUrl: 'https://acme.org/apply', sourceUrl: 'https://acme.org/job', summary: 'Keeps records.', lastCheckedAt: '2026-12-07T08:00:00Z', source: 'Employer submission reviewed by Pathway Forum', sourceType: 'employer-reviewed', verification: {status: 'official-source', label: 'Employer verified 7 Dec 2026'}};
  try {
    const html = await renderJobPage({board: 'uganda', job, jobs: [job], index: 0, root, now: NOW});
    assert.ok(html.includes('✓ Employer verified 7 Dec 2026'));
    const official = await renderJobPage({board: 'uganda', job: {...job, sourceType: 'official-employer', verification: {label: 'Official employer source'}}, jobs: [job], index: 0, root, now: NOW});
    assert.ok(official.includes('✓ Official employer source') && !official.includes('Employer verified'));
  } finally { assert.equal(path.dirname(root), os.tmpdir()); await fs.rm(root, {recursive: true}); }
});
