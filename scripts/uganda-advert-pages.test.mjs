import test from 'node:test';
import assert from 'node:assert/strict';
import {advertLinks,parseAdvert,fetchAdvertPages,firstDate} from './uganda-advert-pages.mjs';
import {stampFirstSeen} from './uganda-first-seen.mjs';
const now=Date.parse('2026-12-17T00:00:00Z');
const page=body=>'<html><h1>Finance Officer</h1><body>'+body+'</body></html>';
const link={url:'https://example.org/jobs/finance-officer/',label:'View Details'};
test('reads the date styles Ugandan adverts use',()=>{
  for(const [text,date]of [['21 st December, 2026 at 5:00 p.m.','2026-12-21'],['12th February 2027','2027-02-12'],['Tuesday 22 nd December, 2026','2026-12-22'],['Fri, 08/21/2026 - 00:00','2026-08-21'],['June 1, 2026','2026-06-01'],['2027-02-12 17:00:00','2027-02-12']])assert.equal(firstDate(text),date,text);
  assert.equal(firstDate('see the attached advert'),null);
});
test('keeps open adverts and drops closed, undated and non-job ones',()=>{
  const open=parseAdvert(page('Closing date for receipt of the applications 21 st December, 2026. Duty Station: Kampala'),link,{now});
  assert.equal(open.title,'Finance Officer');assert.equal(open.location,'Kampala, Uganda');assert.equal(open.deadline,'2026-12-21T20:59:59.000Z');
  assert.equal(parseAdvert(page('Deadline: 1st June 2026'),link,{now}),null);
  assert.equal(parseAdvert(page('Read the attached advert.'),link,{now}),null);
  assert(parseAdvert(page('Read the attached advert.'),{url:'https://example.org/2026/11/23/finance-officer/',label:'Finance Officer'},{now}));
  assert.equal(parseAdvert(page('Deadline: 30 January 2027'),{url:link.url,label:'Erasmus Mobility Scholarships'},{now}),null);
});
test('opens each advert on the same site once and survives one bad page',async()=>{
  const list='<a href="/jobs/a/">Officer A</a><a href="/jobs/a/">View Details</a><a href="/jobs/b/">Officer B</a><a href="https://other.org/jobs/c/">C</a><a href="/about/">About</a>';
  assert.deepEqual(advertLinks(list,'https://example.org/careers/','^/jobs/[^/]+').map(l=>l.label),['Officer A','Officer B']);
  const asked=[];const request=async url=>{asked.push(url);if(url.endsWith('/b/'))throw Error('timeout');return {text:async()=>url.endsWith('careers/')?list:page('Deadline: 30 January 2027')}};
  const records=await fetchAdvertPages({url:'https://example.org/careers/',adapter:'^/jobs/[^/]+'},{request,now,pause:0});
  assert.equal(records.length,1);assert.equal(asked.length,3);assert.match(records.note,/1 could not be read/);
});
test('a job keeps its first-seen date while a source is missing for a day',()=>{
  const job={employer:'Example',title:'Officer'};
  const one=stampFirstSeen([job],{},new Date('2026-12-01T00:00:00Z'));
  const gap=stampFirstSeen([],one.registry,new Date('2026-12-02T00:00:00Z'));
  const back=stampFirstSeen([job],gap.registry,new Date('2026-12-03T00:00:00Z'));
  assert.equal(back.jobs[0].firstSeenAt,'2026-12-01T00:00:00.000Z');
});
