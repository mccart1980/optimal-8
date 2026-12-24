import React from "react";
import {describe,it,expect,afterEach,vi} from "vitest";
import {render,screen,cleanup,fireEvent,within} from "@testing-library/react";
import {workoutSummary,bestSummaryLabel} from "./summary.js";
import {WorkoutSummary} from "./summary-ui.jsx";
import {twoPointComparison} from "./performance-centre.jsx";
import PerformanceCentre from "./performance-centre.jsx";
import {Trend,Stat} from "./charts.jsx";
import {parseFighterBackup} from "./backup-check.js";
afterEach(()=>{cleanup();document.documentElement.removeAttribute("data-colours");vi.restoreAllMocks()});
const now="2026-12-14",prev="2026-12-07";
const entry=(d,w,n=2)=>({d,sets:Array.from({length:n},(_,i)=>({ok:true,w,r:3,loggedAt:Date.parse(d+"T05:0"+(i+1)+":00Z")}))});
const complete={
  "mSw6-mon-squat":entry(prev,100),"mSw6-mon-rdl":entry(prev,70),
  "mSw7-mon-squat":entry(now,110),"mSw7-mon-rdl":entry(now,75)
};
const plan=[{id:"squat",planned:2,done:2},{id:"rdl",planned:2,done:2}];
const sum=(log=complete,P=plan,extra={})=>workoutSummary({log,day:now,plan:P,modeOf:()=>"kg",bw:80,priorEvidence:{plan,allExercises:true},...extra});
describe("Revision 12 workload comparison",()=>{
 it("rejects an incomplete session even if exactly the same lifts have been logged",()=>{
  const log={...complete,"mSw7-mon-squat":entry(now,110,1),"mSw7-mon-rdl":entry(now,75,1)};
  expect(sum(log,[{id:"squat",planned:2,done:1},{id:"rdl",planned:2,done:1}]).loadComparison).toBeNull();
 });
 it("never shows a difference in the rendered partial-session summary",()=>{
  const S=sum(complete,[{id:"squat",planned:4,done:2},{id:"rdl",planned:4,done:2}]);
  render(<WorkoutSummary S={S} ended onClose={()=>{}} onToday={()=>{}} onFood={()=>{}}/>);
  expect(screen.getByTestId("summary-title").textContent).toBe("SESSION ENDED");
  expect(screen.getByTestId("summary-load-delta").textContent).toContain("Not comparable yet: 4 of 8 sets logged");
  expect(screen.getByTestId("summary-load-delta").textContent).not.toMatch(/[+−]\d/);
 });
 it("allows full matching sessions and shows exact delta in the actual summary",()=>{
  const S=sum();expect(S.loadComparison).toEqual({d:prev,previous:1020,delta:90});
  render(<WorkoutSummary S={S} ended onClose={()=>{}} onToday={()=>{}} onFood={()=>{}}/>);
  expect(screen.getByTestId("summary-title").textContent).toBe("SESSION COMPLETE");
  expect(screen.getByTestId("summary-load-delta").textContent).toContain("+90 kg");
  expect(screen.getByTestId("summary-load-delta").textContent).toContain("Same weighted lifts and set counts");
 });
 it("rejects prior count mismatch, different lifts, unknown plan and missing weighted readings",()=>{
  expect(sum({...complete,"mSw6-mon-rdl":entry(prev,70,3)}).loadComparison).toBeNull();
  const diff={...complete};delete diff["mSw6-mon-rdl"];diff["mSw6-mon-bench"]=entry(prev,70);
  expect(sum(diff).loadComparison).toBeNull();
  expect(sum(complete,[]).loadComparison).toBeNull();
  expect(sum(complete,plan,{allExercises:false}).loadComparison).toBeNull();
  expect(sum({...complete,"mSw7-mon-rdl":{...entry(now,75),sets:[{ok:true,w:75,r:3},{ok:true,r:3}]}}).loadComparison).toBeNull();
 });
 it("requires matching sets for each lift, not merely the total set count",()=>{
  expect(sum({...complete,"mSw6-mon-squat":entry(prev,100,1),"mSw6-mon-rdl":entry(prev,70,3)}).loadComparison).toBeNull();
 });
});
describe("Revision 12 actual session time and bests",()=>{
 it("measures from an actual logged set when start was not entered",()=>{
  const S=sum(complete,plan,{end:5*60+40,endTs:Date.parse(now+"T05:40:00Z"),allowLogTime:true});
  expect(S.timeSource).toBe("first-set");expect(S.mins).toBe(39);
 });
 it("never invents a start when timestamp absent; explicit valid start wins",()=>{
  const S=sum(complete,plan,{start:null,end:340,allowLogTime:true});expect(S.mins).toBeNull();
  expect(sum(complete,plan,{start:300,end:340,endTs:Date.parse(now+"T05:40:00Z"),allowLogTime:true}).mins).toBe(40);
  render(<WorkoutSummary S={S} ended onClose={()=>{}} onToday={()=>{}} onFood={()=>{}} onStartTime={vi.fn()}/>);
  expect(screen.getByTestId("summary-set-start").textContent).toContain("Set actual start time");
  fireEvent.click(screen.getByRole("button",{name:"Set actual start time"}));
  expect(screen.getByLabelText("Actual session start")).toBeTruthy();
 });
 it("names weighted estimates and count records without conflating them",()=>{
  expect(bestSummaryLabel([{md:"kg"},{md:"add"},{md:"bw"}])).toBe("2 estimated strength bests · 1 count best");
 });
});
describe("Revision 12 two readings, no misleading graph",()=>{
 it("keeps the observed precision and actual relative change",()=>{
  expect(twoPointComparison([2.65,2.89],"km")).toBe("2.65 → 2.89 km (+9.1%)");
  expect(twoPointComparison([0,12],"cm")).toBe("0 → 12 cm");
  expect(twoPointComparison([140,130],"kg")).toBe("140 → 130 kg (−7.1%)");
 });
 it("all two-reading performance cards contain a single value comparison",()=>{
  const measure=(n,unit,a,b)=>({n,unit,dir:"up",rows:[{week:2,v:a},{week:3,v:b}],was:{week:2,v:a},last:{week:3,v:b},move:1});
  const lines=[["strength","Strength",{ms:[measure("Squat","kg",130,140)]}],["power","Power",{ms:[measure("Broad jump","cm",200,214)]}],["engine","Engine",{ms:[measure("Distance","km",2.65,2.89)]}]];
  render(<PerformanceCentre lines={lines} weights={[]} body={[]} morning={{}} today={now} log={{}} modeOf={()=>"kg"} bw={80}/>);
  for(const id of ["strength","power","engine"]){
   const card=document.querySelector('[data-performance="'+id+'"]');
   expect(within(card).getByTestId("tile-two-readings")).toBeTruthy();
   expect(card.querySelector('svg[viewBox="0 0 104 28"]')).toBeNull();
  }
  const strength=document.querySelector('[data-performance="strength"]');
  expect(strength.textContent.match(/\+7\.7%/g)).toHaveLength(1);
 });
 it("a two-point detail and stat show numbers rather than a plot in Fighter",()=>{
  document.documentElement.dataset.colours="fighter";
  render(<><Trend data={[["7 Dec",100],["14 Dec",110]]} unit="kg"/><Stat label="Weight" value="82" unit="kg" values={[83,82]} d={-1}/></>);
  expect(screen.getByTestId("trend-two-readings").textContent).toContain("100 → 110 kg (+10%)");expect(screen.getByTestId("stat-two-readings").textContent).toContain("83 → 82 kg (−1.2%)");
 });
});
describe("Revision 12 backup protection",()=>{
 const valid={st:{v12:true,v16:true},done:{"mSw7-mon":["squat"]},log:complete,notes:{"Gym":"Keep form"},maxHist:[],morning:{[now]:{rhr:60}},photos:{},food:[]};
 it("preserves real snapshots including notes, records and settings",()=>expect(parseFighterBackup(JSON.stringify(valid))).toEqual(valid));
 it("allows recognised historic backup snapshots without newer fields",()=>expect(parseFighterBackup(JSON.stringify({st:{start:"2026-11-02",v12:true},maxes:{squat:140}})).maxes.squat).toBe(140));
 it("rejects empty JSON, unrelated JSON, malformed objects and malformed sets before any restore",()=>{
  for(const txt of ["{}","[]","null",'{"name":"something"}','{"st":{},"done":{},"log":[]}',JSON.stringify({...valid,log:{a:{sets:"bad"}}}),JSON.stringify({...valid,done:{a:"bad"}})]){
   expect(()=>parseFighterBackup(txt)).toThrow();
  }
 });
});
