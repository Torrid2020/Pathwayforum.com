import test from 'node:test';
import assert from 'node:assert/strict';
import {seamlessHr,normal} from './uganda-extra-sources.mjs';
const source={id:'letshego',name:'Letshego Uganda Careers',employer:'Letshego Uganda',sector:'Microfinance',adapter:'letshego',method:'seamlesshr'};
const soon=new Date(Date.now()+10*864e5).toISOString().slice(0,10);
const feed={data:{jobs:{data:[
 {id:1,title:'Loan Officer',summary:'Serve customers.',details:'<p>Grow the loan book.</p>',experience:'<p>2 years of experience in lending</p>',location:'Kampala, Uganda',post_date:'2026-12-10',expiry_date:soon,job_type:'full-time',status:'ACTIVE',is_private:0},
 {id:2,title:'Branch Manager',summary:'x',details:'y',location:'Khomas Region',post_date:'2026-12-10',expiry_date:soon,status:'ACTIVE',is_private:0},
 {id:3,title:'Hidden role',location:'Kampala, Uganda',status:'ACTIVE',is_private:1},
 {id:4,title:'Closed role',location:'Kampala, Uganda',status:'CLOSED',is_private:0}]}}};
test('SeamlessHR reader keeps only public active roles and links to the employer portal',async()=>{
 const records=await seamlessHr(source,async url=>{assert.match(url,/^https:\/\/letshego\.seamlesshiring\.com\/v2\/jobs\/job-list$/);return feed});
 assert.deepEqual(records.map(r=>r.id),[1,2]);
 const jobs=records.map(r=>normal(source,r)).filter(Boolean);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0].title,'Loan Officer');
 assert.equal(jobs[0].applicationUrl,'https://letshego.seamlesshiring.com/h/advanced#/jobs/view/1');
 assert.equal(jobs[0].deadline.slice(0,10),soon);
});
test('SeamlessHR reader rejects an unexpected response',async()=>{
 await assert.rejects(()=>seamlessHr(source,async()=>({data:{}})),/missing vacancy list/);
});
import {hrRecruit} from './uganda-extra-sources.mjs';
test('HR-Recruit reader lists published external roles with the public share link',async()=>{
 const src={id:'uedcl',name:'UEDCL',employer:'UEDCL',sector:'Energy',adapter:'portal.example.ug',method:'hr-recruit'};
 const feed={results:[
  {id:'a',title:'Help Desk Officer',location:{name:'Kampala'},status:'published',visibility:'external',employment_type:'full_time',modality:'onsite',mission_and_objectives:'Support users.',experience_requirements:'Minimum of four (4) years of experience in IT support',deadline:soon+'T23:59:00+03:00',published_at:'2026-12-09T18:17:40+03:00',share_url:'https://portal.example.ug/public/jobs/tok/'},
  {id:'b',title:'Internal only',location:{name:'Kampala'},status:'published',visibility:'internal'},
  {id:'c',title:'Draft',location:{name:'Kampala'},status:'draft',visibility:'external'}]};
 const records=await hrRecruit(src,{request:async url=>{assert.equal(url,'https://portal.example.ug/api/public/jobs/?page=1&page_size=50&ordering=-published_at');return{json:async()=>feed}}});
 assert.deepEqual(records.map(r=>r.id),['a']);
 const [job]=records.map(r=>normal(src,r)).filter(Boolean);
 assert.equal(job.title,'Help Desk Officer');
 assert.equal(job.applicationUrl,'https://portal.example.ug/public/jobs/tok/');
 assert.equal(job.employmentType,'Full time');
 await assert.rejects(()=>hrRecruit(src,{request:async()=>({json:async()=>({})})}),/missing vacancy list/);
});
import {parseAvatureList,fetchAvature} from './uganda-table-sources.mjs';
const avList=`<div class="article article--result" id="article--1"><h3><a class="link" href="https://jobs.example.com/careers/JobDetail/Loan-Clerk/101">Loan Clerk</a></h3><ul><li class="list-item list-item-jobCreationDate">17-12-2026</li><li class="list-item list-item-jobCountry">Uganda</li><li class="list-item list-item-employmentType">Fixed term position</li><li class="list-item list-item-jobEmployerCompany">Example Uganda Ltd</li></ul><a href="https://jobs.example.com/careers/ApplicationMethods?jobId=101">Apply</a></div><div class="article article--result" id="article--2"><h3><a class="link" href="https://jobs.example.com/careers/JobDetail/Other/102">Other Country Job</a></h3><ul><li class="list-item list-item-jobCreationDate">01-12-2026</li><li class="list-item list-item-jobCountry">Kenya</li></ul></div>`;
const avDetail='<body>Job Description Loan Clerk Country Uganda City JINJA Area Uganda Workplace location JINJA RD Employer company Example Uganda Ltd Domain Ops Type of contract Fixed term position Experience Minimum 3 years Context &amp; Environment Busy depot. Activities Count stock.</body>';
test('Avature list is parsed and only Uganda adverts are opened',async()=>{
 const rows=parseAvatureList(avList);
 assert.equal(rows.length,2);assert.equal(rows[0].posted,'2026-12-17T00:00:00.000Z');
 const opened=[];
 const recs=await fetchAvature({adapter:'https://x.example/list'},{request:async u=>{opened.push(u);return{text:async()=>u==='https://x.example/list'?avList:avDetail}}});
 assert.deepEqual(opened,['https://x.example/list','https://jobs.example.com/careers/JobDetail/Loan-Clerk/101']);
 assert.equal(recs.length,1);assert.equal(recs[0].location,'JINJA, Uganda');assert.equal(recs[0].experience,'Minimum 3 years');
 assert.equal(recs[0].applicationUrl,'https://jobs.example.com/careers/ApplicationMethods?jobId=101');
 assert.throws(()=>parseAvatureList('<div class="article article--result"> changed </div>'),/layout not recognised/);
});
import {bambooHr} from './uganda-extra-sources.mjs';
test('BambooHR reader keeps only open Uganda-located roles and reads their pages',async()=>{
 const src={id:'cellulant',name:'Cellulant',employer:'Cellulant',sector:'Finance',adapter:'acme',method:'bamboohr'};
 const list={result:[
  {id:'1',jobOpeningName:'Sales Director',location:{city:'Kampala',state:'Kampala'},atsLocation:{}},
  {id:'2',jobOpeningName:'Product Manager - Uganda',location:{city:'Nairobi',state:'Nairobi'},atsLocation:{}},
  {id:'3',jobOpeningName:'Closed role',location:{city:'Kampala',state:'Kampala'},atsLocation:{}}]};
 const detail={'1':{jobOpeningStatus:'Open',jobOpeningName:'Sales Director',description:'<p>Lead sales.</p>',datePosted:'2026-12-01',employmentStatusLabel:'Full-Time',locationType:'2',location:{city:'Kampala',addressCountry:'Uganda'},jobOpeningShareUrl:'https://acme.bamboohr.com/careers/1'},'3':{jobOpeningStatus:'Draft',jobOpeningName:'Closed role',location:{city:'Kampala',addressCountry:'Uganda'}}};
 const asked=[];
 const recs=await bambooHr(src,async u=>{asked.push(u);if(u.endsWith('/careers/list'))return list;const id=u.match(/careers\/(\d+)\/detail/)[1];return{result:{jobOpening:detail[id]}}});
 assert.deepEqual(asked,['https://acme.bamboohr.com/careers/list','https://acme.bamboohr.com/careers/1/detail','https://acme.bamboohr.com/careers/3/detail']);
 assert.deepEqual(recs.map(r=>r.id),['1']);
 const [job]=recs.map(r=>normal(src,r)).filter(Boolean);
 assert.equal(job.title,'Sales Director');assert.equal(job.workplace,'Hybrid');
 assert.equal(job.applicationUrl,'https://acme.bamboohr.com/careers/1');
 await assert.rejects(()=>bambooHr(src,async()=>({})),/missing vacancy list/);
});

