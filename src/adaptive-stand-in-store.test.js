import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {swapAdaptiveBlockToday} from './adaptive-records.js';
import {startLearning,practiseInWorkout,okPractice,canLearn} from './adaptive-learning.js';
import {saveAthleteCheck} from './adaptive-athlete-check.js';
import {validateAdaptiveLedger,validateAdaptiveBackup,ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {kitSwapFor,kitSwapCreation} from './adaptive-kit-swap.js';
import {toSaved,fromSaved,readSaved,savedRecord,memoryRecord,standInKept,standInNotes,firstFormRecords,StandInSaveError,STAND_IN_SAVED_VERSION} from './adaptive-stand-in-store.js';
import {keptStandIn} from './adaptive-stand-in-kept.js';

/* THE STAND-IN DAY, AS IT IS SAVED (owner's instruction, 1 January 2027, 22:10; Claude). Invented athletes.
   Older builds refused every record holding a stand-in day. The saved form is the original planned day with a note
   beside it. These tests hold: what is saved is the plan's own day; it reads back as exactly what was in memory; a
   note of another version, a broken note or a note that no longer fits is left alone and kept; an interrupted save
   loses nothing. That older builds open the saved form is proven against their real code by
   scripts/audit-stand-in-rollback-proof.mjs. */
const start='2026-12-28',kit=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const raw={id:'saved',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment:kit,combat:{}};
const make=(over={})=>appendAdaptivePlan(emptyAdaptiveLedger(),{...raw,...over},{today:start,confirmed:true});
const base=make(),plan=base.plans[0],all=plan.weeks.flatMap(w=>w.sessions),[mon1,wed1,fri1,mon2]=all;
const idOf=(l,date)=>adaptiveDay(l,date).session.id;
const begin=(l,date,readiness='G')=>beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});
const logBlock=(l,id,b,kg=60)=>{
 if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=logAdaptiveInterval(l,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});return l;}
 if(b.sets){for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:b.unloaded||b.kind==='core'?null:kg,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});return l;}
 return logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
};
const fill=(l,date,kg=()=>60)=>{const id=idOf(l,date);for(const b of l.sessions[id].dose.blocks)if(!Object.values(l.sessions[id].sets).some(s=>s.exerciseId===b.id)&&!l.sessions[id].blocks[b.id]&&!(l.sessions[id].practice&&Object.hasOwn(l.sessions[id].practice,b.id)))l=logBlock(l,id,b,kg(b));return l;};
const finish=(l,date,kg)=>completeAdaptiveSession(fill(l,date,kg),idOf(l,date));
const train=(l,date,kg)=>finish(begin(l,date),date,kg);
const swapOn=(l,date,from,p=l.plans[0],age=30)=>swapAdaptiveBlockToday(l,idOf(l,date),from,kitSwapFor(p,date,from,age));
const canon=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
const file=x=>JSON.parse(JSON.stringify(x));   // through text, as storage does
const to=kitSwapFor(plan,start,'back-squat',30);
const open=swapOn(begin(base,start),start,'back-squat'),id=mon1.id;
const done=finish(open,start,b=>b.id===to.id?24:60);
const pain=stopAdaptiveSession(logBlock(open,id,open.sessions[id].dose.blocks[0],24),id,'pain');
// a storage that behaves like the phone's: one value per key, replaced only if it is still what the writer read
const phone=(first=null)=>{const m=new Map(first===null?[]:[[ADAPTIVE_ATHLETE_KEY,first]]);let fail=null;return {async get(k){return m.has(k)?{key:k,value:m.get(k)}:null;},
 async compareAndSet(k,expected,value){if(fail==='before')throw Error('invented: the app was closed before the write');if((m.has(k)?m.get(k):null)!==expected)throw Error('Saved records changed.');m.set(k,value);if(fail==='after')throw Error('invented: the app was closed after the write');},
 text:()=>m.get(ADAPTIVE_ATHLETE_KEY)??null,put:v=>m.set(ADAPTIVE_ATHLETE_KEY,v),failing:x=>{fail=x;}};};
const firstForm=l=>JSON.stringify({schema:1,revision:1,ledger:l});   // how the build before this one saved it

