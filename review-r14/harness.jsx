import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {applyTheme,FONTS,C} from "./src/ui.jsx";
import PerformanceCentre from "./src/performance-centre.jsx";
import {WorkoutSummary} from "./src/summary-ui.jsx";
import {workoutSummary} from "./src/summary.js";
import {ShowMe} from "./src/showme.jsx";
applyTheme("dark","fighter");
const style=document.createElement("style");style.textContent=FONTS;document.head.append(style);
const DAY="2026-12-14", PRIOR="2026-12-07";
const query=new URLSearchParams(location.search), kind=query.get("case")||"weekly-partial";
const count=(id,n,weighted=true)=>({id,planned:n,weighted});
const standard=[count("squat",5),count("rdl",4),count("bench",4),count("pp",4),count("tbdl",4),count("chin",4),count("hold",4,false),count("plank",4,false)];
const modeOf=id=>["hold","plank"].includes(id)?"bw":"kg";
const rows=(n,w)=>Array.from({length:n},()=>({ok:true,w,r:5}));
const dkey=d=>d===DAY?"mSw7-mon-":"mSw6-mon-";
const log={};const add=(day,id,n,w)=>{log[dkey(day)+id]={d:day,n:id,sets:rows(n,w)}};
let plan=standard.map(x=>({...x})),previousPlan=standard.map(x=>({...x})),complete=true,priorComplete=true;
for(const x of standard){add(DAY,x.id,x.planned,x.weighted?105:0);add(PRIOR,x.id,x.planned,x.weighted?100:0)}
if(kind.includes("partial")){Object.keys(log).filter(k=>k.startsWith(dkey(DAY))).forEach(k=>delete log[k]);add(DAY,"squat",2,105);complete=false;}
if(kind==="prior-not-complete"){priorComplete=false;}
if(kind==="different-lifts"){previousPlan=previousPlan.map(x=>x.id==="bench"?{...x,id:"floorpress"}:x);delete log[dkey(PRIOR)+"bench"];add(PRIOR,"floorpress",4,100);}
if(kind==="set-counts"){previousPlan=previousPlan.map(x=>x.id==="squat"?{...x,planned:6}:x);add(PRIOR,"squat",6,100);}
if(kind==="missing-load"){log[dkey(DAY)+"bench"].sets[0].w="";}
if(kind==="not-all-exercises"){complete=false;}
if(kind==="no-weighted"){plan=[count("hold",4,false)];previousPlan=[count("hold",4,false)];for(const k of Object.keys(log))delete log[k];add(DAY,"hold",4,0);add(PRIOR,"hold",4,0);}
const current={scheduled:true,plan,allExercises:complete}, previous={scheduled:true,plan:previousPlan,allExercises:priorComplete};
const sessionEvidence=d=>d===DAY?current:d===PRIOR?previous:null;
const summaryPlan=plan.map(x=>({...x,done:Math.min(x.planned,log[dkey(DAY)+x.id]?.sets.length||0)}));
function Preview(){
 const [start,setStart]=useState(null);
 if(kind.startsWith("getup_"))return <ShowMe fig={{id:kind,flip:false}} onClose={()=>{}}/>;
 if(kind.startsWith("weekly"))return <PerformanceCentre lines={[]} weights={[]} body={[]} morning={{}} weekStats={{done:complete?1:0,planned:6,due:1,doneDue:complete?1:0,todayPlanned:true,todayDone:complete}} today={DAY} log={log} modeOf={modeOf} bw={80} sessionEvidence={sessionEvidence} onOpen={()=>{}}/>;
 const S=workoutSummary({log,day:DAY,modeOf,bw:80,plan:summaryPlan,allExercises:complete,incompleteExercises:kind==="not-all-exercises"?1:undefined,priorEvidence:previous,start,end:600,endTs:Date.parse(DAY+"T10:00:00Z"),allowLogTime:true});
 return <WorkoutSummary S={S} title="Example Monday session" sub="14 DEC · ENDED 10:00" ended onClose={()=>{}} onToday={()=>{}} onFood={()=>{}} onStartTime={value=>{const [h,m]=value.split(":").map(Number);setStart(h*60+m);return true;}}/>;
}
document.body.style.margin="0";
createRoot(document.getElementById("root")).render(<div className="o8-root" style={{maxWidth:640,margin:"0 auto",padding:12,background:C.ink,color:C.chalk}}><Preview/></div>);
