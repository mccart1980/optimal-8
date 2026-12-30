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
 const p=within(screen.getByRole('region',{name:'Your training preview'}));expect(p.getByText(/None; bodyweight foundation only/)).toBeTruthy();expect(p.getByText(/Foundational gym strength work is missing.*pull/)).toBeTruthy();
 completeHealth();fireEvent.click(p.getByRole('checkbox',{name:/Use this plan from/}));expect(p.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 fireEvent.click(p.getByRole('checkbox',{name:'Accept this limited training emphasis'}));fireEvent.click(p.getByRole('button',{name:'CONFIRM PROGRAMME'}));await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));expect(onCommit.mock.calls[0][0].plans[0].equipment).toEqual([]);
});
