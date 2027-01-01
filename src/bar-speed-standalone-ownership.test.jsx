import React from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {BarSpeedValidation} from './bar-speed-validation.jsx';
const available={supported:true,activated:true,paired:true,watchInstalled:true,reachable:true};
const storage={get:async()=>({value:null}),compareAndSet:vi.fn()};
function fake(capture){return {status:vi.fn(async()=>({...available,capture})),barSetFiles:vi.fn(),beginSession:vi.fn(),stopSession:vi.fn(),sealSession:vi.fn(),discardSession:vi.fn()};}
afterEach(cleanup);
describe('standalone bar motion validation never mutates another capture',()=>{
 it.each([
 ['active linked HR',{sessionId:'other',workoutId:'training',mode:'heart-rate',active:true}],
 ['stopped received-only linked HR',{sessionId:'other',workoutId:'training',mode:'heart-rate',active:false,transferComplete:false,trace:[{offsetMs:0,bpm:100}]}],
 ['stopped empty linked wrist',{sessionId:'other',workoutId:'training',mode:'wrist-motion',active:false,barSets:[]}],
 ['stopped unlinked HR',{sessionId:'other',mode:'heart-rate',active:false,trace:[{offsetMs:0,bpm:100}]}],
 ])('leaves %s with its owning screen',async(_,capture)=>{
  const bridge=fake(capture);render(<BarSpeedValidation bridge={bridge} storage={storage}/>);
  await screen.findByText('Previous capture needs finishing');
  expect(screen.queryByText('START TEST')).toBeNull();
  expect(screen.queryByRole('button',{name:/STOP PREVIOUS CAPTURE|SAVE PREVIOUS READINGS|DISCARD EMPTY CAPTURE/})).toBeNull();
  expect(bridge.beginSession).not.toHaveBeenCalled();expect(bridge.stopSession).not.toHaveBeenCalled();expect(bridge.sealSession).not.toHaveBeenCalled();expect(bridge.discardSession).not.toHaveBeenCalled();expect(bridge.barSetFiles).not.toHaveBeenCalled();
 });
});