describe('The saved form of a stand-in day',()=>{
 it('is the original planned day, ended for time, with the stand-in and its sets in a note beside it',()=>{
  const s=toSaved(done).sessions[id],r=done.sessions[id];
  expect(s.dose).toEqual({...begin(base,start).sessions[id].dose});      // the plan's own day, exactly
  expect(s.dose.blocks.map(b=>b.id)).toEqual(mon1.blocks.map(b=>b.id));
  expect(s.swaps).toBeUndefined();
  expect(Object.values(s.sets).some(x=>x.exerciseId===to.id||x.exerciseId==='back-squat')).toBe(false);   // no set is invented for the planned exercise
  expect(Object.keys(s.sets).length).toBe(Object.keys(r.sets).length-to.sets);
  expect([s.status,s.stopReason]).toEqual(['stopped','time']);
  expect(s.standIn).toEqual({v:STAND_IN_SAVED_VERSION,done:true,swaps:[{from:'back-squat',to:r.dose.blocks.find(b=>b.id===to.id),sets:Object.fromEntries(Object.entries(r.sets).filter(([,x])=>x.exerciseId===to.id))}]});
  expect(()=>validateAdaptiveBackup({schema:1,revision:1,ledger:toSaved(done)})).not.toThrow();
 });
 it('an open day and a day stopped for pain keep their own state; only a finished day is saved as ended for time',()=>{
  expect(toSaved(open).sessions[id]).toMatchObject({status:'started',standIn:{v:1,swaps:[{from:'back-squat'}]}});expect(toSaved(open).sessions[id].standIn.done).toBeUndefined();
  expect(toSaved(pain).sessions[id]).toMatchObject({status:'stopped',stopReason:'pain'});expect(toSaved(pain).sessions[id].standIn.done).toBeUndefined();
 });
 it('reads back as exactly what was in memory: open, finished, stopped for pain, two stand-ins, a practised stand-in',()=>{
  const cases={open,done,pain};
  const second=mon1.blocks.find(b=>b.id!=='back-squat'&&kitSwapFor(plan,start,b.id,30));
  if(second){cases.two=finish(swapOn(open,start,second.id),start,()=>30);expect(cases.two.sessions[id].swaps.length).toBe(2);}
  expect(canLearn(to.id)).toBe(true);
  {let l=saveAthleteCheck({...open,screening:{date:start,status:'no-concerns'}},start,['n','n','n','n','n'],false,{level:'G',cleared:true},false);l=okPractice(startLearning(l,[to.id],start),start);l=practiseInWorkout(l,id,to.id,{good:true,watched:false,headHold:false});cases.practised=l;cases.practisedDone=finish(l,start);expect(Object.keys(cases.practised.sessions[id].practice)).toEqual([to.id]);}
  for(const [name,l] of Object.entries(cases)){
   expect(()=>validateAdaptiveLedger(l),name).not.toThrow();
   const saved=file(toSaved(l));
   expect(standInNotes(saved),name).toEqual([id]);expect(firstFormRecords(saved),name).toEqual([]);
   expect(()=>validateAdaptiveBackup({schema:1,revision:1,ledger:saved}),name).not.toThrow();
   expect(canon(fromSaved(saved)),name).toBe(canon(l));
   expect(canon(toSaved(fromSaved(saved))),name).toBe(canon(saved));      // and saving again writes the same thing
  }
 });
 it('forty invented athletes: every stand-in day, open and finished, is saved as the planned day and reads back exactly',()=>{
  const days=[['mon','thu'],['mon','wed','fri'],['tue','thu','sat'],['mon','tue','thu','fri']],mins=[30,45,60,90],pri=['strength','balanced','physique','engine','power'],exp=['new','some','experienced'];
  const kits=[kit,['dumbbells','bench-adjustable'],['dumbbells','bench-flat','barbell','rack'],['dumbbells','bench-adjustable','pullup','pullup-ready','cable','legcurl'],kit.filter(x=>x!=='trapbar'&&x!=='rack')];
  let n=0;
  for(let i=0;i<40;i++){
   const over={id:'p'+i,days:days[i%4],minutes:mins[(i>>1)%4],priority:pri[i%5],experience:exp[i%3],equipment:kits[i%5],age:18+i,combat:i%4===3?{[days[i%4][0]==='mon'?'wed':'mon']:'hard'}:{}};
   let l;try{l=make(over);}catch{continue;}
   const p=l.plans[0];
   for(const s of p.weeks[0].sessions){const from=s.blocks.find(b=>kitSwapFor(p,s.date,b.id,over.age));if(!from)continue;
    const o=swapOn(begin(l,s.date),s.date,from.id,p,over.age),d=finish(o,s.date,()=>30);
    for(const x of [o,d]){n++;const saved=file(toSaved(x)),r=saved.sessions[s.id];
     expect(r.swaps).toBeUndefined();expect(canon(r.dose.blocks)).toBe(canon(s.blocks));
     expect(()=>validateAdaptiveBackup({schema:1,revision:1,ledger:saved})).not.toThrow();
     expect(canon(fromSaved(saved))).toBe(canon(x));}
   }
  }
  expect(n).toBeGreaterThan(60);
 },120000);
 it('records with no stand-in are not touched at all: the same object in, the same object out, the same text saved',async()=>{
  const l=[mon1,wed1,fri1].reduce((x,s)=>train(x,s.date),base);
  expect(toSaved(l)).toBe(l);expect(fromSaved(l)).toBe(l);
  const p=phone(),store=createAdaptiveAthleteStore(p),saved=await store.save(l,await store.read());
  expect(p.text()).toBe(JSON.stringify({schema:1,revision:1,ledger:file(l)}));expect(saved.ledger).toEqual(file(l));
 });
});