test('Odoo jobs reader (UCC) reads each job page and leaves the unclear deadline unset',async()=>{
  const {odooJobs}=await import('./uganda-extra-sources.mjs');
  const pages={
    'https://erp.example.org/jobs':'<h2>Our Job Offers</h2><a href="/jobs/officer-procurement-89">Officer</a><a href="/jobs/officer-procurement-89">Officer</a>',
    'https://erp.example.org/jobs/officer-procurement-89':'<meta itemprop="datePosted" content="2026-12-21"/><meta itemprop="title" content="Officer Procurement"/><div id="wrap">JOB DESCRIPTION Job Purpose To assist the unit. Bachelor\'s degree required. Deadline 01/04/2027</div>'
  };
  const records=await odooJobs({adapter:'https://erp.example.org/jobs'},{request:async u=>({text:async()=>pages[u]})});
  assert.equal(records.length,1);
  assert.equal(records[0].title,'Officer Procurement');
  assert.equal(records[0].publishedAt,'2026-12-21');
  assert.equal(records[0].deadline,null);
  assert.equal(records[0].applicationUrl,'https://erp.example.org/jobs/apply/officer-procurement-89');
  assert.match(records[0].description,/Bachelor/);
  await assert.rejects(()=>odooJobs({adapter:'https://erp.example.org/jobs'},{request:async()=>({text:async()=>'<html>something else</html>'})}),/not recognised/);
});

test('Mogo reader takes vacancy cards from the careers page',async()=>{
  const {mogoCards}=await import('./uganda-extra-sources.mjs');
  const card=(id,t,d)=>`<a href="https://talent.sage.hr/jobs/${id}" class="contents"><div><h4 class="x">${t}</h4><div class="line-clamp-10">${d}  </div></div></a>`;
  const html='<h2>Open vacancies</h2>'+card('aaa-111','Senior Legal Officer - Kampala','Handle litigation.')+card('bbb-222','Sales Team Leader - Fortportal, Ibanda and Tororo','Lead sales agents.');
  const records=await mogoCards({url:'https://www.mogo.example/careers'},{request:async()=>({text:async()=>html})});
  assert.equal(records.length,2);
  assert.equal(records[0].title,'Senior Legal Officer');
  assert.equal(records[0].location,'Kampala, Uganda');
  assert.equal(records[1].location,'Fortportal, Ibanda and Tororo, Uganda');
  assert.equal(records[1].applicationUrl,'https://talent.sage.hr/jobs/bbb-222');
  await assert.rejects(()=>mogoCards({url:'x'},{request:async()=>({text:async()=>'<html>nothing</html>'})}),/not recognised/);
});
