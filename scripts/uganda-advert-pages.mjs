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
 for(const [,href,label]of clean(html).matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  let url;try{url=new URL(he.decode(href),base)}catch{continue}
  if(url.hostname.replace(/^www\./,'')!==host||!match.test(url.pathname)||/general-requirement/i.test(url.pathname))continue;
  url.protocol='https:';
  const text=plain(label),old=found.get(url.href);
  if(old===undefined||GENERIC.test(old))found.set(url.href,text);
 }
 return [...found].map(([url,label])=>({url,label}));
}

const GENERIC=/^(?:view|more|read|see|apply|download|open|opportunity)?\s*(?:job\s*)?(?:details?|more|now|here)?$/i;
const NOT_A_JOB=/scholarship|fellowship program|mobility|admission|tender|\bbids?\b|shortlist|interview|results|volunteer|fraud/i;

function titleOf(html,label){
 const heading=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
 const tab=plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]).split(/\s+[|–—-]\s+/)[0];
 let title=[label,heading,tab].find(t=>t&&t.length>=4&&t.length<=160&&!GENERIC.test(t))||'';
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
  [/\b(?:mon|tue|wed|thu|fri|sat|sun),\s*(\d\d)\/(\d\d)\/(20\d\d)/i,m=>[m[3],+m[1],m[2]]]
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

export function parseAdvert(raw,link,{now=Date.now()}={}){
 const html=clean(raw),text=plain(html),title=titleOf(html,link.label);
 if(!title||NOT_A_JOB.test(title))return null;
 const closes=after(text,/closing date|deadline|applications? (?:close|should reach|must be received|must reach)|not later than|on or before|apply by/gi);
 const posted=after(text,/posted date|date of advert|date posted/gi)
  ||String(raw).match(/article:published_time["'][^>]*content=["'](20\d\d-\d\d-\d\d)/i)?.[1]
  ||new URL(link.url).pathname.match(/\/(20\d\d)\/(\d\d)\/(\d\d)\//)?.slice(1).join('-')||null;
 const deadline=closes?closes+'T20:59:59.000Z':null;
 if(deadline){if(Date.parse(deadline)<=now||Date.parse(deadline)>now+200*DAY)return null}
 else if(!posted||Date.parse(posted)<now-30*DAY||Date.parse(posted)>now+DAY)return null;
 const station=text.match(/(?:[Dd]uty [Ss]tation|DUTY STATION|[Ll]ocation)\s*:?\s*([A-Z][A-Za-z]+(?: Portal)?)/)?.[1];
 const town=station&&isUgandaLocation(station)?ugandaDistrict(station):'Uganda';
 return {id:link.url,title,location:town==='Uganda'?'Uganda':town+', Uganda',deadline,publishedAt:posted?posted+'T00:00:00.000Z':null,
  description:'Read the official advert for requirements and how to apply.',fullDescription:null,sourceUrl:link.url,applicationUrl:link.url};
}

export async function fetchAdvertPages(source,{request,now=Date.now(),pause=1000}){
 const listing=await request(source.url),html=await listing.text();
 const links=advertLinks(html,source.url,source.adapter).slice(0,LIMIT);
 if(!links.length){
  const none=/no (?:current |open )?(?:jobs|vacancies|positions|opportunities)/i.test(plain(html));
  return Object.assign([],{recordsRead:0,manualReview:!none,note:none?'Official careers page reports no open positions.':'No advert links found on the careers page today.'});
 }
 const records=[];let failed=0;
 for(const link of links){
  await new Promise(resolve=>setTimeout(resolve,pause));
  try{const record=parseAdvert(await(await request(link.url)).text(),link,{now});if(record)records.push(record)}
  catch{failed++}
 }
 if(failed===links.length)throw Error('Advert pages could not be read ('+failed+' of '+links.length+')');
 return Object.assign(records,{recordsRead:links.length,note:links.length+' adverts opened; '+records.length+' still open'+(failed?'; '+failed+' could not be read':'')+'.'});
}