describe('The reader is versioned, and a note never locks the records',()=>{
 const saved=file(toSaved(done)),withNote=f=>({...saved,sessions:{...saved.sessions,[id]:f(file(saved.sessions[id]))}});
 const asSaved=l=>canon(fromSaved(l))===canon(l);
 it('a note of another version is left exactly as it is, and is still there after this build saves',async()=>{
  const newer=withNote(r=>({...r,standIn:{...r.standIn,v:2,more:'something this build does not know'}}));
  expect(fromSaved(newer)).toBe(newer);
  const p=phone(JSON.stringify({schema:1,revision:1,ledger:newer})),store=createAdaptiveAthleteStore(p),got=await store.read();
  expect(got.ledger.sessions[id].swaps).toBeUndefined();expect(got.ledger.sessions[id].status).toBe('stopped');   // read as the planned day, as an older build reads it
  const next=train(got.ledger,wed1.date);await store.save(next,got);
  expect(JSON.parse(p.text()).ledger.sessions[id]).toEqual(newer.sessions[id]);
  expect(()=>swapAdaptiveBlockToday(withNote(r=>({...r,status:'started',stopReason:undefined,standIn:{...r.standIn,v:2}})),id,'bench',kitSwapFor(plan,start,'bench',30))).toThrow(/another version/);
 });
 it('a malformed note, or one that no longer fits its record, is left alone: the record is read as it stands and nothing is thrown',()=>{
  const n=saved.sessions[id].standIn,s0=n.swaps[0];
  const bad=[
   r=>({...r,standIn:null}),r=>({...r,standIn:'x'}),r=>({...r,standIn:{v:1}}),r=>({...r,standIn:{...n,swaps:[]}}),r=>({...r,standIn:{...n,swaps:[s0,s0,s0]}}),
   r=>({...r,standIn:{...n,extra:1}}),r=>({...r,standIn:{...n,done:'yes'}}),r=>({...r,standIn:{...n,swaps:[{...s0,from:'no-such'}]}}),
   r=>({...r,standIn:{...n,swaps:[{...s0,to:{...s0.to,pattern:'hinge'}}]}}),r=>({...r,standIn:{...n,swaps:[{...s0,to:{...s0.to,minutes:s0.to.minutes+30}}]}}),
   r=>({...r,standIn:{...n,swaps:[{...s0,to:{...s0.to,id:'bench'}}]}}),r=>({...r,standIn:{...n,swaps:[{...s0,sets:{[to.id+':9']:{...Object.values(s0.sets)[0],index:9}}}]}}),
   r=>({...r,standIn:{...n,swaps:[{...s0,sets:{'bench:0':Object.values(s0.sets)[0]}}]}}),r=>({...r,standIn:{...n,swaps:[{...s0,why:'x'}]}}),
   r=>({...r,standIn:{...n,swaps:[s0,s0]}}),
   r=>({...r,status:'stopped',stopReason:'pain'}),                 // the note says finished; the record no longer says "ended for time"
   r=>({...r,short:{minutes:20,keep:1}}),
   r=>({...r,sets:{...r.sets,'back-squat:0':{exerciseId:'back-squat',index:0,weight:60,reps:5,rir:3,seconds:null,distanceM:null,completed:true}}}),   // an older build logged the planned exercise after all
  ];
  bad.forEach((f,i)=>{const l=withNote(f);expect(asSaved(l),'case '+i).toBe(true);expect(canon(toSaved(fromSaved(l))),'case '+i).toBe(canon(l));});
 });
 it('a note that reads back into records this build will not accept is not applied: the athlete still gets their records',async()=>{
  const odd=withNote(r=>({...r,standIn:{...r.standIn,swaps:[{...r.standIn.swaps[0],to:{...r.standIn.swaps[0].to,reps:[9,3]}}]}}));
  const p=phone(JSON.stringify({schema:1,revision:1,ledger:odd})),got=await createAdaptiveAthleteStore(p).read();
  expect(got.ledger.sessions[id].swaps).toBeUndefined();expect(got.ledger.sessions[id].standIn).toEqual(odd.sessions[id].standIn);
 });
 it('the first form, saved by the build before this one, is still read as it is',async()=>{
  const p=phone(firstForm(done)),store=createAdaptiveAthleteStore(p),got=await store.read();
  expect(canon(got.ledger)).toBe(canon(done));expect(p.text()).toBe(firstForm(done));      // reading writes nothing
  expect(firstFormRecords(JSON.parse(p.text()).ledger)).toEqual([id]);
 });
});

