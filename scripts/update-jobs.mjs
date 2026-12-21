import {normalizeJobMetadata} from './job-normalizer.mjs';
import {generateJobPages} from './job-pages.mjs';
import {loadRemovals,isRemoved} from './job-removals.mjs';
import {storeDescriptions} from './job-description-store.mjs';
import {pathToFileURL} from 'node:url';
import fs from "node:fs/promises";
import * as he from 'he';
import {REGIONS,regionOf,countryCode,countryName,acceptsCountry} from '../assets/remote-countries.mjs';
const OUTPUT = new URL("../data/remote-jobs.json", import.meta.url);
const SUMMARY = new URL("../data/remote-summary.json", import.meta.url);
const MANIFEST = new URL("../data/job-pages-remote.json", import.meta.url);
// Jobs with their own page and full description on this site; the rest open on the list page.
const PAGED = 150, MAX_JOBS = 4000, RETAIN_HOURS = 72;
const now = new Date();
const ALL_REGIONS = Object.keys(REGIONS);
const senior = /\b(senior|sr\.?|lead|principal|staff|manager|director|head|chief|vp|vice president)\b/i;
const positive = /\b(intern(ship)?|student|graduate|entry[- ]level|junior|jr\.?|trainee|apprentice|assistant|no experience|0[-– ]?2 years|part[- ]time)\b/i;
const dangerous = /\b(pay(?:ment)? to apply|application fee|training fee|crypto(?:currency)?|bitcoin|usdt|gift card|deposit a check|cheque processing|reship(?:ping)?|package forwarding|optimization tasks?|telegram only|whatsapp only)\b/i;
const irrelevant = /\b(fighter pilot|physician|surgeon|registered nurse|truck driver|warehouse operative)\b/i;
function text(html=""){return he.decode(String(html).replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()}
function slug(s){return String(s||"job").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80)}
function scoreJob(title, body, type, level){
  const signal=[title,type,level].join(" ");
  const hay=[signal,body].join(" ");
  let score=35, reasons=[];
  if(positive.test(signal)){score+=30;reasons.push("Student or entry-level language")}
  if(/\bintern(ship)?\b/i.test(hay)){score+=18;reasons.push("Internship")}
  if(/\bpart[- ]time\b/i.test(hay)){score+=12;reasons.push("Part-time")}
  if(/\b(training provided|trainee|apprentice)\b/i.test(hay)){score+=10;reasons.push("Training opportunity")}
  if(senior.test(title+" "+level)){score-=65}
  const years=[...hay.matchAll(/(\d+)\s*\+?\s*(?:-|to)?\s*(\d+)?\s*years?/gi)].map(m=>Number(m[2]||m[1]));
  const maxYears=years.length?Math.max(...years):null;
  if(maxYears!==null&&maxYears<=2){score+=8;reasons.push(maxYears+(maxYears===1?" year":" years")+" or less")}
  if(maxYears!==null&&maxYears>2)score-=35;
  const evidence=positive.test(signal)||(maxYears!==null&&maxYears<=2);
  return {score:Math.max(0,Math.min(100,score)),reasons:[...new Set(reasons)].slice(0,4),maxYears,evidence};
}
async function get(url){
  const response=await fetch(url,{headers:{Accept:"application/json","User-Agent":"PathwayForum Jobs/1.0 (+https://pathwayforum.com/)"},signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw new Error(response.status+" "+url);
  return response.json();
}
function summaryOf(value){const clean=text(value);return clean.length>200?clean.slice(0,199).trimEnd()+"…":clean}
// Who may apply, from a list of country and region names. Returns the regions on this board it touches.
export function eligibilityFrom(names){
  const list=names.map(x=>String(x).trim()).filter(Boolean);
  const countries=new Set(),open=new Set();
  let worldwide=!list.length,unsure=false;
  for(const name of list){
    const key=name.toLowerCase();
    if(/^(anywhere|worldwide|global)$/.test(key))worldwide=true;
    else if(key==="latam"||key==="latin america"||key==="south america")open.add("southAmerica");
    else if(key==="apac"||key==="asia")open.add("asia");
    else if(key==="africa")open.add("africa");
    else if(key==="middle east")open.add("middleEast");
    else if(key==="mena"){open.add("africa");open.add("middleEast")}
    else if(key==="emea"){open.add("africa");open.add("middleEast");unsure=true}
    else{const code=/^[a-z]{2}$/i.test(name)?name.toUpperCase():countryCode(name);if(code)countries.add(code)}
  }
  const regions=worldwide?ALL_REGIONS:[...new Set([...open,...[...countries].map(regionOf).filter(Boolean)])];
  const codes=[...countries];
  const label=worldwide?"Worldwide":codes.length>3&&!open.size?codes.length+" countries":list.map(x=>/^[A-Z]{2}$/.test(x)?countryName(x):x).join(", ");
  return {label,worldwide,countries:codes.join(" "),openRegions:[...open],regions,confidence:unsure?"review":"verified"};
}
function normalizeJobicy(j){
  const body=text(j.jobDescription||j.jobExcerpt), title=he.decode(j.jobTitle||"Untitled role");
  const geo=String(j.jobGeo||"").split(",").map(x=>x.trim()).filter(Boolean);
  const eligibility=geo.length?eligibilityFrom(geo):{label:"Check listing",worldwide:false,countries:"",openRegions:[],regions:[],confidence:"review"};
  const fit=scoreJob(title,body,(j.jobType||[]).join(" "),j.jobLevel);
  return {id:"jobicy:"+j.id,source:"Jobicy",sourceId:String(j.id),title,company:he.decode(j.companyName||"Employer"),logo:j.companyLogo||null,summary:summaryOf(j.jobExcerpt||body),_description:j.jobDescription||null,employmentType:(j.jobType||[]).join(", ")||"Not stated",level:j.jobLevel||"Not stated",salary:j.annualSalaryMin?{min:j.annualSalaryMin,max:j.annualSalaryMax||null,currency:j.salaryCurrency||"USD",period:"year"}:null,eligibility,publishedAt:j.pubDate||j.jobPublished||null,expiresAt:j.jobExpires||null,applicationUrl:j.url,sourceUrl:j.url,studentFit:fit,safety:safetyOf(title,j.companyName,body,eligibility),lastSeenAt:now.toISOString()};
}
export function normalizeHimalayas(j){
  if(typeof j.applicationLink!=="string"||!/^https:\/\//i.test(j.applicationLink))return null;
  const body=text(j.description||j.excerpt), title=he.decode(j.title||"Untitled role");
  const eligibility=eligibilityFrom(j.locationRestrictions||[]);
  const fit=scoreJob(title,body,j.employmentType,(j.seniority||[]).join(" "));
  const identity=j.guid||j.jobSlug||j.slug||slug(title);
  const date=value=>value?(typeof value==="number"?new Date(value*1000).toISOString():value):null;
  return {id:"himalayas:"+(j.companySlug||slug(j.companyName))+":"+identity,source:"Himalayas",sourceId:String(identity),title,company:he.decode(j.companyName||"Employer"),logo:j.companyLogo||null,summary:summaryOf(j.excerpt||body),_description:j.description||null,employmentType:j.employmentType||"Not stated",level:(j.seniority||[]).join(", ")||"Not stated",salary:j.minSalary?{min:j.minSalary,max:j.maxSalary||null,currency:j.currency||"USD",period:j.salaryPeriod||"year"}:null,eligibility,publishedAt:date(j.pubDate),expiresAt:date(j.expiryDate),applicationUrl:j.applicationLink,sourceUrl:j.guid||j.applicationLink,studentFit:fit,safety:safetyOf(title,j.companyName,body,eligibility),lastSeenAt:now.toISOString()};
}
// Adult and gambling work is not listed on a student board.
const ADULT=/\b(?:onlyfans|fansly|nsfw|porn\w*|escorts?|sexting|adult (?:content|entertainment|industry|creators?)|creator subscription|fan[- ]chat\w*|chatters?)\b/i;
const GAMBLING=/\b(?:casinos?|i-?gaming|sportsbook|sports? betting|gambling|poker)\b/i;
function safetyOf(title,company,body,eligibility){
  const heading=title+" "+(company||""),flags=[];
  if(dangerous.test(title+" "+body))flags.push("Suspicious payment or recruitment language");
  if(ADULT.test(heading+" "+body.slice(0,600))||GAMBLING.test(heading))flags.push("Adult or gambling work");
  if(!eligibility.regions.length)flags.push("Location outside target regions");
  return {status:flags.length?"review":"passed",flags};
}
// Internships and roles a beginner can realistically apply for.
export function isBeginner(job){
  const fit=job.studentFit;
  if(senior.test(job.title)||/\b(?:senior|manager|director|executive)\b/i.test(job.level))return false;
  if(fit.maxYears!==null&&fit.maxYears>2)return false;
  return /\b(?:entry|intern|junior)/i.test(job.level+" "+job.employmentType)||(fit.evidence&&fit.score>=45&&!/\bmid/i.test(job.level));
}
const POOLING=/\b(?:pooling|talent (?:pool|pipeline|community|network)|future (?:opportunit(?:y|ies)|openings?|vacanc(?:y|ies))|expressions? of interest|general application)\b/i;
export const PER_COMPANY=15;
// Expects jobs already sorted best first.
export function trimRemoteJobs(jobs){
  const seen=new Map();
  return jobs.filter(job=>{
    if(POOLING.test(job.title))return false;
    const company=String(job.company).toLowerCase().replace(/\W/g,"");
    seen.set(company,(seen.get(company)||0)+1);
    return seen.get(company)<=PER_COMPANY;
  });
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Jobicy asks for requests one at a time, with a wait after a "too many requests" reply.
async function inTurn(urls){
  const results=[];
  for(const url of urls){
    let result;
    for(let attempt=0;attempt<2;attempt++){
      try{result={status:"fulfilled",value:await get(url)};break}
      catch(error){result={status:"rejected",reason:error};if(!String(error).includes("429")||attempt)break;await pause(20000)}
    }
    results.push(result);
    await pause(2000);
  }
  return results;
}
// Himalayas returns 20 jobs a page. Read in turn with a pause, and stop for the day if told to slow down.
async function himalayas(queries,status,collected){
  let stopped=null;
  for(const [name,query,maxPages] of queries){
    if(stopped){status["Himalayas "+name]=stopped;continue}
    let page=1,read=0;
    try{
      for(;page<=maxPages;page++){
        const data=await get("https://himalayas.app/jobs/api/search?"+query+"&sort=recent&page="+page);
        const jobs=data.jobs||[];
        collected.push(...jobs.map(normalizeHimalayas).filter(Boolean));
        read+=jobs.length;
        if(!jobs.length||page*20>=data.totalCount)break;
        await pause(1200);
      }
      status["Himalayas "+name]="ok";
    }catch(error){
      status["Himalayas "+name]=String(error.message||error)+" after "+read+" jobs";
      if(String(error).includes("429"))stopped="not read: asked to slow down";
    }
    await pause(1200);
  }
}
async function main(){
  const sourceStatus={}, collected=[];
  const jobicyGeos=["anywhere","apac","latam","emea"];
  const jobicyRequests=jobicyGeos.flatMap(geo=>[{geo,tag:null},...["intern","junior","graduate"].map(tag=>({geo,tag}))]);
  const jobicy=await inTurn(jobicyRequests.map(({geo,tag})=>"https://jobicy.com/api/v2/remote-jobs?count=100&geo="+geo+(tag?"&tag="+encodeURIComponent(tag):"")));
  jobicy.forEach((result,i)=>{const request=jobicyRequests[i],name="Jobicy "+request.geo+(request.tag?" "+request.tag:"");sourceStatus[name]=result.status==="fulfilled"?"ok":String(result.reason);if(result.status==="fulfilled")collected.push(...(result.value.jobs||[]).map(normalizeJobicy))});
  await himalayas([["worldwide","worldwide=true",80],["UG","country=UG",150],...["KE","NG","GH","ZA","TZ","RW","ET","ZM","IN","PH","PK","BD","AE","SA","JO","BR","AR","CO"].map(c=>[c,"country="+c,5])],sourceStatus,collected);
  let previous=null;
  try{previous=JSON.parse(await fs.readFile(OUTPUT,"utf8"))}catch{}
  // If a service could not be read in full, keep what it listed recently and has not expired.
  const partial=new Set(Object.entries(sourceStatus).filter(([,state])=>state!=="ok").map(([name])=>name.split(" ")[0]));
  const fresh=new Set(collected.map(job=>job.id));
  for(const old of previous?.jobs||[])if(partial.has(old.source)&&!fresh.has(old.id)&&old.eligibility?.worldwide!==undefined&&now-Date.parse(old.lastSeenAt)<RETAIN_HOURS*3600000)collected.push(old);
  const unique=new Map();
  for(const raw of collected){
    const job=normalizeJobMetadata(raw);
    const key=(job.company+"|"+job.title).toLowerCase().replace(/\W/g,"");
    const old=unique.get(key);
    if(!old||job.studentFit.score>old.studentFit.score)unique.set(key,job);
  }
  let jobs=[...unique.values()]
    .filter(j=>j.safety.status!=="review"&&(!j.expiresAt||!(Date.parse(j.expiresAt)<=now)))
    .map(j=>({...j,beginner:isBeginner(j)}))
    .sort((a,b)=>b.beginner-a.beginner||b.studentFit.score-a.studentFit.score||String(b.publishedAt||"").localeCompare(String(a.publishedAt||"")));
  const removals=await loadRemovals();
  jobs=trimRemoteJobs(jobs.filter(job=>!isRemoved(job,removals))).slice(0,MAX_JOBS);
  // Remember when each job first appeared here. Jobs seen before this was recorded keep their last-seen time.
  const firstSeen=new Map((previous?.jobs||[]).map(old=>[old.id,old.firstSeenAt||old.lastSeenAt]));
  jobs=jobs.map(job=>({...job,firstSeenAt:firstSeen.get(job.id)||job.firstSeenAt||new Date(now).toISOString()}));
  if(!jobs.length&&!Object.values(sourceStatus).some(status=>status==="ok"))throw new Error("All sources failed; existing feed left untouched.");
  if(!process.argv.includes("--dry-run"))jobs=await pagesFor(jobs);
  const count=test=>jobs.filter(test).length;
  const payload={generatedAt:now.toISOString(),targetRegions:["Africa","South America","Asia","Middle East"],jobCount:jobs.length,sources:sourceStatus,methodology:"Automated source, location, level and safety screening. Applicants must confirm all details on the official listing.",jobs};
  console.log(JSON.stringify({jobs:jobs.length,beginner:count(j=>j.beginner),uganda:count(j=>acceptsCountry(j,"UG")),kenya:count(j=>acceptsCountry(j,"KE")),india:count(j=>acceptsCountry(j,"IN")),brazil:count(j=>acceptsCountry(j,"BR")),sources:Object.entries(sourceStatus).filter(([,v])=>v!=="ok")}));
  if(process.argv.includes("--dry-run"))return;
  const stable=list=>JSON.stringify((list||[]).map(({lastSeenAt,...job})=>job));
  if(previous&&stable(previous.jobs)===stable(payload.jobs)){
    console.log("No job content changes; existing public feed retained.");
    if(process.env.GITHUB_OUTPUT)await fs.appendFile(process.env.GITHUB_OUTPUT,"job_count="+jobs.length+"\n");
    return;
  }
  // One job to a line keeps the file small and its history compact.
  const {jobs:list,...head}=payload;
  await fs.writeFile(OUTPUT,JSON.stringify(head).slice(0,-1)+',"jobs":[\n'+list.map(job=>JSON.stringify(job)).join(",\n")+"\n]}\n");
  const examples=list.filter(job=>job.beginner).slice(0,2).map(({title})=>({title}));
  await fs.writeFile(SUMMARY,JSON.stringify({generatedAt:payload.generatedAt,jobCount:list.length,jobs:examples})+"\n");
  console.log("Saved "+jobs.length+" jobs to data/remote-jobs.json");
  if(process.env.GITHUB_OUTPUT)await fs.appendFile(process.env.GITHUB_OUTPUT,"job_count="+jobs.length+"\n");
}
// Pages stay with a job for as long as it is listed, so shared links keep working.
async function pagesFor(jobs){
  let entries=[];
  try{entries=JSON.parse(await fs.readFile(MANIFEST,"utf8")).entries}catch(error){if(error.code!=="ENOENT")throw error}
  const had=new Set(entries.filter(entry=>!entry.closedAt).map(entry=>entry.id));
  const chosen=jobs.filter(job=>had.has(job.id));
  for(const job of jobs)if(chosen.length<PAGED&&job.beginner&&!had.has(job.id))chosen.push(job);
  const paged=new Map((await generateJobPages("remote",chosen)).map(job=>[job.id,job]));
  return jobs.map(job=>{const {_description,descriptionPath,pagePath,...rest}=job;const page=paged.get(job.id);if(!page)return rest;const {_description:unused,...stored}=page;return stored});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error);process.exitCode=1});
