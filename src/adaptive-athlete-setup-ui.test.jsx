import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,within,waitFor,cleanup} from '@testing-library/react';
import {AdaptiveAthleteSetup} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger} from './adaptive-ledger.js';
afterEach(cleanup);
it('lets an actual athlete select different gym durations and review before saving',async()=>{
 const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'new'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'Monday'}));fireEvent.click(screen.getByRole('button',{name:'Thursday'}));fireEvent.click(screen.getByRole('button',{name:'DUMBBELLS + BENCH'}));
 fireEvent.click(screen.getByLabelText('Different lengths on different days'));fireEvent.change(screen.getByLabelText('Monday gym time'),{target:{value:'30'}});fireEvent.change(screen.getByLabelText('Thursday gym time'),{target:{value:'60'}});
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));let preview=screen.getByRole('region',{name:'Your training preview'});expect(within(preview).getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Thursday gym time'),{target:{value:'90'}});expect(screen.queryByRole('region',{name:'Your training preview'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));preview=screen.getByRole('region',{name:'Your training preview'});
 fireEvent.click(within(preview).getByRole('checkbox'));fireEvent.click(within(preview).getByRole('button',{name:'CONFIRM PROGRAMME'}));
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));const p=onCommit.mock.calls[0][0].plans[0];expect(p.profile.minutes).toEqual({mon:30,thu:90});expect(p.equipment).toEqual(['space','dumbbells','bench']);
 for(const w of p.weeks)for(const s of w.sessions)expect(s.plannedMinutes).toBeLessThanOrEqual(p.profile.minutes[s.day]);
});
