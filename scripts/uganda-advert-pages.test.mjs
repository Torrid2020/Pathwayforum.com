import test from 'node:test';
import assert from 'node:assert/strict';
import {advertLinks,parseAdvert,fetchAdvertPages,firstDate,fetchUcu,fetchKyambogo,kyambogoTitle,fetchPearl,watchLinks,parsePdf,fetchWatched} from './uganda-advert-pages.mjs';
import {stampFirstSeen} from './uganda-first-seen.mjs';
const now=Date.parse('2026-12-17T00:00:00Z');
const page=body=>'<html><h1>Finance Officer</h1><body>'+body+'</body></html>';
const link={url:'https://example.org/jobs/finance-officer/',label:'View Details'};
test('reads the date styles Ugandan adverts use',()=>{
  for(const [text,date]of [['21 st December, 2026 at 5:00 p.m.','2026-12-21'],['12th February 2027','2027-02-12'],['Tuesday 22 nd December, 2026','2026-12-22'],['Fri, 08/21/2026 - 00:00','2026-08-21'],['June 1, 2026','2026-06-01'],['2027-02-12 17:00:00','2027-02-12']])assert.equal(firstDate(text),date,text);
  assert.equal(firstDate('see the attached advert'),null);
});
test('keeps open adverts and drops closed, undated and non-job ones',()=>{
  const open=parseAdvert(page('Closing date for receipt of the applications 21 st December, 2026. Duty Station: Kampala'),link,{now});
  assert.equal(open.title,'Finance Officer');assert.equal(open.location,'Kampala, Uganda');assert.equal(open.deadline,'2026-12-21T20:59:59.000Z');
  assert.equal(parseAdvert(page('Deadline: 1st June 2026'),link,{now}),null);
  assert.equal(parseAdvert(page('Read the attached advert.'),link,{now}),null);
  assert(parseAdvert(page('Read the attached advert.'),{url:'https://example.org/2026/11/23/finance-officer/',label:'Finance Officer'},{now}));
  assert.equal(parseAdvert(page('Deadline: 30 January 2027'),{url:link.url,label:'Erasmus Mobility Scholarships'},{now}),null);
});
test('opens each advert on the same site once and survives one bad page',async()=>{
  const list='<a href="/jobs/a/">Officer A</a><a href="/jobs/a/">View Details</a><a href="/jobs/b/">Officer B</a><a href="https://other.org/jobs/c/">C</a><a href="/about/">About</a>';
  assert.deepEqual(advertLinks(list,'https://example.org/careers/','^/jobs/[^/]+').map(l=>l.label),['Officer A','Officer B']);
  const asked=[];const request=async url=>{asked.push(url);if(url.endsWith('/b/'))throw Error('timeout');return {text:async()=>url.endsWith('careers/')?list:page('Deadline: 30 January 2027')}};
  const records=await fetchAdvertPages({url:'https://example.org/careers/',adapter:'^/jobs/[^/]+'},{request,now,pause:0});
  assert.equal(records.length,1);assert.equal(asked.length,3);assert.match(records.note,/1 could not be read/);
});
test('a job keeps its first-seen date while a source is missing for a day',()=>{
  const job={employer:'Example',title:'Officer'};
  const one=stampFirstSeen([job],{},new Date('2026-12-01T00:00:00Z'));
  const gap=stampFirstSeen([],one.registry,new Date('2026-12-02T00:00:00Z'));
  const back=stampFirstSeen([job],gap.registry,new Date('2026-12-03T00:00:00Z'));
  assert.equal(back.jobs[0].firstSeenAt,'2026-12-01T00:00:00.000Z');
});

