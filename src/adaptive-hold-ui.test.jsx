import React,{useState} from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,within} from '@testing-library/react';
import {AdaptiveAthleteToday,AdaptiveProgressPanel} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet} from './adaptive-ledger.js';
import {saveAthleteCheck,resolveAthleteGate} from './adaptive-athlete-check.js';
import {markAdaptiveShort,swapAdaptiveBlockToday} from './adaptive-records.js';
import {kitSwapFor} from './adaptive-kit-swap.js';
import {toSaved} from './adaptive-stand-in-store.js';

/* A STARTED WORKOUT THAT MAY NOT GO ON, and STAND-IN SETS KEPT APART (ChatGPT's review findings, 1 January 2027;
   Claude). Invented athlete. Today used to offer CARRY ON for any started workout. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],no=Array(5).fill('n');
const base={...appendAdaptivePlan(emptyAdaptiveLedger(),{id:'hold',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true}),screening:{date:start,status:'no-concerns'}},id=adaptiveDay(base,start).session.id;
const check=(l,a=no,pain=false)=>saveAthleteCheck(l,start,a,false,resolveAthleteGate({ledger:l,date:start,answers:a,medicalRestriction:false,painConcern:pain,adult:true}),pain);
const begin=(short=false)=>{let l=beginAdaptiveSession(check(base),start,{today:start,readiness:'G',cleared:true});if(short)l=markAdaptiveShort(l,id);const b=l.sessions[id].dose.blocks[0];return logAdaptiveSet(l,id,{exerciseId:b.id,index:0,kg:60,reps:b.reps[1],rir:b.effort.min+1,completed:true});};
let saved=null;function Host({from,view='today'}){const [l,setL]=useState(from);saved=l;return <AdaptiveAthleteToday ledger={l} today={start} athlete={{age:30}} view={view} openSetup={()=>{}} onCommit={async n=>setL(n)}/>;}
afterEach(cleanup);

it('clear to train: CARRY ON, as before',()=>{render(<Host from={begin()}/>);expect(screen.getByRole('button',{name:'CARRY ON'})).toBeTruthy();expect(screen.queryByTestId('today-hold')).toBeNull();});
it('a pain hold, or a worse check since the start: REVIEW WORKOUT with the reason, and no CARRY ON',()=>{
 for(const [l,why] of [[check(begin(),no,true),/pain reported/],[check(begin(),['y','y','n','n','n']),/worse than when you started/]]){
  render(<Host from={l}/>);expect(screen.queryByRole('button',{name:'CARRY ON'})).toBeNull();expect(screen.getByRole('button',{name:'REVIEW WORKOUT'})).toBeTruthy();
  expect(screen.getByTestId('today-hold').textContent).toMatch(why);expect(screen.getByTestId('today-hold').textContent).toMatch(/logged is kept/);cleanup();}
});
it('opened on hold: the records can be read and the workout closed; nothing says to warm up, resume, finish, pair up or cool down',async()=>{
 render(<Host from={check(begin(true),no,true)} view="train"/>);const w=screen.getByRole('region',{name:'Adaptive workout'}),text=w.textContent;
 expect(text).toMatch(/pain reported/);expect(text).toMatch(/Stop here\./);
 for(const name of ['RESUME WORKOUT','FINISH WORKOUT','FINISH SHORT SESSION','I HAVE TIME FOR ALL OF IT','START WORKOUT'])expect(within(w).queryByRole('button',{name})).toBeNull();
 expect(text).not.toMatch(/Warm-up ·|Then cool down|Short session\.|Repeat\. If you stay/);expect(within(w).queryByTestId('short-banner')).toBeNull();
 expect(within(w).getAllByRole('button',{name:'SEE DETAILS'}).length).toBeGreaterThan(0);                        // the exercise and what was logged can still be opened
 fireEvent.change(within(w).getByLabelText('End early and keep records'),{target:{value:'pain'}});fireEvent.click(within(w).getByRole('button',{name:'STOP AND KEEP PARTIAL RECORD'}));
 await waitFor(()=>expect(saved.sessions[id].status).toBe('stopped'));expect(saved.sessions[id].stopReason).toBe('pain');expect(Object.keys(saved.sessions[id].sets).length).toBe(1);
});
it('an exercise opened on hold shows what was logged and nothing to do: no lead-in sets, steps or weights to use',()=>{
 render(<Host from={check(begin(),no,true)} view="train"/>);const w=screen.getByRole('region',{name:'Adaptive workout'});
 for(const n of [0,1]){const b=within(w).getAllByRole('button',{name:'SEE DETAILS'})[0],card=b.closest('article');fireEvent.click(b);const d=within(card).getByTestId('held-details');
  expect(d.textContent).toMatch(n?/^Nothing logged\.$/:/^Set 1: 60 kg × \d+ reps$/);expect(card.textContent).not.toMatch(/Before work sets|reps left|Last time|no more than|How to do it/i);expect(within(card).queryByRole('spinbutton')).toBeNull();expect(within(card).queryByRole('button',{name:/LOG|SHOW ME|TEACH|START|SAVE/})).toBeNull();}
});
it('the time shown is the session’s own: planned before an easier day starts, and the easier session’s own once it has',()=>{
 const easy=['y','y','n','n','n'],l=check(base,easy);render(<Host from={l}/>);expect(screen.getByTestId('today-session').textContent).toMatch(/\d+ min planned · \d+ exercises/);cleanup();
 const on=beginAdaptiveSession(l,start,{today:start,readiness:'Y',cleared:true}),d=on.sessions[id].dose;render(<Host from={on}/>);
 expect(screen.getByTestId('today-session').textContent).toContain(d.plannedMinutes+' min · '+d.blocks.length+' exercise');
});
it('the short session says what its minutes cover',()=>{
 render(<Host from={check(base)} view="train"/>);expect(screen.getByTestId('short-choice').textContent).toMatch(/About \d+ minutes of warm-up and exercises, plus up to \d+ to change kit and cool down\./);
});
it('stand-in sets that no longer fit their day are shown on the workout and in the list, apart and read only',()=>{
 let l=swapAdaptiveBlockToday(beginAdaptiveSession(check(base),start,{today:start,readiness:'G',cleared:true}),id,'back-squat',kitSwapFor(base.plans[0],start,'back-squat',30));const to=l.sessions[id].swaps[0].to,b=l.sessions[id].dose.blocks.find(x=>x.id===to);
 for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:to,index:i,kg:24,reps:b.reps[1],rir:b.effort.min+1,completed:true});l=toSaved(l);
 const r=l.sessions[id],back={exerciseId:'back-squat',index:0,weight:80,reps:5,rir:3,seconds:null,distanceM:null,completed:true},x={...l,sessions:{[id]:{...r,status:'stopped',stopReason:'time',sets:{...r.sets,'back-squat:0':back}}}};
 render(<AdaptiveProgressPanel ledger={x} today={start} adult/>);let k=screen.getByTestId('stand-in-kept');
 expect(k.textContent).toMatch(/Goblet squat, in place of Back squat: 24 kg/);expect(k.textContent).toMatch(/not in the set count/);expect(within(k).queryByRole('button')).toBeNull();expect(screen.getByText('1 set logged')).toBeTruthy();cleanup();
 render(<Host from={x} view="train"/>);expect(screen.getByTestId('stand-in-kept').textContent).toMatch(/Goblet squat/);cleanup();
 render(<AdaptiveProgressPanel ledger={begin()} today={start} adult/>);expect(screen.queryByTestId('stand-in-kept')).toBeNull();
});
