// Careers pages that list adverts as links, with the closing date on each advert's own page.
// The listing is read, then each advert. An advert is published only when it has a
// future closing date, or no date but was posted in the last 30 days.
import * as he from 'he';
import {isUgandaLocation,ugandaDistrict} from '../assets/uganda-locations.mjs';

const DAY=86400000,LIMIT=15;
const clean=html=>String(html||'').replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi,' ');
const plain=html=>he.decode(clean(html).replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();

export function advertLinks(html,base,pattern){
 const match=new RegExp(pattern,'i'),host=new URL(base).hostname.replace(/^www\./,''),found=new Map();
 const anchors=[...clean(html).matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
 const mapped=[...String(html).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m=>[m[0],m[1],'']);
 for(const [,href,label]of [...anchors,...mapped]){
  let url;try{url=new URL(he.decode(href),base)}catch{continue}
  if(url.hostname.replace(/^www\./,'')!==host||!match.test(url.pathname)||/general-requirement/i.test(url.pathname))continue;
  url.protocol='https:';
  const text=plain(label),old=found.get(url.href);
  if(old===undefined||GENERIC.test(old))found.set(url.href,text);
 }
 return [...found].map(([url,label])=>({url,label}));
}

const GENERIC=/^(?:view|more|read|see|apply|download|open|opportunity)?\s*(?:job\s*)?(?:details?|more|now|here)?$/i;
const CLOSED=/\b(?:this |the )?deadline has (?:now )?passed\b|\b(?:this|the) (?:vacancy|position|job|advert(?:isement)?|post) (?:is|has) (?:now )?(?:closed|expired)\b|\bno longer accepting applications\b|\bapplications? (?:are |is )?now closed\b/i;
const NOT_A_JOB=/scholarship|fellowship program|mobility|admission|tender|\bbids?\b|shortlist|interview|results|volunteer|fraud/i;

function titleOf(html,label){
 const heading=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
 const tab=plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]).replace(/\s+[|–—-]\s+[^|–—-]*$/,'');
 let title=[label,heading,tab].find(t=>t&&t.length>=4&&t.length<=260&&!GENERIC.test(t))||'';
 title=title.replace(/^(?:(?:external |internal )?job advert(?:isement)?|position (?:for|of)|advert(?:isement)? for)\b\s*(?:[-–:]\s*)?(?=[A-Za-z(])/i,'').trim();
 if(title&&!/[a-z]/.test(title))title=title.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
 return title;
}

const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const MONTH='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
// The first date written in a piece of text, as yyyy-mm-dd.
export function firstDate(text){
 const patterns=[
  [new RegExp('(\\d{1,2})\\s*(?:st|nd|rd|th)?\\s*(?:of\\s+)?\\b'+MONTH+'\\b\\.?,?\\s*(20\\d\\d)','i'),m=>[m[3],m[2],m[1]]],
  [new RegExp('\\b'+MONTH+'\\b\\.?\\s+(\\d{1,2})\\s*(?:st|nd|rd|th)?,?\\s*(20\\d\\d)','i'),m=>[m[3],m[1],m[2]]],
  [/(20\d\d)-(\d\d)-(\d\d)/,m=>[m[1],+m[2],m[3]]],
  [/\b(?:mon|tue|wed|thu|fri|sat|sun),\s*(\d\d)\/(\d\d)\/(20\d\d)/i,m=>[m[3],+m[1],m[2]]],
  [/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/,m=>[m[3],+m[2],m[1]]]
 ];
 const hits=patterns.flatMap(([pattern,parts])=>{const m=String(text).match(pattern);return m?[{at:m.index,parts:parts(m)}]:[]}).sort((a,b)=>a.at-b.at);
 for(const {parts:[year,month,day]}of hits){
  const index=typeof month==='number'?month-1:MONTHS.indexOf(month.slice(0,3).toLowerCase());
  const date=new Date(Date.UTC(+year,index,+day));
  if(index>=0&&date.getUTCDate()===+day&&date.getUTCMonth()===index)return date.toISOString().slice(0,10);
 }
 return null;
}

function after(text,keyword){
 for(const hit of text.matchAll(keyword)){const date=firstDate(text.slice(hit.index+hit[0].length,hit.index+hit[0].length+110));if(date)return date}
 return null;
}

// A closing date that an advert states in its own words, such as "Application deadline: 15 April 2026",
// "Closing date: Thursday, 17 September 2026" or "apply by October 23, 2026", as the end of that
// Uganda day. Only wording about applications counts, so a deliverable's "deadline" in a consultancy's
// terms of reference is not read as the job's closing date.
const STATED_CLOSING=/\b(?:closing date|application deadline|deadline for (?:the )?(?:submission of )?applications?|applications? (?:close|closes|should reach|must be received|must reach)|apply (?:by|before)|submit (?:your |the )?applications? (?:by|before|not later than))\b/gi;
export function statedClosing(text){
 const date=after(plain(he.decode(String(text||''))),STATED_CLOSING);
 return date?date+'T20:59:59.000Z':null;
}
// Wording an employer uses on an advert it has closed but not taken down.
export function markedClosed(text){return CLOSED.test(plain(he.decode(String(text||''))))}

const slugTitle=url=>decodeURIComponent(new URL(url).pathname.replace(/\/+$/,'').split('/').pop()).replace(/[-_]+/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());

export function parseAdvert(raw,link,{now=Date.now(),fromSlug=false,requireDate=false}={}){
 const html=clean(raw),text=plain(html);
 const title=(fromSlug?slugTitle(link.url):titleOf(html,link.label)).replace(/,?\s*#\d{4,}.*$/,'');
 if(!title||NOT_A_JOB.test(title))return null;
 // An advert the employer has marked closed is never published, whatever dates it shows.
 if(CLOSED.test(text))return null;
 // Named deadlines win over looser wording, so a site-wide banner such as UIRI's
 // "Apply by 11 January 2027" for another call is not read as this job's deadline.
 const closes=after(text,/closing date|closing at|application deadline|deadline(?: for submission)?|applications? (?:close|should reach|must be received|must reach)/gi)
  ||after(text,/not later than|close of business|on or before|apply by|submit[^.]{0,80}?\bbefore\b/gi);
 const posted=after(text,/posted date|date of advert|date posted/gi)
  ||String(raw).match(/article:published_time["'][^>]*content=["'](20\d\d-\d\d-\d\d)/i)?.[1]
  ||String(raw).match(/"datePosted"\s*:\s*"(20\d\d-\d\d-\d\d)/)?.[1]
  ||new URL(link.url).pathname.match(/\/(20\d\d)\/(\d\d)\/(\d\d)\//)?.slice(1).join('-')||null;
 const deadline=closes?closes+'T20:59:59.000Z':null;
 if(deadline){if(Date.parse(deadline)<=now||Date.parse(deadline)>now+200*DAY)return null}
 else if(requireDate||!posted||Date.parse(posted)<now-30*DAY||Date.parse(posted)>now+DAY)return null;
 const station=text.match(/(?:[Dd]uty [Ss]tation|DUTY STATION|[Ll]ocation)\s*:?\s*([A-Z][A-Za-z]+(?: Portal)?)/)?.[1];
 const town=station&&isUgandaLocation(station)?ugandaDistrict(station):ugandaDistrict(title);
 return {id:link.url,title,location:town==='Uganda'?'Uganda':town+', Uganda',deadline,publishedAt:posted?posted+'T00:00:00.000Z':null,
  description:'Read the official advert for requirements and how to apply.',fullDescription:null,sourceUrl:link.url,applicationUrl:link.url};
}

export async function fetchAdvertPages(source,{request,now=Date.now(),pause=1000}){
 const listing=await request(source.listing||source.url),html=await listing.text();
 const links=advertLinks(html,source.listing||source.url,source.adapter).slice(0,LIMIT);
 if(!links.length){
  const none=/no (?:current |open )?(?:jobs|vacancies|positions|opportunities)/i.test(plain(html));
  return Object.assign([],{recordsRead:0,manualReview:!none,note:none?'Official careers page reports no open positions.':'No advert links found on the careers page today.'});
 }
 const records=[];let failed=0;
 for(const link of links){
  await new Promise(resolve=>setTimeout(resolve,pause));
  try{
   const response=await request(link.url),body=await response.text();
   // A bot check answers 202 with no page. That is unread, not closed, and is not worked around.
   if(response.status===202||!body.trim())throw Error('No page returned');
   const record=parseAdvert(body,link,{now,fromSlug:source.slugTitle});if(record)records.push(record)
  }
  catch{failed++}
 }
 if(failed===links.length)throw Error('Advert pages could not be read ('+failed+' of '+links.length+')');
 return Object.assign(records,{recordsRead:links.length,note:links.length+' adverts opened; '+records.length+' still open'+(failed?'; '+failed+' could not be read':'')+'.'});
}

// Uganda Christian University publishes its open vacancies as a public JSON feed.
const UCU_CAMPUS={'main campus':'Mukono'};
export async function fetchUcu(source,{request,now=Date.now()}){
 const rows=await(await request('https://alpha.ucu.ac.ug/career-api/auth/get-vacancies')).json();
 if(!Array.isArray(rows))throw Error('UCU vacancy feed changed');
 const records=rows.filter(v=>v.advertStatus==='RUNNING'&&v.title&&v.closingDate>now).map(v=>{
  const campus=String(v.location||'').trim(),town=UCU_CAMPUS[campus.toLowerCase()]||ugandaDistrict(campus);
  const url=String(v.jobLink||'').startsWith('https://alpha.ucu.ac.ug/')?v.jobLink:source.url;
  return {id:String(v.id),title:plain(v.title),location:town==='Uganda'?'Uganda':town+', Uganda',employmentType:v.jobType||undefined,
   deadline:new Date(v.closingDate).toISOString(),publishedAt:v.postingDate?new Date(v.postingDate).toISOString():null,
   description:String(v.jobDescrition||'')+String(v.applicationMethod||''),sourceUrl:url,applicationUrl:url};
 });
 return Object.assign(records,{recordsRead:rows.length,note:'Official vacancy feed read; '+records.length+' open.'});
}

// Pearl Bank shows each job as a title, a "Deadline:" line and a button to the advert PDF.
export async function fetchPearl(source,{request,now=Date.now()}){
 const html=clean(await(await request(source.url)).text());
 const parts=[...html.matchAll(/class="elementor-icon-box-title"[^>]*>([\s\S]*?)<\/h\d>|href="(https:\/\/www\.pearlbank\.co\.ug\/[^"]+\.pdf)"/gi)]
  .map(m=>m[2]?{url:m[2]}:{text:plain(m[1])});
 const records=[];let listed=0;
 parts.forEach((part,at)=>{
  if(!/^deadline\s*:/i.test(part.text||''))return;
  const title=parts[at-1]?.text,url=parts[at+1]?.url,closes=firstDate(part.text);
  if(!title||!url||!closes)return;
  listed++;
  const deadline=closes+'T20:59:59.000Z';
  if(Date.parse(deadline)<=now)return;
  records.push({id:url,title:title===title.toUpperCase()?title.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()):title,location:'Uganda',deadline,
   publishedAt:null,description:'Read the official advert for requirements and how to apply.',fullDescription:null,sourceUrl:url,applicationUrl:url});
 });
 return Object.assign(records,{recordsRead:listed,manualReview:!listed,note:listed?listed+' adverts listed; '+records.length+' still open.':'No adverts in the expected layout on the careers page.'});
}

// Careers pages with nothing open today, whose future advert addresses are unknown.
// Follows links that name a role or an advert, alongside the employer's news feed.
const ROLE=/\b(officer|manager|assistant|engineer|specialist|analyst|coordinator|director|accountant|technician|intern|trainee|lecturer|nurse|driver|supervisor|consultant|administrator|clinician|counsell?or|auditor|secretary|advert(?:isement)?|vacanc(?:y|ies))\b/i;
const NOT_AN_ADVERT=/application.?form|short.?list|schedule|results?|report|strategic|policy|charter|guide|organo|structure|message|profile|biograph|tender|\bbids?\b|scholarship|admission|interview|confirmation|validation|fraud/i;
const NOTHING_OPEN=/no (?:current |available |open |post\/)*(?:job |post )?(?:jobs|vacanc(?:y|ies)|positions|openings|opportunities)/i;

export function watchLinks(html,base){
 const main=clean(html).replace(/<(nav|header|footer)\b[\s\S]*?<\/\1>/gi,' ');
 const here=new URL(base).pathname.replace(/\/+$/,'');
 return advertLinks(main,base,'.').filter(({url,label})=>{
  const path=decodeURIComponent(new URL(url).pathname).replace(/[-_]+/g,' '),text=(label.length>120?'':label)+' '+path;
  return new URL(url).pathname.replace(/\/+$/,'')!==here&&!/\/(category|tag|author)\//i.test(url)&&ROLE.test(text)&&!NOT_AN_ADVERT.test(text);
 });
}

// A PDF cannot be read here, so it is listed only when uploaded this month.
export function parsePdf(link,{now=Date.now()}={}){
 const url=new URL(link.url),upload=url.pathname.match(/\/(20\d\d)\/(\d\d)\/([^/]+)\.pdf$/i);
 if(!upload||upload[1]+'-'+upload[2]!==new Date(now).toISOString().slice(0,7))return null;
 const named=link.label&&!GENERIC.test(link.label)&&link.label.length<=200?link.label:decodeURIComponent(upload[3]).replace(/[-_]+/g,' ');
 return {id:link.url,title:named.trim(),location:'Uganda',deadline:null,publishedAt:upload[1]+'-'+upload[2]+'-01T00:00:00.000Z',
  description:'Read the official advert for requirements and how to apply.',fullDescription:null,sourceUrl:link.url,applicationUrl:link.url};
}

async function readPage(source,{request,now,pause}){
 const html=await(await request(source.url)).text(),links=watchLinks(html,source.url).slice(0,LIMIT),records=[];
 for(const link of links){
  if(/\.pdf$/i.test(new URL(link.url).pathname)){const record=parsePdf(link,{now});if(record)records.push(record);continue}
  await new Promise(resolve=>setTimeout(resolve,pause));
  try{const record=parseAdvert(await(await request(link.url)).text(),link,{now,requireDate:true});if(record)records.push(record)}catch{}
 }
 return {records,links:links.length,none:!links.length&&NOTHING_OPEN.test(plain(html))};
}

export async function fetchWatched(source,{request,feed,now=Date.now(),pause=1000}){
 const [page,news]=await Promise.allSettled([readPage(source,{request,now,pause}),feed()]);
 if(page.status==='rejected'&&news.status==='rejected')throw page.reason;
 const found=page.value?.records||[],seen=new Set(),records=[];
 for(const record of [...found,...(news.value||[])]){
  const key=String(record.title).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(!seen.has(key)){seen.add(key);records.push(record)}
 }
 const note=page.status==='rejected'?'Careers page could not be read today; news feed checked.'
  :page.value.none&&!records.length?'Official careers page reports no open positions.'
  :'Careers page'+(news.status==='fulfilled'?' and news feed':'')+' checked; '+records.length+' open advert(s) found.';
 return Object.assign(records,{recordsRead:(page.value?.links||0)+(news.value?.length||0),note});
}

// WordPress sites using the "WP Job Openings" plugin list their adverts in the
// plugin's public REST feed. Each advert follows the same rules as advert pages:
// a future closing date written in the advert, or none and posted in the last 30 days.
export async function fetchWpJobOpenings(source,{request,now=Date.now()}){
 const response=await request(source.adapter),data=await response.json();
 if(!Array.isArray(data))throw Error('Job openings feed changed: no list of adverts');
 const records=[];
 for(const item of data){
  const url=String(item.link||''),title=plain(item.title?.rendered);
  if(!/^https:\/\//.test(url)||!title)continue;
  const posted=/^20\d\d-\d\d-\d\d/.test(item.date_gmt||item.date||'')?String(item.date_gmt||item.date).slice(0,10):'';
  const page='<h1>'+he.encode(title)+'</h1>'+(posted?'<meta property="article:published_time" content="'+posted+'">':'')+String(item.content?.rendered||'');
  const record=parseAdvert(page,{url,label:title},{now});
  if(record)records.push(record);
 }
 return Object.assign(records,{recordsRead:data.length,note:data.length+' adverts read; '+records.length+' still open or posted in the last 30 days.'});
}

// Kyambogo University's online job portal (vacancy.kyu.ac.ug) loads its running adverts
// from a public JSON feed. Only adverts marked EXTERNAL JOB are listed: INTERNAL JOB
// adverts are open to current Kyambogo staff only. The portal has no page per advert,
// so readers are sent to the portal, where every running advert is listed and applied for.
const KYU_PORTAL='https://vacancy.kyu.ac.ug/';
const titleCase=t=>t===t.toUpperCase()?t.toLowerCase().replace(/(^|[\s(/-])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\b(And|Or|Of|In|For|The)\b/g,w=>w.toLowerCase()).replace(/^./,c=>c.toUpperCase()):t;
export function kyambogoTitle(name){
 return titleCase(plain(name).replace(/\s*-\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s-]*20\d\d\s*$/i,'').replace(/\s*-\s*/g,' - ').replace(/\(\s*/g,' (').replace(/\s+/g,' ').trim())
  .replace(/ - /g,' – ');
}
export async function fetchKyambogo(source,{request,now=Date.now()}){
 const body=await(await request('https://vacancy.kyu.ac.ug/api/v1/human-resource/landing-page')).json();
 const rows=body?.data;
 if(!Array.isArray(rows))throw Error('Kyambogo vacancy feed changed: no list of adverts');
 const kind=row=>String(row?.job_position_type?.metadata_value||'').toUpperCase();
 const records=rows.filter(v=>kind(v)==='EXTERNAL JOB'&&String(v?.job_position_status?.metadata_value||'').toUpperCase()==='PUBLISHED'&&v.job_position_name&&Date.parse(v.closing_date)>now)
  .map(v=>{
   const description=[v.job_position_description,v.job_position_responsibility,v.job_position_requirements].filter(Boolean).join('');
   const count=Number(v.vacancies)>1?'<p>Number of posts: '+Number(v.vacancies)+'</p>':'';
   return {id:String(v.id),title:kyambogoTitle(v.job_position_name),location:'Kyambogo, Kampala, Uganda',
    employmentType:v.employment_type?.metadata_value?titleCase(String(v.employment_type.metadata_value)):undefined,
    deadline:new Date(Date.parse(v.closing_date)).toISOString(),publishedAt:Number.isFinite(Date.parse(v.posting_date))?new Date(Date.parse(v.posting_date)).toISOString():null,
    description:count+description,sourceUrl:KYU_PORTAL,applicationUrl:KYU_PORTAL};
  });
 const internal=rows.filter(v=>kind(v)==='INTERNAL JOB').length;
 return Object.assign(records,{recordsRead:rows.length,note:'Official vacancy portal read; '+records.length+' external adverts open'+(internal?'; '+internal+' internal staff-only adverts not listed':'')+'.'});
}
