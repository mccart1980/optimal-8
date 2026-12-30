import {afterEach,describe,it,expect,vi} from 'vitest';
import React from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {NativeDistancePanel} from './native-distance-panel.jsx';
import {createLiftTempoCoach,cancelActiveLiftTempo} from './lift-tempo.js';
import {distanceTrialBusy,cancelActiveDistanceTrial} from './native-distance-trial.js';
afterEach(()=>{cleanup();cancelActiveLiftTempo();cancelActiveDistanceTrial();});
const bridgeFor=(authorization='precise')=>({
 status:vi.fn(async()=>({phase:'idle',authorization})),
 authorize:vi.fn(async()=>({phase:'idle',authorization:'precise'})),
 arm:vi.fn(async()=>({phase:'ready',authorization:'precise',accuracyM:3})),
 begin:vi.fn(async()=>({phase:'recording',authorization:'precise'})),
 stop:vi.fn(async()=>({phase:'finished',authorization:'precise',result:{qualified:false,reason:'Too short',accepted:12,coverage:1,gaps:0}})),
 discard:vi.fn(async()=>({phase:'idle',authorization:'precise'}))
});
describe('live distance trial',()=>{
 it('does not ask for location when viewing; refuses denied GPS and leaves manual option',async()=>{
  const bridge=bridgeFor('denied');render(<NativeDistancePanel bridge={bridge}/>);
  fireEvent.click(screen.getByText('OUTDOOR GPS TEST'));
  await screen.findByText(/Precise location access is unavailable/);
  expect(bridge.authorize).not.toHaveBeenCalled();expect(bridge.arm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('MARKED DISTANCE'));fireEvent.change(screen.getByLabelText('Confirmed marked or taped distance'),{target:{value:'8'}});
  fireEvent.click(screen.getByText('CONFIRM MANUAL DISTANCE'));
  expect(screen.getByTestId('manual-distance-result').textContent).toContain('8.0 m');
 });
 it('requires an explicit opt-in and starts/stops with no fabricated short distance',async()=>{
  const bridge=bridgeFor('notDetermined');render(<NativeDistancePanel bridge={bridge}/>);
  fireEvent.click(screen.getByText('OUTDOOR GPS TEST'));
  fireEvent.click(await screen.findByText('ALLOW FOREGROUND LOCATION'));
  fireEvent.click(await screen.findByText('FIND STARTING FIX'));
  fireEvent.click(await screen.findByText('BEGIN OUTDOOR TRIAL'));
  fireEvent.click(await screen.findByText('STOP AT FINISH'));
  expect((await screen.findByTestId('gps-distance-result')).textContent).toContain('Distance withheld: Too short');
 });
 it('manual helper timing speaks only actual start and finish and honours voice toggle',async()=>{
  const bridge=bridgeFor(),speak=vi.fn(async()=>({started:true}));let time=1000;
  render(<NativeDistancePanel bridge={bridge} speak={speak} st={{spokenCues:true}} clock={()=>time}/>);
  fireEvent.change(screen.getByLabelText('Confirmed marked or taped distance'),{target:{value:'20'}});
  fireEvent.click(screen.getByText('START HELPER CLOCK'));time+=5200;
  fireEvent.click(screen.getByText('STOP AT FINISH'));
  expect(screen.getByTestId('manual-distance-result').textContent).toContain('hand-timed 5.2 s');
  await waitFor(()=>expect(speak).toHaveBeenCalledTimes(2));
  expect(speak.mock.calls.map(x=>x[0])).toEqual(['Start when ready.','Finish. Ease down.']);
 });
 it('background visibility interrupts a GPS trial and discards any location result',async()=>{
  const bridge=bridgeFor();render(<NativeDistancePanel bridge={bridge}/>);
  fireEvent.click(screen.getByText('OUTDOOR GPS TEST'));fireEvent.click(await screen.findByText('FIND STARTING FIX'));
  fireEvent.click(await screen.findByText('BEGIN OUTDOOR TRIAL'));await screen.findByText('STOP AT FINISH');
  const original=Object.getOwnPropertyDescriptor(document,'visibilityState');
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
  try{fireEvent(document,new Event('visibilitychange'));await waitFor(()=>expect(bridge.discard).toHaveBeenCalled());
   expect(screen.queryByText('STOP AT FINISH')).toBeNull();expect(screen.queryByTestId('gps-distance-result')).toBeNull();
  }finally{if(original)Object.defineProperty(document,'visibilityState',original);else delete document.visibilityState;}
 });
 it('keeps speech off by default during a helper clock',()=>{
  const speak=vi.fn();let time=1000;render(<NativeDistancePanel bridge={bridgeFor()} speak={speak} clock={()=>time}/>);
  fireEvent.change(screen.getByLabelText('Confirmed marked or taped distance'),{target:{value:'20'}});
  fireEvent.click(screen.getByText('START HELPER CLOCK'));time+=4200;fireEvent.click(screen.getByText('STOP AT FINISH'));
  expect(speak).not.toHaveBeenCalled();expect(screen.getByTestId('manual-distance-result').textContent).toContain('4.2 s');
 });
 it('priority workout timer interrupts and discards an active GPS trial',async()=>{
  const bridge=bridgeFor();
  const {rerender}=render(<NativeDistancePanel bridge={bridge}/>);
  fireEvent.click(screen.getByText('OUTDOOR GPS TEST'));fireEvent.click(await screen.findByText('FIND STARTING FIX'));
  fireEvent.click(await screen.findByText('BEGIN OUTDOOR TRIAL'));await screen.findByText('STOP AT FINISH');
  rerender(<NativeDistancePanel bridge={bridge} blocked={true}/>);
  await waitFor(()=>expect(bridge.discard).toHaveBeenCalled());
  expect(screen.queryByText('STOP AT FINISH')).toBeNull();
 });
});

describe('one owner across workout cue features',()=>{
 const phase={automatic:true,phases:[{kind:'down',seconds:3},{kind:'up',seconds:3}]};
 const coach=()=>createLiftTempoCoach({speak:vi.fn(async()=>({started:true})),stopSpeech:vi.fn(async()=>{}),notify:vi.fn()});
 it('a live lift guide blocks a helper clock, even before its re-render',()=>{
  const live=coach();expect(live.start(phase,1)).toBe(true);
  render(<NativeDistancePanel bridge={bridgeFor()} clock={()=>1000}/>);
  fireEvent.change(screen.getByLabelText('Confirmed marked or taped distance'),{target:{value:'20'}});
  fireEvent.click(screen.getByText('START HELPER CLOCK'));
  expect(screen.queryByText('STOP AT FINISH')).toBeNull();expect(distanceTrialBusy()).toBe(false);
  live.cancel();
 });
 it('a lift coach cannot take over an active distance trial; cancel frees the owner',()=>{
  render(<NativeDistancePanel bridge={bridgeFor()} clock={()=>1000}/>);
  fireEvent.change(screen.getByLabelText('Confirmed marked or taped distance'),{target:{value:'20'}});
  fireEvent.click(screen.getByText('START HELPER CLOCK'));
  expect(distanceTrialBusy()).toBe(true);
  const live=coach();expect(live.start(phase,1)).toBe(false);
  fireEvent.click(screen.getByText('CANCEL CLOCK'));
  expect(distanceTrialBusy()).toBe(false);expect(live.start(phase,1)).toBe(true);live.cancel();
 });
});
