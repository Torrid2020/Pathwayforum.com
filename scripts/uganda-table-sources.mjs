// Employers that list vacancies in a table or on a hosted careers board.
import * as he from 'he';
import {ugandaDistrict} from '../assets/uganda-locations.mjs';
import {firstDate} from './uganda-advert-pages.mjs';

const clean=html=>String(html||'').replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi,' ');
const plain=html=>he.decode(clean(html).replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const endOfDay=date=>date+'T20:59:59.000Z';
const rows=html=>[...clean(html).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>({
 cells:[...m[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c=>plain(c[1])),
 href:m[1].match(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/i)?.[1]
}));
const absolute=(href,base)=>{try{const url=new URL(he.decode(href),base);return url.protocol==='https:'?url.href:null}catch{return null}};
const readAdvert='Read the official advert for requirements and how to apply.';

// Some sites send an automated reader a different page. Say what arrived, so it can be told
// apart from a layout change. A refusal is reported, never worked around.
async function readTable(source,request,parse){
 const response=await request(source.url),html=await response.text();
 try{return parse(html)}
 catch(error){
  const title=plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]).slice(0,60);
  throw Error(error.message+' (HTTP '+response.status+', '+html.length+' characters, page title: '+(title||'none')+')');
 }
}
export const fetchJcrc=(source,{request,now=Date.now()})=>readTable(source,request,html=>parseJcrc(html,source.url,{now}));

// Joint Clinical Research Centre: serial number, job title, closing date, link to the advert.
export function parseJcrc(html,base,{now=Date.now()}={}){
 const records=[];let listed=0;
 for(const {cells,href}of rows(html)){
  if(cells.length<4||!href)continue;
  const title=cells[1],closes=firstDate(cells[2]),url=absolute(href,base);
  if(!title||!closes||!url)continue;
  listed++;
  if(Date.parse(endOfDay(closes))<=now)continue;
  const town=ugandaDistrict(title);
  records.push({id:url,title,location:town==='Uganda'?'Uganda':town+', Uganda',deadline:endOfDay(closes),publishedAt:null,
   description:readAdvert,fullDescription:null,sourceUrl:url,applicationUrl:url});
 }
 if(!listed)throw Error('JCRC vacancy table not recognised');
 return Object.assign(records,{recordsRead:listed,note:listed+' adverts listed; '+records.length+' still open.'});
}

// FINCA Uganda: position, department, branches, "from - to" dates, apply button.
export function parseFincaList(html,base,{now=Date.now()}={}){
 const found=[];let listed=0;
 for(const {cells,href}of rows(html)){
  if(cells.length<4||!href)continue;
  const [title,,places,period]=cells,[from,to]=period.split(/\s+[-–]\s+/),closes=firstDate(to||''),url=absolute(href,base);
  if(!title||!closes||!url)continue;
  listed++;
  if(Date.parse(endOfDay(closes))<=now)continue;
  const branches=places.split(',').map(p=>p.trim()).filter(Boolean),posted=firstDate(from);
  found.push({id:url,title,branches,location:branches.length===1?branches[0]+', Uganda':'Several branches, Uganda',
   deadline:endOfDay(closes),publishedAt:posted?posted+'T00:00:00.000Z':null,sourceUrl:url,applicationUrl:url});
 }
 if(!listed&&!/no (?:jobs|vacancies) found/i.test(plain(html)))throw Error('FINCA vacancy table not recognised');
 return Object.assign(found,{recordsRead:listed});
}

export async function fetchFinca(source,{request,now=Date.now()}){
 const found=await readTable(source,request,html=>parseFincaList(html,source.url,{now}));
 const records=[];
 for(const {branches,...job}of found){
  let details='';
  try{
   const text=plain((await(await request(job.sourceUrl)).text()).replace(/<(nav|header|footer)\b[\s\S]*?<\/\1>/gi,' '));
   const at=text.search(/\bSummary\b|\bKey Duties\b|About FINCA/i);
   if(at>=0)details=text.slice(at,at+5000).split(/\s*(?:Apply for Job\b|First Name\s*\*|©\s*FINCA|All Rights Reserved)/i)[0].trim();
  }catch{}
  records.push({...job,description:'Branches: '+branches.join(', ')+'. '+(details||readAdvert),fullDescription:details||null});
 }
 return Object.assign(records,{recordsRead:found.recordsRead,note:found.recordsRead+' adverts listed; '+records.length+' still open.'});
}

