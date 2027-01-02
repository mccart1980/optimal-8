import {it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession,stopAdaptiveSession,adaptivePreviousContext,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {lastNormalSession,fullButDifferent,whyUnderLastTime,easedWord,firstOnEasedDay,plainNote} from './adaptive-last-normal.js';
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
// A five-day plan where one visit of the same lift has less rest than the others.
const five=()=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'five',version:1,start,age:29,days:['mon','tue','wed','fri','sat'],minutes:90,priority:'engine',experience:'experienced',equipment:['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','bike','treadmill','space'],combat:{tue:'hard',thu:'hard',sat:'moderate'}},{today:start,confirmed:true});
it('a weight under last time comes with its reason, and only when the reason is true',()=>{
 const l0=five(),days=all(l0).filter(s=>s.week<=2).map(s=>({date:s.date,b:s.blocks.find(b=>b.id==='chest-row')})).filter(x=>x.b),[a,b,c]=days.slice(0,3),d=days.find(x=>x.date>c.date&&x.b.restSeconds===c.b.restSeconds);
 expect([a,b,c].map(x=>x.b.restSeconds)).toEqual([120,120,90]);
 let l=train(train(train(l0,a.date,40),b.date,40),c.date,30);for(const s of all(l0).filter(s=>s.date>c.date&&s.date<d.date))l=train(l,s.date,42.5);
 const prev=adaptivePreviousContext(l,'chest-row',d.date);expect(prev.sets[0].weight).toBe(42.5);
 const offer={kind:'increase',kg:32.5},say=(...x)=>whyUnderLastTime(l,...x);
 expect(say(prev,offer,c.date,d.b)).toEqual({said:'You rest less between sets today',date:c.date});
 // not under last time; no weight given; goes by last time itself; the day it goes by was done another way; same way as last time
 for(const x of [[prev,{kg:42.5},c.date,d.b],[prev,null,c.date,d.b],[prev,offer,prev.date,d.b],[prev,offer,null,d.b],[prev,offer,a.date,d.b],[prev,offer,a.date,{...d.b,restSeconds:120}],[null,offer,c.date,d.b]])expect(say(...x)).toBe(null);
 // the other two reasons, and the plain one
 const as=(w,t)=>{const x=structuredClone(l);for(const r of Object.values(x.sessions))for(const k of r.dose.blocks)if(k.id==='chest-row'){if(r.date===prev.date)Object.assign(k,w);if(r.date===c.date)Object.assign(k,t);}return whyUnderLastTime(x,prev,offer,c.date,{...d.b,...t})?.said;};
 expect(as({sets:2,reps:[6,10],restSeconds:120},{sets:3,reps:[6,10],restSeconds:120})).toBe('There are more sets today');
 expect(as({sets:2,reps:[5,8],restSeconds:120},{sets:2,reps:[6,10],restSeconds:120})).toBe('The reps are higher today');
 expect(as({sets:3,reps:[6,10],restSeconds:90},{sets:2,reps:[6,10],restSeconds:120})).toBe('Today’s sets are not the same as last time');
});
it('an eased day says one true thing about the weight, in words and never a number',()=>{
 const t=story(),b=lift(t),last=t.normal.at(-1).date,day=t.easy[0].date,base=before(t);
 const begin=(l,date,o={})=>beginAdaptiveSession(l,date,{today:date,readiness:o.readiness||'G',cleared:true,returningAfterBreak:o.back===true});
 const word=(l,date)=>easedWord(l,adaptivePreviousContext(l,t.lift,date),b,date);
 // the plan's lighter week: lighter than the full session, then no more than the lighter one
 expect(word(begin(base,day),day)).toBe('Lighter week: go lighter than last time.');
 const one=train(base,day,54);if(t.easy[1])expect(word(begin(one,t.easy[1].date),t.easy[1].date)).toBe('Lighter week: no more than last time.');
 // an eased day and the first weeks back, in a normal week
 const some=t.normal.slice(0,-1).reduce((a,s)=>train(a,s.date,60),t.l);
 expect(word(begin(some,last,{readiness:'Y'}),last)).toBe('Easier today: no more than last time.');expect(word(begin(some,last,{back:true}),last)).toBe('First weeks back: go lighter than last time.');
 // nothing on a normal day, with no record, or where there is no weight to speak of
 expect(word(begin(some,last),last)).toBe(null);expect(easedWord(begin(some,last,{readiness:'Y'}),null,b,last)).toBe(null);expect(easedWord(begin(some,last,{readiness:'Y'}),adaptivePreviousContext(some,t.lift,last),{...b,unloaded:true},last)).toBe(null);
 for(const w of ['Lighter week: go lighter than last time.','Easier today: no more than last time.'])expect(w).not.toMatch(/\d/);
});
it('a lift done for the first time on an eased day is told to start light; on a normal day the usual guidance stands',()=>{
 const t=story(),b=lift(t),d=t.normal[0].date,at=(o={})=>beginAdaptiveSession(t.l,d,{today:d,readiness:o.readiness||'G',cleared:true,returningAfterBreak:o.back===true});
 expect(firstOnEasedDay(at({readiness:'Y'}),b,d)).toBe(true);expect(firstOnEasedDay(at({back:true}),b,d)).toBe(true);expect(firstOnEasedDay(at(),b,d)).toBe(false);expect(firstOnEasedDay(t.l,b,d)).toBe(false);expect(firstOnEasedDay(at({readiness:'Y'}),{...b,unloaded:true},d)).toBe(false);
});
it('the saved note of an eased day is shown in plain words, and nothing saved is changed',()=>{
 const t=story(),d=t.normal[1].date,l=train(t.l,t.normal[0].date,60);
 for(const o of [{readiness:'Y'},{readiness:'G',back:true}]){const s=beginAdaptiveSession(l,d,{today:d,readiness:o.readiness,cleared:true,returningAfterBreak:o.back===true}),note=Object.values(s.sessions).find(r=>r.date===d).dose.note;expect(note).toMatch(/old progression/);expect(plainNote(note)).toMatch(/Don’t add weight/);expect(plainNote(note)).not.toMatch(/progression|period|intensity|loads/);}
 expect(plainNote('Something else.')).toBe('Something else.');expect(plainNote(undefined)).toBe(undefined);
});
it('the older full session is left out when it was no heavier than last time',()=>{const t=story();let l=before(t);for(const s of t.easy)l=train(l,s.date,60);expect(lastNormalSession(l,lift(t),t.after.date)).toBe(null);});
