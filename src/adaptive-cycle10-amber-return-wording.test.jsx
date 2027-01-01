import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {openExerciseCard} from './revised-test-navigation.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession,stopAdaptiveSession} from './adaptive-ledger.js';
afterEach(cleanup);
/* Cycle 10, round 4 (Claude). What the athlete reads when the app hands the same weight back after one amber day done
   in full. Invented athlete. The rule itself, and the attempts to break it, are in adaptive-cycle10-amber-return.test.js. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const sig=b=>JSON.stringify([b.sets,b.reps,b.restSeconds,b.effort,b.loadingIntent,b.progression]);
const train=(l,date,readiness)=>{
 let out=beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];
 for(const b of rec.dose.blocks){
  if(b.intervals){for(let i=0;i<b.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
  else if(b.sets){for(let i=0;i<b.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:b.id,index:i,kg:b.unloaded?null:60,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
  else out=logAdaptiveBlock(out,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});
 }
 return completeAdaptiveSession(out,id);
};
it('after one amber day done in full, the card gives the same weight again and says today is not for more',async()=>{
 const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'amber-ui',version:1,start,age:30,days:['mon','wed','fri','sat'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
 const all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase}))),ID='back-squat',mine=all.filter(s=>s.phase!=='recovery'&&s.blocks.some(x=>x.id===ID));
 const [a,b,c]=mine.filter(s=>sig(s.blocks.find(x=>x.id===ID))===sig(mine[0].blocks.find(x=>x.id===ID)));
 let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<c.date))l=train(l,s.date,s.date===b.date?'Y':'G');
 const started=beginAdaptiveSession(l,c.date,{today:c.date,readiness:'G',cleared:true}),s=adaptiveDay(started,c.date).session,top=s.blocks.find(x=>x.id===ID).reps[1];
 render(<AdaptiveWorkoutPanel ledger={started} session={s} athleteGate={{cleared:true,level:'G'}} today={c.date} onChange={vi.fn(async()=>{})} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);
 const card=openExerciseCard(document.querySelector('article[data-exercise="'+ID+'"] h4').textContent);
 const line=card.querySelector('[data-testid="load-guide"]');
 expect(line).toBeTruthy();expect(line.textContent).toBe('Today: 60 kg again, up to '+top+' reps');
 expect(card.textContent).toMatch(/Your last session of this lift was an eased amber day, and you finished all of it\. Today is green, so go back to your last full session/);
 expect(card.textContent).toMatch(/60 kg for up to \d+ controlled reps per set\./);
 expect(card.textContent).toMatch(/Do not increase today\./);
});
/* 1 January 2027 (owner's decision, 13:18). Two eased amber days on the lift since its last full session, both done in
   full: not the same-weight return. The card shows the clean weight as the most to lift, and says it is a limit. */
