import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgressionAdvice,adaptivePreviousContext,sessionMetInFull} from './adaptive-ledger.js';
import {swapAdaptiveBlockToday,unswapAdaptiveBlockToday,markAdaptiveShort} from './adaptive-records.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {ADAPTIVE_CATALOG,exerciseAvailable} from './adaptive-catalog.js';
import {liftRead} from './adaptive-session-wins.js';
import {loadStepKey} from './adaptive-load-steps.js';
import {kitSwapFor,kitSwapValid,plannedLiftView,standInDayBefore,KIT_SWAP_KINDS,KIT_SWAPS_MOST,MAIN_LIFTS} from './adaptive-kit-swap.js';

/* KIT TAKEN: A STAND-IN FOR TODAY ONLY (owner's brief, 1 January 2027, 20:06, item 2; Claude). Invented athletes.
   The stand-in is the plan builder's own answer, taken only when it is the same kind of work and movement, needs
   only kit the athlete has, takes no longer and asks no harder an effort. The plan is never changed. The sets are
   saved under the exercise actually done. The weight rules are not changed by any of this. */
const start='2026-12-28',kit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'swap',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment:kit,combat:{}};
const make=(over={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,...over},{today:start,confirmed:true});
const base=make(),plan=base.plans[0],all=plan.weeks.flatMap(w=>w.sessions),[mon1,wed1,fri1,mon2,wed2,fri2,mon3]=all;
const idOf=(l,date)=>adaptiveDay(l,date).session.id,rec=(l,date)=>l.sessions[idOf(l,date)];
const begin=(l,date,readiness='G')=>beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});
const logBlock=(l,id,b,kg=60)=>{
 if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=logAdaptiveInterval(l,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});return l;}
 if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:b.unloaded||b.kind==='core'?null:kg,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});return l;}
 return logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
};
const finish=(l,date,kg=()=>60)=>{const id=idOf(l,date);for(const b of l.sessions[id].dose.blocks)if(!Object.values(l.sessions[id].sets).some(s=>s.exerciseId===b.id)&&!l.sessions[id].blocks[b.id])l=logBlock(l,id,b,kg(b));return completeAdaptiveSession(l,id);};
const train=(l,date,kg)=>finish(begin(l,date),date,kg);
const swapped=(l,date,from,p=plan,age=30)=>{l=begin(l,date);return swapAdaptiveBlockToday(l,idOf(l,date),from,kitSwapFor(p,date,from,age));};
const week1=()=>[mon1,wed1,fri1].reduce((l,s)=>train(l,s.date),base);
const say=a=>JSON.stringify({s:a.suggestion??null,g:a.guide??null,c:a.suggestion||a.guide?null:a.context??null});
const canon=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
const setBased=s=>s.blocks.filter(b=>b.sets);

