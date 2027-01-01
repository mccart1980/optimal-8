import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,within,waitFor,cleanup} from '@testing-library/react';
import {AdaptiveAthleteSetup} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger} from './adaptive-ledger.js';
afterEach(cleanup);
const completeHealth=()=>{for(let i=1;i<=5;i++)fireEvent.change(screen.getByLabelText('Health question '+i),{target:{value:'no'}});fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));};
it('lets an actual athlete select different gym durations and review before saving',async()=>{
 const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'new'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.click(screen.getByRole('button',{name:'Thursday'}));fireEvent.click(screen.getByRole('button',{name:'DUMBBELLS + ADJUSTABLE BENCH'}));
 fireEvent.click(screen.getByLabelText('Different lengths on different days'));fireEvent.change(screen.getByLabelText('Monday gym time'),{target:{value:'30'}});fireEvent.change(screen.getByLabelText('Thursday gym time'),{target:{value:'60'}});
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));let preview=screen.getByRole('region',{name:'Your training preview'});expect(within(preview).getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Thursday gym time'),{target:{value:'90'}});expect(screen.queryByRole('region',{name:'Your training preview'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));preview=screen.getByRole('region',{name:'Your training preview'});
 completeHealth();fireEvent.click(within(preview).getByRole('checkbox',{name:/Use this plan from/}));expect(within(preview).getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();fireEvent.click(within(preview).getByRole('checkbox',{name:'Accept this limited training emphasis'}));fireEvent.click(within(preview).getByRole('button',{name:'CONFIRM PROGRAMME'}));
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));const p=onCommit.mock.calls[0][0].plans[0];expect(p.profile.minutes).toEqual({mon:30,thu:90});expect(p.equipment).toEqual(['dumbbells','bench-adjustable']);
 for(const w of p.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(p.profile.minutes[s.day]);
});
it('blocks an empty power goal and lets the athlete explicitly choose a balanced foundation',async()=>{
 const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:31,experience:'new'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.click(screen.getByRole('button',{name:'Thursday'}));
 fireEvent.change(screen.getByLabelText('Main training priority'),{target:{value:'power'}});
 fireEvent.click(screen.getByRole('button',{name:'DUMBBELLS + ADJUSTABLE BENCH'}));
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 const preview=within(screen.getByRole('region',{name:'Your training preview'}));
 expect(preview.getByText(/No dedicated explosive power blocks are prescribed/)).toBeTruthy();
 completeHealth();fireEvent.click(preview.getByRole('checkbox',{name:/Use this plan from/}));
 expect(preview.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 expect(preview.queryByRole('checkbox',{name:'Accept this plan without dedicated power work'})).toBeNull();
 expect(onCommit).not.toHaveBeenCalled();
 fireEvent.click(preview.getByRole('button',{name:'CHOOSE BALANCED FOUNDATION'}));
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 const balanced=within(screen.getByRole('region',{name:'Your training preview'}));
 fireEvent.click(balanced.getByRole('checkbox',{name:'Accept this limited training emphasis'}));
 fireEvent.click(balanced.getByRole('checkbox',{name:/Use this plan from/}));
 fireEvent.click(balanced.getByRole('button',{name:'CONFIRM PROGRAMME'}));
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));
 const plan=onCommit.mock.calls[0][0].plans[0];
 expect(plan.profile.priority).toBe('balanced');
 expect(plan.weeks.every(w=>w.sessions.every(s=>s.blocks.every(b=>b.kind!=='power')))).toBe(true);
});


