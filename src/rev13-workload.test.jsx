import React from "react";
import {describe,it,expect,afterEach} from "vitest";
import {render,screen,cleanup} from "@testing-library/react";
import {compareWorkload,sessionState,workingByLift} from "./session-workload.js";
import {workoutSummary} from "./summary.js";
import PerformanceCentre,{periodReport} from "./performance-centre.jsx";
afterEach(cleanup);
const day="2026-12-14",priorDay="2026-12-07";
const rows=(n,w=100)=>Array.from({length:n},()=>({ok:true,w,r:3}));
const entry=(d,n,w)=>({d,sets:rows(n,w)});
const log={"mSw7-mon-squat":entry(day,3,110),"mSw6-mon-squat":entry(priorDay,3,100),"mSw7-mon-rdl":entry(day,2,75),"mSw6-mon-rdl":entry(priorDay,2,70)};
const plan=[{id:"squat",planned:3,done:3,weighted:true},{id:"rdl",planned:2,done:2,weighted:true}];
const completed={scheduled:true,plan,allExercises:true};
const match=(l=log,a=completed,b=completed)=>compareWorkload({log:l,day,priorDay,current:a,previous:b,modeOf:()=>"kg",label:"7 Dec"});
describe("R13 one workload rule",()=>{
 it("compares matched completed plans and exact load",()=>expect(match().comparison).toEqual({d:priorDay,previous:1320,delta:120}));
 it("explains partial actual sets, even when every exercise is ticked",()=>{
  expect(match({...log,"mSw7-mon-rdl":entry(day,1,75)}).reason).toBe("4 of 5 sets logged");
  expect(match({...log,"mSw7-mon-squat":entry(day,0,100)}).reason).toBe("2 of 5 sets logged");
 });
 it("requires real completion on both sides",()=>{
  expect(match(log,completed,{...completed,allExercises:false}).reason).toBe("7 Dec wasn't completed");
  expect(match(log,completed,null).reason).toBe("7 Dec wasn't completed");
  expect(match(log,{...completed,allExercises:false}).reason).toBe("not all planned exercises were completed");
 });
 it("explains changed set counts in a fully logged prior plan",()=>{
  const b={...completed,plan:[{...plan[0],planned:4},plan[1]]};
  expect(match({...log,"mSw6-mon-squat":entry(priorDay,4,100)},completed,b).reason).toBe("set counts changed from 7 Dec");
 });
 it("rejects a swapped lift, even if the total matches",()=>{
  const prior={...completed,plan:[plan[0],{...plan[1],id:"bench"}]};
  const l={...log,"mSw6-mon-bench":entry(priorDay,2,70)};delete l["mSw6-mon-rdl"];
  expect(match(l,completed,prior).reason).toBe("different lifts from 7 Dec");
 });
 it("rejects extra sets, redistribution, and unexpected weighted lifts",()=>{
  expect(match({...log,"mSw6-mon-squat":entry(priorDay,4,100)}).reason).toBe("set counts changed from 7 Dec");
  expect(match({...log,"mSw7-mon-bench":entry(day,1,80)}).reason).toBe("different lifts from 7 Dec");
  expect(match({...log,"mSw7-mon-squat":entry(day,4,110),"mSw7-mon-rdl":entry(day,1,75)}).comparison).toBeNull();
 });
 it.each(["",0,null])("rejects missing or zero weighted load %s",w=>{
  const l={...log,"mSw7-mon-rdl":entry(day,2,w)};
  expect(match(l).reason).toBe("load or reps not recorded for every weighted set");
 });
 it("bodyweight and timed holds do not add fabricated load, but count for completion",()=>{
  const a={...completed,plan:[...plan,{id:"hold",planned:1,weighted:false}]};
  const l={...log,"mSw7-mon-hold":entry(day,1,0),"mSw6-mon-hold":entry(priorDay,1,"")};
  expect(match(l,a,a).comparison.delta).toBe(120);
  delete l["mSw7-mon-hold"]; expect(match(l,a,a).comparison).toBeNull();
 });
 it("excludes warm-up sets even when stored with a working exercise",()=>{
  const l={...log,"mSw7-mon-squat":{d:day,sets:[...rows(3,110),{ok:true,w:50,r:10,warmup:true}]}};
  expect(match(l).comparison.delta).toBe(120);
 });
 it("a partial current day never displays a weekly or rolling-period workload comparison",()=>{
  const l={...log,"mSw7-mon-rdl":entry(day,1,75)};
  const evidence=d=>d===day||d===priorDay?completed:null;
  for(const period of ["week","month"]){
   const r=periodReport({log:l,today:day,modeOf:()=>"kg",bw:80,period,sessionEvidence:evidence});
   expect(r.workload).toEqual({reason:"Today's session isn't finished yet"});expect(r.open).toBe(true);
  }
  render(<PerformanceCentre lines={[]} weights={[]} body={[]} morning={{}} today={day} log={l} modeOf={()=>"kg"} bw={80} sessionEvidence={evidence}/>);
  expect(screen.getByTestId("weekly-workload").textContent).toBe("Recorded load × repsToday's session isn't finished yet");
  expect(screen.getByTestId("weekly-open").textContent).toContain("Today is still open");
 });
 it("full weekly report shows only matched completed pairs",()=>{
  const r=periodReport({log,today:day,modeOf:()=>"kg",bw:80,period:"week",sessionEvidence:d=>d===day||d===priorDay?completed:null});
  expect(r.workload).toEqual({now:1440,was:1320,pairs:1});
 });
 it("includes the warm-up time from explicit session start, with first-set fallback and manual override",()=>{
  const endTs=Date.parse(day+"T05:40:00Z"),actualStart={ts:Date.parse(day+"T05:00:00Z")};
  const L={...log,"mSw7-mon-rdl":{d:day,sets:rows(2,75).map(t=>({...t,loggedAt:Date.parse(day+"T05:20:00Z")}))}};
  const opts={log:L,day,plan,modeOf:()=>"kg",bw:80,end:340,endTs,allowLogTime:true,priorEvidence:completed};
  expect(workoutSummary({...opts,actualStart}).timeSource).toBe("session-start");
  expect(workoutSummary({...opts,actualStart}).mins).toBe(40);
  expect(workoutSummary(opts).timeSource).toBe("first-set");expect(workoutSummary(opts).mins).toBe(20);
  expect(workoutSummary({...opts,actualStart,start:290}).mins).toBe(50);
 });
});
