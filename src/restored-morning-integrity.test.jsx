import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {SavedMorningMeasurement} from './native-morning-check.jsx';
import {morningSensorSeries,hasSensorMorningField,clearMorningSensorFields} from './native-morning-observation.js';
import {morningFlag} from './metrics.js';
import {parseFighterBackup} from './backup-check.js';
const DAY='2027-01-05',NOW=new Date(2027,0,5,7,0,0).getTime(),meta=(source,metric,unit,extra={})=>({source,metric,unit,measuredAt:NOW-60000,quality:'unvalidated-display-only',...extra});
const restored=rec=>parseFighterBackup(JSON.stringify({st:{},log:{},done:{},morning:{[DAY]:rec}})).morning[DAY];
afterEach(cleanup);
describe('restored sensor metadata is not automatically a valid observation',()=>{
 it('invalid null metadata can be restored without crashing the morning card, and has an explicit clear path',()=>{
  const r=restored({rhr:'58',nativeMorning:{rhr:null}}),clear=vi.fn();render(<SavedMorningMeasurement record={r} day={DAY} onClear={clear}/>);
  expect(screen.getByText(/reading unavailable/i)).toBeTruthy();expect(screen.queryByText(/✓ Recorded/)).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'ENTER MANUALLY INSTEAD'}));expect(clear).toHaveBeenCalledOnce();
 });
 it('wrong source, wrong metric, range and stale date cannot appear as a valid recorded measurement',()=>{
  for(const r of [
   {rhr:'58',nativeMorning:{rhr:meta('unknown','resting-heart-rate','bpm')}},
   {rhr:'58',nativeMorning:{rhr:meta('apple-health','SDNN','ms')}},
   {rhr:'0',hrv:'-5',nativeMorning:{rhr:meta('apple-health','resting-heart-rate','bpm'),hrv:meta('apple-health','SDNN','ms')}},
   {rhr:'58',nativeMorning:{rhr:meta('apple-health','resting-heart-rate','bpm',{measuredAt:NOW-86400000})}}]){
   const x=render(<SavedMorningMeasurement record={restored(r)} day={DAY}/>);expect(screen.getByText(/reading unavailable/i)).toBeTruthy();expect(screen.queryByText(/✓ Recorded/)).toBeNull();x.unmount();
  }
 });
 it('invalid labelled readings stay excluded from readiness/manual baseline; clear explicitly unlocks them',()=>{
  const r=restored({rhr:'58',hrv:'-5',nativeMorning:{rhr:null,hrv:meta('apple-health','SDNN','ms')}});
  expect(hasSensorMorningField(r,'rhr')).toBe(true);expect(morningFlag(r,{[DAY]:r},{},DAY)).toMatchObject({rhr:null,hrv:null});
  const c=clearMorningSensorFields(r);expect(c.rhr).toBe('');expect(c.hrv).toBe('');expect(c.nativeMorning).toBeUndefined();
 });
 it('sensor series includes only correctly labelled values on the correct date and never blends SDNN with RMSSD',()=>{
  const x={
   [DAY]:restored({rhr:'58',hrv:'41',nativeMorning:{rhr:meta('apple-health','resting-heart-rate','bpm'),hrv:meta('apple-health','SDNN','ms')}}),
   '2027-01-06':{rhr:'0',hrv:'-1',nativeMorning:{rhr:meta('unknown','resting-heart-rate','bpm',{measuredAt:NOW+86400000}),hrv:meta('apple-health','SDNN','ms',{measuredAt:NOW+86400000})}},
   '2027-01-07':{hrv:'39',nativeMorning:{hrv:meta('chest-strap','uncorrected-RR-RMSSD','ms',{measuredAt:NOW+2*86400000})}},
   '2027-01-08':{rhr:'58',nativeMorning:{rhr:meta('apple-health','resting-heart-rate','bpm',{measuredAt:NOW})}}
  };
  const series=morningSensorSeries(x);expect(series).toHaveLength(3);
  expect(series.flatMap(s=>s.rows.map(r=>r.day)).sort()).toEqual([DAY,DAY,'2027-01-07']);
  expect(series.map(s=>s.metric).sort()).toEqual(['SDNN','resting-heart-rate','uncorrected-RR-RMSSD']);
 });
 it('mixed but individually valid source tags are not shown as a single-source pair',()=>{
  const r=restored({rhr:'58',hrv:'41',nativeMorning:{rhr:meta('chest-strap','resting-heart-rate','bpm'),hrv:meta('apple-health','SDNN','ms')}});
  render(<SavedMorningMeasurement record={r} day={DAY}/>);
  expect(screen.getByText(/Recorded · separate sources/i)).toBeTruthy();
  expect(morningSensorSeries({[DAY]:r}).map(s=>s.source).sort()).toEqual(['apple-health','chest-strap']);
 });
});