describe('Moving from the first form to the saved form, interrupted at every point',()=>{
 const next=l=>train(l,wed1.date);
 it('the ordinary next save writes the saved form in one step; what is read back is the same records',async()=>{
  const p=phone(firstForm(done)),store=createAdaptiveAthleteStore(p),got=await store.read(),after=await store.save(next(got.ledger),got);
  const text=JSON.parse(p.text());
  expect(firstFormRecords(text.ledger)).toEqual([]);expect(standInNotes(text.ledger)).toEqual([id]);expect(text.revision).toBe(2);
  expect(canon((await store.read()).ledger)).toBe(canon(next(done)));expect(canon(after.ledger)).toBe(canon(next(done)));
 });
 it('closed before the write: the saved copy is untouched and still opens',async()=>{
  const p=phone(firstForm(done)),store=createAdaptiveAthleteStore(p),got=await store.read();
  p.failing('before');await expect(store.save(next(got.ledger),got)).rejects.toThrow(/invented/);p.failing(null);
  expect(p.text()).toBe(firstForm(done));expect(canon((await store.read()).ledger)).toBe(canon(done));
 });
 it('closed straight after the write: the new copy is whole and opens as the same records',async()=>{
  const p=phone(firstForm(done)),store=createAdaptiveAthleteStore(p),got=await store.read();
  p.failing('after');await expect(store.save(next(got.ledger),got)).rejects.toThrow(/invented/);p.failing(null);
  expect(canon((await store.read()).ledger)).toBe(canon(next(done)));
 });
 it('another save got in first: this one is refused and nothing is overwritten',async()=>{
  const p=phone(firstForm(done)),store=createAdaptiveAthleteStore(p),got=await store.read();
  const other=JSON.stringify({schema:1,revision:2,ledger:file(toSaved(train(done,fri1.date)))});p.put(other);
  await expect(store.save(next(got.ledger),got)).rejects.toThrow(/changed/);expect(p.text()).toBe(other);
 });
 it('a mix of first-form and saved-form records in one set of records reads correctly',()=>{
  const two=finish(swapOn(begin(done,wed1.date),wed1.date,wed1.blocks.find(b=>kitSwapFor(plan,wed1.date,b.id,30)).id),wed1.date,()=>30);
  const mixed=file({...two,sessions:{...two.sessions,[id]:savedRecord(two,two.sessions[id])}});
  expect(standInNotes(mixed)).toEqual([id]);expect(firstFormRecords(mixed)).toEqual([wed1.id]);
  expect(canon(fromSaved(mixed))).toBe(canon(two));
 });
});