test('reads a site map listing and day-first dates, and names a job from its address',()=>{
  const map='<urlset><url><loc>https://jobs.unicef.org/jobs/officer-kampala-uganda</loc></url><url><loc>https://jobs.unicef.org/jobs/officer-zagreb</loc></url></urlset>';
  assert.equal(advertLinks(map,'https://jobs.unicef.org/sitemap.xml','^/jobs/[^/]*(uganda|kampala)').length,1);
  assert.equal(firstDate('Deadline for submission is 13/11/2026 at 05:00PM'),'2026-11-13');
  const job=parseAdvert('<h2>Careers</h2>Deadline for submission is 13/01/2027',{url:'https://example.org/careers/chief-manager-public-sector',label:'Read More'},{now,fromSlug:true});
  assert.equal(job.title,'Chief Manager Public Sector');
});
test('UCU feed keeps only running adverts that have not closed',async()=>{
  const rows=[{id:1,title:'Software Developer',location:'MAIN CAMPUS',advertStatus:'RUNNING',closingDate:now+86400000,jobLink:'https://alpha.ucu.ac.ug/careers/K1'},{id:2,title:'Old',advertStatus:'RUNNING',closingDate:now-1},{id:3,title:'Draft',advertStatus:'CLOSED',closingDate:now+86400000}];
  const records=await fetchUcu({url:'https://alpha.ucu.ac.ug/careers'},{request:async()=>({json:async()=>rows}),now});
  assert.deepEqual(records.map(r=>[r.title,r.location]),[['Software Developer','Mukono, Uganda']]);
});
test('Pearl Bank pairs each title with its deadline and advert',async()=>{
  const box=t=>'<h3 class="elementor-icon-box-title"><span> '+t+' </span></h3>';
  const one=(t,d,f)=>box(t)+box('Deadline: '+d)+'<a href="https://www.pearlbank.co.ug/wp-content/uploads/'+f+'.pdf">View</a>';
  const html=one('FINANCIAL CONTROLLER','15th December 2026','a')+one('CREDIT OFFICER','30th January 2027','b');
  const records=await fetchPearl({url:'https://www.pearlbank.co.ug/careers/'},{request:async()=>({text:async()=>html}),now});
  assert.deepEqual(records.map(r=>r.title),['Credit Officer']);assert.equal(records.recordsRead,2);
});

test('a bot check is reported as unread, never as a closed advert',async()=>{
  const list='<a href="/jobs/a/">Officer A</a>';
  const request=async url=>url.endsWith('careers/')?{text:async()=>list}:{status:202,text:async()=>''};
  await assert.rejects(fetchAdvertPages({url:'https://example.org/careers/',adapter:'^/jobs/[^/]+'},{request,now,pause:0}),/could not be read/);
});
test('keeps dashes that are part of a job title',()=>{
  const job=parseAdvert('<title>National Consultant - Solar Engineering - Uganda</title>Deadline: 30 January 2027',{url:'https://example.org/jobs/x',label:''},{now});
  assert.equal(job.title,'National Consultant - Solar Engineering');
});

test('watched pages follow role and advert links, not menus, forms or shortlists',()=>{
  const html='<nav><a href="/careers/officer-menu/">Officer menu</a></nav><a href="/careers/">Vacancies</a><a href="/careers/finance-officer/">Finance Officer</a><a href="/wp-content/uploads/2026/12/External-Advert-5.pdf">External Advert 5</a><a href="/notices/shortlist-officer/">Shortlist</a><a href="/forms/officer-application-form.pdf">Form</a><a href="/about/">About</a>';
  assert.deepEqual(watchLinks(html,'https://example.org/careers/').map(l=>l.label),['Finance Officer','External Advert 5']);
});
test('a PDF is listed only in the month it was uploaded',()=>{
  const link=month=>({url:'https://example.org/wp-content/uploads/2026/'+month+'/External-Advert.pdf',label:'Download'});
  assert.equal(parsePdf(link('12'),{now}).title,'External Advert');
  assert.equal(parsePdf(link('08'),{now}),null);
});
test('a watched page needs a closing date and survives a broken feed',async()=>{
  const list='<a href="/jobs/a/">Finance Officer</a><a href="/jobs/b/">Records Officer</a>';
  const request=async url=>({text:async()=>url.endsWith('careers/')?list:url.endsWith('/a/')?'<h1>Finance Officer</h1>Deadline: 30 January 2027':'<h1>Records Officer</h1>Posted Date: 2026-12-10'});
  const records=await fetchWatched({url:'https://example.org/careers/'},{request,feed:async()=>{throw Error('feed down')},now,pause:0});
  assert.deepEqual(records.map(r=>r.title),['Finance Officer']);
  const none=await fetchWatched({url:'https://example.org/careers/'},{request:async()=>({text:async()=>'<p>No post/vacancy available</p>'}),feed:async()=>[],now,pause:0});
  assert.equal(none.note,'Official careers page reports no open positions.');
});

