import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {isIndexableJob,jobPostingData,jobPostingScript,locality,readDescription} from './job-structured-data.mjs';
import {renderJobPage} from './job-page-template.mjs';

const NOW=Date.parse('2026-12-09T08:00:00Z');
const job={id:'educate:1',title:'Finance Officer',employer:'Educate!',sourceType:'official-employer',location:'Kampala, Uganda',district:'Kampala',employmentType:'Full-time',publishedAt:'2026-12-01T09:00:00Z',deadline:'2026-12-20T20:59:59Z',summary:'Short summary.',applicationUrl:'https://example.org/apply',sourceUrl:'https://example.org/job',lastCheckedAt:'2026-12-08T00:00:00Z',level:'Mid level',pagePath:'jobs/uganda/finance-officer-educate/',descriptionPath:'data/jobs/uganda/'+'a'.repeat(32)+'.json'};

test('only open official Uganda jobs with a full description and post date are indexable',()=>{
  const base={board:'uganda',job,descriptionHtml:'<p>Full</p>',closed:false};
  assert.equal(isIndexableJob(base),true);
  assert.equal(isIndexableJob({...base,board:'remote'}),false);
  assert.equal(isIndexableJob({...base,closed:true}),false);
  assert.equal(isIndexableJob({...base,descriptionHtml:null}),false);
  assert.equal(isIndexableJob({...base,job:{...job,sourceType:'humanitarian-rss'}}),false);
  assert.equal(isIndexableJob({...base,job:{...job,publishedAt:undefined}}),false);
});

test('town is named only for a single clean place',()=>{
  assert.equal(locality(job),'Kampala');
  assert.equal(locality({district:'Kampala - Uganda',location:'Kampala - Uganda'}),'Kampala');
  assert.equal(locality({district:'Uganda',location:'Uganda'}),null);
  assert.equal(locality({district:'Kenya',location:'Kenya, Uganda, Rwanda'}),null);
  assert.equal(locality({district:'Minna',location:'Minna, Nigeria or Jinja, Uganda'}),null);
});

test('JobPosting has Google required fields and maps employment type and deadline',()=>{
  const d=jobPostingData(job,'<p>Full</p>');
  for(const k of ['title','description','datePosted','hiringOrganization','jobLocation'])assert.ok(d[k],k);
  assert.equal(d['@type'],'JobPosting');
  assert.equal(d.jobLocation.address.addressCountry,'UG');
  assert.equal(d.employmentType,'FULL_TIME');
  assert.equal(d.validThrough,'2026-12-20T20:59:59.000Z');
  assert.equal(jobPostingData({...job,employmentType:'See official listing',deadline:null},'x').employmentType,undefined);
});

test('description HTML cannot break out of the JSON-LD script',()=>{
  const html=jobPostingScript(job,'</script><script>alert(1)</script>');
  assert.equal(html.match(/<\/script>/g).length,1);
});

test('rendered page is indexable with markup and inline description only when eligible',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'pf-ld-'));
  try{
    await fs.mkdir(path.join(root,'data/jobs/uganda'),{recursive:true});
    await fs.writeFile(path.join(root,job.descriptionPath),JSON.stringify({id:job.id,html:'<p>Full advert text</p>'}));
    assert.equal(await readDescription(job,root),'<p>Full advert text</p>');
    const open=await renderJobPage({board:'uganda',job,jobs:[job],index:0,root,now:NOW});
    assert.ok(open.includes('<meta name="robots" content="index, follow">'));
    assert.ok(open.includes('application/ld+json'));
    assert.ok(open.includes('data-rendered>')&&open.includes('<div class="job-description-content"><p>Full advert text</p></div>'));
    const closed=await renderJobPage({board:'uganda',job,jobs:[job],index:0,root,now:NOW,closedAt:'2026-12-01T00:00:00Z'});
    assert.ok(closed.includes('content="noindex, follow"')&&!closed.includes('application/ld+json'));
    const rss=await renderJobPage({board:'uganda',job:{...job,sourceType:'humanitarian-rss'},jobs:[job],index:0,root,now:NOW});
    assert.ok(rss.includes('content="noindex, follow"')&&!rss.includes('application/ld+json'));
  }finally{await fs.rm(root,{recursive:true})}
});
