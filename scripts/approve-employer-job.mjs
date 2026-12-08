// Run only AFTER independently reviewing the employer and vacancy.
// node scripts/approve-employer-job.mjs --input PRIVATE/job.json --checklist PRIVATE/checklist.json --approve
// Both files hold personal details and must live OUTSIDE this public repository.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {CHECKLIST, MAX_LISTING_DAYS, checklistProblems, verificationRecord} from './employer-verification.mjs';
import {applyLinkAllowed, formProblems} from '../assets/employer-checks.mjs';
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? '' : process.argv[i + 1]; };
const input = arg('--input'), checklistPath = arg('--checklist');
if (!input || !checklistPath || !process.argv.includes('--approve')) { console.error('Usage: node scripts/approve-employer-job.mjs --input PATH_TO_REVIEWED_JSON --checklist PATH_TO_CHECKLIST_JSON --approve'); process.exit(1); }
const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
for (const file of [input, checklistPath]) {
  const rel = path.relative(repoRoot, path.resolve(file));
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) throw Error(file + ' is inside the public repository. Keep review files, which contain personal details, outside it.');
}
const entry = JSON.parse(await fs.readFile(input, 'utf8'));
const checklist = JSON.parse(await fs.readFile(checklistPath, 'utf8'));
const problems = checklistProblems(checklist);
if (problems.length) throw Error('Verification checklist incomplete:\n - ' + problems.join('\n - '));
for (const field of ['id','title','employer','location','closesAt','summary','sourceUrl','applicationUrl','website'])if(!entry[field]||typeof entry[field]!=='string')throw Error('Missing vacancy field: '+field);
if(!/\buganda\b/i.test(entry.location))throw Error('The reviewed duty station must explicitly include Uganda');
if(!Number.isFinite(Date.parse(entry.closesAt))||Date.parse(entry.closesAt)<=Date.now())throw Error('A future closing date is required');
for(const field of ['sourceUrl','applicationUrl','website']){const u=new URL(entry[field]);if(u.protocol!=='https:'||u.username||u.password)throw Error('Public HTTPS links required ('+field+')')}
if(!applyLinkAllowed(entry.applicationUrl,entry.website,entry.sourceUrl))throw Error('Application link must be on the employer\'s domain or a known hiring system');
const rejects = formProblems({...entry, description: [entry.summary, entry.description].join('. ')}).filter(p => p.reject);
if (rejects.length) throw Error('Red flags found:\n - ' + rejects.map(p => p.message).join('\n - '));
const file=new URL('../data/employer-jobs-approved.json',import.meta.url),data=JSON.parse(await fs.readFile(file,'utf8'));
// Only these fields are ever made public. Contact email, phone and checklist notes are never written here.
const allowed=['id','title','employer','location','employmentType','experience','closesAt','summary','description','sourceUrl','applicationUrl','sector'];
const job=Object.fromEntries(allowed.filter(k=>entry[k]).map(k=>[k,entry[k]]));
job.status='approved';job.approvedBy='James Ocora';job.approvedAt=new Date().toISOString();
job.verification=verificationRecord(checklist);
data.jobs=[...(data.jobs||[]).filter(x=>x.id!==job.id),job];
await fs.writeFile(file,JSON.stringify(data,null,2)+'\n');
console.log('Approved public record saved (listed for at most '+MAX_LISTING_DAYS+' days; employer re-check due '+job.verification.recheckBy.slice(0,10)+'). Contact details and checklist notes were not saved. Run node scripts/sync-uganda-jobs.mjs, review the feed, then commit and push.');