// ChatGPT's review finding 1 (1 January 2027, 23:18): the writer could fall back to a form older builds refuse.
describe('A save that cannot be written in the form every build can open is refused, and nothing is replaced',()=>{
 // a stand-in day that also carries a note from another version: valid in memory, and it cannot hold two notes
 const saved0=file(toSaved(done)),withOther=l=>({...l,sessions:{...l.sessions,[id]:{...l.sessions[id],standIn:{v:2}}}});
 const stuck=l=>({...l,sessions:{...l.sessions,[id]:{...l.sessions[id],standIn:{v:2,kept:'from another version'}}}});
 it('the record is valid in memory and has no saved form: the save throws, and the saved copy keeps its exact bytes',async()=>{
  expect(()=>validateAdaptiveLedger(stuck(done))).not.toThrow();expect(savedRecord(stuck(done),stuck(done).sessions[id])).toBe(null);
  const first=JSON.stringify({schema:1,revision:4,ledger:base}),p=phone(first),store=createAdaptiveAthleteStore(p),got=await store.read();
  const e=await store.save(stuck(done),got).catch(x=>x);
  expect(e).toBeInstanceOf(StandInSaveError);expect(e.code).toBe('stand-in-not-saved');expect(e.message).toMatch(/not saved/);expect(e.message).toMatch(/as they were/);expect(e.message).toMatch(/Go back to the planned exercise/);
  expect(p.text()).toBe(first);
 });
 it('it can be recovered from: the same store then saves the day without the stand-in, and with it once it fits',async()=>{
  const p=phone(JSON.stringify({schema:1,revision:4,ledger:base})),store=createAdaptiveAthleteStore(p);
  await expect(store.save(stuck(done),await store.read())).rejects.toThrow(StandInSaveError);
  const again=await store.read();expect(again.revision).toBe(4);
  const a=await store.save(train(again.ledger,start),again);expect(a.revision).toBe(5);
  const q=phone(JSON.stringify({schema:1,revision:4,ledger:base})),s2=createAdaptiveAthleteStore(q);await expect(s2.save(stuck(done),await s2.read())).rejects.toThrow();
  const b=await s2.save(done,await s2.read());expect(b.revision).toBe(5);expect(firstFormRecords(JSON.parse(q.text()).ledger)).toEqual([]);
 });
 it('if the whole would not pass the checker older builds apply, it is refused too, never saved in the other form',()=>{
  let asked=0;expect(()=>toSaved(done,{check:()=>{asked++;throw Error('invented');}})).toThrow(StandInSaveError);expect(asked).toBe(1);
  // and records with no stand-in never ask that question
  expect(toSaved(base,{check:()=>{throw Error('never asked');}})).toBe(base);
 });
 it('no saved copy this build writes ever holds the first form, across every stand-in day of ten athletes',async()=>{
  let n=0;for(let i=0;i<10;i++){let l;try{l=make({id:'w'+i,minutes:[45,60,90][i%3],priority:['strength','balanced','physique'][i%3],age:20+i});}catch{continue;}
   const p=l.plans[0];for(const s of p.weeks[0].sessions){const from=s.blocks.find(b=>kitSwapFor(p,s.date,b.id,20+i));if(!from)continue;
    const ph=phone(),st=createAdaptiveAthleteStore(ph);let at=await st.read();
    for(const x of [begin(l,s.date),swapOn(begin(l,s.date),s.date,from.id,p,20+i),finish(swapOn(begin(l,s.date),s.date,from.id,p,20+i),s.date,()=>30)]){at=await st.save(x,at);expect(firstFormRecords(JSON.parse(ph.text()).ledger)).toEqual([]);n++;}}}
  expect(n).toBeGreaterThan(30);
 });
 it('the one case carried through: a first-form record already in the saved copy, unchanged, that has no saved form',async()=>{
  const first=JSON.stringify({schema:1,revision:1,ledger:stuck(done)}),p=phone(first),store=createAdaptiveAthleteStore(p),got=await store.read();
  const next=train(got.ledger,wed1.date);await store.save(next,got);const text=JSON.parse(p.text());
  expect(text.revision).toBe(2);expect(text.ledger.sessions[id]).toEqual(file(stuck(done).sessions[id]));expect(text.ledger.sessions[wed1.id].status).toBe('completed');
  // the athlete is told: this build opens it, older ones cannot, and a backup comes first
  const now0=(await store.read()).ledger,w=keptStandIn(now0.sessions[id],now0);expect(w.older).toMatch(/Older versions of the app cannot open this workout/);expect(w.older).toMatch(/backup/);
  expect(keptStandIn(withOther(saved0).sessions[id],withOther(saved0)).older).toBe(null);
  // it does not hang on a note: any stand-in day with no saved form is told, and one that has a saved form is not
  expect(keptStandIn(done.sessions[id],{...done,plans:[]})).toMatchObject({lines:[],unread:null});expect(keptStandIn(done.sessions[id],{...done,plans:[]}).older).toMatch(/cannot open/);
  expect(keptStandIn(done.sessions[id],done)).toBe(null);expect(keptStandIn(open.sessions[id],open)).toBe(null);
  // the same record changed in any way is not carried through
  const now=await store.read(),touched={...now.ledger,sessions:{...now.ledger.sessions,[id]:{...now.ledger.sessions[id],standIn:{v:2,kept:'changed'}}}};
  const before=p.text();await expect(store.save(touched,now)).rejects.toThrow(StandInSaveError);expect(p.text()).toBe(before);
 });
});

