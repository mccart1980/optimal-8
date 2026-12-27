import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,cleanup,fireEvent} from '@testing-library/react';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {focusDelivery,focusOverview,focusGoalUnavailable} from './adaptive-focus-delivery.js';
import {AdaptiveFocusSummary} from './adaptive-focus-summary-ui.jsx';
afterEach(cleanup);
const raw={id:'summary-case',version:1,start:'2027-01-04',age:30,days:['mon','thu'],minutes:45,experience:'new',equipment:[],combat:{}};
it('summarises actual limits in 40 words or fewer and keeps exact details available',()=>{
 for(const priority of ['balanced','strength','power','engine','physique'])
 for(const equipment of [[],['space'],['space','fast-stand-ready'],['medball','wall','space'],['dumbbells','bench-adjustable','space','bike']])
 for(const minutes of [30,45,60,90]){
  const plan=createAdaptivePrescription({...raw,priority,equipment,minutes});
  const summary=focusOverview(plan);expect(summary.split(/\s+/).length).toBeLessThanOrEqual(40);
  if(focusGoalUnavailable(plan))expect(summary).toMatch(/before confirming/);
 }
 const plan=createAdaptivePrescription({...raw,priority:'power',equipment:['space','fast-stand-ready']});
 const delivery=focusDelivery(plan);render(<AdaptiveFocusSummary plan={plan} delivery={delivery}/>);
 expect(screen.getByText(/movement-speed practice only, not jumping or throwing/)).toBeTruthy();
 const details=screen.getByText('What your plan delivers and why').closest('details');expect(details.open).toBe(false);
 fireEvent.click(details.querySelector('summary'));expect(details).toHaveTextContent(delivery.text);
 expect(details).toHaveTextContent(delivery.stats);
});
it('keeps no-strength and no-rest limits explicit; does not turn hard sparring into training',()=>{
 const plan=createAdaptivePrescription({...raw,priority:'strength',combat:{mon:'hard',thu:'hard'}});
 expect(focusOverview(plan)).toMatch(/no strength training/);
 const congested=createAdaptivePrescription({...raw,priority:'balanced',combat:Object.fromEntries(['mon','tue','wed','thu','fri','sat','sun'].map(x=>[x,'hard']))});
 expect(focusOverview(congested)).toMatch(/low-stress day/);
});

it('shows when a long booking can safely be shortened instead of adding filler',()=>{
 const plan=createAdaptivePrescription({...raw,priority:'strength',minutes:90,combat:{mon:'hard',thu:'hard'}});
 render(<AdaptiveFocusSummary plan={plan} delivery={focusDelivery(plan)}/>);
 expect(screen.getByText(/use a shorter booking rather than adding extra work/)).toBeTruthy();
});

it('does not label token power or very short interval work as a complete chosen emphasis',()=>{
 const power=createAdaptivePrescription({...raw,priority:'power',experience:'experienced',equipment:['medball','wall','space','dumbbells','bench-flat'],minutes:60});
 const token={...power,weeks:power.weeks.map(w=>({...w,sessions:w.sessions.map(s=>({...s,blocks:s.blocks.map(b=>b.kind==='power'?{...b,sets:1}:b).filter(b=>b.kind!=='power'||b.id==='ball-chest')}))}))};
 // Deliberately constructed reporting fixture, not an executable prescription.
 const limited=focusDelivery(token);expect(limited.limited).toBe(true);expect(limited.text).toMatch(/small introductory power dose|some loading weeks have no dedicated power/);
 expect(focusOverview(token,limited)).not.toContain('matching exercises');
 const engine=createAdaptivePrescription({...raw,priority:'engine',equipment:['dumbbells','bench-flat','bike','space'],minutes:60});
 const tiny={...engine,weeks:engine.weeks.map(w=>({...w,sessions:w.sessions.map(s=>({...s,blocks:s.blocks.map(b=>b.intervals?{...b,intervals:{count:2,workSeconds:30,restSeconds:120}}:b)}))}))};
 expect(focusDelivery(tiny).limited).toBe(true);
 expect(focusDelivery(tiny).text).toMatch(/small introductory conditioning dose|no dedicated controlled intervals/);
});
