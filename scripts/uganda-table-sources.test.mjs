import test from 'node:test';
import assert from 'node:assert/strict';
import {parseJcrc,fetchFinca,fetchFlair,parseOpportunityBank} from './uganda-table-sources.mjs';
import {inferLevel} from '../assets/uganda-levels.mjs';

const now=Date.parse('2026-12-17T08:00:00Z');
const reply=body=>({text:async()=>body});

test('research centre table keeps only adverts that are still open',()=>{
 const html='<table><tr><th>SN</th><th>Job Title</th><th>Closing</th><th>Details</th></tr>'
  +'<tr><td>1</td><td>Data Clerk</td><td>Friday, 18th December 2026 at 5:00 pm</td><td><a href="/a/clerk.pdf">Download</a></td></tr>'
  +'<tr><td>2</td><td>Driver</td><td>Friday, 2nd October 2026</td><td><a href="/a/driver.pdf">Download</a></td></tr></table>';
 const jobs=parseJcrc(html,'https://www.jcrc.org.ug/jobs/',{now});
 assert.deepEqual(jobs.map(j=>j.title),['Data Clerk']);
 assert.equal(jobs[0].deadline,'2026-12-18T20:59:59.000Z');
 assert.equal(jobs[0].sourceUrl,'https://www.jcrc.org.ug/a/clerk.pdf');
});

test('a changed vacancy table is an error, not an empty list',()=>assert.throws(()=>parseJcrc('<p>New design</p>','https://www.jcrc.org.ug/',{now}),/not recognised/));

test('FINCA table gives the dates and branches, with the advert text when it loads',async()=>{
 const list='<table><tbody><tr><td>Teller</td><td></td><td>Katwe, Jinja</td><td>14/12/2026 - 29/12/2026</td><td><a href="https://finca.ug/job/teller-3/">Apply</a></td></tr></tbody></table>';
 const jobs=await fetchFinca({url:'https://finca.ug/career/'},{now,request:async url=>reply(url.endsWith('/career/')?list:'<p>Summary The Teller serves customers.</p>')});
 assert.equal(jobs[0].location,'Several branches, Uganda');
 assert.equal(jobs[0].deadline,'2026-12-29T20:59:59.000Z');
 assert.match(jobs[0].description,/Branches: Katwe, Jinja\. Summary The Teller/);
});

test('FINCA advert text stops before the application form and site footer',async()=>{
 const list='<table><tbody><tr><td>Teller</td><td></td><td>Katwe</td><td>14/12/2026 - 29/12/2026</td><td><a href="https://finca.ug/job/teller-3/">Apply</a></td></tr></tbody></table>';
 const advert='<p>Summary The Teller serves customers. Deadline: 29th December 2026</p><p>Apply for Job First Name * Last Name * Upload your CV * Submit</p><p>© FINCA. All Rights Reserved Contact 0800262262 This website uses cookies. Accept</p>';
 const jobs=await fetchFinca({url:'https://finca.ug/career/'},{now,request:async url=>reply(url.endsWith('/career/')?list:advert)});
 assert.match(jobs[0].fullDescription,/^Summary The Teller serves customers\. Deadline: 29th December 2026$/);
 assert.doesNotMatch(jobs[0].description,/cookies|0800262262|First Name|Upload your CV/);
});

test('only Uganda positions are opened on a Flair board',async()=>{
 const list='<a href="/positions/a1">Enumerator Contract \u2022 Part time \u2022 Uganda</a><a href="/positions/a2">Associate \u2022 Kenya</a>';
 const opened=[];
 const jobs=await fetchFlair({url:'https://example.careers.flair.hr/'},{request:async url=>{opened.push(url);return reply(url.endsWith('.hr/')?list:'x')},
  structuredJobs:()=>[{}],fromSchema:()=>({id:'a1',title:'Enumerator',description:'Field &amp; data',location:'Kampala, East Africa, Uganda'})});
 assert.equal(opened.length,2);
 assert.equal(jobs[0].location,'Uganda');
 assert.equal(jobs[0].description,'Field & data');
});

test('tellers, enumerators and plural officer posts count as entry level',()=>{
 for(const title of ['Teller','Part-time Enumerator','Accounts Relationship Officers (Credit Officers)'])assert.equal(inferLevel({title}),'Entry level',title);
});

test('Opportunity Bank advert is read from its careers page and dropped after closing',()=>{
 const page='<h2>We Are Looking For:</h2><h3>Bancassurance Officer</h3><p>18th December, 2026</p><p>JOB ADVERT</p><p>Position: Bancassurance Officer</p><h4>Job purpose</h4><p>Sell insurance products at assigned branches.</p><h4>Key Result Areas</h4><ul><li>Deliver sales targets</li></ul><h4>Qualifications &amp; Experience</h4><ul><li>Bachelor degree and 3 years of experience</li></ul><h4>Personal skills and abilities</h4><p>Report writing</p><p>send applications to: recruitment@opportunitybank.co.ug not later than 5:00 Pm on Monday 28th December, 2026.</p><footer>Get the App</footer>';
 const open=parseOpportunityBank(page,'https://opportunitybank.co.ug/career/',{now:Date.parse('2026-12-20T08:00:00Z')});
 assert.equal(open.length,1);assert.equal(open[0].title,'Bancassurance Officer');assert.equal(open[0].deadline,'2026-12-28T20:59:59.000Z');
 assert.match(open[0].description,/recruitment@opportunitybank\.co\.ug/);
 assert.equal(parseOpportunityBank(page,'https://opportunitybank.co.ug/career/',{now:Date.parse('2026-12-30T08:00:00Z')}).length,0);
 assert.throws(()=>parseOpportunityBank('<p>Careers</p>','https://opportunitybank.co.ug/career/'),/layout not recognised/);
});
