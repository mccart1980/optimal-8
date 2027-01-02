import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession,stopAdaptiveSession,adaptivePreviousContext,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {lastNormalSession,fullButDifferent} from './adaptive-last-normal.js';
const start='2026-12-28',plan=()=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'full',version:1,start,age:30,days:['mon','thu'],minutes:60,priority:'strength',experience:'some',equipment:['barbell','rack','bench-adjustable','dumbbells','trapbar','space'],combat:{}},{today:start,confirmed:true});
const all=l=>l.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase,week:w.week})));
const train=(l,date,kg,{readiness='G',stop=null,returning=false}={})=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true,returningAfterBreak:returning});const id=adaptiveDay(out,date).session.id,r=out.sessions[id];
 for(const b of r.dose.blocks)if(b.sets)for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:kg,reps:b.reps?.[1]??null,rir:b.effort?.min??3,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});else if(!b.intervals)out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:60,completed:true});
 if(stop)return stopAdaptiveSession(out,id,stop);
 try{return completeAdaptiveSession(out,id);}catch{return stopAdaptiveSession(out,id,'time');}
};
// one lift, all its days up to the first day after the first recovery week
const story=()=>{const l=plan(),s=all(l),light=s.find(x=>x.phase==='recovery').week,lift=s.filter(x=>x.week===light-1).flatMap(x=>x.blocks).find(b=>b.reps&&!b.unloaded&&b.effort?.method==='rir'&&s.some(x=>x.week===light&&x.blocks.some(y=>y.id===b.id))&&s.some(x=>x.week===light+1&&x.blocks.some(y=>y.id===b.id))).id,days=s.filter(x=>x.blocks.some(b=>b.id===lift));
 return {l,lift,light,normal:days.filter(x=>x.week<light),easy:days.filter(x=>x.week===light),after:days.find(x=>x.week>light)};};
const lift=t=>t.after.blocks.find(b=>b.id===t.lift);
const before=({l,normal})=>normal.reduce((a,s)=>train(a,s.date,60),l);

it('after a lighter week it finds the full session before it',()=>{
 const t=story();let l=before(t);for(const s of t.easy)l=train(l,s.date,54);
 expect(adaptivePreviousContext(l,t.lift,t.after.date).sets[0].weight).toBe(54);
 const full=lastNormalSession(l,lift(t),t.after.date);expect(full.date).toBe(t.normal.at(-1).date);expect(full.sets.every(x=>x.weight===60)).toBe(true);
});
it('after an eased amber day it finds the full session before it',()=>{
 const t=story(),last=t.normal.at(-1);let l=t.normal.slice(0,-1).reduce((a,s)=>train(a,s.date,60),t.l);l=train(l,last.date,50,{readiness:'Y'});
 const prev=adaptivePreviousContext(l,t.lift,t.easy[0].date);expect(prev.date).toBe(last.date);expect(lastNormalSession(l,lift(t),t.easy[0].date).date).toBe(t.normal.at(-2).date);
});
it('says nothing when last time was already a full session, or there is no record',()=>{
 const t=story(),l=before(t);expect(lastNormalSession(l,lift(t),t.easy[0].date)).toBe(null);expect(lastNormalSession(t.l,lift(t),t.normal[0].date)).toBe(null);
});
it('says nothing once they have stopped for pain or illness, or come back from a break, since that session',()=>{
 for(const how of [{stop:'pain'},{stop:'illness'},{returning:true}]){const t=story();let l=before(t);l=train(l,t.easy[0].date,54,how);for(const s of t.easy.slice(1))l=train(l,s.date,54);expect([how,lastNormalSession(l,lift(t),t.after.date)]).toEqual([how,null]);}
});
it('only ever shows the form of the lift planned today: another variation is not its record',()=>{
 const t=story();let l=before(t);for(const s of t.easy)l=train(l,s.date,54);const b=lift(t),other={...b,variant:'another variation'};
 expect(lastNormalSession(l,b,t.after.date)).not.toBe(null);expect(lastNormalSession(l,other,t.after.date)).toBe(null);
 // the lighter day was in today's form, the full session before it in another one
 const full=t.normal.at(-1).date,mixed=structuredClone(l);for(const r of Object.values(mixed.sessions))if(r.date<=full)for(const x of r.dose.blocks)if(x.id===t.lift)x.variant='another variation';
 expect(lastNormalSession(mixed,b,t.after.date)).toBe(null);
});
it('says nothing once there has been a red or ill day, or a stop for another reason, in any workout since',()=>{
 const t=story();let l=before(t);for(const s of t.easy)l=train(l,s.date,54);const day=t.easy.at(-1).date,at=f=>{const x=structuredClone(l);f(Object.values(x.sessions).find(r=>r.date===day));return lastNormalSession(x,lift(t),t.after.date);};
 expect(at(()=>{})).not.toBe(null);for(const f of [r=>{r.readiness='R';},r=>{r.readiness='ill';},r=>{r.dose.actualDose='hold';},r=>{r.stopReason='other';}])expect(at(f)).toBe(null);
});
it('says nothing about a session from long ago',()=>{
 const t=story();let l=train(t.l,t.normal[0].date,60);l=train(l,t.easy.at(-1).date,54);
 const far=all(l).filter(x=>x.blocks.some(b=>b.id===t.lift)).find(x=>(Date.parse(x.date)-Date.parse(t.normal[0].date))/864e5>35);expect(lastNormalSession(l,lift(t),far.date)).toBe(null);
});
it('is a record to look at: the advice and every saved record are the same with it',()=>{
 const t=story();let l=before(t);for(const s of t.easy)l=train(l,s.date,54);const was=JSON.stringify(l),b=t.after.blocks.find(x=>x.id===t.lift),a=JSON.stringify(adaptiveProgressionAdvice(l,t.lift,t.after.date,b,{readiness:'G'}));
 lastNormalSession(l,lift(t),t.after.date);expect(JSON.stringify(l)).toBe(was);expect(JSON.stringify(adaptiveProgressionAdvice(l,t.lift,t.after.date,b,{readiness:'G'}))).toBe(a);
});
it('a full session with other sets or reps is not called a lighter or shorter one',()=>{
 const t=story(),l=before(t),last=t.normal.at(-1),b=last.blocks.find(x=>x.id===t.lift),prev=adaptivePreviousContext(l,t.lift,t.easy[0].date);
 expect(fullButDifferent(l,prev,{...b,sets:b.sets+1})).toBe(true);expect(fullButDifferent(l,prev,{...b,reps:[3,5]})).toBe(true);expect(fullButDifferent(l,prev,b)).toBe(false);
 const easy=train(l,t.easy[0].date,54);expect(fullButDifferent(easy,adaptivePreviousContext(easy,t.lift,t.after.date),b)).toBe(false);
 const amber=train(t.normal.slice(0,-1).reduce((a,s)=>train(a,s.date,60),t.l),last.date,50,{readiness:'Y'});expect(fullButDifferent(amber,adaptivePreviousContext(amber,t.lift,t.easy[0].date),{...b,sets:b.sets+1})).toBe(false);
});