// ChatGPT's review finding 2: a note that no longer fits was kept but not shown, and one bad note could hide another.
describe('What a note still holds is shown, on its own and read only',()=>{
 const saved=file(toSaved(done)),withNote=f=>({...saved,sessions:{...saved.sessions,[id]:f(file(saved.sessions[id]))}}),n=saved.sessions[id].standIn,s0=n.swaps[0];
 const logged=r=>({...r,sets:{...r.sets,...Object.fromEntries([0,1,2].map(i=>['back-squat:'+i,{exerciseId:'back-squat',index:i,weight:60,reps:5,rir:3,seconds:null,distanceM:null,completed:true}]))}});
 it('an older build logged the planned exercise after all: both are seen, the day’s own sets and the stand-in’s, never mixed',()=>{
  const r=fromSaved(withNote(logged)).sessions[id],k=standInKept(r);
  expect(r.swaps).toBeUndefined();expect(Object.values(r.sets).some(x=>x.exerciseId===to.id)).toBe(false);
  expect(k.kind).toBe('apart');expect(k.unread).toBe(false);expect(k.items.map(x=>[x.from,x.to,x.sets.length])).toEqual([['back-squat',to.id,to.sets]]);
  expect(k.items[0].sets).toEqual(Object.values(s0.sets).sort((a,b)=>a.index-b.index));        // the actual sets, as saved
  const w=keptStandIn(r);expect(w.lines[0].text).toMatch(/^Goblet squat, in place of Back squat: 24 kg × /);expect(w.lines[0].text.match(/24 kg/g).length).toBe(to.sets);
  expect(w.why).toMatch(/not in the set count/);expect(w.why).toMatch(/no weight advice uses them/);expect(w.unread).toBe(null);
 });
 it('and nothing is worked out from them: the weight advice is the same with and without the note',()=>{
  const a=fromSaved(withNote(logged)),b=fromSaved(withNote(r=>{const {standIn,...rest}=logged(r);void standIn;return rest;}));
  for(const s of [wed1,fri1,mon2])for(const q of s.blocks.filter(q=>q.sets))expect(canon(adaptiveProgressionAdvice(a,q.id,s.date,q,{readiness:'G',increment:2.5}))).toBe(canon(adaptiveProgressionAdvice(b,q.id,s.date,q,{readiness:'G',increment:2.5})));
 });
 it('a note that was put back together is not shown again, and a day with no note shows nothing',()=>{
  expect(standInKept(fromSaved(saved).sessions[id])).toBe(null);expect(keptStandIn(fromSaved(saved).sessions[id])).toBe(null);expect(keptStandIn(train(base,start).sessions[id])).toBe(null);
 });
 it('another version’s note: said to be there, and nothing in it is guessed at',()=>{
  const k=keptStandIn(withNote(r=>({...r,standIn:{...n,v:2}})).sessions[id]);expect(k.lines).toEqual([]);expect(k.why).toBe(null);expect(k.unread).toMatch(/another version/);expect(k.unread).toMatch(/kept exactly/);
 });
 it('a malformed note: the whole sets are shown, the broken part is said to be there, and nothing is thrown',()=>{
  const broken={...s0,sets:{...s0.sets,[to.id+':0']:{exerciseId:to.id,index:0,weight:'heavy',reps:5,completed:true}}};
  const k=standInKept({standIn:{...n,swaps:[broken]}});expect(k.kind).toBe('apart');expect(k.unread).toBe(true);expect(k.items[0].sets.length).toBe(to.sets-1);
  // listed only under its own key, once, and inside the stand-in's own number of sets
  const one=s0.sets[to.id+':0'];for(const sets of [{...s0.sets,'copy':one},{...s0.sets,[to.id+':'+to.sets]:{...one,index:to.sets}},{...s0.sets,[to.id+':1']:one}]){const q=standInKept({standIn:{...n,swaps:[{...s0,sets}]}});expect(q.unread).toBe(true);expect(new Set(q.items[0].sets.map(x=>x.index)).size).toBe(q.items[0].sets.length);expect(q.items[0].sets.every(x=>x.index<to.sets)).toBe(true);}
  // the same entry twice, or more entries than a workout may hold: each exercise once, and the rest said to be there
  for(const swaps of [[s0,s0],[s0,{...s0,from:'bench'}],[s0,{...s0,to:{...s0.to,id:'bench'},sets:{}}],[s0,...['a','b','c'].map(i=>({from:i,to:{id:i+i,sets:1},sets:{}}))]]){const q=standInKept({standIn:{...n,swaps}});expect(q.unread).toBe(true);expect(q.items.filter(x=>x.to===to.id).length).toBe(1);expect(q.items.length).toBeLessThanOrEqual(2);}
  for(const x of [null,'x',5,[],{},{v:1},{v:1,swaps:[]},{v:1,swaps:[null]},{v:1,swaps:[{from:'a',to:{id:'b'}}]},{v:'1',swaps:[s0]}]){const q=standInKept({standIn:x});expect(q.kind).toBe('unreadable');expect(q.unread).toBe(true);expect(q.items).toEqual([]);expect(keptStandIn({standIn:x}).unread).toMatch(/cannot be read/);}
  expect(keptStandIn({standIn:{v:1,swaps:[{...s0,to:{...s0.to,id:'made-up'},sets:{'made-up:0':{exerciseId:'made-up',index:0,weight:10,reps:5,completed:true}}}]}}).lines[0].text).toMatch(/^An exercise this version does not know, in place of Back squat: 10 kg × 5 reps/);
 });
 it('each note is judged on its own: one that gives invalid records does not stop another day being put back together',async()=>{
  const from=wed1.blocks.find(b=>kitSwapFor(plan,wed1.date,b.id,30)).id,two=finish(swapOn(begin(done,wed1.date),wed1.date,from),wed1.date,()=>30),s=file(toSaved(two));
  const odd={...s,sessions:{...s.sessions,[id]:{...s.sessions[id],standIn:{...n,swaps:[{...s0,to:{...s0.to,reps:[9,3]}}]}}}};
  const got=(await createAdaptiveAthleteStore(phone(JSON.stringify({schema:1,revision:1,ledger:odd}))).read()).ledger;
  expect(canon(got.sessions[wed1.id])).toBe(canon(two.sessions[wed1.id]));                      // the good one is whole again
  expect(got.sessions[id].swaps).toBeUndefined();expect(standInKept(got.sessions[id]).items[0].sets.length).toBe(to.sets);   // the odd one is kept and shown
  expect(readSaved(base,()=>{throw Error('never asked');})).toBe(base);
 });
});

