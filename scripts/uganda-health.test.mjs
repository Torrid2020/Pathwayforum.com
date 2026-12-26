import test from 'node:test';
import assert from 'node:assert/strict';
import {updateHealth,reconcileHealth,healthReport} from './uganda-health.mjs';
import {isRoster,shortLocation} from './uganda-tidy.mjs';
const source=(extra)=>({id:'x',employer:'Example',url:'https://example.org/careers',status:'connected',publishedCount:0,...extra});
const at=day=>new Date('2026-12-'+day+'T00:00:00Z');
test('warns only after two days of failure, and only for past suppliers',()=>{
  let {state}=updateHealth([source({publishedCount:2})],{},at('01'));
  const fail=source({status:'unavailable',message:'HTTP 404'});
  let result=updateHealth([fail],state,at('02'));assert.equal(result.problems.length,0);
  result=updateHealth([fail],result.state,at('04'));assert.match(result.problems[0].reason,/since 2026-12-02: HTTP 404/);
  assert.equal(updateHealth([source({publishedCount:1})],result.state,at('05')).problems.length,0);
  assert.equal(updateHealth([fail],{},at('05')).problems.length,0);
});
test('warns when a past supplier has had nothing for 30 days',()=>{
  const state={x:{lastSupplied:'2026-11-01'}};
  assert.match(updateHealth([source()],state,at('05')).problems[0].reason,/No jobs for over 30 days/);
});
test('keeps one issue and comments only for a newly broken source',()=>{
  const one={id:'x',name:'Example',url:'https://example.org',lastSupplied:'2026-12-01',reason:'Broken'};
  const run=(problems,open)=>{const calls=[];const result=reconcileHealth(problems,(args)=>{calls.push(args.slice(0,2).join(' '));return args[1]==='list'?JSON.stringify(open):''},'owner');return [result,calls]};
  assert.equal(run([one],[])[0],'created');
  const open=[{number:1,title:'Uganda job sources need attention',body:healthReport([one])}];
  assert.equal(run([one],open)[0],'unchanged');
  assert.equal(run([one,{...one,id:'y',name:'Other'}],open)[0],'updated and commented');
  assert(run([],open)[1].includes('issue close'));
});
test('tidies rosters and long country lists without touching real ones',()=>{
  assert(isRoster('CGPP Consultant Roster: Outbreak Preparedness'));
  assert(!isRoster('Assistant Commissioner – Culture and Talent Management'));
  assert.equal(shortLocation('Kenya, Uganda, Tanzania, Rwanda, Malawi, Zambia, Burundi, and Nigeria'),'Uganda and other countries');
  assert.equal(shortLocation('Minna, Nigeria or Jinja, Uganda or Kinshasa, Democratic Republic of Congo'),'Jinja, Uganda, or other countries');
  assert.equal(shortLocation('Plot 7 Kira Road, Kamwokya, Kampala, Uganda'),'Plot 7 Kira Road, Kamwokya, Kampala, Uganda');
});

test('sources listed only for browsing are not reported as broken', async () => {
 const {updateHealth}=await import('./uganda-health.mjs');
 const now=new Date('2026-12-26T00:00:00Z');
 const {problems,state}=updateHealth([{id:'absa',name:'Absa',method:'directory',status:'manual-review',publishedCount:0}],{absa:{lastSupplied:'2026-11-03',failingSince:'2026-12-20T00:00:00Z'}},now);
 assert.deepEqual(problems,[]);
 assert.equal(state.absa,undefined);
});
