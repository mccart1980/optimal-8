import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,within,cleanup} from '@testing-library/react';
import {AdaptiveAthleteSetup} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger} from './adaptive-ledger.js';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
afterEach(cleanup);
// Invented athletes only.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fighter={id:'c7-day',version:1,start:'2026-12-28',age:30,days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard',sat:'moderate'},combatMinutes:{tue:90,thu:90,sat:60}};
const oneHard={...fighter,days:['mon','wed'],minutes:60,combat:{thu:'hard'},combatMinutes:{thu:90}};
const BLOCK='Optional fighter schedule comparison';
function open(raw){
 const onCommit=vi.fn(),ledger={...emptyAdaptiveLedger(),plans:[createAdaptivePrescription(raw)]};
 render(<AdaptiveAthleteSetup ledger={ledger} athlete={{age:raw.age,experience:raw.experience}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 return {onCommit,ledger,section:screen.getByRole('region',{name:'Your training preview'})};
}
const day=name=>screen.getByRole('button',{name});
it('states every gain and that nothing goes down, previews only when the athlete says they can train that day, and gives a way back',()=>{
 const {onCommit,ledger,section}=open(fighter),block=()=>within(section).getByRole('complementary',{name:BLOCK});
 fireEvent.click(within(block()).getByRole('button',{name:'CHECK AN ALTERNATIVE GYM DAY'}));
 expect(within(block()).getByRole('status').textContent).toBe('Only if you can really train on Sunday every week: move Monday to Sunday.');
 // The pressed button has gone; focus is on the line that gives the answer, not lost.
 expect(within(block()).getByRole('status')).toHaveFocus();
 const effects=within(block()).getByRole('group',{name:'What this change does to your training'});
 for(const line of ['Loaded squat-type sets: 45 to 51','Smaller-muscle sets: 18 to 30','Neck sets: 9 to 18','Loaded leg sets on the day before hard sparring: 36 to 0.'])expect(within(effects).getByText(line)).toBeTruthy();
 // No total goes down, and the sets that move between two trunk exercises are listed, not hidden.
 expect(within(effects).getByText(/^No total goes down\. Squat-type and deadlift-type work, pressing/)).toBeTruthy();
 const swapped=within(effects).getByRole('list',{name:'Sets swapped between exercises'});
 expect(within(swapped).getByText('CABLE WOODCHOP: 18 to 9 sets (lower in 9 of 9 weeks)')).toBeTruthy();
 expect(within(swapped).getByText('COPENHAGEN PLANK, KNEE OR ANKLE: 9 to 18 sets')).toBeTruthy();
 expect(day('Sunday')).toHaveAttribute('aria-pressed','false');expect(onCommit).not.toHaveBeenCalled();
 fireEvent.click(within(block()).getByRole('button',{name:'I CAN TRAIN THAT DAY — PREVIEW'}));
 expect(day('Sunday')).toHaveAttribute('aria-pressed','true');expect(day('Monday')).toHaveAttribute('aria-pressed','false');
 expect(within(block()).getByRole('status').textContent).toBe('This preview has your Monday visit moved to Sunday. Nothing is saved until you confirm the programme.');
 expect(within(block()).getByRole('status')).toHaveFocus();
 expect(within(section).getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 fireEvent.click(within(block()).getByRole('button',{name:'GO BACK TO MONDAY'}));
 expect(day('Monday')).toHaveAttribute('aria-pressed','true');expect(day('Sunday')).toHaveAttribute('aria-pressed','false');
 expect(within(block()).getByRole('button',{name:'CHECK AN ALTERNATIVE GYM DAY'})).toBeTruthy();
 expect(within(block()).getByText('Could a different gym day work better?')).toHaveFocus();
 expect(onCommit).not.toHaveBeenCalled();expect(ledger.plans[0].profile.days).toEqual(['mon','wed','sat']);
});
it('tries another day each time the athlete says they cannot train the one suggested, then stops and changes nothing',()=>{
 const {onCommit,section}=open(oneHard),block=within(section).getByRole('complementary',{name:BLOCK}),said=[];
 fireEvent.click(within(block).getByRole('button',{name:'CHECK AN ALTERNATIVE GYM DAY'}));
 for(let i=0;i<4;i++){said.push(within(block).getByRole('status').textContent);const no=within(block).queryByRole('button',{name:'I CAN’T TRAIN THAT DAY — CHECK ANOTHER'});if(!no)break;fireEvent.click(no);}
 expect(said).toEqual(['Only if you can really train on Saturday every week: move Wednesday to Saturday.','Only if you can really train on Sunday every week: move Wednesday to Sunday.','Only if you can really train on Tuesday every week: move Wednesday to Tuesday.','No other day works better without something in your week going down. You said you cannot train on Saturday, Sunday and Tuesday. Your original choices remain.']);
 expect(within(block).queryAllByRole('button')).toHaveLength(0);
 expect(within(block).getByRole('status')).toHaveFocus();
 expect(day('Monday')).toHaveAttribute('aria-pressed','true');expect(day('Wednesday')).toHaveAttribute('aria-pressed','true');expect(day('Saturday')).toHaveAttribute('aria-pressed','false');
 expect(onCommit).not.toHaveBeenCalled();
});
it('does not show the offer without hard sparring, without a spare day clear of it, or for an older athlete',()=>{
 for(const raw of [{...fighter,combat:{},combatMinutes:{}},{...fighter,days:['mon','wed','fri'],combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}},{...fighter,age:65}]){
  const {section}=open(raw);expect(section).toBeTruthy();expect(screen.queryByRole('complementary',{name:BLOCK})).toBeNull();cleanup();
 }
});
it('lists everything the older explosive-work alternative gives up, and still only previews it',()=>{
 const raw={id:'availability',version:1,age:30,start:'2026-12-28',experience:'some',priority:'power',equipment:['dumbbells','bench-adjustable','space','landing-ready','fast-stand-ready'],days:['mon','thu','sat'],minutes:45,combat:{tue:'hard',fri:'hard'},combatMinutes:{tue:60,fri:60}};
 const {onCommit,section}=open(raw),effects=within(section).getByRole('group',{name:'What the alternative day does to your training'});
 for(const line of ['Explosive reps: 0 to 72','Loaded deadlift-type sets: 36 to 18 (lower in 9 of 9 weeks)','Trunk sets: 36 to 33 (lower in 3 of 9 weeks)','Pulling sets: 36 to 30 (lower in 6 of 9 weeks)'])expect(within(effects).getByText(line)).toBeTruthy();
 expect(screen.queryByRole('complementary',{name:BLOCK})).toBeNull();
 expect(day('Sunday')).toHaveAttribute('aria-pressed','false');
 fireEvent.click(within(section).getByRole('button',{name:'PREVIEW ALTERNATIVE GYM DAY'}));
 expect(day('Sunday')).toHaveAttribute('aria-pressed','true');expect(day('Monday')).toHaveAttribute('aria-pressed','false');
 expect(onCommit).not.toHaveBeenCalled();
});
