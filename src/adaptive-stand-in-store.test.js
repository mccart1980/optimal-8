import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession,adaptiveProgressionAdvice} from './adaptive-ledger.js';
import {swapAdaptiveBlockToday} from './adaptive-records.js';
import {startLearning,practiseInWorkout,okPractice,canLearn} from './adaptive-learning.js';
import {saveAthleteCheck} from './adaptive-athlete-check.js';
import {validateAdaptiveLedger,validateAdaptiveBackup,ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {kitSwapFor,kitSwapCreation} from './adaptive-kit-swap.js';
import {toSaved,fromSaved,savedRecord,memoryRecord,standInNotes,firstFormRecords,STAND_IN_SAVED_VERSION} from './adaptive-stand-in-store.js';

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

describe('What it leaves alone',()=>{
 it('the weight advice is read from the records in memory, which are the same either way',()=>{
  const viaSaved=fromSaved(file(toSaved(done)));
  for(const s of [wed1,fri1,mon2])for(const b of s.blocks.filter(b=>b.sets))expect(canon(adaptiveProgressionAdvice(viaSaved,b.id,s.date,b,{readiness:'G',increment:2.5}))).toBe(canon(adaptiveProgressionAdvice(done,b.id,s.date,b,{readiness:'G',increment:2.5})));
 });
 it('a record with no plan behind it is returned as it is, never half-written',()=>{
  const r=done.sessions[id],s=toSaved(done).sessions[id];expect(savedRecord({...done,plans:[]},r)).toBe(r);expect(memoryRecord({...done,plans:[]},s)).toBe(s);
 });
 it('offering a stand-in is switched on (it was off until the saved form was proven)',()=>{expect(kitSwapCreation.on).toBe(true);});
 it('the store and this file still load where plain Node runs them',()=>{
  const imports=f=>[...readFileSync('src/'+f,'utf8').matchAll(/^(?:import|export)[^\n]*?from '\.\/([^']+)'/gm)].map(m=>m[1]);
  expect(imports('adaptive-stand-in-store.js')).toEqual(['adaptive-kit-swap-rule.js']);
  expect(imports('adaptive-storage.js')).toContain('adaptive-stand-in-store.js');
 });
});