test('dfcu careers posts are read, with the Deadline line as the closing date', async () => {
 const {advertLinks,parseAdvert}=await import('./uganda-advert-pages.mjs');
 const {employerSources}=await import('./uganda-source-registry.mjs');
 const dfcu=employerSources.find(s=>s.id==='dfcu');
 assert.equal(dfcu.method,'advert-pages');
 const listing='<a href="https://www.dfcugroup.com/careers/">Careers</a><a href="https://www.dfcugroup.com/careers/crb-compliance-officer-1-position/">CRB COMPLIANCE OFFICER (1 POSITION)</a><a href="/careers/page/2/">Next</a><a href="https://www.dfcugroup.com/about-us/">About</a>';
 const links=advertLinks(listing,dfcu.url,dfcu.adapter);
 assert.deepEqual(links.map(l=>l.url),['https://www.dfcugroup.com/careers/crb-compliance-officer-1-position/']);
 const page='<h1>CRB COMPLIANCE OFFICER (1 POSITION)</h1><p>Job purpose ...</p><p><strong>Deadline:</strong> <strong>Monday 28th December 2026</strong></p>';
 const job=parseAdvert(page,links[0],{now:Date.parse('2026-12-26T12:00:00Z')});
 assert.equal(job.title,'Crb Compliance Officer (1 Position)');
 assert.equal(job.deadline,'2026-12-28T20:59:59.000Z');
 assert.equal(parseAdvert(page,links[0],{now:Date.parse('2026-12-29T12:00:00Z')}),null);
});

test('Savanna Fibre adverts come from its job openings feed, recent or still open only', async () => {
 const {fetchWpJobOpenings}=await import('./uganda-advert-pages.mjs');
 const {employerSources}=await import('./uganda-source-registry.mjs');
 const savanna=employerSources.find(s=>s.id==='savanna');
 assert.equal(savanna.method,'wp-job-openings');
 const feed=[
  {date_gmt:'2026-12-16T10:30:00',link:'https://savannafibre.com/jobs/governance-and-regulatory-affairs-officer/',title:{rendered:'Governance and Regulatory Affairs Officer'},content:{rendered:'<p>Job Location: Kampala</p>'}},
  {date_gmt:'2026-09-11T14:57:00',link:'https://savannafibre.com/jobs/internal-auditor/',title:{rendered:'Internal Auditor'},content:{rendered:'<p>Deadline: 25th September 2026</p>'}},
  {date_gmt:'2026-07-20T07:04:00',link:'https://savannafibre.com/jobs/head-of-engineering-1/',title:{rendered:'Head of Engineering (1)'},content:{rendered:'<p>No date given.</p>'}},
  {date_gmt:'2026-11-01T08:00:00',link:'https://savannafibre.com/jobs/noc-manager/',title:{rendered:'NOC Manager'},content:{rendered:'<p>Deadline: 10th January 2027</p>'}}
 ];
 const urls=[];
 const jobs=await fetchWpJobOpenings(savanna,{request:async url=>{urls.push(url);return {json:async()=>feed}},now:Date.parse('2026-12-26T12:00:00Z')});
 assert.deepEqual(urls,[savanna.adapter]);
 assert.deepEqual(jobs.map(j=>j.title),['Governance and Regulatory Affairs Officer','NOC Manager']);
 assert.equal(jobs[0].publishedAt,'2026-12-16T00:00:00.000Z');
 assert.equal(jobs[0].location,'Kampala, Uganda');
 assert.equal(jobs[1].deadline,'2027-01-10T20:59:59.000Z');
 assert.equal(jobs.recordsRead,4);
 await assert.rejects(fetchWpJobOpenings(savanna,{request:async()=>({json:async()=>({code:'rest_no_route'})})}),/feed changed/);
});
test('Kyambogo portal lists only open external adverts, with tidy titles',async()=>{
  const type=v=>({id:'1',metadata_value:v}),published={id:'854',metadata_value:'PUBLISHED'};
  const rows=[
   {id:'412',job_position_name:'SENIOR TECHNICIAN (SIGN LANGUAGE)-DEC 2026',job_position_description:'<p>The Senior Technician will be responsible to the Chief Technician</p>',job_position_requirements:'<p>Must have a minimum working experience of three (3) years.</p>',vacancies:1,posting_date:'2026-12-28T03:00:00.000Z',closing_date:new Date(now+30*86400000).toISOString(),job_position_type:type('EXTERNAL JOB'),job_position_status:published,employment_type:type('PERMANENT')},
   {id:'400',job_position_name:'OFFICE ATTENDANT -DEC-2026',job_position_description:'<p>Staff only</p>',vacancies:8,closing_date:new Date(now+10*86400000).toISOString(),job_position_type:type('INTERNAL JOB'),job_position_status:published},
   {id:'300',job_position_name:'LECTURER-ECONOMICS-JUN-2026',closing_date:new Date(now-86400000).toISOString(),job_position_type:type('EXTERNAL JOB'),job_position_status:published},
   {id:'301',job_position_name:'DRAFT',closing_date:new Date(now+86400000).toISOString(),job_position_type:type('EXTERNAL JOB'),job_position_status:type('DRAFT')}
  ];
  const records=await fetchKyambogo({url:'https://vacancy.kyu.ac.ug/'},{request:async()=>({json:async()=>({server:{status:true},data:rows})}),now});
  assert.deepEqual(records.map(r=>[r.id,r.title,r.location,r.employmentType]),[['412','Senior Technician (Sign Language)','Kyambogo, Kampala, Uganda','Permanent']]);
  assert.equal(records[0].applicationUrl,'https://vacancy.kyu.ac.ug/');
  assert.equal(records.recordsRead,4);assert.match(records.note,/1 internal staff-only/);
  assert.equal(kyambogoTitle('LECTURER-MANAGEMENT AND/OR ENTREPRENEURSHIP-DEC-2026'),'Lecturer – Management and/or Entrepreneurship');
  await assert.rejects(fetchKyambogo({},{request:async()=>({json:async()=>({data:null})}),now}),/feed changed/);
});
test('reads a closing date written as "submit ... before" (UIRI style)',()=>{
  const job=parseAdvert('<h1>Planning Officer</h1><p>Submit a cover letter, CV and academic documents before 17:00 hrs EAT on 27 January 2027.</p>',{url:'https://uiri.go.ug/opportunities/careers/planning-officer',label:'Planning Officer'},{now});
  assert.equal(job.deadline,'2027-01-27T20:59:59.000Z');
});
test('a watched page with no news feed is still read',async()=>{
  const records=await fetchWatched({url:'https://example.org/careers/'},{request:async()=>({text:async()=>'<main><p>There are no vacancies at the moment.</p></main>'}),feed:()=>Promise.reject(Error('No news feed')),now,pause:0});
  assert.equal(records.length,0);assert.match(records.note,/no open positions|Careers page/);
});
// UIRI shows a site-wide banner for another call ("Apply by 11 January 2027") above every advert.
const UIRI_BANNER='<div class="announcement">Call for applications <a href="/kabale">Kabale Technology Business Incubation Programme</a> Apply by 11 January 2027 Read the call →</div>';
const uiriAdvert=(title,closes,closed)=>'<html><head><title>'+title+' | UIRI</title></head><body>'+UIRI_BANNER+'<p>Wednesday, December 30, 2026, 14:51:46</p><h1>'+title+'</h1>'
 +'<p>Submit a cover letter, CV and academic documents before 17:00 hrs EAT on '+closes+'.</p>'+(closed?'<span>Closed</span>':'')
 +'<h3>Application deadline</h3><p>'+closes+' at 17:00 hrs EAT</p>'+(closed?'<p>This deadline has passed.</p>':'')+'</body></html>';
