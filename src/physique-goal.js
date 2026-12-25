// The athlete chooses the goal, not their body type from a photo. A private
// reference image is never part of settings, the export or cloud snapshots.
import {musclesOf,partOf} from "./gymday.js";
export const PHYSIQUE_REFERENCE_KEY="o8s-physique-reference";
export const PHYSIQUE_GOALS=[
 ["muscle","Build athletic muscle","A stronger, fuller physique with performance maintained.","spp"],
 ["lean","Leaner and stronger","Improve definition while preserving strength, fuel and recovery.","spp"],
 ["performance","Performance first","Strength, engine and power without a body-shape target.","prep"]
];
export const PHYSIQUE_FOCUS=[
 ["upper","Shoulders, traps and upper back",["shoulders","traps","back"]],
 ["chest","Chest and arms",["chest","biceps","triceps"]],
 ["core","Core and waist strength",["abs","obliques"]],
 ["lower","Legs and glutes",["quads","hamstrings","glutes","calves"]]
];
const goalOf=id=>PHYSIQUE_GOALS.find(g=>g[0]===id);
const n=x=>String(x??"").trim()===""?null:Number(x);
export const validGoal=g=>!!goalOf(g?.goal);
export function cleanPhysiqueGoal(g){
 if(!validGoal(g))return null;
 const focus=g.goal==="performance"?[]:PHYSIQUE_FOCUS.map(x=>x[0]).filter(x=>Array.isArray(g.focus)&&g.focus.includes(x)).slice(0,2);
 const kg=n(g.kg),maintenance=n(g.maintenance);
 return {goal:g.goal,focus,kg:Number.isFinite(kg)&&kg>=40&&kg<=250?kg:null,
   maintenance:Number.isFinite(maintenance)&&maintenance>=1600&&maintenance<=6500?maintenance:null,
   maintenanceSource:g.maintenanceSource==="estimate"?"estimate":"known",
   useTargets:g.useTargets===true,adult:g.adult===true};
}
export const physiqueGoalName=g=>goalOf(g?.goal)?.[1]||"Set your physique goal";
export const physiqueRecommendedProgramme=g=>goalOf(g?.goal)?.[3]||null;
export const focusNames=g=>g?.goal==="performance"?[]:PHYSIQUE_FOCUS.filter(x=>g?.focus?.includes(x[0])).map(x=>x[1]);
export function physiqueCalorieTargets(g,{type,kg,blocked=false,readiness,allowLeanDeficit=false}={}){
 const p=cleanPhysiqueGoal(g);
 // No targets from looks or estimated body-fat. The base is a reported daily
 // calorie intake at stable weight on an ordinary gym day, not a photo guess.
 if(blocked||!p?.adult||!p.useTargets||!p.maintenance||!p.kg)return null;
 const weight=n(kg)??p.kg;
 if(!Number.isFinite(weight)||weight<40||weight>250)return null;
 const activity=type==="hard"?200:type==="rest"?-150:0;
 const goalDelta=p.goal==="muscle"?200:p.goal==="lean"&&allowLeanDeficit&&p.maintenanceSource!=="estimate"&&type!=="hard"&&readiness==="G"?-150:0;
 const protein=Math.round(weight*1.8),fat=Math.round(weight*0.9),carbMin=Math.round(weight*3);
 // Do not sacrifice carbohydrate and fat floors for appearance, and never
 // auto-restrict on a hard day or when recovery is unknown/reduced.
 const floor=4*(protein+carbMin)+9*fat;
 const intended=p.maintenance+activity+goalDelta;
 const kcal=Math.max(floor,Math.round(intended));
 const c=Math.max(carbMin,Math.round((kcal-protein*4-fat*9)/4));
 return {kcal,p:protein,c,f:fat,floor:kcal>intended,cut:0,goalDelta,activity};
}
// Select real exercises in today's prescribed session, not fabricated ones
// or a second workout. Return the strongest main-muscle matches, without
// changing card IDs, reps, running order, pairing, safety or historical logs.
export function physiqueExercisePicks(g,cards){
 const p=cleanPhysiqueGoal(g);
 if(!p||p.goal==="performance"||!p.focus.length)return [];
 const wanted=new Set(PHYSIQUE_FOCUS.filter(f=>p.focus.includes(f[0])).flatMap(f=>f[2]));
 const scored=[];
 for(const card of cards||[]){
  const list=card?.kind==="pair"?card.subs||[]:[card];
  for(const c of list){
   if(!c||!["strength","physique","trunk"].includes(partOf(c)))continue;
   const m=musclesOf(c),score=m.main.filter(x=>wanted.has(x)).length*3;
   if(score>0&&!scored.some(x=>x.name===c.n))scored.push({name:c.n,score});
  }
 }
 return scored.sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.name);
}
