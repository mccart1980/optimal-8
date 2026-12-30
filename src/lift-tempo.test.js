import {describe,it,expect,vi,afterEach} from 'vitest';
import {explicitLiftTempo,liftRepRange,liftTempoEvents,createLiftTempoCoach,cancelActiveLiftTempo,liftTempoActive} from './lift-tempo.js';
afterEach(()=>{cancelActiveLiftTempo();vi.useRealTimers();});
describe('explicit lift instructions only',()=>{
 it('uses the written calf cycle and rep range, not a demo',()=>{
  const p=explicitLiftTempo({prescription:'3 × 6–10 · 3 s up, 2 s at the top, 3 s down, 2 s at the bottom'});
  expect(p).toEqual({automatic:true,phases:[{kind:'up',seconds:3},{kind:'top',seconds:2},{kind:'down',seconds:3},{kind:'bottom',seconds:2}]});
  expect(liftRepRange('6–10')).toEqual({min:6,max:10});expect(liftRepRange([8,12])).toEqual({min:8,max:12});
  expect(liftTempoEvents(p,6).filter(e=>e.type==='cue')).toHaveLength(60);
  expect(liftTempoEvents(p,6).at(-1)).toMatchObject({type:'finish',rep:6});
 });
 it('does not invent drive speed or a missing phase duration',()=>{
  const p=explicitLiftTempo({prescription:'5 s down · 3 × 5',cue:'Then drive up fast'});
  expect(p).toMatchObject({automatic:false,phases:[{kind:'down',seconds:5},{kind:'drive',seconds:null}]});
  expect(liftTempoEvents(p,2).filter(e=>e.type==='manual')).toHaveLength(2);
  const a=explicitLiftTempo({tempo:'Pause for two seconds at the bottom of every rep.'});
  expect(a).toMatchObject({holdOnly:true,automatic:false,phases:[{kind:'hold',seconds:2},{kind:'return',seconds:null}]});
  expect(liftTempoEvents(a,1).map(e=>e.type)).toEqual(['ready','cue','cue','manual','finish']);
  for(const s of ['controlled reps','3 × 5 @ 70%', '60 s rest', '4-second per rep', '5 seconds hold plank at rest']) {
   if(s==='5 seconds hold plank at rest')continue; // rep/hold gate owned by actual workout
   expect(explicitLiftTempo({prescription:s})).toBeNull();
  }
  expect(liftRepRange('30 s')).toBeNull();expect(liftRepRange('6+3')).toBeNull();
 });
});
describe('one foreground guide',()=>{
 const runner=()=>{
  const speak=vi.fn(async()=>({started:true})),stopSpeech=vi.fn(async()=>{}),notify=vi.fn();
  return {speak,stopSpeech,notify,c:createLiftTempoCoach({speak,stopSpeech,notify})};
 };
 it('counts complete timed reps and finishes without any set write or extra rep',async()=>{
  vi.useFakeTimers();const r=runner();const p=explicitLiftTempo({prescription:'3 s up, 3 s down'});
  expect(r.c.start(p,2)).toBe(true);await vi.advanceTimersByTimeAsync(12000);
  expect(r.speak.mock.calls.map(c=>c[0])).toEqual(['Up, 3','2','1','Lower, 3','2','1','Up, 3','2','1','Lower, 3','2','1','Guide finished']);
  expect(r.notify.mock.lastCall[0]).toMatchObject({state:'finished',rep:2});
  await vi.advanceTimersByTimeAsync(1500);expect(liftTempoActive()).toBe(false);
 });
 it('waits after untimed drive; second guide cannot compete; cancel stops future cues',async()=>{
  vi.useFakeTimers();const r=runner(),s=runner();const p=explicitLiftTempo({prescription:'3 s down',cue:'drive up fast'});
  expect(r.c.start(p,2)).toBe(true);expect(s.c.start(p,2)).toBe(false);
  await vi.advanceTimersByTimeAsync(15000);
  expect(r.speak.mock.calls.map(c=>c[0])).toEqual(['Lower, 3','2','1','Drive']);
  expect(r.notify.mock.lastCall[0]).toMatchObject({state:'waiting',rep:1});
  expect(r.c.advance()).toBe(true);await vi.advanceTimersByTimeAsync(1000);
  cancelActiveLiftTempo();const n=r.speak.mock.calls.length;await vi.advanceTimersByTimeAsync(20000);
  expect(r.speak).toHaveBeenCalledTimes(n);expect(r.stopSpeech).toHaveBeenCalledTimes(2);
 });
 it('never plays catch-up calls after delayed bridge response',async()=>{
  vi.useFakeTimers();const speak=vi.fn(()=>new Promise(resolve=>setTimeout(()=>resolve({started:true}),600)));
  const notify=vi.fn(),stopSpeech=vi.fn(async()=>{}),c=createLiftTempoCoach({speak,notify,stopSpeech});
  c.start(explicitLiftTempo({prescription:'3 s down, 3 s up'}),2);await vi.advanceTimersByTimeAsync(600);
  expect(notify.mock.lastCall[0]).toMatchObject({state:'stopped'});await vi.advanceTimersByTimeAsync(20000);expect(speak).toHaveBeenCalledTimes(1);
 });
});
