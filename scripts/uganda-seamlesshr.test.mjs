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
