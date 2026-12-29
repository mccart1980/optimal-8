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
