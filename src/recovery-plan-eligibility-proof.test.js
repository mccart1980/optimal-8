import {describe,it,expect} from 'vitest';
import {sessionCatalog,timerSteps} from './App.jsx';
// A catalog audit only. No timer or record is altered. Actual recovery still
// requires a continuous same-capture trace, explicit athlete confirmation of
// cessation, and exact clock receipts from both independently identified cards.
const allowed=new Set(['mod','vo2','lac','rz','tempo','thr','ergrounds']);
const key=c=>JSON.stringify([c.set,c.id,c.edge,c.day,c.i]);
const all=sessionCatalog();
const byCard=new Map(all.map(c=>[key(c),c]));
function classify(c,previous){
 // Catalog card identifiers repeat across generated rows. The traversal itself is ordered by row/day and i restarts at zero; only the immediate predecessor in this occurrence can qualify.
 const prev=previous&&c.i>0&&previous.i===c.i-1&&key(previous)===key({...c,i:c.i-1})?previous:null;
 const rec=c.timers.filter(t=>t.kind==='settle');
 if(rec.length!==1)return {kind:'unconfirmed-settle'};
 const rs=timerSteps(rec[0].kind,rec[0].opt);
 if(rs.length!==1||rs[0].s!==60)return {kind:'unconfirmed-duration'};
 if(!prev||prev.kind!=='eng'||prev.L===c.L)return {kind:'no-adjacent-distinct-engine',prior:prev?`${prev.kind}:${prev.timers.map(t=>t.kind).join('+')||'none'}`:'missing'};
 const clocks=prev.timers.filter(t=>t.kind!=='rest');
 if(clocks.length!==1)return {kind:'ambiguous-engine-clock'};
 const t=clocks[0],steps=timerSteps(t.kind,t.opt),last=steps.at(-1);
 if(!last||last.t!=='w'||last.inR)return {kind:'not-final-work',clock:t.kind};
 if(!allowed.has(t.kind))return {kind:'outside-initial-interval-scope',clock:t.kind};
 return {kind:'potentially-eligible',clock:t.kind,workBlock:prev.L,settleBlock:c.L};
}
describe('actual generated 60-second settle plan eligibility (read-only)',()=>{
 it('enumerates exact adjacent engine/settle candidates and refuses unsupported contexts',()=>{
  const settle=all.map((c,i)=>({c,i})).filter(({c})=>c.timers?.some(t=>t.kind==='settle'));
  const repeatedCatalogKeys=all.length-byCard.size;
  const counts={},byProgram={},clocks={},ineligiblePrior={};
  for(const {c,i} of settle){
   const result=classify(c,all[i-1]);counts[result.kind]=(counts[result.kind]||0)+1;if(result.prior)ineligiblePrior[result.prior]=(ineligiblePrior[result.prior]||0)+1;
   const pc=byProgram[c.program]??(byProgram[c.program]={});pc[result.kind]=(pc[result.kind]||0)+1;
   const tc=clocks[result.clock||'none']??(clocks[result.clock||'none']={});tc[result.kind]=(tc[result.kind]||0)+1;
   if(result.kind==='potentially-eligible'){
    expect(result.workBlock).not.toBe(result.settleBlock);expect(allowed.has(result.clock)).toBe(true);
   }
  }
  console.log('RECOVERY PLAN ELIGIBILITY '+JSON.stringify({catalogCards:all.length,repeatedCatalogKeys,settleCards:settle.length,counts,byProgram,clocks,ineligiblePrior}));
  expect(settle.length).toBeGreaterThan(0);
  expect(Object.values(counts).reduce((a,b)=>a+b,0)).toBe(settle.length);
  expect(counts['potentially-eligible']).toBeGreaterThan(0);
  expect(counts['outside-initial-interval-scope']).toBeGreaterThan(0);
  expect(byProgram.prep).toBeTruthy();expect(byProgram.camp).toBeTruthy();
 });
 it('does not equate last work with timer end when explicit cooldown or steady in-round follows',()=>{
  expect(timerSteps('vo2',{cd:5}).at(-1).t).toBe('r');
  expect(timerSteps('rz',{cd:3}).at(-1).t).toBe('r');
  expect(timerSteps('pressure',{rounds:3}).at(-1)).toMatchObject({t:'r',inR:true});
  expect(timerSteps('settle').map(s=>s.s)).toEqual([60]);
 });
});