it('after two amber days on the lift, both done in full, the card shows the last full weight as a limit, not a target',async()=>{
 const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'amber-ui',version:1,start,age:30,days:['mon','wed','fri','sat'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
 const all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase}))),ID='back-squat',mine=all.filter(s=>s.phase!=='recovery'&&s.blocks.some(x=>x.id===ID));
 const [a,b,c]=mine.filter(s=>sig(s.blocks.find(x=>x.id===ID))===sig(mine[0].blocks.find(x=>x.id===ID)));
 // the lift's other session between the clean one and today, on an amber day as well
 const other=mine.find(s=>s.date>a.date&&s.date<c.date&&s.date!==b.date);expect(other).toBeTruthy();
 let l=base;for(const s of all.filter(s=>s.date>=a.date&&s.date<c.date))l=train(l,s.date,s.date===b.date||s.date===other.date?'Y':'G');
 const started=beginAdaptiveSession(l,c.date,{today:c.date,readiness:'G',cleared:true}),s=adaptiveDay(started,c.date).session,top=s.blocks.find(x=>x.id===ID).reps[1];
 render(<AdaptiveWorkoutPanel ledger={started} session={s} athleteGate={{cleared:true,level:'G'}} today={c.date} onChange={vi.fn(async()=>{})} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);
 const card=openExerciseCard(document.querySelector('article[data-exercise="'+ID+'"] h4').textContent);
 const line=card.querySelector('[data-testid="load-guide"]');
 expect(line).toBeTruthy();expect(line.textContent).toBe('Today: no more than 60 kg, up to '+top+' reps');
 expect(card.textContent).toMatch(/Since you last did today\u2019s sets in full \(\d+ \w+\) you have had 2 eased amber days on this lift, and you finished all of that eased work\. Today is green\./);
 expect(card.textContent).toMatch(/The most to lift today is the weight from that day: 60 kg, for up to \d+ controlled reps per set\./);
 expect(card.textContent).toMatch(/That is a limit, not a target/);expect(card.textContent).toMatch(/Do not go above it today\./);
 expect(card.textContent).not.toMatch(/60 kg again/);
});
/* 1 January 2027 (owner's go-ahead, 14:51). The limit's other two parts, as the athlete reads them. */
const openCard=async(ledger,date,ID)=>{
 const started=beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true}),s=adaptiveDay(started,date).session,top=s.blocks.find(x=>x.id===ID).reps[1];
 render(<AdaptiveWorkoutPanel ledger={started} session={s} athleteGate={{cleared:true,level:'G'}} today={date} onChange={vi.fn(async()=>{})} onClose={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/0 of \d+ exercises logged/);
 const card=openExerciseCard(document.querySelector('article[data-exercise="'+ID+'"] h4').textContent);
 return {card,line:card.querySelector('[data-testid="load-guide"]'),top};
};
const fixture=()=>{
 const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'amber-ui',version:1,start,age:30,days:['mon','wed','fri','sat'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
 const all=base.plans[0].weeks.flatMap(w=>w.sessions.map(s=>({...s,phase:w.phase}))),ID='back-squat',mine=all.filter(s=>s.phase!=='recovery'&&s.blocks.some(x=>x.id===ID));
 const [a,b,c]=mine.filter(s=>sig(s.blocks.find(x=>x.id===ID))===sig(mine[0].blocks.find(x=>x.id===ID)));
 return {base,all,ID,a,b,c,between:all.filter(s=>s.date>=a.date&&s.date<c.date)};
};
it('after more missed sessions than the same-weight repeat allows, the card shows the last full weight as a limit',async()=>{
 const {base,ID,a,b,c,between}=fixture(),others=between.filter(s=>s.date>a.date&&!s.blocks.some(x=>x.id===ID));expect(others.length).toBeGreaterThanOrEqual(3);
 const missed=[b.date,others[0].date,others[1].date];
 let l=base;for(const s of between){if(missed.includes(s.date))continue;l=train(l,s.date,'G');}
 const {card,line,top}=await openCard(l,c.date,ID);
 expect(line).toBeTruthy();expect(line.textContent).toBe('Today: no more than 60 kg, up to '+top+' reps');
 expect(card.textContent).toMatch(/You have missed sessions since you last did today\u2019s sets in full \(\d+ \w+\)\. Today is green\./);
 expect(card.textContent).toMatch(/The most to lift today is the weight from that day: 60 kg, for up to \d+ controlled reps per set\./);
 expect(card.textContent).toMatch(/That is a limit, not a target/);expect(card.textContent).toMatch(/Do not go above it today\./);
 expect(card.textContent).not.toMatch(/60 kg again/);
});
it('after a session cut short for time once the lift was finished, the card shows the last full weight as a limit',async()=>{
 const {base,ID,a,b,c,between}=fixture();
 // session b: green, every block up to and including the lift logged in full at 60 kg, then stopped for time
 const cut=(l0,date)=>{let out=beginAdaptiveSession(l0,date,{today:date,readiness:'G',cleared:true});const id=adaptiveDay(out,date).session.id,rec=out.sessions[id];let done=false;
  for(const blk of rec.dose.blocks){if(done)return stopAdaptiveSession(out,id,'time');
   if(blk.intervals){for(let i=0;i<blk.intervals.count;i++)out=logAdaptiveInterval(out,id,{exerciseId:blk.id,index:i,workSeconds:blk.intervals.workSeconds,recoverySeconds:i===blk.intervals.count-1?0:blk.intervals.restSeconds,completed:true});}
   else if(blk.sets){for(let i=0;i<blk.sets;i++)out=logAdaptiveSet(out,id,{exerciseId:blk.id,index:i,kg:blk.unloaded?null:60,reps:blk.reps?blk.reps[1]:null,rir:blk.effort?.method==='rir'?blk.effort.min+1:null,seconds:blk.holdSeconds??null,distanceM:blk.distanceM??null,completed:true});}
   else out=logAdaptiveBlock(out,id,{exerciseId:blk.id,seconds:Math.round((blk.minutes||1)*60),completed:true});
   if(blk.id===ID)done=true;}
  throw Error('the lift is the last block of the session: nothing to cut');};
 let l=base;for(const s of between)l=s.date===b.date?cut(l,s.date):train(l,s.date,'G');
 expect(Object.values(l.sessions).find(r=>r.date===b.date).status).toBe('stopped');
 const {card,line,top}=await openCard(l,c.date,ID);
 expect(line).toBeTruthy();expect(line.textContent).toBe('Today: no more than 60 kg, up to '+top+' reps');
 expect(card.textContent).toMatch(/Since you last did today\u2019s sets in full \(\d+ \w+\) a session with this lift was cut short for time or tiredness after you had finished the lift\. Today is green\./);
 expect(card.textContent).toMatch(/The most to lift today is the weight from that day: 60 kg, for up to \d+ controlled reps per set\./);
 expect(card.textContent).toMatch(/That is a limit, not a target/);expect(card.textContent).toMatch(/Do not go above it today\./);
});

it('after an amber day on the lift AND a missed session of the lift (the limit\u2019s fourth part, 1 January 2027, 22:10), the card shows the last full weight as a limit',async()=>{
 const {base,ID,a,b,c,between}=fixture(),otherDose=between.filter(s=>s.date>a.date&&s.date!==b.date&&s.blocks.some(x=>x.id===ID));expect(otherDose.length).toBeGreaterThanOrEqual(1);
 let l=base;for(const s of between){if(s.date===otherDose[0].date)continue;l=train(l,s.date,s.date===b.date?'Y':'G');}
 const {card,line,top}=await openCard(l,c.date,ID);
 expect(line).toBeTruthy();expect(line.textContent).toBe('Today: no more than 60 kg, up to '+top+' reps');
 expect(card.textContent).toMatch(/Since you last did today\u2019s sets in full \(\d+ \w+\) you have had eased or shortened work on this lift, and missed sessions or a lighter week as well\. Today is green\./);
 expect(card.textContent).toMatch(/The most to lift today is the weight from that day: 60 kg, for up to \d+ controlled reps per set\./);
 expect(card.textContent).toMatch(/That is a limit, not a target/);expect(card.textContent).toMatch(/Do not go above it today\./);
 expect(card.textContent).not.toMatch(/60 kg again/);
});
