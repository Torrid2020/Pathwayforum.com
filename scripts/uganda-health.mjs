// Opens a GitHub issue when an employer that used to supply jobs stops working.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const DAY=86400000;
const FAILING_DAYS=2,QUIET_DAYS=30,FORGET_DAYS=120;
const label='uganda-source-health';
const title='Uganda job sources need attention';
const marker='<!-- pathway-uganda-source-health';

export function updateHealth(sources,state,now=new Date()){
 const next={},problems=[],today=now.toISOString().slice(0,10);
 for(const source of sources){
  // Sources listed only for browsing are not read, so they cannot stop working.
  if(source.method==='directory')continue;
  const old=state[source.id]||{},entry={};
  const lastSupplied=source.publishedCount>0?today:old.lastSupplied;
  // Only employers that have supplied jobs recently are watched.
  if(!lastSupplied||now-Date.parse(lastSupplied)>FORGET_DAYS*DAY)continue;
  entry.lastSupplied=lastSupplied;
  if(source.status!=='connected'&&!(source.publishedCount>0))entry.failingSince=old.failingSince||now.toISOString();
  next[source.id]=entry;
  const failing=entry.failingSince&&now-Date.parse(entry.failingSince)>=FAILING_DAYS*DAY;
  const quiet=now-Date.parse(lastSupplied)>=QUIET_DAYS*DAY;
  if(failing||quiet)problems.push({id:source.id,name:source.employer||source.name,url:source.url,lastSupplied,
   reason:failing?'Could not be read since '+entry.failingSince.slice(0,10)+': '+String(source.message||source.status).replace(/[\r\n<>]+/g,' ').slice(0,160)
    :'No jobs for over '+QUIET_DAYS+' days, though it used to have some'});
 }
 return {state:next,problems:problems.sort((a,b)=>a.name.localeCompare(b.name))};
}

export function healthReport(problems){
 return marker+' '+problems.map(p=>p.id).join(',')+' -->\n'
  +'These employers supplied jobs before and are not supplying them now. Their careers page may have changed.\n\n'
  +problems.map(p=>'- **'+p.name+'** (last had jobs on '+p.lastSupplied+')\n  - '+p.reason+'\n  - Careers page: <'+p.url+'>').join('\n')
  +'\n\nYou can paste this message to Claude and ask for the sources to be checked. It closes by itself when they work again.\n';
}

const listed=body=>new Set((body?.match(/pathway-uganda-source-health ([^ ]*) -->/)?.[1]||'').split(',').filter(Boolean));

// One issue is kept up to date. A comment, which sends an email, is added only for a newly broken source.
export function reconcileHealth(problems,gh,owner){
 gh(['label','create',label,'--color','D93F0B','--description','Uganda employer sources that stopped working','--force']);
 const issue=JSON.parse(gh(['issue','list','--label',label,'--state','open','--limit','20','--json','number,title,body'])).find(i=>i.title===title);
 if(!problems.length){
  if(issue)gh(['issue','close',String(issue.number),'--comment','All watched sources are working again.']);
  return 'healthy';
 }
 const body=healthReport(problems);
 if(!issue){gh(['issue','create','--title',title,'--label',label,...(owner?['--assignee',owner]:[])],body);return 'created'}
 const before=listed(issue.body),fresh=problems.filter(p=>!before.has(p.id));
 if(issue.body.trim()===body.trim())return 'unchanged';
 gh(['issue','edit',String(issue.number)],body);
 if(fresh.length)gh(['issue','comment',String(issue.number)],'Newly affected: '+fresh.map(p=>p.name).join(', '));
 return fresh.length?'updated and commented':'updated';
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=(file,fallback)=>{try{return JSON.parse(fs.readFileSync(new URL('../data/'+file,import.meta.url),'utf8'))}catch(error){if(fallback!==undefined&&error.code==='ENOENT')return fallback;throw error}};
 const directory=read('uganda-job-sources.json');
 const {state,problems}=updateHealth([...directory.sources,...(directory.aggregators||[])],read('uganda-source-health.json',{}));
 fs.writeFileSync(new URL('../data/uganda-source-health.json',import.meta.url),JSON.stringify(state,null,1)+'\n');
 console.log('Sources needing attention: '+(problems.map(p=>p.name).join(', ')||'none'));
 if(process.env.GH_TOKEN){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uganda-health-'));
  try{
   const gh=(args,body)=>{
    if(body!==undefined){const file=path.join(temp,'report.md');fs.writeFileSync(file,body);args=[...args,'--body-file',file]}
    return execFileSync('gh',args,{encoding:'utf8'});
   };
   console.log('Source health alert: '+reconcileHealth(problems,gh,process.env.GITHUB_REPOSITORY_OWNER));
  }finally{fs.rmSync(temp,{recursive:true})}
 }
}
