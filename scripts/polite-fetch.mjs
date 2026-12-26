// fetch() with two courtesies for job systems that limit how fast they are read.
// 1. Workday answers HTTP 429 when several requests arrive together. Its hosts are
//    read one request at a time, a short gap apart, and a 429 is retried after the
//    wait Workday asks for (Retry-After) or a growing pause, a few times at most.
// 2. A network failure ("fetch failed") keeps its underlying cause, such as a
//    timeout or a certificate problem, so the source-health issue says why.
const GATED=/(?:^|\.)myworkday(?:jobs|site)\.com$/i;
// The run has a 10-minute limit, so each gate may spend at most 90 s waiting on 429s.
const GAP=1500,RETRIES=3,MAX_WAIT=30000,WAIT_BUDGET=90000;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const gates=new Map();

export const gateFor=host=>GATED.test(host)?host.toLowerCase().split('.').slice(-2).join('.'):null;

export function retryDelay(response,attempt){
 const header=Number(response.headers?.get?.('retry-after'));
 return Math.min(MAX_WAIT,Number.isFinite(header)&&header>0?header*1000:5000*(attempt+1));
}

export function describeFailure(error){
 if(!(error instanceof TypeError)||!error.cause)return error;
 const cause=error.cause,code=cause.code||cause.name||'';
 const text=/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ERR_TLS/i.test(code)?'security certificate problem'
  :/TIMEOUT|ETIMEDOUT/i.test(code)?'no answer in time'
  :/ENOTFOUND|EAI_AGAIN/i.test(code)?'web address not found'
  :/ECONNREFUSED/i.test(code)?'connection refused'
  :/ECONNRESET|UND_ERR_SOCKET/i.test(code)?'connection dropped':'';
 return Object.assign(new Error(error.message+(code?' ('+[text,code].filter(Boolean).join(', ')+')':'')),{cause});
}

export function politeFetchWith(fetcher,{gap=GAP,retries=RETRIES,wait=sleep,budget=WAIT_BUDGET}={}){
 const waited=new Map();
 return async(url,options={})=>{
  const gate=gateFor(new URL(url).hostname);
  const once=async(opts=options)=>{try{return await fetcher(url,opts)}catch(error){throw describeFailure(error)}};
  if(!gate)return once();
  const previous=gates.get(gate)||Promise.resolve();
  let release;const turn=new Promise(resolve=>{release=resolve});
  gates.set(gate,previous.then(()=>turn));
  await previous;
  try{
   for(let attempt=0;;attempt++){
    // The caller's timeout started when it asked, so a request that waited its turn gets its own.
    const response=await once({...options,signal:AbortSignal.timeout(30000)});
    const delay=retryDelay(response,attempt),spent=waited.get(gate)||0;
    if(response.status!==429||attempt>=retries||spent+delay>budget)return response;
    waited.set(gate,spent+delay);
    await wait(delay);
   }
  }finally{setTimeout(release,gap)}
 };
}

export const politeFetch=politeFetchWith((url,options)=>fetch(url,options));