// Flair careers boards: only positions labelled with Uganda are opened.
export async function fetchFlair(source,{request,structuredJobs,fromSchema}){
 const html=await(await request(source.url)).text();
 const links=[...html.matchAll(/<a\b[^>]*href="(\/positions\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>({url:new URL(m[1],source.url).href,label:plain(m[2])}));
 if(!links.length)return Object.assign([],{recordsRead:0,manualReview:true,note:'No positions found on the careers board today.'});
 const records=[];let failed=0;
 const wanted=links.filter(l=>/\bUganda\b/i.test(l.label)).slice(0,15);
 for(const link of wanted){
  try{
   const found=structuredJobs(await(await request(link.url)).text());
   if(!found.length)throw Error('No job details');
   // The board's address field can name the head office, so the town comes from the title only.
   const town=ugandaDistrict(link.label.split('\u2022')[0]);
   records.push(...found.map(j=>{const job=fromSchema(j,link.url);return {...job,description:he.decode(String(job.description||'')),location:town==='Uganda'?'Uganda':town+', Uganda',sourceUrl:link.url,applicationUrl:link.url}}));
  }catch{failed++}
 }
 if(failed&&failed===wanted.length)throw Error('Position pages could not be read ('+failed+' of '+wanted.length+')');
 return Object.assign(records,{recordsRead:links.length,note:links.length+' positions listed; '+records.length+' in Uganda.'});
}

// Opportunity Bank Uganda: the open advert is written on its own careers page.
// "We Are Looking For:", the job title, the date posted, then the advert, which ends with the
// email address and "not later than ... <closing date>".
export function parseOpportunityBank(html,base,{now=Date.now()}={}){
 const text=he.decode(clean(html).replace(/<\/(?:p|div|li|h\d|tr)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ')).replace(/[ \t\u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n');
 const start=text.search(/We Are Looking For:?/i);
 if(start<0)throw Error('Opportunity Bank advert layout not recognised');
 const body=text.slice(start).replace(/^We Are Looking For:?\s*/i,'');
 const lines=body.split('\n').map(l=>l.trim()).filter(Boolean);
 const title=lines[0],posted=firstDate(lines[1]||'');
 const end=body.search(/\bGet the App\b|\bQuick Links\b/i),advert=end>0?body.slice(0,end):body;
 const closes=firstDate((advert.match(/not later than[\s\S]{0,120}/i)||[''])[0]);
 const email=advert.match(/[\w.+-]+@opportunitybank\.co\.ug/i)?.[0];
 if(!title||!closes)throw Error('Opportunity Bank advert has no readable title or closing date');
 const purpose=(advert.match(/Job purpose\s*([\s\S]*?)(?=Key Result Areas|Qualifications)/i)||[,''])[1].replace(/\s+/g,' ').trim();
 const quals=(advert.match(/Qualifications\s*&\s*Experience\s*([\s\S]*?)(?=Personal skills|Opportunity Bank is an equal)/i)||[,''])[1].replace(/\s*\n\s*•?\s*/g,' ').replace(/\s+/g,' ').trim();
 const open=Date.parse(endOfDay(closes))>now;
 const records=open?[{id:'opportunity-bank:'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+':'+closes,title,location:'Uganda',deadline:endOfDay(closes),
  publishedAt:posted?endOfDay(posted):null,
  description:[purpose,quals&&'Qualifications and experience: '+quals,email&&'Apply by email to '+email+', with the job title in the subject line.',readAdvert].filter(Boolean).join(' '),
  fullDescription:null,sourceUrl:base,applicationUrl:base}]:[];
 return Object.assign(records,{recordsRead:1,note:'Careers page read; '+records.length+' advert still open.'});
}
export const fetchOpportunityBank=(source,{request,now=Date.now()})=>readTable(source,request,html=>parseOpportunityBank(html,source.url,{now}));

// Avature job search (TotalEnergies): the results list gives title, date, country, contract and employer;
// each job's own page gives the city and the full advert.
const ddmmyyyy=t=>{const m=String(t||'').match(/(\d{1,2})-(\d{1,2})-(\d{4})/);return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')+'T00:00:00.000Z':null};
const labelled=(html,label)=>{const m=plain(html).match(new RegExp('\\b'+label+'\\s+(.+?)\\s+(?:Country|City|Area|Workplace location|Employer company|Domain|Type of contract|Experience|Context|Activities|Profile|Required)\\b','i'));return m?m[1].trim():''};
export function parseAvatureList(html){
 const articles=[...clean(html).matchAll(/<div class="article article--result"[\s\S]*?(?=<div class="article article--result"|<\/main>|$)/gi)].map(m=>m[0]);
 const jobs=articles.map(a=>{
  const link=a.match(/<a class="link" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
  if(!link)return null;
  const item=cls=>plain((a.match(new RegExp('list-item-'+cls+'">([\\s\\S]*?)<\\/li>','i'))||[])[1]||'');
  const apply=a.match(/href="([^"]*ApplicationMethods[^"]*)"/i)?.[1];
  return {url:he.decode(link[1]),title:plain(link[2]),posted:ddmmyyyy(item('jobCreationDate')),country:item('jobCountry'),contract:item('employmentType'),employer:item('jobEmployerCompany'),apply:apply&&he.decode(apply)};
 }).filter(Boolean);
 if(!jobs.length&&/article--result/.test(html))throw Error('Avature layout not recognised');
 return jobs;
}
export async function fetchAvature(source,{request,limit=15}){
 const list=parseAvatureList(await (await request(source.adapter)).text());
 const records=[];
 for(const j of list.filter(x=>/uganda/i.test(x.country)).slice(0,limit)){
  let detail='';
  try{detail=await (await request(j.url)).text()}catch{}
  const city=labelled(detail,'City'),area=labelled(detail,'Workplace location');
  const body=plain(detail);const start=body.search(/Context\s*&\s*Environment|Activities|Main Objective/i);
  records.push({id:(j.url.match(/\/(\d+)\/?$/)||[])[1]||j.url,title:j.title,location:[city,'Uganda'].filter(Boolean).join(', '),description:start>=0?body.slice(start,start+6000):'',publishedAt:j.posted,employmentType:j.contract,experience:labelled(detail,'Experience')||undefined,sourceUrl:j.url,applicationUrl:j.apply||j.url,employerCompany:j.employer,workplaceDetail:area});
 }
 return Object.assign(records,{recordsRead:list.length,note:'Search results read; '+records.length+' Uganda adverts opened.'});
}