describe('What it leaves alone',()=>{
 it('the weight advice is read from the records in memory, which are the same either way',()=>{
  const viaSaved=fromSaved(file(toSaved(done)));
  for(const s of [wed1,fri1,mon2])for(const b of s.blocks.filter(b=>b.sets))expect(canon(adaptiveProgressionAdvice(viaSaved,b.id,s.date,b,{readiness:'G',increment:2.5}))).toBe(canon(adaptiveProgressionAdvice(done,b.id,s.date,b,{readiness:'G',increment:2.5})));
 });
 it('a record with no plan behind it is never half-written: nothing to save, and read as it is',()=>{
  const r=done.sessions[id],s=toSaved(done).sessions[id];expect(savedRecord({...done,plans:[]},r)).toBe(null);expect(memoryRecord({...done,plans:[]},s)).toBe(s);
 });
 it('offering a stand-in is switched off',()=>{expect(kitSwapCreation.on).toBe(false);});
 it('the store and this file still load where plain Node runs them',()=>{
  const imports=f=>[...readFileSync('src/'+f,'utf8').matchAll(/^(?:import|export)[^\n]*?from '\.\/([^']+)'/gm)].map(m=>m[1]);
  expect(imports('adaptive-stand-in-store.js')).toEqual(['adaptive-kit-swap-rule.js']);
  expect(imports('adaptive-storage.js')).toContain('adaptive-stand-in-store.js');
 });
});