describe('Kit taken: what the app offers',()=>{
 it('the stand-in for a barbell squat is another squat of the same kind, at the same sets, no longer and no harder',()=>{
  const from=mon1.blocks.find(b=>b.id==='back-squat'),to=kitSwapFor(plan,mon1.date,'back-squat',30);
  expect(to).toBeTruthy();expect(to.id).not.toBe('back-squat');
  expect([to.kind,to.pattern,to.sets]).toEqual([from.kind,from.pattern,from.sets]);
  expect(to.minutes).toBeLessThanOrEqual(from.minutes);expect(to.effort.min).toBeGreaterThanOrEqual(from.effort.min);
  expect(mon1.blocks.some(b=>b.id===to.id)).toBe(false);
 });
 it('every stand-in offered to forty invented athletes passes every rule, and the day never gets longer',()=>{
  const days=[['mon','thu'],['mon','wed','fri'],['tue','thu','sat'],['mon','tue','thu','fri']],mins=[30,45,60,90],pri=['strength','balanced','physique','engine','power'],exp=['new','some','experienced'];
  const kits=[kit,['dumbbells','bench-adjustable'],['dumbbells','bench-flat','barbell','rack'],['dumbbells','bench-adjustable','pullup','pullup-ready','cable','legcurl'],kit.filter(x=>x!=='trapbar'&&x!=='rack')];
  let built=0,offers=0,none=0;
  for(let i=0;i<40;i++){
   const over={id:'p'+i,days:days[i%4],minutes:mins[(i>>1)%4],priority:pri[i%5],experience:exp[i%3],equipment:kits[i%5],age:18+i,combat:i%4===3?{[days[i%4][0]==='mon'?'wed':'mon']:'hard'}:{}};
   let l;try{l=make(over);}catch{continue;}
   built++;const p=l.plans[0];
   for(const w of p.weeks.filter(w=>[1,4,5].includes(w.week)))for(const s of w.sessions)for(const b of s.blocks){
    const to=kitSwapFor(p,s.date,b.id,over.age);
    if(!to){none++;continue;}
    offers++;
    expect(KIT_SWAP_KINDS).toContain(b.kind);expect(b.sets).toBeGreaterThan(0);
    expect([to.kind,to.pattern]).toEqual([b.kind,b.pattern]);
    expect(to.minutes).toBeLessThanOrEqual(b.minutes);
    if(b.effort?.method==='rir'){expect(to.effort.method).toBe('rir');expect(to.effort.min).toBeGreaterThanOrEqual(b.effort.min);}
    expect(s.blocks.some(x=>x.id===to.id)).toBe(false);
    expect(exerciseAvailable(ADAPTIVE_CATALOG.find(e=>e.id===to.id),p.equipment)).toBe(true);
    expect(kitSwapValid(b,to,s,p)).toBe(true);
    // and the record takes it: the whole day, started, swapped, checked
    const open=swapped(l,s.date,b.id,p,over.age);expect(()=>validateAdaptiveLedger(open)).not.toThrow();
   }
  }
  expect(built).toBeGreaterThanOrEqual(20);expect(offers).toBeGreaterThan(50);expect(none).toBeGreaterThan(50);
 },120000);
 it('jumps, throws, trunk work, holds, intervals and cardio are never swapped',()=>{
  for(const s of all.slice(0,6))for(const b of s.blocks.filter(b=>!KIT_SWAP_KINDS.includes(b.kind)))expect(kitSwapFor(plan,s.date,b.id,30)).toBeNull();
  const fighter=make({id:'f',days:['tue','thu','sat'],combat:{mon:'hard',wed:'hard'},combatMinutes:{mon:90,wed:90}}).plans[0];
  for(const s of fighter.weeks[0].sessions)for(const b of s.blocks.filter(b=>!KIT_SWAP_KINDS.includes(b.kind)))expect(kitSwapFor(fighter,s.date,b.id,30)).toBeNull();
 });
 it('never an accessory exercise, and never one of the plan’s own main lifts as the stand-in',()=>{
  const isMain=(p,id)=>p.weeks.some(w=>w.sessions.some(s=>s.blocks.some(b=>b.id===id&&b.loadingIntent==='primary-strength')));
  let accessories=0,checked=0;
  expect(MAIN_LIFTS).toEqual(['back-squat','bench','trap-deadlift']);
  for(const over of [{},{id:'ph',priority:'physique',minutes:90},{id:'bal',priority:'balanced',days:['mon','tue','thu','fri']},{id:'nr',equipment:kit.filter(x=>x!=='trapbar')},{id:'some',experience:'some',priority:'balanced',minutes:45},{id:'eng',priority:'engine',days:['mon','thu'],minutes:45},{id:'pw',priority:'power',experience:'some'}]){
   const p=make(over).plans[0];
   for(const s of p.weeks.flatMap(w=>w.sessions))for(const b of s.blocks){
    if(b.kind==='accessory'){accessories++;expect(kitSwapFor(p,s.date,b.id,30)).toBeNull();continue;}
    const to=kitSwapFor(p,s.date,b.id,30);if(to){checked++;expect(isMain(p,to.id)||MAIN_LIFTS.includes(to.id),b.id+' → '+to.id).toBe(false);}
   }
  }
  expect(accessories).toBeGreaterThan(0);expect(checked).toBeGreaterThan(20);
  // the rule itself: a main lift offered as the stand-in is refused
  const squat=mon1.blocks.find(b=>b.id==='back-squat'),goblet=wed1.blocks.find(b=>b.id==='goblet');
  if(goblet)expect(kitSwapValid(goblet,{...squat,minutes:goblet.minutes,sets:goblet.sets},wed1,plan)).toBe(false);
  // and in a plan that loads no lift as its heavy lift, the three are still refused
  const light=make({id:'lt',experience:'some',priority:'balanced',minutes:45}).plans[0],day=light.weeks[0].sessions.find(s=>s.blocks.some(b=>b.pattern==='squat'&&b.kind==='strength'&&!MAIN_LIFTS.includes(b.id)));
  if(day){const from=day.blocks.find(b=>b.pattern==='squat'&&b.kind==='strength');expect(kitSwapValid(from,{...from,id:'back-squat'},day,light)).toBe(false);}
 },120000);
 it('with nothing else the athlete has kit for, there is no offer: the app does not invent one',()=>{
  const small=make({id:'small',days:['mon','thu'],minutes:45,priority:'balanced',equipment:['dumbbells','bench-adjustable']}).plans[0],day=small.weeks[0].sessions[0];
  const without=setBased(day).filter(b=>KIT_SWAP_KINDS.includes(b.kind)&&!kitSwapFor(small,day.date,b.id,30));
  expect(without.length).toBeGreaterThan(0);
 });
 it('no offer without an adult age, on a coach’s plan, on a plan the builder no longer reproduces, or for a day or exercise not in the plan',()=>{
  expect(kitSwapFor(plan,mon1.date,'back-squat',null)).toBeNull();
  expect(kitSwapFor(plan,mon1.date,'back-squat',17)).toBeNull();
  expect(kitSwapFor({...plan,coachSource:{ref:'x'}},mon1.date,'back-squat',30)).toBeNull();
  const edited=JSON.parse(JSON.stringify(plan));edited.weeks[0].sessions[0].blocks[1].sets+=1;
  expect(kitSwapFor(edited,mon1.date,'back-squat',30)).toBeNull();
  expect(kitSwapFor(plan,'2026-12-29','back-squat',30)).toBeNull();
  expect(kitSwapFor(plan,mon1.date,'no-such-exercise',30)).toBeNull();
  expect(kitSwapFor(plan,mon1.date,'trap-deadlift',30)).toBeNull();   // not in Monday's session
  expect(kitSwapFor(null,mon1.date,'back-squat',30)).toBeNull();
 });
});

