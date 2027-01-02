import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {appendAdaptivePlan,emptyAdaptiveLedger,beginAdaptiveSession,stopAdaptiveSession,adaptiveDay} from './adaptive-ledger.js';
import {nextAdaptiveVisit,visitLine} from './adult-session-display.js';
import {SessionFinish} from './adaptive-session-wins-ui.jsx';
import {WorkoutSummary} from './summary-ui.jsx';
afterEach(cleanup);
const start='2026-12-28',fresh=()=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'display',version:1,start,age:30,experience:'new',days:['mon','wed','fri'],minutes:45,priority:'balanced',equipment:['dumbbells','bench-adjustable'],combat:{}},{today:start,confirmed:true});
it('next planned visit is exact across a week boundary and does not alter a record',()=>{
 const l=fresh(),before=structuredClone(l),last=l.plans[0].weeks[0].sessions.at(-1),next=l.plans[0].weeks[1].sessions[0];
 expect(nextAdaptiveVisit(l,last.date)).toEqual({date:next.date,minutes:next.plannedMinutes});expect(visitLine(nextAdaptiveVisit(l,last.date))).toContain(next.plannedMinutes+' min');expect(l).toEqual(before);expect(nextAdaptiveVisit(l,'2028-01-01')).toBeNull();
});
it('a stopped pain session shows the honest result but no win or fabricated completion',()=>{
 let l=fresh();l=beginAdaptiveSession(l,start,{today:start,readiness:'G',cleared:true});const id=adaptiveDay(l,start).session.id;l=stopAdaptiveSession(l,id,'pain');const r=l.sessions[id];
 render(<SessionFinish ledger={l} record={r} adult done={0} total={r.dose.blocks.length} next={nextAdaptiveVisit(l,start)}/>);
 expect(screen.getByTestId('workout-finish-result')).toHaveTextContent('Ended early. Your sets are kept');expect(screen.queryByTestId('finish-primary-win')).toBeNull();expect(screen.queryByTestId('session-wins')).toBeNull();expect(screen.getByTestId('finish-next-workout')).toHaveTextContent(nextAdaptiveVisit(l,start).minutes+' min');
});
it('fixed partial result remains ended not complete and receives focus; next visit is visible as a plan',()=>{
 const S={day:start,mins:10,start:540,end:550,timeSource:'session-start',allExercises:false,incompleteExercises:2,sets:{done:1,planned:3,all:1},kg:60,records:[],lifts:[],achievements:[],graphs:[],speeds:[],nums:[],week:null,loadComparison:null,loadReason:'2 of 3 sets logged',loadCurrentIncomplete:true};
 render(<WorkoutSummary S={S} title="Strength" sub="28 December" ended nextVisit={{date:'2026-12-30',minutes:41}} onClose={vi.fn()} onToday={vi.fn()} onFood={vi.fn()}/>);
 expect(screen.getByTestId('summary-title')).toHaveTextContent('SESSION ENDED');expect(screen.getByTestId('summary-headline')).toHaveTextContent('1 set logged.');expect(screen.getByTestId('finish-next-workout')).toHaveTextContent('Wednesday 30 December, 41 min');expect(screen.getByTestId('fixed-finish-result')).toHaveFocus();expect(screen.getByTestId('summary-load-delta')).toHaveTextContent('Not comparable yet:');expect(screen.getByTestId('summary-today')).toBeTruthy();
});
