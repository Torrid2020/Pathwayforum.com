import test from 'node:test';
import assert from 'node:assert/strict';
import {normal} from './uganda-extra-sources.mjs';
import {statedClosing,markedClosed} from './uganda-advert-pages.mjs';
const source={id:'test',name:'Test employer careers',employer:'Test employer',sector:'NGO & Humanitarian'};
// A date a few weeks ahead, written as an advert would write it.
const ahead=new Date(Date.now()+30*86400000),aheadDay=ahead.toISOString().slice(0,10);
const aheadText=ahead.getUTCDate()+' '+ahead.toLocaleString('en-GB',{month:'long',timeZone:'UTC'})+' '+ahead.getUTCFullYear();
const undated={id:'1',title:'Production Manager',location:'Nakaseke, Uganda',sourceUrl:'https://example.org/job',applicationUrl:'https://example.org/apply'};

test('reads closing dates written in the advert itself',()=>{
 assert.equal(statedClosing('<p><strong>Application deadline:</strong> 15 April 2026</p>'),'2026-04-15T20:59:59.000Z');
 assert.equal(statedClosing('Closing date: Thursday, 17 September 2026'),'2026-09-17T20:59:59.000Z');
 assert.equal(statedClosing('Candidates are encouraged to apply by October 23, 2026 no later than 5pm.'),'2026-10-23T20:59:59.000Z');
 assert.equal(statedClosing('&lt;h3&gt;Application Deadline&lt;/h3&gt;&lt;p&gt;26 September 2026.&lt;/p&gt;'),'2026-09-26T20:59:59.000Z');
});

test('ignores deadlines that are not about applications',()=>{
 assert.equal(statedClosing('Manage competing deadlines. Deliverable deadline: 15 March 2026.'),null);
 assert.equal(statedClosing('Inception report due not later than 1 February 2026.'),null);
 assert.equal(statedClosing('Read the complete requirements.'),null);
});

test('drops an undated feed advert whose own text shows it has closed',()=>{
 assert.equal(normal(source,{...undated,description:'Application deadline: 15 April 2026'}),null);
 assert.equal(normal(source,{...undated,description:'Closing date: Wednesday 2 September 2026'}),null);
 assert.equal(normal(source,{...undated,description:'Great role. This position is now closed.'}),null);
 assert.equal(markedClosed('We are no longer accepting applications.'),true);
});

test('keeps an undated advert whose written closing date is still ahead, and shows that date',()=>{
 const job=normal(source,{...undated,description:'Application Deadline '+aheadText+'. We hire on a rolling basis.'});
 assert.equal(job.deadline,aheadDay+'T20:59:59.000Z');
});

test('a deadline given by the feed wins over dates in the text',()=>{
 const job=normal(source,{...undated,deadline:aheadDay,description:'Closing date: 2 September 2026 for the previous round.'});
 assert.equal(job.deadline,new Date(aheadDay).toISOString());
});

test('adverts with no closing date anywhere are still published',()=>{
 assert.ok(normal(source,{...undated,description:'Join our team in Nakaseke.'}));
});