describe('Kit taken: what is saved',()=>{
 const open=begin(base,start),id=idOf(open,start),to=kitSwapFor(plan,start,'back-squat',30),after=swapAdaptiveBlockToday(open,id,'back-squat',to);
 it('only that one exercise changes in today’s record; the plan and every other day are exactly as they were',()=>{
  const was=open.sessions[id],now=after.sessions[id];
  expect(now.dose.blocks.map(b=>b.id)).toEqual(was.dose.blocks.map(b=>b.id==='back-squat'?to.id:b.id));
  was.dose.blocks.forEach((b,i)=>{if(b.id!=='back-squat')expect(now.dose.blocks[i]).toEqual(b);});
  expect(now.dose.blocks.find(b=>b.id===to.id)).toEqual(to);
  expect(now.swaps).toEqual([{from:'back-squat',to:to.id}]);
  expect(canon(after.plans)).toBe(canon(open.plans));
  expect(canon({...now,dose:null,swaps:null})).toBe(canon({...was,dose:null,swaps:null}));
  expect(adaptiveDay(after,mon2.date).session.blocks.map(b=>b.id)).toEqual(mon2.blocks.map(b=>b.id));   // next Monday is the planned squat again
  expect(()=>validateAdaptiveLedger(after)).not.toThrow();
 });
 it('the sets are saved under the exercise done, and the planned exercise has no set that day',()=>{
  const done=finish(after,start,b=>b.id===to.id?24:60),r=done.sessions[id];
  expect(Object.values(r.sets).filter(s=>s.exerciseId===to.id).length).toBe(to.sets);
  expect(Object.values(r.sets).some(s=>s.exerciseId==='back-squat')).toBe(false);
  expect(r.status).toBe('completed');expect(sessionMetInFull(r)).toBe(true);
  expect(()=>validateAdaptiveLedger(done)).not.toThrow();
  // its own history: next time it is used, "last time" is the stand-in day
  const prev=adaptivePreviousContext(done,to.id,mon2.date);
  expect(prev.date).toBe(start);expect(prev.sets.every(s=>s.weight===24)).toBe(true);
  expect(()=>logAdaptiveSet(after,id,{exerciseId:'back-squat',index:0,kg:60,reps:5,rir:3,completed:true})).toThrow();
 });
 it('it can be taken back until a set of the stand-in is logged, and the record is then exactly as before',()=>{
  expect(canon(unswapAdaptiveBlockToday(after,id,to.id).sessions[id])).toBe(canon(open.sessions[id]));
  const one=logAdaptiveSet(after,id,{exerciseId:to.id,index:0,kg:24,reps:to.reps[1],rir:to.effort.min+1,completed:true});
  expect(()=>unswapAdaptiveBlockToday(one,id,to.id)).toThrow(/already logged/);
  expect(()=>unswapAdaptiveBlockToday(after,id,'bench')).toThrow(/not a stand-in/);
 });
 it('refused: after a set of the exercise is logged, on an easier day, in a short session, a stand-in of a stand-in, a third one, or anything the rule does not pass',()=>{
  const logged=logAdaptiveSet(open,id,{exerciseId:'back-squat',index:0,kg:60,reps:5,rir:3,completed:true});
  expect(()=>swapAdaptiveBlockToday(logged,id,'back-squat',to)).toThrow(/before logging/);
  const amber=begin(base,start,'Y'),amberFrom=amber.sessions[id].dose.blocks.find(b=>KIT_SWAP_KINDS.includes(b.kind));
  expect(()=>swapAdaptiveBlockToday(amber,id,amberFrom.id,to)).toThrow(/normal day/);
  expect(()=>swapAdaptiveBlockToday(markAdaptiveShort(open,id),id,'back-squat',to)).toThrow(/short session/);
  expect(()=>markAdaptiveShort(after,id)).toThrow(/stand-in/);
  expect(()=>swapAdaptiveBlockToday(after,id,to.id,kitSwapFor(plan,start,'bench',30))).toThrow(/already a stand-in/);
  expect(()=>swapAdaptiveBlockToday(open,id,'no-such',to)).toThrow(/not in this recorded dose/);
  const squat=open.sessions[id].dose.blocks.find(b=>b.id==='back-squat'),bench=open.sessions[id].dose.blocks.find(b=>b.id==='bench');
  for(const bad of [{...to,sets:to.sets+1,minutes:squat.minutes+1},{...to,minutes:squat.minutes+1},{...to,effort:{...to.effort,min:squat.effort.min-1}},{...to,pattern:'hinge'},{...to,kind:'accessory'},{...bench},{...squat},{...to,id:'no-such'},{...kitSwapFor(plan,start,'bench',30)},null])
   expect(()=>swapAdaptiveBlockToday(open,id,'back-squat',bad)).toThrow(/not a safe stand-in/);
  // two is the most
  let l=open,n=0;for(const b of open.sessions[id].dose.blocks){const t=kitSwapFor(plan,start,b.id,30);if(!t)continue;if(n<KIT_SWAPS_MOST){l=swapAdaptiveBlockToday(l,id,b.id,t);n++;}else expect(()=>swapAdaptiveBlockToday(l,id,b.id,t)).toThrow(/most/);}
  expect(n).toBeGreaterThanOrEqual(1);
 });
 it('the record checker holds a stand-in day to the same rule, and refuses every malformed one',()=>{
  const r=after.sessions[id],withRecord=x=>({...after,sessions:{...after.sessions,[id]:x}}),blocks=f=>({...r,dose:{...r.dose,blocks:r.dose.blocks.map(b=>b.id===to.id?f(b):b)}});
  expect(()=>validateAdaptiveLedger(withRecord(r))).not.toThrow();
  const bad=[
   {...r,swaps:[]},{...r,swaps:'back-squat'},{...r,swaps:[{from:'back-squat'}]},{...r,swaps:[{from:'back-squat',to:to.id,why:'x'}]},
   {...r,swaps:[{from:'bench',to:to.id}]},{...r,swaps:[{from:'back-squat',to:'bench'}]},{...r,swaps:[{from:'no-such',to:to.id}]},
   {...r,swaps:[{from:'back-squat',to:to.id},{from:'back-squat',to:to.id}]},
   (()=>{const {swaps,...rest}=r;void swaps;return rest;})(),                    // the dose changed with no mark
   {...open.sessions[id],swaps:[{from:'back-squat',to:to.id}]},                  // a mark with the dose unchanged
   blocks(b=>({...b,minutes:b.minutes+20})),blocks(b=>({...b,effort:{...b.effort,min:b.effort.min-1}})),blocks(b=>({...b,pattern:'hinge'})),
   {...r,short:{minutes:20,keep:1}},
   {...r,dose:{...r.dose,blocks:r.dose.blocks.slice(0,-1)}},
  ];
  bad.forEach((x,i)=>expect(()=>validateAdaptiveLedger(withRecord(x)),'case '+i).toThrow());
 });
});

