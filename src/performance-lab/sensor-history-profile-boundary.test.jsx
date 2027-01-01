import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,act,cleanup,waitFor} from '@testing-library/react';
import {SensorDiaryHistory} from './sensor-diary-ui.jsx';
import {normalizeWorkoutReading,SENSOR_DIARY_KEY} from './sensor-diary.js';
import {createNativeStorage} from '../native-storage.js';
const record=normalizeWorkoutReading({active:false,sourceKind:'chest-strap',sessionId:'old-profile-invented',workoutId:'old-workout',profileGeneration:'old-profile',startedAt:1800000000000,elapsedMs:5000,reason:'ended-by-athlete',invalidCount:0,interruptions:0,observedCount:2,trace:[{offsetMs:0,bpm:100,segment:0},{offsetMs:1000,bpm:120,segment:0}]});
const old=JSON.stringify({version:1,generation:'old-profile',records:[record]}),fresh=JSON.stringify({version:1,generation:'new-profile',records:[]});
const disk=(raw=old)=>createNativeStorage({write:vi.fn(async()=>{})},{[SENSOR_DIARY_KEY]:raw});
afterEach(cleanup);
describe('private history presentation across a profile replacement',()=>{
 it('invalidates prepared old export when a new profile diary commits, before a share action can use it',async()=>{
  const storage=disk();render(<SensorDiaryHistory storage={storage}/>);
  await screen.findByRole('button',{name:'EXPORT PRIVATE READINGS'});
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'EXPORT PRIVATE READINGS'})));
  expect((await screen.findByRole('textbox',{name:'Private sensor JSON'})).value).toContain('old-profile-invented');
  await act(async()=>storage.transaction({[SENSOR_DIARY_KEY]:fresh}));
  await screen.findByText('No private sensor readings saved.');
  expect(screen.queryByRole('textbox',{name:'Private sensor JSON'})).toBeNull();
  expect(screen.queryByRole('button',{name:'SHARE OR COPY JSON'})).toBeNull();
 });
 it('does not keep previous export or delete confirmation when view storage changes',async()=>{
  const storage=disk(),next=disk(fresh);const r=render(<SensorDiaryHistory storage={storage}/>);
  await screen.findByRole('button',{name:'EXPORT PRIVATE READINGS'});
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'EXPORT PRIVATE READINGS'})));
  await screen.findByRole('textbox',{name:'Private sensor JSON'});
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'REMOVE READING…'})));
  expect(screen.getByText('Delete only this sensor record?')).toBeTruthy();
  r.rerender(<SensorDiaryHistory storage={next}/>);
  await screen.findByText('No private sensor readings saved.');
  expect(screen.queryByRole('textbox',{name:'Private sensor JSON'})).toBeNull();expect(screen.queryByText('Delete only this sensor record?')).toBeNull();
 });
 it('a late old-generation read cannot overwrite the already refreshed empty new diary',async()=>{
  let release,listener;
  const gate=new Promise(resolve=>{release=resolve;});
  const storage={get:vi.fn().mockImplementationOnce(()=>gate).mockResolvedValue({value:fresh}),compareAndSet:vi.fn(),subscribe:vi.fn(fn=>{listener=fn;return ()=>{};})};
  render(<SensorDiaryHistory storage={storage}/>);
  await waitFor(()=>expect(storage.get).toHaveBeenCalledTimes(1));
  await act(async()=>listener([SENSOR_DIARY_KEY]));
  await waitFor(()=>expect(storage.get).toHaveBeenCalledTimes(2));
  await act(async()=>release({value:old}));
  expect(screen.queryByRole('button',{name:'EXPORT PRIVATE READINGS'})).toBeNull();
  expect(screen.getByText('No private sensor readings saved.')).toBeTruthy();
 });
 it('failed read after a diary change does not leave a previously visible private history on screen',async()=>{
  let listener;
  const storage={get:vi.fn().mockResolvedValueOnce({value:old}).mockRejectedValue(Error('new diary unavailable')),compareAndSet:vi.fn(),subscribe:vi.fn(fn=>{listener=fn;return ()=>{};})};
  render(<SensorDiaryHistory storage={storage}/>);await screen.findByRole('button',{name:'EXPORT PRIVATE READINGS'});
  await act(async()=>listener([SENSOR_DIARY_KEY]));
  await screen.findByRole('alert');
  expect(screen.queryByRole('button',{name:'EXPORT PRIVATE READINGS'})).toBeNull();
  expect(screen.queryByText(/Observed peak 120 bpm/)).toBeNull();
 });
});

it('record deletion cannot cross a profile generation even if a restored diary reuses the same capture ID',async()=>{
 const {deleteSensorReading}=await import('./sensor-diary.js');
 const storage=disk(JSON.stringify({version:1,generation:'new-profile',records:[{...record,profileGeneration:'new-profile'}]}));
 await expect(deleteSensorReading(record.sessionId,storage,'old-profile')).rejects.toThrow(/Profile changed/);
 expect(JSON.parse((await storage.get(SENSOR_DIARY_KEY)).value).records).toHaveLength(1);
});
