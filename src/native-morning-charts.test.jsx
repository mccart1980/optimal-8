import React from 'react';
import {describe,it,expect,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {morningSensorSeries} from './native-morning-observation.js';
import {MorningSensorTrends} from './native-morning-check.jsx';
import {Dashboard} from './metrics-ui.jsx';
import PerformanceCentre from './performance-centre.jsx';
afterEach(cleanup);
const at=d=>new Date(d+'T07:00:00').getTime();
const m=(source,metric,unit,d)=>({source,metric,unit,measuredAt:at(d),quality:'unvalidated-display-only'});
const strap=(d,rhr,hrv)=>({rhr,hrv,nativeMorning:{rhr:m('chest-strap','resting-heart-rate','bpm',d),hrv:m('chest-strap','uncorrected-RR-RMSSD','ms',d)}});
const apple=(d,rhr,hrv)=>({rhr,hrv,nativeMorning:{rhr:m('apple-health','resting-heart-rate','bpm',d),hrv:m('apple-health','SDNN','ms',d)}});
// typed 50s; the sensors' 201 to 204 and 301 to 304 must not reach a typed chart or average
const morning={'2026-12-26':{rhr:'50',hrv:'70'},'2026-12-27':{rhr:'51',hrv:'71'},'2026-12-28':{rhr:'52',hrv:'72'},'2026-12-29':strap('2026-12-29','201','301'),'2026-12-30':strap('2026-12-30','202','302'),'2026-12-31':apple('2026-12-31','203','303')};
describe('morning sensor readings in Progress',()=>{
 it('gives each source and method its own line',()=>{
  expect(morningSensorSeries(morning).map(s=>[s.key,s.rows.map(r=>r.value)])).toEqual([['chest-strap|resting-heart-rate',[201,202]],['chest-strap|uncorrected-RR-RMSSD',[301,302]],['apple-health|resting-heart-rate',[203]],['apple-health|SDNN',[303]]]);
  render(<MorningSensorTrends morning={morning}/>);expect(screen.getByText('Chest strap · Uncorrected RR RMSSD')).toBeTruthy();expect(screen.getByText('Apple Health · SDNN')).toBeTruthy();
  cleanup();const {container}=render(<MorningSensorTrends morning={{'2026-12-26':{rhr:'50'}}}/>);expect(container).toBeEmptyDOMElement();
 });
 it('keeps them out of the typed averages and charts',()=>{
  const {container}=render(<PerformanceCentre lines={[]} weights={[]} body={[]} morning={morning} weekStats={null} today="2026-12-31" log={{}} isoOf={()=>null} modeOf={()=>'kg'} bw={80} onOpen={()=>{}} sessionEvidence={()=>[]}/>);
  expect(container.textContent).toContain('51 bpm');for(const n of ['201','202','203','301','302','303'])expect(container.textContent).not.toContain(n);
  cleanup();const d=render(<Dashboard log={{}} morning={morning} st={{}} camp={false} body={[]} fuel={{}} dateOf={()=>null} weights={[]}/>);
  for(const n of ['201','202','203','301','302','303'])expect(d.container.textContent).not.toContain(n);
 });
});
