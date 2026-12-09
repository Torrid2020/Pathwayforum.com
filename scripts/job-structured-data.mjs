// Google job details (schema.org JobPosting) for Uganda job pages.
// Only open adverts from an official employer source (or an employer-reviewed
// submission) that have their full description on the page qualify. Everything
// else (ReliefWeb copies, remote aggregator jobs, closed adverts, pages that only
// link to the original) stays noindex with no markup, as Google requires.
import fs from 'node:fs/promises';
import path from 'node:path';

const INDEXABLE_SOURCES=new Set(['official-employer','employer-reviewed']);
const COUNTRIES=new Set(['uganda','kenya','rwanda','tanzania','malawi','zambia','burundi','nigeria','ghana','ethiopia','cameroon','drc','south sudan','democratic republic of the congo','democratic republic of congo']);
const EMPLOYMENT={'full-time':'FULL_TIME','part-time':'PART_TIME','contract':'CONTRACTOR','contractor':'CONTRACTOR','temporary':'TEMPORARY','internship':'INTERN','intern':'INTERN','volunteer':'VOLUNTEER'};
const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));

// Reads the job's stored, sanitised description (written by job-description-store.mjs).
export async function readDescription(job,root){
  if(!/^data\/jobs\/uganda\/[a-f0-9]{32}\.json$/.test(job.descriptionPath||''))return null;
  try{
    const data=JSON.parse(await fs.readFile(path.join(root,job.descriptionPath),'utf8'));
    return data.id===job.id&&typeof data.html==='string'&&data.html.replace(/<[^>]*>/g,'').trim()?data.html:null;
  }catch{return null}
}

export function isIndexableJob({board,job,descriptionHtml,closed}){
  return board==='uganda'&&!closed&&INDEXABLE_SOURCES.has(job.sourceType)&&Boolean(descriptionHtml)&&validDate(job.publishedAt);
}

// A town is named only when it is a single, clean place name; multi-country or messy
// locations fall back to the country alone.
export function locality(job){
  const location=String(job.location||'');
  if(/\bor\b/i.test(location))return null;
  const place=String(job.district||'').replace(/\s*[-,]\s*Uganda.*$/i,'').trim();
  if(!/^[A-Za-z][A-Za-z' ]{1,40}$/.test(place)||COUNTRIES.has(place.toLowerCase()))return null;
  return place;
}

export function jobPostingData(job,descriptionHtml){
  const employer=job.employer||job.company;
  const city=locality(job);
  const data={
    '@context':'https://schema.org/',
    '@type':'JobPosting',
    title:job.title,
    description:descriptionHtml,
    datePosted:new Date(job.publishedAt).toISOString(),
    hiringOrganization:{'@type':'Organization',name:employer},
    jobLocation:{'@type':'Place',address:{'@type':'PostalAddress',...(city?{addressLocality:city}:{}),addressCountry:'UG'}},
    identifier:{'@type':'PropertyValue',name:employer,value:String(job.id)},
    directApply:false
  };
  if(validDate(job.deadline))data.validThrough=new Date(job.deadline).toISOString();
  const type=EMPLOYMENT[String(job.employmentType||'').toLowerCase()];
  if(type)data.employmentType=type;
  return data;
}

// JSON-LD script tag; "<" is escaped so description HTML cannot close the script early.
export function jobPostingScript(job,descriptionHtml){
  return '<script type="application/ld+json">'+JSON.stringify(jobPostingData(job,descriptionHtml)).replace(/</g,'\\u003c')+'</script>';
}
