import {describe,it,expect} from 'vitest';
import {resumeState} from './adaptive-resume.js';
/* MAY THIS WORKOUT GO ON? (ChatGPT's review finding, 1 January 2027, 23:20; Claude.) Today offered CARRY ON for any
   started workout, while the workout itself was rightly shut. Both now read this one rule. It is the rule the workout
   already used, written out here in full as it was, and compared with the new one for every combination. */
const was=({gate,record,date,today})=>{const rank={G:0,Y:1,R:2};return gate.cleared===true&&today===date&&rank[gate.level]!==undefined&&(!record||rank[gate.level]<=rank[record.readiness]&&(!gate.returning||!!record.dose.returningAfterBreak||record.readiness==='R'));};
describe('May this workout go on?',()=>{
 it('gives exactly the answer the workout gave before, for every check, level, start and return',()=>{
  let n=0,held=0;
  for(const cleared of [true,false])for(const level of ['G','Y','R',''])for(const returning of [true,false,undefined])for(const today of ['2026-12-30','2026-12-31'])for(const record of [null,...['G','Y','R'].flatMap(readiness=>[true,undefined].map(returningAfterBreak=>({readiness,dose:{returningAfterBreak}})))]){
   const x={gate:{cleared,level,returning,held:!cleared,reason:'r'},record,date:'2026-12-30',today};n++;const r=resumeState(x);expect(r.allowed,JSON.stringify(x)).toBe(was(x));if(!r.allowed){held++;expect(r.reason.length).toBeGreaterThan(0);}
  }
  expect(n).toBe(2*4*3*2*7);expect(held).toBeGreaterThan(200);
 });
 it('says why in plain words, and tells a hold from questions not yet answered',()=>{
  const go=(gate,record)=>resumeState({gate,record,date:'2026-12-30',today:'2026-12-30'}),started=(readiness,dose={})=>({readiness,dose});
  expect(go({cleared:true,level:'Y'},started('G')).reason).toMatch(/worse than when you started/);
  expect(go({cleared:true,level:'Y',returning:true},started('Y')).reason).toMatch(/after a break/);
  expect(go({cleared:false,level:'',held:true,reason:'New pain.'},started('G'))).toEqual({allowed:false,unanswered:false,reason:'New pain.'});
  expect(go({cleared:false,level:'',reason:'Answer the readiness questions first.'},started('G')).unanswered).toBe(true);
  expect(go({cleared:true,level:'G',reason:'Good to go.'},started('G'))).toEqual({allowed:true,reason:'Good to go.'});
  expect(resumeState({gate:null,date:'a',today:'a'}).allowed).toBe(false);
 });
});
