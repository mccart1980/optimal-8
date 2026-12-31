import {describe,it,expect} from 'vitest';
import {deferredHRId,deferredHRPhase,canStartDeferredHR} from './fixed-deferred-hr.js';
describe('separate Saturday monitoring',()=>{
 const day='2027-02-20',key='mSw1-sat',blockId='H',start=Date.parse(day+'T14:30:00Z'),mainEnd=Date.parse(day+'T10:30:00Z');
 it('does not reopen or reuse the 09:00 gym workout',()=>{
  expect(deferredHRId(day,key,blockId)).not.toBe('fixed:'+day+':'+key);
  const base={record:null,day,blockId,mainEndMs:mainEnd,now:start,today:true,allowed:true,confirmed:true};
  expect(canStartDeferredHR(base)).toBe(true);
  for(const change of [{mainEndMs:null},{today:false},{allowed:false},{confirmed:false},{mainEndMs:start+1000},{record:{}}])expect(canStartDeferredHR({...base,...change})).toBe(false);
  expect(deferredHRPhase({day,blockId,startMs:start},{day,blockId,now:start+1000})).toBe('started');
  expect(deferredHRPhase({day,blockId,startMs:start,endMs:start+23*60000},{day,blockId,now:start+24*60000})).toBe('completed');
  expect(deferredHRPhase({day,blockId,startMs:start},{day,blockId,now:start+14400000})).toBe('expired');
  expect(deferredHRPhase({day,blockId,startMs:start},{day:'2027-02-21',blockId,now:start+86400000})).toBe('unstarted');
 });
});
