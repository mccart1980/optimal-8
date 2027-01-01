import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {AdaptiveAthleteToday} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger,appendAdaptivePlan} from './adaptive-ledger.js';
afterEach(cleanup);
/* WHY TODAY LOOKS LIKE THIS, on the screen. Invented fighter with three hard combat days. */
const start='2026-12-28',equipment=['dumbbells','bench-adjustable','barbell','rack','trapbar','bike','medball','wall','space','landing-ready'];
const ledger=(combat,days)=>appendAdaptivePlan(emptyAdaptiveLedger(),{id:'why-ui',version:1,start,age:30,days,minutes:60,priority:'strength',experience:'some',equipment,combat,combatMinutes:Object.fromEntries(Object.keys(combat).map(d=>[d,90]))},{today:start,confirmed:true});
const show=(l,view='today')=>render(<AdaptiveAthleteToday ledger={l} today={start} athlete={{age:30}} onCommit={async()=>{}} view={view}/>);
it('a fighter with three hard days sees why on Today and above the workout; an athlete with no combat sees no such line',()=>{
 const three=ledger({mon:'hard',wed:'hard',fri:'hard'},['mon','wed','sat']);
 show(three);expect(screen.getByTestId('day-why').textContent).toContain('Today is easy on purpose: you have hard combat training today.');cleanup();
 show(three,'train');expect(screen.getByTestId('day-why').textContent).toContain('hard combat training today');cleanup();
 show(ledger({},['mon','wed','sat']));expect(screen.queryByTestId('day-why')).toBeNull();
});