describe('Kit taken: what the unchanged weight rules then say',()=>{
 const w1=week1(),to=kitSwapFor(plan,mon2.date,'back-squat',30);
 const plain=train(w1,mon2.date),standIn=finish(swapped(w1,mon2.date,'back-squat'),mon2.date,b=>b.id===to.id?24:60);
 const after=(l,until)=>all.filter(s=>s.date>mon2.date&&s.date<until).reduce((x,s)=>train(x,s.date),l);
 const step=b=>({'back-squat':2.5,bench:2.5,rdl:2.5,'trap-deadlift':5}[b.id]??2.5);
 it('every other exercise is advised exactly as if there had been no stand-in, for the next two weeks',()=>{
  let compared=0;
  for(const s of all.filter(s=>s.date>mon2.date).slice(0,6)){const a=after(plain,s.date),b=after(standIn,s.date);
   for(const x of setBased(s).filter(x=>x.id!=='back-squat'&&x.id!==to.id)){compared++;
    expect(say(adaptiveProgressionAdvice(b,x.id,s.date,x,{readiness:'G',increment:step(x)})),s.date+' '+x.id).toBe(say(adaptiveProgressionAdvice(a,x.id,s.date,x,{readiness:'G',increment:step(x)})));}}
  expect(compared).toBeGreaterThan(15);
 });
 it('the planned exercise, next time: read as the rules stand it gets no number; on its own card a finished stand-in day counts as one missed session of it, so the last weight is offered again and never more',()=>{
  const l=after(standIn,mon3.date),squat=mon3.blocks.find(b=>b.id==='back-squat');
  const rawAdvice=adaptiveProgressionAdvice(l,'back-squat',mon3.date,squat,{readiness:'G',increment:2.5});
  expect(rawAdvice.suggestion).toBeNull();expect(rawAdvice.guide??null).toBeNull();
  const view=plannedLiftView(l,'back-squat'),card=adaptiveProgressionAdvice(view,'back-squat',mon3.date,squat,{readiness:'G',increment:2.5});
  // exactly what the rules say to an athlete who missed that Monday and trained everything else
  const missed=after(w1,mon3.date);
  expect(say(card)).toBe(say(adaptiveProgressionAdvice(missed,'back-squat',mon3.date,squat,{readiness:'G',increment:2.5})));
  expect(card.suggestion.kind).toBe('repeat-interruption');expect(card.suggestion.kg).toBe(60);
  expect(standInDayBefore(l,'back-squat',mon3.date)).toBe(mon2.date);
  // the view hides that one record and nothing else, and is the same object each time (no re-reading on every draw)
  expect(Object.keys(l.sessions).filter(k=>!view.sessions[k])).toEqual([idOf(l,mon2.date)]);
  expect(plannedLiftView(l,'back-squat')).toBe(view);expect(plannedLiftView(l,'bench')).toBe(l);
  // once the squat has been done again, the note stops
  expect(standInDayBefore(train(l,mon3.date),'back-squat',all[9].date)).toBeNull();
 });
 it('across thirty invented stand-in days, the planned exercise’s card never offers more than its last logged weight the next time',()=>{
  let seen=0,numbers=0;
  const days=[['mon','wed','fri'],['tue','thu','sat'],['mon','thu'],['mon','tue','thu','fri']];
  for(let i=0;i<12;i++){
   const over={id:'q'+i,days:days[i%4],minutes:[45,60,90][i%3],priority:['strength','balanced','physique'][i%3],experience:['some','experienced'][i%2]};
   let l;try{l=make(over);}catch{continue;}
   const p=l.plans[0],ss=p.weeks.flatMap(w=>w.sessions),n=over.days.length;
   l=ss.slice(0,n).reduce((x,s)=>train(x,s.date,b=>50+5*(b.id.length%4)),l);
   for(const s of ss.slice(n,2*n))for(const b of setBased(s)){
    const t=kitSwapFor(p,s.date,b.id,30);if(!t)continue;
    const next=ss.find(x=>x.date>s.date&&x.blocks.some(y=>y.id===b.id));if(!next)continue;
    let h=ss.slice(n).filter(x=>x.date<s.date).reduce((x,y)=>train(x,y.date,b=>50+5*(b.id.length%4)),l);
    h=begin(h,s.date);h=swapAdaptiveBlockToday(h,idOf(h,s.date),b.id,t);h=finish(h,s.date,x=>x.id===t.id?20:50+5*(x.id.length%4));
    h=ss.filter(x=>x.date>s.date&&x.date<next.date).reduce((x,y)=>train(x,y.date,b=>50+5*(b.id.length%4)),h);
    expect(()=>validateAdaptiveLedger(h)).not.toThrow();
    const nb=next.blocks.find(y=>y.id===b.id),last=50+5*(b.id.length%4);
    const a=adaptiveProgressionAdvice(plannedLiftView(h,b.id),b.id,next.date,nb,{readiness:'G',increment:2.5});seen++;
    const kg=a.suggestion?.kg??a.guide?.kg??null;
    if(kg!=null){numbers++;expect(kg,`${over.id} ${s.date} ${b.id}`).toBeLessThanOrEqual(last);}
    expect(['increase','trial-increase'].includes(a.suggestion?.kind)).toBe(false);
   }
  }
  expect(seen).toBeGreaterThanOrEqual(30);expect(numbers).toBeGreaterThan(0);
 },180000);
 it('a stand-in day stopped for pain is never hidden: the planned exercise’s card sees the stop',()=>{
  let l=swapped(w1,mon2.date,'back-squat');const id=idOf(l,mon2.date);
  l=stopAdaptiveSession(logBlock(l,id,l.sessions[id].dose.blocks[0],24),id,'pain');
  expect(plannedLiftView(l,'back-squat')).toBe(l);expect(standInDayBefore(l,'back-squat',mon3.date)).toBeNull();
  const a=adaptiveProgressionAdvice(plannedLiftView(l,'back-squat'),'back-squat',mon3.date,mon3.blocks.find(b=>b.id==='back-squat'),{readiness:'G',increment:2.5});
  expect(a.suggestion).toBeNull();expect(a.guide?.kg??null).toBeNull();
 });
 it('the after-workout lines never praise a lift for being up on a stand-in day, and a stand-in earns no such line',()=>{
  const goblet=wed2.blocks.find(b=>b.id===to.id);if(!goblet)return;
  // the athlete's weight step is saved, so the app's offer is a real increase: the only kind the joined rule praises
  const step=l=>({...l,loadSteps:{...(l.loadSteps||{}),[loadStepKey(goblet.id)]:2.5}});
  const a=step(train(plain,wed2.date)),b=step(train(standIn,wed2.date));
  expect(liftRead(a,rec(a,wed2.date),goblet).inside).toBe(true);     // with no stand-in the lift is read against its last planned day
  expect(liftRead(b,rec(b,wed2.date),goblet)).toMatchObject({inside:false,was:null});   // "last time" was the stand-in day: nothing is claimed
  expect(liftRead(standIn,rec(standIn,mon2.date),rec(standIn,mon2.date).dose.blocks.find(x=>x.id===to.id))).toMatchObject({inside:false,first:false});
 });
 it('the stand-in’s own planned day is not given the stand-in day’s weight',()=>{
  const goblet=wed2.blocks.find(b=>b.id===to.id);
  if(goblet)expect(say(adaptiveProgressionAdvice(standIn,to.id,wed2.date,goblet,{readiness:'G',increment:2.5}))).toBe(say(adaptiveProgressionAdvice(plain,to.id,wed2.date,goblet,{readiness:'G',increment:2.5})));
 });
});

describe('Kit taken: the record checker still loads where the coach service runs',()=>{
 // The coach service runs the record checker under plain Node, which cannot load the plan builder's wrapper (it
 // reads the exercise library as text). The rule a saved record is held to must not pull that in.
 const imports=f=>[...readFileSync('src/'+f,'utf8').matchAll(/^(?:import|export)[^\n]*?from '\.\/([^']+)'/gm)].map(m=>m[1]);
 it('the checker and the record operations read the rule file, never the file that asks the builder',()=>{
  for(const f of ['adaptive-backup-schema.js','adaptive-records.js']){expect(imports(f)).toContain('adaptive-kit-swap-rule.js');expect(imports(f)).not.toContain('adaptive-kit-swap.js');}
  expect(imports('adaptive-kit-swap-rule.js')).toEqual(['adaptive-catalog.js']);
 });
});
