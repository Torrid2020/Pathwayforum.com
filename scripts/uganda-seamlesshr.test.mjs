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
