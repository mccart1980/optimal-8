import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {WatchHeartRatePanel,WatchWristMotionPanel} from './native-watch-ui.jsx';
const available={supported:true,activated:true,paired:true,watchInstalled:true,reachable:true};
function fake(){let s=available;return {status:vi.fn(async()=>s),beginSession:vi.fn(async args=>{s={...s,capture:{sessionId:'abc',mode:args.mode,active:true,observedCount:0,workoutId:args.workoutId||null}};return s;}),stopSession:vi.fn(async()=>{s={...s,capture:{...s.capture,active:false}};return s;}),set(v){s=v;}};}
const storage={get:async()=>({value:null}),compareAndSet:async()=>{}};
afterEach(cleanup);
describe('Watch panel entry',()=>{
 it('allows only a started linked workout to begin',async()=>{
 const bridge=fake();const {rerender}=render(<WatchHeartRatePanel workoutId="w" workoutPhase="closed" bridge={bridge} storage={storage}/>);
 await screen.findByText('Watch companion reachable');expect(screen.queryByText('START WATCH CAPTURE')).toBeNull();
 rerender(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={bridge} storage={storage}/>);
 fireEvent.click(await screen.findByText('START WATCH CAPTURE'));await waitFor(()=>expect(bridge.beginSession).toHaveBeenCalledWith(expect.objectContaining({mode:'heart-rate',workoutId:'w'})));
 });
 it('requires separate per-workout consent on personal; diagnostic settings and beta never offer export',async()=>{
  const personal=fake(); personal.set({...available,fitnessAvailable:true});
  const {rerender}=render(<WatchHeartRatePanel bridge={personal} storage={storage}/>);
  await screen.findByText('Watch companion reachable');expect(screen.queryByLabelText(/Save this completed live Watch workout/)).toBeNull();
  rerender(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={personal} storage={storage}/>);
  const opt=await screen.findByLabelText(/Save this completed live Watch workout/);
  expect(opt.checked).toBe(false);fireEvent.click(opt);
  fireEvent.click(await screen.findByText('START WATCH CAPTURE'));
  await waitFor(()=>expect(personal.beginSession).toHaveBeenCalledWith(expect.objectContaining({workoutId:'w',fitnessOptIn:true})));
  cleanup();
  const beta=fake(); beta.set({...available,fitnessAvailable:false});
  render(<WatchHeartRatePanel workoutId="b" workoutPhase="started" bridge={beta} storage={storage}/>);
  await screen.findByText('Watch companion reachable');expect(screen.queryByLabelText(/Save this completed live Watch workout/)).toBeNull();
 });
 it('says what to do about the Watch message, warns against deleting the iPhone app, and names the next tap',async()=>{
  const bridge=fake();bridge.set({...available,reachable:false});
  const {unmount}=render(<WatchHeartRatePanel bridge={bridge} storage={storage}/>);
  const note=await screen.findByText(/Requires iPhone App/);expect(note.textContent).toMatch(/Don't delete the iPhone app/);
  fireEvent.click(await screen.findByText('START WATCH CAPTURE'));await screen.findByText('Now open Fighter on the Watch and tap START there');expect(screen.queryByText(/Requires iPhone App/)).toBeNull();
  unmount();const near=fake();render(<WatchHeartRatePanel bridge={near} storage={storage}/>);await screen.findByText('Watch companion reachable');expect(screen.queryByText(/Requires iPhone App/)).toBeNull();
 });
 it('still offers Apple Fitness when automatic recording asked the Watch first, until the Watch has started',async()=>{
  const waiting={sessionId:'auto',mode:'heart-rate',active:true,workoutId:'w',watchState:'waiting',observedCount:0},base={...available,fitnessAvailable:true};
  const b=fake();b.set({...base,capture:waiting});b.discardSession=vi.fn(async()=>{b.set({...base});return {...base,capture:null};});
  render(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={b} storage={storage}/>);
  fireEvent.click(await screen.findByText('ALSO SAVE THIS WORKOUT TO APPLE FITNESS'));
  await waitFor(()=>expect(b.beginSession).toHaveBeenCalledWith(expect.objectContaining({workoutId:'w',fitnessOptIn:true})));expect(b.discardSession).toHaveBeenCalledWith({sessionId:'auto'});cleanup();
  for(const [state,capture] of [[base,{...waiting,watchState:'running'}],[{...base,fitnessAvailable:false},waiting],[base,{...waiting,fitnessOptedIn:true}]]){
   const x=fake();x.set({...state,capture});render(<WatchHeartRatePanel workoutId="w" workoutPhase="started" bridge={x} storage={storage}/>);await screen.findByText('STOP WATCH CAPTURE');expect(screen.queryByText('ALSO SAVE THIS WORKOUT TO APPLE FITNESS')).toBeNull();cleanup();
  }
 });
 it('wrist-only mode starts no HR stream and labels estimate',async()=>{
 const bridge=fake();render(<WatchWristMotionPanel bridge={bridge} storage={storage}/>);await screen.findByText(/not bar speed/);
 fireEvent.click(await screen.findByText('START WRIST DIAGNOSTIC'));await waitFor(()=>expect(bridge.beginSession).toHaveBeenCalledWith({mode:'wrist-motion'}));
 });
 it('refuses Watch HR start if strap capture unresolved',async()=>{
 const bridge=fake();render(<WatchHeartRatePanel bridge={bridge} storage={storage} beforeStart={async()=>{throw Error('Finish strap capture first.')}}/>);
 fireEvent.click(await screen.findByText('START WATCH CAPTURE'));await screen.findByText('Finish strap capture first.');expect(bridge.beginSession).not.toHaveBeenCalled();
 });
 it('does not start a new wrist capture over active Watch HR',async()=>{
 const bridge=fake();bridge.set({...available,capture:{sessionId:'h',mode:'heart-rate',active:true}});
 render(<WatchWristMotionPanel bridge={bridge} storage={storage}/>);await screen.findByText(/existing Watch heart-rate capture/);expect(screen.queryByText('START WRIST DIAGNOSTIC')).toBeNull();
 });
});
