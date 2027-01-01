import {describe,it,expect} from 'vitest';
import {parseFighterBackup} from './backup-check.js';
import {morningRowState,morningRowValues} from './morning-row.js';
import {morningFlag} from './metrics.js';
const DAY='2027-01-05',NOW=new Date(2027,0,5,7,0,0).getTime(),F=[{id:'rhr',n:'Resting heart rate'},{id:'hrv',n:'HRV'}];
const meta=(source,metric,unit,extra={})=>({source,metric,unit,measuredAt:NOW-60000,quality:'unvalidated-display-only',...extra});
const restore=(rec)=>{try{return parseFighterBackup(JSON.stringify({st:{},done:{},log:{},morning:{[DAY]:rec}})).morning[DAY];}catch{return null;}};
const noRecorded=(input)=>{
 const r=restore(input);if(!r)return; // Rejecting malformed backup before storage is also safe.
 expect(()=>morningRowState(r,F,false,DAY)).not.toThrow();
 expect(morningRowState(r,F,false,DAY).kind).not.toBe('recorded');
 expect(morningRowValues(r,F,DAY)).toBe('');
 // Fail closed for training: a labelled but invalid sensor value never becomes manual readiness.
 const flag=morningFlag(r,{[DAY]:r},{},DAY);expect(flag.rhr).toBeNull();expect(flag.hrv).toBeNull();
};
describe('independent morning row provenance, reachable through accepted legacy backup',()=>{
 it('does not crash Today or report Recorded when a labelled sensor metadata field is null',()=>noRecorded({rhr:'58',nativeMorning:{rhr:null}}));
 it('does not invent a sensor source for a number with missing or malformed metadata',()=>noRecorded({rhr:'58',nativeMorning:{rhr:{source:'unknown',metric:'unknown',unit:'bpm',measuredAt:NOW-60000,quality:'unvalidated-display-only'}}}));
 it('does not mark physically impossible sensor values as recorded',()=>noRecorded({rhr:'0',hrv:'-10',nativeMorning:{rhr:meta('chest-strap','resting-heart-rate','bpm'),hrv:meta('chest-strap','uncorrected-RR-RMSSD','ms')}}));
 it('does not describe a prior-day sensor observation as recorded for the current date',()=>noRecorded({rhr:'58',nativeMorning:{rhr:meta('apple-health','resting-heart-rate','bpm',{measuredAt:NOW-86400000})}}));
 it('does not mark a broken imported manual value as a saved reading',()=>{
  const r=restore({rhr:'not a number'});if(!r)return;
  expect(morningRowState(r,F,false,DAY).saved).toBe(false);expect(morningRowValues(r,F,DAY)).toBe('');
 });
 it('does not label two mixed-source imported values as if both came from one source',()=>{
  const r=restore({rhr:'58',hrv:'41',nativeMorning:{rhr:meta('chest-strap','resting-heart-rate','bpm'),hrv:meta('apple-health','SDNN','ms')}});
  if(!r)return;
  const state=morningRowState(r,F,false,DAY),values=morningRowValues(r,F,DAY);
  if(/Resting heart rate.*HRV/.test(values))expect(state.line).not.toMatch(/^Recorded · (Chest strap|Apple Health)$/);
 });
 it('a valid same-day labelled sensor pair stays display-only and has correct provenance',()=>{
  const r=restore({rhr:'58',hrv:'41',nativeMorning:{rhr:meta('apple-health','resting-heart-rate','bpm'),hrv:meta('apple-health','SDNN','ms')}});
  expect(r).toBeTruthy();expect(morningRowState(r,F,false,DAY).line).toBe('Recorded · Apple Health');
  expect(morningRowValues(r,F,DAY)).toBe('Resting heart rate 58 · HRV 41');
  expect(morningFlag(r,{[DAY]:r},{},DAY)).toMatchObject({rhr:null,hrv:null});
 });
});
