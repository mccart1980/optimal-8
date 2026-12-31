import React,{useState} from 'react';
import {expect,it,afterEach,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,within,waitFor} from '@testing-library/react';
import {AdaptiveWorkoutPanel,adaptiveWorkoutGroups,adaptiveWorkoutNextAction} from './adaptive-workout-ui.jsx';
import {exerciseTitle} from './exercise-how.js';
import {appendAdaptivePlan,emptyAdaptiveLedger,beginAdaptiveSession,adaptiveDay} from './adaptive-ledger.js';
afterEach(cleanup);
const a={id:'a',kind:'strength',pattern:'push',sets:2,alternateWith:'b'},b={id:'b',kind:'strength',pattern:'pull',sets:3,alternateWith:'a'};
it('groups reciprocal pairs, leads with larger set count and never schedules consecutive same-lift switch sets',()=>{
 const group=adaptiveWorkoutGroups([a,b])[0];
 expect(group.blocks.map(x=>x.id)).toEqual(['b','a']);
 expect(group.sequence.map(x=>x.block.id+':'+x.index)).toEqual(['b:0','a:0','b:1','a:1','b:2']);
 expect(adaptiveWorkoutGroups([{...a,alternateWith:'missing'},b]).every(x=>!x.sequence)).toBe(true);
 const logged={sets:{}};for(const action of group.sequence){expect(adaptiveWorkoutNextAction([group],logged)).toEqual(action);logged.sets[action.block.id+':'+action.index]={completed:true};}expect(adaptiveWorkoutNextAction([group],logged)).toBeUndefined();
});
const start='2026-12-28',full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],limited=['dumbbells','space','outdoor-route','landing-ready','fast-stand-ready'];
function realPair(){
 for(const equipment of [limited,full])for(const days of [['mon','sat'],['mon','wed'],['wed','sat'],['fri','sun']])for(const minutes of [30,45,60]){
  const raw={id:'actual-pair',version:1,start,age:30,physiqueFocus:[],days,minutes,priority:'strength',experience:'some',equipment,combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
  const l=appendAdaptivePlan(emptyAdaptiveLedger(),raw,{today:start,confirmed:true});
  const s=l.plans[0].weeks.flatMap(w=>w.sessions).find(s=>s.blocks.some(x=>x.alternateWith));
  if(s)return {l,s};
 }
 throw Error('No actual paired prescription in fixture');
}
it('shows an actual saved press/pull as a pair with switch and full-rest options and keeps logging independent',async()=>{
 const {l,s}=realPair(),rest=vi.fn(),initial=beginAdaptiveSession(l,s.date,{today:s.date,readiness:'G',cleared:true});
 const pair=adaptiveWorkoutGroups(s.blocks).find(g=>g.sequence);
 function Host(){const [ledger,setLedger]=useState(initial);return <AdaptiveWorkoutPanel ledger={ledger} session={s} today={s.date} athleteGate={{cleared:true,level:'G'}} onChange={setLedger} onRest={rest} onClose={()=>{}}/>}
 render(<Host/>);fireEvent.click(screen.getByRole('button',{name:'RESUME WORKOUT'}));
 const pairCard=await screen.findByLabelText('Alternating press and pull pair');expect(within(pairCard).getByText('Do these two as a pair')).toBeTruthy();
 expect(within(pairCard).getByText(/If you stay on the same lift, rest at least 2 minutes/)).toBeTruthy();
 const first=pair.blocks[0];const article=within(pairCard).getByRole('heading',{name:exerciseTitle(first)}).closest('article');
 if(!within(article).queryByRole('button',{name:'HIDE DETAILS'}))fireEvent.click(within(article).getByRole('button',{name:'LOG '+first.sets+' SETS'}));
 /* both halves of the pair are open together, and a rest is only offered once there's a set to rest from */
 for(const x of pair.blocks)expect(within(within(pairCard).getByRole('heading',{name:exerciseTitle(x)}).closest('article')).getByRole('button',{name:'HIDE DETAILS'})).toBeTruthy();
 expect(within(article).queryByRole('button',{name:/START REST/})).toBeNull();
 const row=article.querySelector('fieldset');const inputs=within(row).getAllByRole('spinbutton');fireEvent.change(inputs[0],{target:{value:'20'}});fireEvent.change(inputs[1],{target:{value:String(first.reps[0])}});fireEvent.change(inputs[2],{target:{value:String(first.effort.min+1)}});fireEvent.click(within(row).getByRole('button',{name:'LOG SET'}));
 await waitFor(()=>expect(within(row).getByRole('button',{name:'UPDATE LOGGED SET'})).toBeTruthy());
 fireEvent.click(await within(row).findByRole('button',{name:/^START REST · 1:00, THEN /}));expect(rest).toHaveBeenCalledWith(60,s.id);
 fireEvent.click(within(row).getByRole('button',{name:'STAYING ON THIS LIFT? REST 2:00'}));expect(rest).toHaveBeenCalledWith(120,s.id);
});
