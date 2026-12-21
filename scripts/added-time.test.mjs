import test from 'node:test';
import assert from 'node:assert/strict';
import {addedTime} from '../assets/job-trust.mjs';
import {renderJobPage} from './job-page-template.mjs';

test('addedTime shows date and time in Kampala time', () => {
  assert.match(addedTime('2026-12-20T12:20:24.777Z'), /^20 Dec 2026, 3:20 pm \(Kampala time\)$/i);
  assert.equal(addedTime(null), '');
  assert.equal(addedTime('not a date'), '');
});

test('job page shows when the job was added', async () => {
  const job = {id:'t:1',title:'Officer',employer:'Test Co',source:'Test',sourceUrl:'https://example.com/j',applicationUrl:'https://example.com/a',location:'Kampala',district:'Kampala',category:'Finance',level:'Entry level',employmentType:'Full-time',summary:'A role.',firstSeenAt:'2026-12-20T12:20:24.777Z',verification:{label:'Official',status:'official-source',flags:[]},indicators:[],pagePath:'jobs/uganda/officer-test-co/'};
  const html = await renderJobPage({board:'uganda',job,jobs:[job],index:0,root:new URL('../',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),now:Date.parse('2026-12-21T00:00:00Z')});
  assert.match(html, /Added to Pathway Forum<\/dt><dd>20 Dec 2026, 3:20 pm \(Kampala time\)/i);
});
