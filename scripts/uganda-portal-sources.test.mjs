import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMildmayCards,fetchMildmay,fetchKola} from './uganda-table-sources.mjs';
const now=Date.parse('2026-12-29T12:00:00Z');
const card=(title,job,closes)=>'<article class="rcard" data-s="x" data-t="full_time"> <h2>'+title+'</h2> <div class="org">Mildmay Uganda</div> <div class="tags"><span>Full time</span><span class="warn">Closes '+closes+'</span></div> <div class="foot-row"><span class="dept">Programmes</span><a class="vbtn" href="?job='+job+'">View role</a></div> </article>';
test('Mildmay cards give title, closing date and the role page',async()=>{
 const html=card('Project Coordinator',4,'30 Dec 2026')+card('Grants Finance Officer',6,'1 Jan 2027')+card('Old Role',2,'1 Dec 2026');
 const records=parseMildmayCards(html,'https://careers.mildmay.or.ug/',{now});
 assert.deepEqual(records.map(r=>[r.title,r.deadline,r.sourceUrl]),[['Project Coordinator','2026-12-30T20:59:59.000Z','https://careers.mildmay.or.ug/?job=4'],['Grants Finance Officer','2027-01-01T20:59:59.000Z','https://careers.mildmay.or.ug/?job=6']]);
 assert.equal(records.recordsRead,3);
 const detail='<main><div class="rich"><p>Position holder will lead results measurement for the project, with district teams and partners across the region.</p></div> </div><aside>Deadline</aside>';
 const request=async url=>({status:200,text:async()=>url.includes('?job=')?detail:card('Project Coordinator',4,'30 Dec 2026')});
 const read=await fetchMildmay({url:'https://careers.mildmay.or.ug/'},{request,now,pause:0});
 assert.match(read[0].description,/results measurement/);
 assert.throws(()=>parseMildmayCards('<p>Something else</p>','https://careers.mildmay.or.ug/',{now}),/not recognised/);
 assert.equal(parseMildmayCards('<p>There are no open positions right now.</p>','https://careers.mildmay.or.ug/',{now}).length,0);
});
test('Kola feed lists public open jobs with a future closing date',async()=>{
 const list=[{id:'26',title:'Procurement Officer',status:'open',visibility:'public',closing_date:'2027-01-03',created_at:'2026-11-02T15:35:49.899822+00:00',location:'Kampala, Uganda',type:'contract',job_purpose:'Providing administrative support to the Procurement and Disposal Unit',minimum_requirements_experience:'At least three (3) years working experience'},
  {id:'20',title:'Closed',status:'open',visibility:'public',closing_date:'2026-12-01'},{id:'21',title:'Hidden',status:'open',visibility:'internal',closing_date:'2027-02-01'}];
 const records=await fetchKola({url:'https://hr.nita.go.ug/'},{request:async()=>({json:async()=>list}),now});
 assert.deepEqual(records.map(r=>[r.title,r.deadline,r.sourceUrl,r.employmentType]),[['Procurement Officer','2027-01-03T20:59:59.000Z','https://hr.nita.go.ug/jobs/26','Contract']]);
 assert.match(records[0].description,/Job purpose/);
 await assert.rejects(fetchKola({url:'https://hr.nita.go.ug/'},{request:async()=>({json:async()=>({error:'x'})}),now}),/feed changed/);
});
import {parseAvsiRows} from './uganda-table-sources.mjs';
test('AVSI rows are kept only for Uganda, with day-first deadlines',()=>{
 const row=(id,title,city,country,d)=>'<tr data-v-1><td data-v-1><h4><a href="/en/jobs/'+id+'"><span>'+title+'</span></a></h4></td> <td class="col-city"><span>'+city+'</span></td> <td><span> '+country+' </span></td> <td><span><strong>Deadline</strong> '+d+' </span></td></tr>';
 const html='<table>'+row('V-238','Senior Accountant','Tunis','Tunisia','31.12.2026')+row('V-250','Project Officer','Gulu','Uganda','15.01.2027')+row('V-251','Old','Kampala','Uganda','01.12.2026')+'</table>';
 const records=parseAvsiRows(html,'https://jobs.avsi.org/en/jobs',{now});
 assert.deepEqual(records.map(r=>[r.title,r.location,r.deadline,r.sourceUrl]),[['Project Officer','Gulu, Uganda','2027-01-15T20:59:59.000Z','https://jobs.avsi.org/en/jobs/V-250']]);
 assert.equal(records.recordsRead,3);
});
import {parseZohoJobs,zohoTitle} from './uganda-table-sources.mjs';
test('Zoho Recruit list keeps published Uganda openings and drops agency codes',()=>{
 const jobs=[{id:'735362000023985001',Posting_Title:'QSSU-SA-SENIOR ACCOUNTANT',City:'Kampala',Country:'Uganda',Job_Type:'Full time',Publish:true,Remote_Job:false},
  {id:'735362000024345009',Posting_Title:'QSSK- HSL-ELECTRICAL ENGINEER',City:'Nairobi',Country:'Kenya',Publish:true,Remote_Job:false},
  {id:'735362000024238001',Posting_Title:'QSSU-TO-TRANSPORT OFFICER SPIRO',City:'Kampala',Country:'Uganda',Publish:false,Remote_Job:false}];
 const value=JSON.stringify(jobs).replace(/"/g,'&#34;');
 const html='<div><input type="hidden" value="'+value+'" id="jobs"></div>';
 const records=parseZohoJobs(html,'https://jobs.qsourcing.com/jobs/Careers');
 assert.deepEqual(records.map(r=>[r.title,r.location,r.sourceUrl]),[['Senior Accountant','Kampala, Uganda','https://jobs.qsourcing.com/jobs/Careers/735362000023985001/QSSU-SA-SENIOR-ACCOUNTANT']]);
 assert.equal(zohoTitle('QSSU-UNOC- HCMT- HEAD CRUDE OIL MARKETING AND TRADING'),'Head Crude Oil Marketing and Trading');
 assert.equal(zohoTitle('QSSU-TOTAL-SMP-SOCIAL MANAGEMENT PROGRAM (SMP) OFFICER – GENDER AND INCLUSION'),'Social Management Program (SMP) Officer – Gender and Inclusion');
 assert.equal(zohoTitle('TASC-CGT-COMMERCIAL GRADUATE TRAINEE'),'Commercial Graduate Trainee');
 assert.throws(()=>parseZohoJobs('<p>Sign in</p>','https://jobs.qsourcing.com/jobs/Careers'),/not found/);
});
