import React from "react";
import {describe,it,expect,afterEach,vi} from "vitest";
import {render,screen,cleanup,fireEvent,within,waitFor} from "@testing-library/react";
import App,{sessionCatalog} from "./App.jsx";
import {workoutSummary} from "./summary.js";
import {WorkoutSummary} from "./summary-ui.jsx";
import PerformanceCentre from "./performance-centre.jsx";
import {exerciseDisplayName} from "./exercise-names.js";
afterEach(()=>{cleanup();vi.useRealTimers();localStorage.clear()});
const day="2026-12-14",priorDay="2026-12-07";
const rows=(n,w=100,r=5)=>Array.from({length:n},()=>({ok:true,w,r}));
const entry=(d,n,w,r)=>({d,sets:rows(n,w,r)});
const log={"mSw7-mon-squat":entry(day,3,110),"mSw6-mon-squat":entry(priorDay,3,100),"mSw7-mon-rdl":entry(day,2,75),"mSw6-mon-rdl":entry(priorDay,2,70)};
const plan=[{id:"squat",planned:3,done:3,weighted:true},{id:"rdl",planned:2,done:2,weighted:true}];
const complete={scheduled:true,plan,allExercises:true};
const base={log,day,plan,allExercises:true,priorEvidence:complete,modeOf:()=> "kg",bw:80};
const draw=opts=>render(<WorkoutSummary S={workoutSummary({...base,...opts})} ended onClose={()=>{}} onToday={()=>{}} onFood={()=>{}}/>);
describe("R14 workload copy, real exercise names and planned cards",()=>{
 it("uses 'yet' only for genuinely unfinished current work",()=>{
   draw({log:{...log,"mSw7-mon-rdl":entry(day,1,75)},plan:[plan[0],{...plan[1],done:1}]});
   expect(screen.getByTestId("summary-load-delta")).toHaveTextContent("Not comparable yet: 4 of 5 sets logged");
   cleanup();draw({allExercises:false,incompleteExercises:1});
   expect(screen.getByTestId("summary-load-delta")).toHaveTextContent("Not comparable yet: not all planned exercises were completed");
   expect(screen.getByTestId("sum-sets")).toHaveTextContent("1 planned exercise not done");
   expect(screen.getByTestId("sum-sets")).not.toHaveTextContent("Every one");
   cleanup();draw({allExercises:false,incompleteExercises:3});
   expect(screen.getByTestId("sum-sets")).toHaveTextContent("3 planned exercises not done");
   cleanup();draw({allExercises:false});
   expect(screen.getByTestId("sum-sets")).toHaveTextContent("Planned exercises not completed");
   cleanup();draw({});
   expect(screen.getByTestId("sum-sets")).toHaveTextContent("Every one");
 });
 it.each([
  ["prior session incomplete",{priorEvidence:{...complete,allExercises:false}},"7 Dec wasn't completed"],
  ["different lifts",{priorEvidence:{...complete,plan:[plan[0],{...plan[1],id:"bench"}]},log:{...log,"mSw6-mon-rdl":entry(priorDay,0,70),"mSw6-mon-bench":entry(priorDay,2,70)}},"different lifts from 7 Dec"],
  ["set counts",{priorEvidence:{...complete,plan:[{...plan[0],planned:4},plan[1]]},log:{...log,"mSw6-mon-squat":entry(priorDay,4,100)}},"set counts changed from 7 Dec"],
  ["missing load",{log:{...log,"mSw7-mon-rdl":entry(day,2,"")}},"load or reps not recorded for every weighted set"],
  ["bodyweight only",{plan:[{id:"hold",planned:1,done:1,weighted:false}],priorEvidence:{...complete,plan:[{id:"hold",planned:1,weighted:false}]},modeOf:()=>"bw",log:{"mSw7-mon-hold":entry(day,1,0),"mSw6-mon-hold":entry(priorDay,1,0)}},"no weighted lifts to compare"]
 ])("uses definitive copy for %s",(_,opts,reason)=>{
  draw(opts);const line=screen.getByTestId("summary-load-delta");
  expect(line).toHaveTextContent("Not comparable: "+reason);expect(line).not.toHaveTextContent("Not comparable yet");
 });
 it("uses real names and one heading for weighted bests, and separates repetition bests",()=>{
  const ids=["squat","rdl","pp","tbdl","chin","bench","s_pullup","unknown_legacy"];
  const data={};
  ids.forEach((id,i)=>{
   const mode=id==="s_pullup"?"bw":"kg",d=entry(day,1,105,mode==="bw"?6:5),p=entry(priorDay,1,100,5);
   // Recreate the review's deliberately raw synthetic labels, as well as old nameless records.
   if(i%2===0)d.n=id;
   data["mSw7-mon-"+id]=d;data["mSw6-mon-"+id]=p;
  });
  render(<PerformanceCentre lines={[]} weights={[]} body={[]} morning={{}} today={day} log={data} modeOf={id=>id==="s_pullup"?"bw":"kg"} bw={80}/>);
  const bests=screen.getByTestId("weekly-bests");
  expect(bests).toHaveTextContent("Estimated strength bests · 7");
  expect(bests).toHaveTextContent("Count bests · 1");
  expect(bests.textContent.match(/Estimated strength bests/g)).toHaveLength(1);
  expect(bests.textContent).not.toContain("ESTIMATED STRENGTH BEST");
  const names=[...bests.querySelectorAll("[data-testid=weekly-best-row] b")].map(x=>x.textContent);
  expect(names).toEqual(["Back squat","Romanian deadlift","Push press","Trap bar deadlift","Weighted chin-up","Bench press","Exercise name unavailable","Pull-up"]);
  for(const id of ids)expect(names).not.toContain(id);
  expect(exerciseDisplayName("pausesq","Pause Squat")).toBe("Pause Squat");
 });
 it("covers the app's own lift catalog even when a legacy log stores no display name",()=>{
  const ids=new Set(sessionCatalog().flatMap(x=>[x,...x.subs]).filter(x=>["lift","top"].includes(x.kind)&&x.itemId).map(x=>x.itemId));
  expect(ids.size).toBeGreaterThan(100);
  for(const id of ids){expect(exerciseDisplayName(id)).not.toBe(id);expect(exerciseDisplayName(id)).not.toBe("Exercise name unavailable")}
 });
});
const SPP={booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const settings={macroBase:1,iron:false,sound:false,autoRest:false,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",colours:"fighter",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:{...SPP,spp:false}},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};
const key="mSw7-mon-actual-start",saved=()=>JSON.parse(localStorage.getItem("o8s-log")||"{}");
const gym=()=>document.querySelector('[data-page="GYM"]');
const setMoment=(h,m)=>vi.setSystemTime(new Date(2026,11,14,h,m,0));
async function boot(extra={}){
 vi.useFakeTimers({toFake:["Date"]});localStorage.clear();setMoment(7,0);
 localStorage.setItem("o8s-migrated","true");
 localStorage.setItem("o8s-settings",JSON.stringify(settings));
 localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60}));
 for(const [k,v] of Object.entries(extra))localStorage.setItem(k,JSON.stringify(v));
 render(<App/>);await waitFor(()=>expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
describe("R14 real session entry and automatic elapsed time",()=>{
 it("standalone readiness peek does not start; explicit start at 09:10 includes readiness and warm-up, not the first set",async()=>{
   await boot();
   fireEvent.click(screen.getByTestId("readiness"));
   await waitFor(()=>expect(gym()).toBeTruthy());
   await waitFor(()=>expect(within(gym()).getByTestId("gym-inline-check")).toBeVisible());
   expect(saved()[key]).toBeUndefined();
   fireEvent.click(within(gym()).getByTestId("page-back"));
   // A repeated peek after leaving must open a fresh check without recording a start.
   fireEvent.click(screen.getByTestId("readiness"));
   await waitFor(()=>expect(within(gym()).getByTestId("gym-inline-check")).toBeVisible());
   expect(saved()[key]).toBeUndefined();
   fireEvent.click(within(gym()).getByTestId("page-back"));
   setMoment(9,10);
   fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
   fireEvent.click(within(gym()).getByTestId("hero-go"));
   await waitFor(()=>expect(saved()[key]?.at).toBe("09:10"));
   fireEvent.click(within(gym()).getByTestId("readiness-all-no"));
   fireEvent.click(within(gym()).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
   setMoment(9,20);
   // Navigate to the actual squat card and log the first real set.
   fireEvent.click(within(screen.getByTestId("action-bar")).getByRole("button",{name:"Back to the page"}));
   const squat=gym().querySelector('[data-flow-name="Back Squat"]');
   fireEvent.click(within(squat).getAllByRole("button")[1]);
   const card=screen.getByTestId("now-card");
   fireEvent.click(card.querySelector('[data-set-log]'));
   expect(saved()["mSw7-mon-squat"].sets[0].loggedAt).toBe(new Date(2026,11,14,9,20,0).getTime());
   expect(saved()[key].at).toBe("09:10");
   fireEvent.click(within(screen.getByTestId("action-bar")).getByRole("button",{name:"Back to the page"}));
   setMoment(10,0);
   fireEvent.click(within(screen.getByTestId("end-row")).getByRole("button",{name:"End the workout and see its summary"}));
   fireEvent.click(within(screen.getByTestId("end-ask")).getByRole("button",{name:"END ANYWAY"}));
   await waitFor(()=>expect(screen.getByTestId("sum-time")).toHaveTextContent("50 min"));
   expect(screen.getByTestId("sum-time")).toHaveTextContent("From session start · 09:10 to 10:00");
   expect(screen.getByTestId("sum-time")).not.toHaveTextContent("180 min");
 },30000);
});
