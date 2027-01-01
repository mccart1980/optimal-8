import React,{useState} from 'react';
import {it,expect,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {AdaptiveWorkoutPanel} from './adaptive-workout-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,completeAdaptiveSession} from './adaptive-ledger.js';
import {swapAdaptiveBlockToday,markAdaptiveShort} from './adaptive-records.js';
import {kitSwapFor,kitSwapCreation} from './adaptive-kit-swap.js';
import {exerciseTitle} from './exercise-how.js';
// Offering a stand-in is switched off in the app until the saved form is proven against older builds. These tests
// switch it on to hold how the offer behaves, and one test below holds that it is off.
beforeEach(()=>{kitSwapCreation.on=true;});
afterEach(()=>{cleanup();kitSwapCreation.on=false;});
/* KIT TAKEN, ON THE SCREEN (owner's brief, 1 January 2027, 20:06, item 2; Claude). Invented athlete.
   Asked on the exercise's own card; the stand-in is named before anything changes; it can be taken back; where the
   app has no safe stand-in it says so. The rules are tested in adaptive-kit-swap.test.js. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const base=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'swap-ui',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true});
const plan=base.plans[0],all=plan.weeks.flatMap(w=>w.sessions),[mon1,wed1,fri1,mon2]=all,id=mon1.id;
const begin=(l,date,readiness='G')=>beginAdaptiveSession(l,date,{today:date,readiness,cleared:true});
const to=kitSwapFor(plan,start,'back-squat',30),none=mon1.blocks.find(b=>b.kind==='strength'&&!kitSwapFor(plan,start,b.id,30));
const name=x=>exerciseTitle(x),squat=mon1.blocks.find(b=>b.id==='back-squat');
let latest=null;
function Host({from,date=start,age=30,level='G'}){const [l,setL]=useState(from);latest=l;return <AdaptiveWorkoutPanel ledger={l} session={adaptiveDay(l,date).session} athleteGate={{cleared:true,level}} today={date} adult age={age} onChange={async next=>{setL(next);}} onClose={()=>{}}/>;}
const cards=()=>[...document.querySelectorAll('article[data-exercise]')].map(a=>a.getAttribute('data-exercise'));
const card=x=>document.querySelector(`article[data-exercise="${x}"]`);
const open=async(from,props={})=>{render(<Host from={from} {...props}/>);fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));await screen.findByText(/\d+ of \d+ exercises logged/);};
const unfold=x=>{const b=within(card(x)).queryByRole('button',{name:/^LOG \d+ SETS?$/});if(b)fireEvent.click(b);return card(x);};

it('the plan these tests were written for has a stand-in for the squat and a strength exercise with none',()=>{
 expect(to).toBeTruthy();expect(none).toBeTruthy();
});
it('asked on the card: the stand-in is named with its sets and reps before anything changes, and KEEP leaves the record alone',async()=>{
 await open(begin(base,start));
 const c=unfold('back-squat');
 fireEvent.click(within(c).getByTestId('kit-taken-ask'));
 const offer=within(c).getByTestId('kit-taken');
 expect(offer.textContent).toContain(`Use ${name(to)} today instead?`);
 expect(offer.textContent).toContain('Start light: the app gives no weight for a stand-in. Today only. Your plan does not change');
 expect(latest.sessions[id].swaps).toBeUndefined();
 fireEvent.click(within(offer).getByRole('button',{name:'KEEP '+name(squat).toUpperCase()}));
 expect(within(c).queryByTestId('kit-taken')).toBeNull();
 expect(latest.sessions[id].swaps).toBeUndefined();expect(cards()).toEqual(mon1.blocks.map(b=>b.id));
});
it('using it puts the stand-in in the same place, says it is for today only, gives it no weight, and it can be taken back',async()=>{
 await open(begin(base,start));
 fireEvent.click(within(unfold('back-squat')).getByTestId('kit-taken-ask'));
 fireEvent.click(screen.getByRole('button',{name:'USE '+name(to).toUpperCase()+' TODAY'}));
 await waitFor(()=>expect(cards()).toEqual(mon1.blocks.map(b=>b.id==='back-squat'?to.id:b.id)));
 expect(latest.sessions[id].swaps).toEqual([{from:'back-squat',to:to.id}]);
 expect(latest.plans).toEqual(base.plans);
 const s=card(to.id),note=within(s).getByTestId('stand-in-note');
 expect(note.textContent).toContain(`Today only, in place of ${name(squat)}. Your plan has not changed.`);
 expect(s.textContent).toContain('in place of '+name(squat));
 expect(s.textContent).toContain('Stand-in for today. Start light and find today’s weight.');
 expect(within(s).queryByTestId('kit-taken-ask')).toBeNull();   // a stand-in is not swapped again
 fireEvent.click(within(note).getByRole('button',{name:'BACK TO '+name(squat).toUpperCase()}));
 await waitFor(()=>expect(cards()).toEqual(mon1.blocks.map(b=>b.id)));
 expect(latest.sessions[id].swaps).toBeUndefined();
 expect(latest.sessions[id].dose).toEqual(begin(base,start).sessions[id].dose);
});
it('where the app has no safe stand-in it says so and changes nothing',async()=>{
 await open(begin(base,start));
 const c=unfold(none.id);
 fireEvent.click(within(c).getByTestId('kit-taken-ask'));
 const box=within(c).getByTestId('kit-taken');
 expect(box.textContent).toContain('The app has no safe stand-in for this one today.');
 expect(within(box).queryByRole('button',{name:/^USE /})).toBeNull();
 expect(latest.sessions[id].swaps).toBeUndefined();
});
it('not asked at all: trunk work, an exercise with a set already logged, an eased day, a short session, or no adult age',async()=>{
 const core=mon1.blocks.find(b=>b.kind!=='strength'&&b.sets);
 let l=begin(base,start);l=logAdaptiveSet(l,id,{exerciseId:'back-squat',index:0,kg:60,reps:squat.reps[1],rir:squat.effort.min+1,completed:true});
 await open(l);
 if(core)expect(within(unfold(core.id)).queryByTestId('kit-taken-ask')).toBeNull();
 expect(within(unfold('back-squat')).queryByTestId('kit-taken-ask')).toBeNull();
 cleanup();
 await open(begin(base,start,'Y'),{level:'Y'});
 for(const x of cards())expect(within(unfold(x)).queryByTestId('kit-taken-ask')).toBeNull();
 cleanup();
 await open(markAdaptiveShort(begin(base,start),id));
 for(const x of cards())expect(within(unfold(x)).queryByTestId('kit-taken-ask')).toBeNull();
 cleanup();
 await open(begin(base,start),{age:null});
 for(const x of cards())expect(within(unfold(x)).queryByTestId('kit-taken-ask')).toBeNull();
});
it('the finished workout still shows which exercise stood in for which, with no way to change it',()=>{
 let l=swapAdaptiveBlockToday(begin(base,start),id,'back-squat',to);
 for(const b of l.sessions[id].dose.blocks){if(b.sets)for(let i=0;i<b.sets;i++)l=logAdaptiveSet(l,id,{exerciseId:b.id,index:i,kg:b.unloaded||b.kind==='core'?null:b.id===to.id?24:60,reps:b.reps?b.reps[1]:null,rir:b.effort?.method==='rir'?b.effort.min+1:null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});else l=logAdaptiveBlock(l,id,{exerciseId:b.id,seconds:Math.round((b.minutes||1)*60),completed:true});}
 l=completeAdaptiveSession(l,id);
 render(<Host from={l}/>);
 expect(card(to.id).textContent).toContain('in place of '+name(squat));
 expect(screen.queryByTestId('kit-taken-ask')).toBeNull();
 expect(screen.queryByRole('button',{name:'BACK TO '+name(squat).toUpperCase()})).toBeNull();
 expect(screen.queryByTestId('stand-in-note')).toBeNull();
});
it('while offering a stand-in is switched off, no card asks; a stand-in day already in the records is still shown in full',async()=>{
 kitSwapCreation.on=false;
 await open(begin(base,start));
 for(const x of cards())expect(within(unfold(x)).queryByTestId('kit-taken-ask')).toBeNull();
 cleanup();
 await open(swapAdaptiveBlockToday(begin(base,start),id,'back-squat',to));
 expect(cards()).toEqual(mon1.blocks.map(b=>b.id==='back-squat'?to.id:b.id));
 expect(within(unfold(to.id)).getByTestId('stand-in-note').textContent).toContain('Today only, in place of '+name(squat));
});
