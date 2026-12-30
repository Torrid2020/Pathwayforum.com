import {fetchOfficial} from './uganda-official-adapters.mjs';
import {createRobotsPolicy,singleFetchClient} from './uganda-single-fetch.mjs';
import {suspiciousRecruitment} from './recruitment-language.mjs';
import {contentHash} from './uganda-review-decisions.mjs';
import {isUgandaLocation} from '../assets/uganda-locations.mjs';
import {statedClosing,markedClosed,fetchAdvertPages,fetchUcu,fetchKyambogo,fetchPearl,fetchWatched,fetchWpJobOpenings} from './uganda-advert-pages.mjs';
import {fetchFinca,fetchFlair,fetchJcrc,fetchOpportunityBank,fetchAvature,fetchMildmay,fetchKola,fetchAvsi,fetchZohoRecruit} from './uganda-table-sources.mjs';
import {fetchPublicAts} from './uganda-public-ats.mjs';
import {fetchReliefWeb,JOB_USER_AGENT} from './uganda-reliefweb.mjs';
import {normalizeDeadline,cleanLocation} from '../assets/uganda-data.mjs';
import {inferLevel} from '../assets/uganda-levels.mjs';
import {employerSources} from './uganda-source-registry.mjs';
import {fetchAutomatic} from './uganda-auto-adapters.mjs';
import {politeFetch} from './polite-fetch.mjs';
const earlyTitle = /\b(?:intern|internship|trainee|graduate|assistant|junior|field officer|data entry|receptionist|cashier|customer service)\b/i;
function strip(s=''){return String(s).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const c=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return c>=0&&c<=0x10ffff?String.fromCodePoint(c):' '}).replace(/&(?:rsquo|lsquo);/g,"'").replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()}
async function request(url,options={}){let last;for(let attempt=0;attempt<2;attempt++){if(attempt)await new Promise(resolve=>setTimeout(resolve,3000));try{const r=await politeFetch(url,{...options,headers:{'User-Agent':JOB_USER_AGENT,...options.headers},signal:AbortSignal.timeout(18000)});if(!r.ok){const e=Error('HTTP '+r.status);if(r.status>=400&&r.status<500&&r.status!==429)e.permanent=true;throw e}return r}catch(error){if(error.permanent)throw error;last=error}}throw last}
const json=async(u,o)=>(await request(u,o)).json();
function experience(body){const numbers=[...strip(body).matchAll(/\b(\d+)\s*(?:[-–]|to)?\s*(\d+)?\+?\s*years?['’]?\s*(?:of\s*)?(?:relevant\s*|professional\s*|work\s*)?experience/gi)].map(m=>Number(m[1]));return numbers.length?Math.max(...numbers):null}
export function normal(source,j){
 const title=strip(j.title),body=strip(j.description),location=cleanLocation(strip(j.location));
 const summaryStart=body.search(/\b(?:Overview|Job Summary|Purpose of (?:the )?(?:role|job))\s*:/i);
 const overview=summaryStart>=0?body.slice(summaryStart):body;
 if(!isUgandaLocation(location)||/\b(?:remote|telecommute)\b/i.test(j.workplace||''))return null;
 const years=experience(body);
 // Some boards (BRAC's Trakstar, Deloitte's SmartRecruiters, CRS's Oracle, One Acre Fund's Greenhouse)
 // keep an advert up long after the closing date written in its text, with no date in the feed.
 // That written date is used when the feed gives none, so the advert leaves once it has passed.
 if(markedClosed(j.fullDescription||j.description))return null;
 const closes=Date.parse(normalizeDeadline(j.deadline||statedClosing(j.fullDescription||j.description)));
 if(Number.isFinite(closes)&&closes<Date.now())return null;
 if(!j.sourceUrl||!j.applicationUrl||!/^https:\/\//.test(j.sourceUrl)||!/^https:\/\//.test(j.applicationUrl))return null;
 const suspicious=suspiciousRecruitment(title+' '+body,{strictCheck:['employer-submission','community-tip'].includes(source.sourceType)});
 const flags=[...(suspicious?['Review recruitment language']:[])];
 return {_description:['brac-bank','makerere','ucaa','drc'].includes(source.method)?null:(j.fullDescription===undefined?j.description:j.fullDescription)||null,id:source.id+':'+String(j.id),source:source.name,sourceId:source.id,sourceType:'official-employer',level:inferLevel({title,experience:j.experience,description:body}),sector:source.sector,title,employer:source.employer,location,district:location.split(',')[0],workplace:j.workplace||'On-site or field-based',employmentType:j.employmentType||'See official listing',category:source.sector||'Other',education:'See official listing',experience:j.experience||(years!==null?years+' years requested':'See official listing'),publishedAt:j.publishedAt||null,deadline:Number.isFinite(closes)?new Date(closes).toISOString():null,deadlineStatus:Number.isFinite(closes)?'Check live deadline':'Not published',summary:overview.slice(0,380)||'Read the employer’s full advert before applying.',indicators:[...(earlyTitle.test(title)?['Early-career title']:[]),...(years!==null?[years+' years of experience']:[])],verification:{contentHash:contentHash(body),status:flags.length?'review':'official-source',label:flags.length?'Needs review':'Official employer source',checkedAt:new Date().toISOString(),flags},sourceUrl:j.sourceUrl,applicationUrl:j.applicationUrl,lastCheckedAt:new Date().toISOString()};
}
async function greenhouse(s){const d=await json('https://boards-api.greenhouse.io/v1/boards/'+s.adapter+'/jobs?content=true');return(d.jobs||[]).filter(j=>isUgandaLocation(j.location?.name||'')).map(j=>({id:j.id,title:j.title,description:j.content,location:j.location.name,publishedAt:j.first_published,deadline:j.application_deadline||null,sourceUrl:j.absolute_url,applicationUrl:j.absolute_url}));}
export async function seamlessHr(s,read=json){const d=await read('https://'+s.adapter+'.seamlesshiring.com/v2/jobs/job-list',{headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});const list=d?.data?.jobs?.data;if(!Array.isArray(list))throw Error('SeamlessHR response missing vacancy list');return list.filter(j=>String(j.status||'').toUpperCase()==='ACTIVE'&&!j.is_private).map(j=>({id:j.id,title:j.title,description:[j.summary,j.details,j.experience].filter(Boolean).join(' '),location:j.location||'',publishedAt:j.post_date,deadline:j.expiry_date,employmentType:j.job_type,sourceUrl:'https://'+s.adapter+'.seamlesshiring.com/h/advanced#/jobs/view/'+j.id,applicationUrl:'https://'+s.adapter+'.seamlesshiring.com/h/advanced#/jobs/view/'+j.id}));}
export async function hrRecruit(s,{request}){const r=await request('https://'+s.adapter+'/api/public/jobs/?page=1&page_size=50&ordering=-published_at',{headers:{Accept:'application/json'}});const d=await r.json();if(!Array.isArray(d?.results))throw Error('HR-Recruit response missing vacancy list');const label=v=>String(v||'').replace(/[_-]+/g,' ').replace(/^./,c=>c.toUpperCase());return d.results.filter(j=>j.status==='published'&&j.visibility==='external').map(j=>({id:j.id,title:j.title,description:[j.mission_and_objectives,j.context,j.responsibilities,j.education_requirements,j.experience_requirements,j.required_competencies].filter(Boolean).join(' '),location:j.location?.name||'',publishedAt:j.published_at,deadline:j.deadline||j.expires_at,employmentType:label(j.employment_type),workplace:j.modality==='onsite'?'On-site':label(j.modality),experience:strip(j.experience_requirements||'').slice(0,200)||undefined,sourceUrl:j.share_url||'https://'+s.adapter+'/',applicationUrl:j.share_url||'https://'+s.adapter+'/'}));}
// Mogo Uganda lists its open vacancies as cards on its own careers page, each linking to its Sage HR advert.
// Only Mogo's page is read: Sage HR itself refuses automated readers.
export async function mogoCards(s,{request:req=request}={}){
 const html=await(await req(s.url)).text();
 if(!/Open vacancies/i.test(html)&&!/Careers/i.test(html))throw Error('Mogo careers page not recognised');
 const out=[];
 for(const m of html.matchAll(/<a href="(https:\/\/talent\.sage\.hr\/jobs\/[a-z0-9-]+)" class="contents">[\s\S]*?<h4[^>]*>([\s\S]*?)<\/h4>\s*<div[^>]*>([\s\S]*?)<\/div>/gi)){
  const heading=strip(m[2]),[title,...place]=heading.split(/\s+-\s+/),where=place.join(' - ').trim();
  if(!title)continue;
  out.push({id:m[1],title:title.trim(),description:strip(m[3])||'Read the official advert for requirements and how to apply.',location:(where||'Kampala')+', Uganda',publishedAt:null,deadline:null,employmentType:'Full-time',sourceUrl:m[1],applicationUrl:m[1]});
 }
 return out;
}
// Odoo "Jobs" websites (such as UCC's erp.ucc.co.ug/jobs): a list of links, then one page per job.
// The deadline is shown as 01/04/2027 with no way to tell day from month, so it is left unset
// and readers are sent to the official advert for the date.
export async function odooJobs(s,{request:req=request}={}){
 const list=await(await req(s.adapter)).text();
 const links=[...new Set([...list.matchAll(/href="(\/jobs\/[a-z0-9-]+-\d+)"/gi)].map(m=>m[1]))];
 if(!links.length&&!/Our Job Offers|open positions?|no (?:open )?(?:jobs|positions|vacanc)|no open job opportunities/i.test(strip(list)))throw Error('Odoo jobs page not recognised');
 const origin=new URL(s.adapter).origin,out=[];
 for(const path of links.slice(0,20)){
  const url=origin+path,html=await(await req(url)).text();
  const meta=name=>(html.match(new RegExp('itemprop="'+name+'" content="([^"]*)"'))||[])[1];
  const title=strip(meta('title')||(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)||[])[1]||'');
  const page=strip(html.slice(Math.max(0,html.indexOf('id="wrap"')))),from=page.search(/Apply Now!?/i),text=from>=0?page.slice(from).replace(/^Apply Now!?\s*/i,''):page,body=text.split(/How can we help\?|Contact us anytime/)[0].replace(/\s*Apply Now!?\s*$/i,'').trim();
  if(!title)continue;
  out.push({id:url,title,description:strip(body).slice(0,6000)||'Read the official advert for requirements and how to apply.',location:s.location||'Kampala, Uganda',publishedAt:meta('datePosted')||null,deadline:null,employmentType:'Full-time',sourceUrl:url,applicationUrl:origin+'/jobs/apply/'+path.split('/').pop()});
 }
 return out;
}
export async function bambooHr(s,read=json){const base='https://'+s.adapter+'.bamboohr.com';const list=await read(base+'/careers/list',{headers:{Accept:'application/json'}});if(!Array.isArray(list?.result))throw Error('BambooHR response missing vacancy list');const near=list.result.filter(j=>isUgandaLocation([j.location?.city,j.location?.state,j.atsLocation?.city,j.atsLocation?.country].filter(Boolean).join(', ')));const out=[];for(const j of near.slice(0,20)){const d=(await read(base+'/careers/'+j.id+'/detail',{headers:{Accept:'application/json'}}))?.result?.jobOpening;if(!d||d.jobOpeningStatus!=='Open')continue;const country=d.location?.addressCountry||d.atsLocation?.country||'';if(country&&!/uganda/i.test(country))continue;out.push({id:j.id,title:d.jobOpeningName,description:d.description,location:[d.location?.city,'Uganda'].filter(Boolean).join(', '),publishedAt:d.datePosted,employmentType:d.employmentStatusLabel,workplace:String(d.locationType)==='1'?'Remote':String(d.locationType)==='2'?'Hybrid':'On-site',experience:d.minimumExperience||undefined,sourceUrl:d.jobOpeningShareUrl||base+'/careers/'+j.id,applicationUrl:d.jobOpeningShareUrl||base+'/careers/'+j.id})}return Object.assign(out,{recordsRead:list.result.length});}
async function smart(s){const d=await json('https://api.smartrecruiters.com/v1/companies/'+s.adapter+'/postings?country=ug&limit=100');const records=(d.content||[]).filter(j=>j.location?.country?.toLowerCase()==='ug');return Promise.all(records.map(async j=>{const detail=await json('https://api.smartrecruiters.com/v1/companies/'+s.adapter+'/postings/'+j.id);return {id:j.id,title:j.name,description:Object.values(detail.jobAd?.sections||{}).map(x=>x.text||'').join(' '),location:j.location.fullLocation||j.location.city+', Uganda',publishedAt:j.releasedDate,employmentType:j.typeOfEmployment?.label,sourceUrl:detail.postingUrl||'https://jobs.smartrecruiters.com/'+s.adapter+'/'+j.id,applicationUrl:detail.applyUrl||detail.postingUrl,workplace:j.location.remote?'Remote':j.location.hybrid?'Hybrid':'On-site'};}));}
async function workday(s,io={json}){const read=io.json;const parts=s.adapter.split('/'),host=parts[0],board=parts.at(-1),tenant=parts.length===3?parts[1]:host.split('.')[0],base='https://'+host+'/wday/cxs/'+tenant+'/'+board;const d=await read(base+'/jobs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({appliedFacets:{},limit:20,offset:0,searchText:'Uganda'})});if(!Array.isArray(d.jobPostings))throw Error('Workday response missing vacancy list');const records=d.jobPostings.filter(j=>isUgandaLocation(j.locationsText));if(s.singleFetch){const list=records.map(j=>({id:j.externalPath,title:j.title,location:j.locationsText,sourceUrl:'https://'+host+'/'+board+j.externalPath,applicationUrl:'https://'+host+'/'+board+j.externalPath,description:'Read the official careers page for the complete advert.',fullDescription:null}));return Object.assign(list,{recordsRead:d.jobPostings.length,note:'One Uganda-filtered Workday list request; descriptions and any dates not supplied by the list remain on the official advert.'})}const details=[];for(const j of records.slice(0,12)){const x=await read(base+j.externalPath),v=x.jobPostingInfo||{};details.push({id:v.jobReqId||j.externalPath,title:v.title||j.title,description:v.jobDescription,location:v.location||j.locationsText,employmentType:v.timeType,publishedAt:v.startDate,deadline:v.endDate,sourceUrl:v.externalUrl||'https://'+host+'/'+board+j.externalPath,applicationUrl:v.externalUrl||'https://'+host+'/'+board+j.externalPath})}return details;}
export function structuredJobs(html){const nodes=[];function walk(v){if(!v||typeof v!=='object')return;if([v['@type']].flat().includes('JobPosting'))nodes.push(v);for(const x of Object.values(v))if(typeof x==='object')Array.isArray(x)?x.forEach(walk):walk(x)}for(const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{walk(JSON.parse(m[1]))}catch{let quoted=false,escaped=false,clean='';for(const c of m[1]){if(c==='"'&&!escaped)quoted=!quoted;clean+=quoted&&c.charCodeAt(0)<32?JSON.stringify(c).slice(1,-1):c;escaped=c==='\\'&&!escaped}try{walk(JSON.parse(clean))}catch{}}}return nodes}
export function fromSchema(j,url){const locations=[j.jobLocation].flat().filter(Boolean).map(l=>{let c=typeof l.address?.addressCountry==='object'?l.address.addressCountry.name:l.address?.addressCountry;if(c==='UG')c='Uganda';return[l.address?.addressLocality,l.address?.addressRegion,c].filter(Boolean).join(', ')}).join('; ');return {id:j.identifier?.value||j.url||url,title:j.title,description:j.description,location:locations,publishedAt:j.datePosted,deadline:j.validThrough,employmentType:[j.employmentType].flat().filter(Boolean).join(', '),sourceUrl:j.url||url,applicationUrl:j.url||url,workplace:j.jobLocationType==='TELECOMMUTE'?'Remote':undefined}}
async function structured(s){
 const r=await request(s.url),html=await r.text();let records=structuredJobs(html).map(j=>({j,url:r.url}));
 if(!records.length){const links=[...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].flatMap(m=>{try{return[{url:new URL(m[1].replace(/&amp;/g,'&'),r.url),label:strip(m[2])}]}catch{return[]}}).filter(x=>x.url.origin===new URL(r.url).origin&&/job|vacanc|career|position|apply/i.test(x.url.pathname)&&x.label.length>12);for(const {url}of links.slice(0,3)){try{const page=await request(url.href);records.push(...structuredJobs(await page.text()).map(j=>({j,url:page.url})))}catch{}}}
 return records.map(({j,url})=>fromSchema(j,url));
}
export async function collectExtraSources(){
 const sources=employerSources.filter(s=>s.method!=='existing'),results=[],checkPolicy=createRobotsPolicy(politeFetch);let cursor=0;
 async function worker(){while(cursor<sources.length){
  const s=sources[cursor++],client=s.singleFetch?singleFetchClient(checkPolicy,{fetcher:politeFetch}):null,io=client||{request,json};
  try{
   const allowed=async url=>{await checkPolicy(url);return request(url)};
   const records=await(s.method==='finca'?fetchFinca(s,{request:allowed}):s.method==='jcrc'?fetchJcrc(s,{request:allowed}):s.method==='opportunity-bank'?fetchOpportunityBank(s,{request:allowed}):s.method==='avature'?fetchAvature(s,{request:allowed}):s.method==='mildmay'?fetchMildmay(s,{request:allowed}):s.method==='kola'?fetchKola(s,{request:allowed}):s.method==='avsi'?fetchAvsi(s,{request:allowed}):s.method==='zoho-recruit'?fetchZohoRecruit(s,{request:allowed}):s.method==='flair'?fetchFlair(s,{request:allowed,structuredJobs,fromSchema}):s.method==='advert-pages'?fetchAdvertPages(s,{request:allowed,pause:s.pause}):s.method==='wp-job-openings'?fetchWpJobOpenings(s,{request:allowed}):s.method==='ucu'?fetchUcu(s,{request:allowed}):s.method==='kyambogo'?fetchKyambogo(s,{request:allowed}):s.method==='pearl'?fetchPearl(s,{request:allowed}):s.method==='watch'?fetchWatched(s,{request:allowed,feed:()=>s.adapter?fetchOfficial({...s,method:'rss-advert'},{request:allowed,json}):Promise.reject(Error('No news feed'))}):s.method==='directory'?Object.assign([],{manualReview:true,note:'Listed for you to browse; vacancies are not imported automatically.'}):s.method==='greenhouse'?greenhouse(s):s.method==='seamlesshr'?seamlessHr(s):s.method==='bamboohr'?bambooHr(s,io.json):s.method==='odoo-jobs'?odooJobs(s,{request:allowed}):s.method==='mogo-cards'?mogoCards(s,{request:allowed}):s.method==='hr-recruit'?hrRecruit(s,{request:allowed}):s.method==='smartrecruiters'?smart(s):s.method==='workday'?workday(s,io):s.method==='structured'?structured(s):['ashby','workable','lever'].includes(s.method)?fetchPublicAts(s,io.json):s.singleFetch&&s.method!=='oracle'?fetchOfficial(s,io):fetchAutomatic(s,{request:io.request,json:io.json,strip,structuredJobs,fromSchema}));
   const jobs=records.map(j=>normal(s,j)).filter(Boolean),manual=records.manualReview||(s.method==='structured'&&!records.length);
   results.push({source:s,jobs:manual?[]:jobs,status:manual?'manual-review':'connected',recordsRead:records.recordsRead??records.length,contentFetches:client?.count??null,message:records.note||(manual?'Career page reached; no structured vacancies available. Review the official page manually.':'Automatic collector checked the recruitment source. '+(records.recordsRead??records.length)+' vacancy records read; '+jobs.filter(j=>j.verification.status==='official-source').length+' passed publication filters.')});
  }catch(e){results.push({source:s,jobs:[],recordsRead:0,contentFetches:client?.count??null,status:e.sourceStatus||(s.singleFetch||s.method==='ucaa'?'manual-review':'unavailable'),message:e.message})}
 }}
 await Promise.all([worker(),worker(),worker(),worker(),worker()]);return results;
}
export async function collectReliefWeb(){
 const result=await fetchReliefWeb({appname:process.env.RELIEFWEB_APPNAME});
 const jobs=result.records.map(j=>{const source={id:'reliefweb',name:'ReliefWeb (OCHA)',employer:j.employer,sector:'NGO & Humanitarian'};const job=normal(source,j);if(job){job.sourceType='humanitarian-'+result.mode;job.verification.label='ReliefWeb (OCHA) source';}return job}).filter(Boolean);
 return {jobs,status:'connected',recordsRead:result.records.length,mode:result.mode,message:'ReliefWeb (OCHA) '+result.mode.toUpperCase()+' checked; '+result.records.length+' metadata records read.'};
}
