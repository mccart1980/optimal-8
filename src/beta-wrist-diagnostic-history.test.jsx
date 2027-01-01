import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,act,cleanup} from '@testing-library/react';
import {BetaWristDiagnosticHistory} from './beta-wrist-diagnostic-history.jsx';
import {SENSOR_DIARY_KEY} from './performance-lab/sensor-diary.js';
const f=(date,dk,kg,vels)=>{
 const start=Date.parse(date+'T08:00:00Z'),workoutId='fixed:'+date+':'+dk,exerciseId='squat';
 const set={id:'set-'+date,type:'wrist-bar-speed',verified:false,complete:true,lift:'squat',lost:0,startedAt:start+60_000,endedAt:start+80_000,
  link:{id:'link-'+date,workoutId,exerciseId,setIndex:0,loadKg:kg,lift:'squat',requestedAt:start+55_000},
  motionEvidence:{sampleCount:1900,movingSamples:1100,peakAcceleration:4,sourceComplete:true,sourceGapCount:0,anchorLossCount:0},
  reps:vels.map((meanMps,i)=>({meanMps,peakMps:meanMps+.25,travelM:.45,endS:4+i*3}))};
 const record={kind:'bar-speed',sessionId:'session-'+date,sourceKind:'apple-watch',active:false,startedAt:start,reason:'ended-by-athlete',profileGeneration:'profile-A',workoutId,barSets:[set]};
 const log={[dk+'-actual-start']:{ts:start,d:date},[dk+'-wkend']:{ts:start+150_000},[dk+'-'+exerciseId]:{d:date,sets:[{w:String(kg),r:String(vels.length),ok:true,loggedAt:start+85_000,watchAttemptId:set.link.id}]}};
 return {record,log};
};
function fixture(){
 const a=f('2027-01-04','mSw1-mon',100,[.42,.52,.8]),b=f('2027-01-11','mSw2-mon',100,[.5,.6,.7]),c=f('2027-01-18','mSw3-mon',105,[.7,.8,.9]);
 const data={diary:{version:1,generation:'profile-A',records:[a.record,b.record,c.record]},log:{...a.log,...b.log,...c.log}};
 let listener;
 const storage={get:vi.fn(async k=>({value:JSON.stringify(k===SENSOR_DIARY_KEY?data.diary:data.log)})),compareAndSet:vi.fn(),subscribe:vi.fn(cb=>{listener=cb;return ()=>{};})};
 return {storage,data,change:keys=>listener?.(keys)};
}
afterEach(()=>{cleanup();vi.unstubAllEnvs();});
const beta=()=>{vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','beta');};
describe('Beta-only wrist diagnostic history',()=>{
 it('does not read personal or web data even when directly mounted',()=>{
  const {storage}=fixture();vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','personal');
  const r=render(<BetaWristDiagnosticHistory storage={storage}/>);expect(storage.get).not.toHaveBeenCalled();expect(screen.queryByLabelText('Unvalidated wrist history')).toBeNull();r.unmount();
  vi.stubEnv('MODE','test');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','beta');render(<BetaWristDiagnosticHistory storage={storage}/>);expect(storage.get).not.toHaveBeenCalled();
 });
 it('shows exact same load and first two chronological estimates only, visibly not bar speed, without writing anything',async()=>{
  beta();const {storage}=fixture();render(<BetaWristDiagnosticHistory storage={storage}/>);
  expect(await screen.findByText('0.47 m/s · estimate')).toBeTruthy();expect(screen.getByText('0.55 m/s · estimate')).toBeTruthy();
  expect(screen.queryByText('0.80 m/s · estimate')).toBeNull();
  expect(screen.getByText(/Not measured bar speed/)).toBeTruthy();
  expect(screen.queryByRole('img',{name:/Unvalidated wrist estimates/})).toBeNull();
  expect(screen.getByRole('combobox').textContent).toContain('100 kg');
  expect(storage.compareAndSet).not.toHaveBeenCalled();
 });
 it('adds chronological dots only when three distinct comparable linked attempts exist',async()=>{beta();const {storage,data}=fixture();const third=data.diary.records[2];third.barSets[0].link.loadKg=100;data.log['mSw3-mon-squat'].sets[0].w='100';render(<BetaWristDiagnosticHistory storage={storage}/>);expect((await screen.findByRole('img',{name:/Unvalidated wrist estimates/})).querySelectorAll('circle')).toHaveLength(3);expect(storage.compareAndSet).not.toHaveBeenCalled();});
 it('removes invalidated log or profile history instead of retaining stale estimates',async()=>{
  beta();const {storage,data,change}=fixture();render(<BetaWristDiagnosticHistory storage={storage}/>);
  await screen.findByText('0.47 m/s · estimate');
  await act(async()=>{data.log['mSw2-mon-squat'].sets[0].w='110';change(['o8s-log']);});
  expect(await screen.findByText(/Two matching/)).toBeTruthy();expect(screen.queryByRole('img')).toBeNull();
  await act(async()=>{data.diary={version:1,generation:'profile-B',records:[]};change([SENSOR_DIARY_KEY,'o8s-log']);});
  expect(await screen.findByText(/Two matching/)).toBeTruthy();expect(screen.queryByText('0.47 m/s · estimate')).toBeNull();
 });
});