test('UIRI adverts marked closed are not published, despite the banner date',()=>{
  const link={url:'https://uiri.go.ug/opportunities/careers/planning-officer',label:'Planning Officer'};
  assert.equal(parseAdvert(uiriAdvert('Planning Officer','27 November 2026',true),link,{now}),null);
  assert.equal(parseAdvert(uiriAdvert('Bakery Technology Supervisor','April 10, 2025',true),{url:'https://uiri.go.ug/opportunities/careers/bakery-technology-supervisor',label:''},{now}),null);
});
test('a site-wide "apply by" banner does not replace the advert\'s own deadline',()=>{
  const job=parseAdvert(uiriAdvert('Planning Officer','20 January 2027',false),{url:'https://uiri.go.ug/opportunities/careers/planning-officer',label:'Planning Officer'},{now});
  assert.equal(job.deadline,'2027-01-20T20:59:59.000Z');
});
test('a UIRI careers page with only closed adverts publishes nothing',async()=>{
  const listing='<html><body>'+UIRI_BANNER+'<a href="/opportunities/careers/planning-officer">Planning Officer</a><a href="/opportunities/careers/legal-officer">Legal Officer</a></body></html>';
  const pages={'https://uiri.go.ug/opportunities/careers/planning-officer':uiriAdvert('Planning Officer','27 November 2026',true),'https://uiri.go.ug/opportunities/careers/legal-officer':uiriAdvert('Legal Officer','27 November 2026',true)};
  const request=async url=>({status:200,text:async()=>url.includes('/careers/')&&pages[url]?pages[url]:listing});
  const records=await fetchAdvertPages({url:'https://uiri.go.ug/opportunities/careers',adapter:'^/opportunities/careers/[^/]+/?$'},{request,now,pause:0});
  assert.equal(records.length,0);assert.equal(records.recordsRead,2);
});
