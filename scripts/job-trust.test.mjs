import test from 'node:test';
import assert from 'node:assert/strict';
import {trustMarkup,checkedDate} from '../assets/job-trust.mjs';
test('trust line includes dated source, capped deadline, fee statement and safe report link',()=>{
 const job={source:'Example',title:'Officer & Analyst',lastCheckedAt:'2026-10-30T12:00:00Z',deadline:'2099-01-01'};
 const html=trustMarkup(job);for(const text of ['Source: Example','Last checked 30 Oct 2026','Check the official deadline','Pathway Forum never charges fees. Never pay to apply.','Report this job'])assert(html.includes(text));
 assert(html.includes('report-job.html?t=Officer+%26+Analyst'));assert(!html.includes('2099'));
 assert.equal(checkedDate('invalid'),'Not recorded');
 assert(trustMarkup({...job,source:'<script>'}).includes('&lt;script&gt;'));
});

test('report link opens the report page prefilled and is escaped', () => {
 const html=trustMarkup({title:'A & B "x"',employer:'Acme <b>',pagePath:'jobs/uganda/a-b/'},'../../../');
 assert(html.includes('href="../../../report-job.html?t=A+%26+B+%22x%22&amp;e=Acme+%3Cb%3E&amp;p=jobs%2Fuganda%2Fa-b%2F"'),html);
 assert(!html.includes('<b>'));
 assert(trustMarkup({title:'X'}).includes('href="report-job.html?t=X&amp;e=&amp;p="'));
});
