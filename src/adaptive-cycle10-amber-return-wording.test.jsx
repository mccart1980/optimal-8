import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {openExerciseCard} from './revised-test-navigation.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession} from './adaptive-ledger.js';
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