it('short engine setup reviews the introductory interval dose, requires acceptance and saves only reviewed work',async()=>{
 const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'experienced'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.click(screen.getByRole('button',{name:'Thursday'}));
 fireEvent.change(screen.getByLabelText('Time for each session'),{target:{value:'30'}});
 fireEvent.change(screen.getByLabelText('Main training priority'),{target:{value:'engine'}});
 fireEvent.click(screen.getByRole('button',{name:'FULL GYM — REVIEW EQUIPMENT'}));expect(screen.getByRole('button',{name:'PREVIEW MY PLAN'})).toBeDisabled();fireEvent.click(screen.getByLabelText(/I confirm the selected equipment/));fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 const preview=within(screen.getByRole('region',{name:'Your training preview'}));
 expect(preview.getByText(/6 min easy aerobic work, and 6 min interval work per week/)).toBeTruthy();
 expect(preview.getByText(/Foundation conditioning exposure/)).toBeTruthy();
 completeHealth();fireEvent.click(preview.getByRole('checkbox',{name:/Use this plan from/}));expect(preview.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 fireEvent.click(preview.getByRole('checkbox',{name:'Accept this limited training emphasis'}));fireEvent.click(preview.getByRole('button',{name:'CONFIRM PROGRAMME'}));
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));const plan=onCommit.mock.calls[0][0].plans[0];for(const w of plan.weeks){const blocks=w.sessions.flatMap(s=>s.blocks);if(w.phase==='recovery'){expect(blocks.every(b=>!b.intervals)).toBe(true);continue;}expect(blocks.filter(b=>b.kind==='aerobic').reduce((n,b)=>n+b.minutes,0)).toBe(6);const intervals=blocks.filter(b=>b.kind==='interval');expect(intervals).toHaveLength(1);expect(intervals[0].intervals).toEqual({count:3,workSeconds:120,restSeconds:120});expect(intervals[0].minutes).toBe(10);}
});
it('bodyweight-only is an explicit valid selection and warns about the missing pull before saving',async()=>{
 const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'new'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.change(screen.getByLabelText('Time for each session'),{target:{value:'30'}});
 fireEvent.click(screen.getByRole('button',{name:'BODYWEIGHT ONLY'}));fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 const p=within(screen.getByRole('region',{name:'Your training preview'}));expect(p.getByText(/No equipment: bodyweight only/)).toBeTruthy();expect(p.getByText(/Foundational gym strength work is missing.*pull/)).toBeTruthy();
 completeHealth();fireEvent.click(p.getByRole('checkbox',{name:/Use this plan from/}));expect(p.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 fireEvent.click(p.getByRole('checkbox',{name:'Accept this limited training emphasis'}));fireEvent.click(p.getByRole('button',{name:'CONFIRM PROGRAMME'}));await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));expect(onCommit.mock.calls[0][0].plans[0].equipment).toEqual([]);
});
it('asks about the small strength dose only when a gym day is a hard sparring day, beside the sport days, and the answer reaches the plan',async()=>{
 const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'experienced'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.click(screen.getByRole('button',{name:'Thursday'}));
 fireEvent.change(screen.getByLabelText('Main training priority'),{target:{value:'strength'}});
 fireEvent.click(screen.getByRole('button',{name:'DUMBBELLS + ADJUSTABLE BENCH'}));
 // no hard sport day on a gym day: the question is not shown, and it is not in the general list of choices
 expect(screen.queryByTestId('sparring-day-question')).toBeNull();
 expect(screen.queryByLabelText(/A hard sparring day is my only gym day/)).toBeNull();
 fireEvent.change(screen.getByLabelText('Tuesday'),{target:{value:'hard'}});expect(screen.queryByTestId('sparring-day-question')).toBeNull();   // a hard day that is not a gym day
 fireEvent.change(screen.getByLabelText('Thursday'),{target:{value:'hard'}});
 fireEvent.change(screen.getByLabelText('Minutes on Tuesday'),{target:{value:'90'}});fireEvent.change(screen.getByLabelText('Minutes on Thursday'),{target:{value:'90'}});
 const question=within(screen.getByTestId('sparring-day-question')),box=question.getByRole('checkbox',{name:'Give me the small strength dose on a hard sparring day'});
 expect(box.checked).toBe(false);                                   // off unless the athlete turns it on
 expect(question.getByText(/at least six hours/)).toBeTruthy();
 // left off: the plan has no lifting on the hard sparring day
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 let preview=within(screen.getByRole('region',{name:'Your training preview'}));
 completeHealth();fireEvent.click(preview.getByRole('checkbox',{name:/Use this plan from/}));
 for(const extra of preview.queryAllByRole('checkbox',{name:/^Accept /}))fireEvent.click(extra);
 fireEvent.click(preview.getByRole('button',{name:'CONFIRM PROGRAMME'}));
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));
 const off=onCommit.mock.calls[0][0].plans[0];expect(off.equipment).not.toContain('sparring-day-strength');
 expect(off.weeks.every(w=>w.sessions.filter(s=>s.day==='thu').every(s=>s.blocks.every(b=>b.kind!=='strength')))).toBe(true);
});
it('with the box ticked, the hard sparring day holds the small dose and its six-hour note; the other day is unchanged',async()=>{
 const build=async tick=>{const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'experienced'}} today="2026-12-28" onCommit={onCommit}/>);
  fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.click(screen.getByRole('button',{name:'Thursday'}));
  fireEvent.change(screen.getByLabelText('Main training priority'),{target:{value:'strength'}});
  fireEvent.click(screen.getByRole('button',{name:'DUMBBELLS + ADJUSTABLE BENCH'}));
  fireEvent.change(screen.getByLabelText('Tuesday'),{target:{value:'hard'}});fireEvent.change(screen.getByLabelText('Thursday'),{target:{value:'hard'}});
  fireEvent.change(screen.getByLabelText('Minutes on Tuesday'),{target:{value:'90'}});fireEvent.change(screen.getByLabelText('Minutes on Thursday'),{target:{value:'90'}});
  if(tick)fireEvent.click(within(screen.getByTestId('sparring-day-question')).getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
  const preview=within(screen.getByRole('region',{name:'Your training preview'}));
  completeHealth();fireEvent.click(preview.getByRole('checkbox',{name:/Use this plan from/}));
  for(const extra of preview.queryAllByRole('checkbox',{name:/^Accept /}))fireEvent.click(extra);
  fireEvent.click(preview.getByRole('button',{name:'CONFIRM PROGRAMME'}));
  await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));const plan=onCommit.mock.calls[0][0].plans[0];cleanup();return plan;};
 const off=await build(false),on=await build(true);
 expect(on.equipment).toContain('sparring-day-strength');
 on.weeks.forEach((w,i)=>{
  expect(w.sessions.find(s=>s.day==='mon').blocks).toEqual(off.weeks[i].sessions.find(s=>s.day==='mon').blocks);
  if(w.phase==='recovery'){expect(w.sessions.map(s=>s.blocks)).toEqual(off.weeks[i].sessions.map(s=>s.blocks));return;}
  const thu=w.sessions.find(s=>s.day==='thu'),lifts=thu.blocks.filter(b=>b.kind==='strength');
  expect(lifts.length).toBeGreaterThanOrEqual(2);expect(lifts.every(b=>b.sets<=2)).toBe(true);
  expect(thu.warnings.some(t=>/at least six hours/.test(t))).toBe(true);expect(thu.plannedMinutes).toBeLessThanOrEqual(thu.minutes);
 });
});
