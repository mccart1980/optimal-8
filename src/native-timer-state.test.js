import { describe,it,expect } from "vitest";
import { recoverNativeTimer,nativeTimerSnapshot,timerEndAt,nativeTimerAlerts,nativeActivityState } from "./native-timer-state.js";
const start=100000;
const timer={steps:[{s:30,t:"w"},{s:10,t:"r"},{s:20,t:"w"}],i:0,left:30,run:true,done:false,kind:"sim",title:"TRAIN"};
const snap=nativeTimerSnapshot(timer,start+30000);
describe("native timer absolute deadline",()=>{
 it("uses wall elapsed time rather than starting a new phase when iPhone wakes",()=>{
  const r=recoverNativeTimer(snap,start+35000);
  expect(r.timer.i).toBe(1);expect(r.timer.left).toBe(5);expect(r.endAt).toBe(start+40000);
 });
 it("skips multiple elapsed phases without replaying late bells",()=>{
  const r=recoverNativeTimer(snap,start+55000);
  expect(r.timer.i).toBe(2);expect(r.timer.left).toBe(5);expect(r.endAt).toBe(start+60000);
 });
 it("marks expired timers done, without inventing a heard cue",()=>{
  const r=recoverNativeTimer(snap,start+60001);
  expect(r.timer).toMatchObject({i:3,left:0,run:false,done:true,missed:true});expect(r.endAt).toBe(0);
 });
 it("restores paused timers at the exact remaining time",()=>{
  const t={...timer,run:false,left:12};expect(recoverNativeTimer(nativeTimerSnapshot(t,0),start+60000).timer.left).toBe(12);
 });
 it("does not lose the original deadline on a 15 second extension",()=>{
  const t={...timer,steps:[{s:45,t:"w"},...timer.steps.slice(1)]};expect(timerEndAt(t,start+45000)).toBe(start+75000);
 });
 it("rejects corrupt or unknown snapshots",()=>{
  expect(recoverNativeTimer({version:2,timer},start)).toBeNull();expect(recoverNativeTimer(nativeTimerSnapshot({...timer,i:5},start),start)).toBeNull();
 });
});

describe("native background fallback and private Live Activity",()=>{
 const t={steps:[{s:30,t:"w"},{s:10,t:"r",inR:true},{s:20,t:"w"},{s:10,t:"r"},{s:30,t:"w"}],i:0,left:30,run:true,done:false,kind:"sim",title:"Private athlete notes"};
 it("only schedules boxing round edges and final finish, not each internal burst",()=>{
  expect(nativeTimerAlerts(t,start+30000,true,start)).toEqual([
    {at:start+60000,kind:"round-end"},{at:start+70000,kind:"round-start"},{at:start+100000,kind:"timer-end"}
  ]);
 });
 it("does not schedule past alerts or paused timers",()=>{
  expect(nativeTimerAlerts(t,start+30000,true,start+65000)).toEqual([{at:start+70000,kind:"round-start"},{at:start+100000,kind:"timer-end"}]);
  expect(nativeTimerAlerts({...t,run:false},0,true,start)).toEqual([]);
 });
 it("caps pending notifications but preserves final completion",()=>{
  const steps=Array.from({length:120},(_,i)=>({s:10,t:i%2?"r":"w"}));
  const plan=nativeTimerAlerts({...t,steps},start+10000,true,start);
  expect(plan).toHaveLength(48);expect(plan.at(-1)).toEqual({at:start+1200000,kind:"timer-end"});
 });
 it("shows total time, no private title, handles pause and opt-in",()=>{
  const active=nativeActivityState(t,start+30000,true,start);
  expect(active).toEqual({active:true,paused:false,rest:false,remaining:100,endAt:start+100000});
  expect(JSON.stringify(active)).not.toContain("Private");
  expect(nativeActivityState({...t,run:false,left:20},0,true,start)).toEqual({active:true,paused:true,rest:false,remaining:90,endAt:0});
  expect(nativeActivityState(t,start+30000,false,start)).toEqual({active:false});
  expect(nativeActivityState(t,start+30000,true,start+100000)).toEqual({active:false});
 });
});
