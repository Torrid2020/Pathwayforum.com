import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeHimalayas,trimRemoteJobs,isBeginner,PER_COMPANY} from './update-jobs.mjs';
import {acceptsCountry,countryCode,regionOf} from '../assets/remote-countries.mjs';
import {trustMarkup} from '../assets/job-trust.mjs';
test('Himalayas preserves API applicationLink exactly and never substitutes employer URLs',()=>{
 const input={title:'Junior Analyst',applicationLink:'https://himalayas.app/job/example?utm_source=api',url:'https://employer.example/direct',guid:'https://himalayas.app/job/example',companyName:'Example',seniority:['Entry-level']};
 assert.equal(normalizeHimalayas(input).applicationUrl,input.applicationLink);
 assert.equal(normalizeHimalayas({...input,applicationLink:null}),null);
 assert.equal(normalizeHimalayas({...input,applicationLink:'javascript:alert(1)'}),null);
});
test('Himalayas attribution is a visible link on shared card and detail trust lines',()=>{
 const html=trustMarkup({source:'Himalayas',title:'Example'});
 assert.match(html,/<a href="https:\/\/himalayas\.app"[^>]*>via Himalayas<\/a>/);
});
test('full Himalayas HTML stays available to the description writer beyond the old 5000-character limit',()=>{
 const description='<p>'+('Full employer text. '.repeat(400))+'</p><ul><li>Final requirement</li></ul>';
 const job=normalizeHimalayas({title:'Junior Analyst',applicationLink:'https://himalayas.app/job/full',description,companyName:'Example',seniority:['Entry-level']});
 assert.equal(job._description,description);assert(job._description.length>5000);assert(job.summary.length<=280);
});
test('remote board remains noindex and has no JobPosting structured data',()=>{
 const html=fs.readFileSync(new URL('../jobs.html',import.meta.url),'utf8');
 assert.match(html,/<meta name="robots" content="noindex, follow">/);
 assert(!/JobPosting|application\/ld\+json/i.test(html));
});

test('talent-pool adverts are dropped and one company cannot fill the board',()=>{
 const job=(company,title)=>({company,title});
 const many=Array.from({length:PER_COMPANY+5},(_,i)=>job(i%2?'ACME ':'Acme','Role '+i));
 const kept=trimRemoteJobs([job('Acme','Junior VA - For Pooling Purposes'),...many,job('Other','Data Intern')]);
 assert.equal(kept.length,PER_COMPANY+1);
 assert(!kept.some(j=>/pooling/i.test(j.title)));
 assert.equal(kept.at(-1).title,'Data Intern');
});

const posting=extra=>normalizeHimalayas({title:'Support Assistant',applicationLink:'https://himalayas.app/job/x',companyName:'Example',seniority:['Entry-level'],...extra});
test('a job is shown only to countries it accepts',()=>{
 const open=posting({locationRestrictions:[]});
 assert(acceptsCountry(open,'UG')&&acceptsCountry(open,'BR'));
 const southAfrica=posting({locationRestrictions:['South Africa']});
 assert(acceptsCountry(southAfrica,'ZA'));assert(!acceptsCountry(southAfrica,'UG'));
 assert(acceptsCountry(posting({locationRestrictions:['Uganda','United Kingdom']}),'UG'));
 assert(acceptsCountry(posting({locationRestrictions:['LATAM']}),'CO'));
 const elsewhere=posting({locationRestrictions:['United States','Canada']});
 assert.equal(elsewhere.eligibility.regions.length,0);assert.equal(elsewhere.safety.status,'review');
});
test('the Middle East is its own group, and EMEA roles reach it',()=>{
 assert.equal(regionOf('AE'),'middleEast');assert.equal(regionOf('EG'),'africa');assert.equal(regionOf('IN'),'asia');
 const emea=posting({locationRestrictions:['EMEA']});
 assert(acceptsCountry(emea,'JO'));assert(acceptsCountry(emea,'UG'));assert(!acceptsCountry(emea,'IN'));
 assert(!acceptsCountry(posting({locationRestrictions:['APAC']}),'SA'));
});
test('country names used by the job services resolve to codes',()=>{
 for(const [name,code] of [['Uganda','UG'],['Myanmar','MM'],['Côte d\'Ivoire','CI'],['Democratic Republic of the Congo','CD'],['Viet Nam','VN'],['Brazil','BR']])assert.equal(countryCode(name),code,name);
});
test('adult and gambling work is left out',()=>{
 assert.equal(posting({title:'Fan Chat Specialist, Creator Subscription Platform'}).safety.status,'review');
 assert.equal(posting({title:'Casino Support Agent'}).safety.status,'review');
 assert.equal(posting({title:'Data Entry Clerk'}).safety.status,'passed');
});
test('entry level and internships are marked, senior and experienced roles are not',()=>{
 assert.equal(isBeginner(posting({})),true);
 assert.equal(isBeginner(posting({title:'Senior Accountant'})),false);
 assert.equal(isBeginner(posting({description:'<p>Requires 5 years of experience.</p>'})),false);
 assert.equal(isBeginner(posting({title:'Accountant',seniority:['Mid-level']})),false);
});
