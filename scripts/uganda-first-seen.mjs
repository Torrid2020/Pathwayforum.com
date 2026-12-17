// Remembers when each job first appeared on this site, so new jobs can be listed first.
// Keyed by employer and title: ids change between feeds, and a source that fails for a
// day must not make its old jobs look new when it returns.
const KEEP_DAYS=120;
export const seenKey=job=>(job.employer+'|'+job.title).toLowerCase().replace(/[^a-z0-9|]/g,'');

export function stampFirstSeen(jobs,registry,now=new Date()){
 const next=Object.fromEntries(Object.entries(registry).filter(([,v])=>Date.parse(v.last)>now.getTime()-KEEP_DAYS*86400000));
 const today=now.toISOString().slice(0,10);
 const stamped=jobs.map(job=>{
  const key=seenKey(job),first=next[key]?.first||now.toISOString();
  next[key]={first,last:today};
  return {...job,firstSeenAt:first};
 });
 return {jobs:stamped,registry:next};
}
