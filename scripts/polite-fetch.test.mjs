import test from 'node:test';
import assert from 'node:assert/strict';
import {politeFetchWith,gateFor,retryDelay,describeFailure} from './polite-fetch.mjs';

const reply=(status,retryAfter)=>({status,ok:status<400,headers:new Map(retryAfter?[['retry-after',String(retryAfter)]]:[])});

test('Workday hosts share one gate; other hosts are not gated',()=>{
 assert.equal(gateFor('unhcr.wd3.myworkdayjobs.com'),'myworkdayjobs.com');
 assert.equal(gateFor('diageo.wd3.myworkdayjobs.com'),'myworkdayjobs.com');
 assert.equal(gateFor('wd3.myworkdaysite.com'),'myworkdaysite.com');
 assert.equal(gateFor('www.dfcugroup.com'),null);
});

test('a Workday 429 is retried after the wait it asks for',async()=>{
 const answers=[reply(429,7),reply(429),reply(200)],waits=[];
 const fetcher=politeFetchWith(async()=>answers.shift(),{gap:0,wait:async ms=>{waits.push(ms)}});
 const response=await fetcher('https://unhcr.wd3.myworkdayjobs.com/wday/cxs/unhcr/External/jobs');
 assert.equal(response.status,200);
 assert.deepEqual(waits,[7000,10000]);
});

test('retries stop after three, and the 429 is passed on',async()=>{
 let calls=0;
 const fetcher=politeFetchWith(async()=>{calls++;return reply(429)},{gap:0,wait:async()=>{}});
 assert.equal((await fetcher('https://path.wd1.myworkdayjobs.com/x')).status,429);
 assert.equal(calls,4);
});

test('Workday requests run one at a time',async()=>{
 let active=0,most=0;
 const fetcher=politeFetchWith(async()=>{active++;most=Math.max(most,active);await new Promise(r=>setTimeout(r,5));active--;return reply(200)},{gap:0});
 await Promise.all(['a','b','c'].map(t=>fetcher('https://'+t+'.wd1.myworkdayjobs.com/jobs')));
 assert.equal(most,1);
});

test('other hosts are not retried or queued',async()=>{
 let calls=0;
 const fetcher=politeFetchWith(async()=>{calls++;return reply(429)},{gap:0,wait:async()=>{throw Error('should not wait')}});
 assert.equal((await fetcher('https://drc.ngo/jobs/')).status,429);
 assert.equal(calls,1);
});

test('retry waits are capped',()=>{
 assert.equal(retryDelay(reply(429,600),0),30000);
 assert.equal(retryDelay(reply(429),0),5000);
});

test('a network failure keeps its cause in the message',async()=>{
 const failure=Object.assign(new TypeError('fetch failed'),{cause:{code:'UNABLE_TO_VERIFY_LEAF_SIGNATURE'}});
 assert.equal(describeFailure(failure).message,'fetch failed (security certificate problem, UNABLE_TO_VERIFY_LEAF_SIGNATURE)');
 const timeout=Object.assign(new TypeError('fetch failed'),{cause:{code:'UND_ERR_CONNECT_TIMEOUT'}});
 const fetcher=politeFetchWith(async()=>{throw timeout});
 await assert.rejects(fetcher('https://hsc.go.ug/jobs.php'),/fetch failed \(no answer in time, UND_ERR_CONNECT_TIMEOUT\)/);
 const plain=new Error('HTTP 403');assert.equal(describeFailure(plain),plain);
});

test('429 waiting stops once the run budget is spent',async()=>{
 let calls=0;const waits=[];
 const fetcher=politeFetchWith(async()=>{calls++;return reply(429,20)},{gap:0,budget:30000,wait:async ms=>{waits.push(ms)}});
 await fetcher('https://unhcr.wd3.myworkdayjobs.com/a');
 await fetcher('https://diageo.wd3.myworkdayjobs.com/b');
 assert.deepEqual(waits,[20000]);
 assert.equal(calls,3);
});
