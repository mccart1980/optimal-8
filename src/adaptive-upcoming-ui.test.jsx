import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,within,cleanup} from '@testing-library/react';
import {AdaptiveAthleteToday} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan} from './adaptive-ledger.js';
afterEach(cleanup);
it('shows the future start and actual first week without offering an early workout or readiness log',()=>{
 const ledger=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'fictional',version:1,start:'2026-12-28',age:31,experience:'some',days:['thu'],minutes:45,priority:'balanced',equipment:['space','dumbbells','bench-adjustable'],combat:{tue:'hard'}},{today:'2026-12-27',confirmed:true});
 const commit=vi.fn();render(<AdaptiveAthleteToday ledger={ledger} today="2026-12-27" athlete={{age:31}} onCommit={commit} view="today"/>);
 const preview=within(screen.getByRole('region',{name:'Upcoming programme preview'}));
 expect(preview.getByText(/Programme starts Mon,? 28 Dec/)).toBeTruthy();
 expect(preview.getByText(/First gym workout: Thu,? 31 Dec/)).toBeTruthy();
 expect(preview.getByText(/Tue,? 29 Dec · Combat training/)).toBeTruthy();
 expect(screen.queryByRole('button',{name:'OPEN WORKOUT'})).toBeNull();expect(screen.queryByRole('button',{name:'SAVE READINESS CHECK'})).toBeNull();expect(commit).not.toHaveBeenCalled();
});
