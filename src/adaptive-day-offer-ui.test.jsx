import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,within,waitFor,cleanup} from '@testing-library/react';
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
const onSparringDays={...fighter,days:['mon','wed','fri'],combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}};
// Cycle 9. All three gym visits fall on hard sparring days, so the programme holds no loaded lifting at all.
it('speaks to a fighter whose gym visits fall on hard sparring days, says what the move gives up, and only previews it',()=>{
 const {onCommit,ledger,section}=open(onSparringDays),block=()=>within(section).getByRole('complementary',{name:BLOCK});
 expect(within(block()).getByText(/^Your sparring days and your total gym time stay the same\. One of your gym visits is on a hard sparring day\./)).toBeTruthy();
 fireEvent.click(within(block()).getByRole('button',{name:'CHECK AN ALTERNATIVE GYM DAY'}));
 expect(within(block()).getByRole('status').textContent).toBe('Only if you can really train on Saturday every week: move Monday to Saturday.');
 expect(within(block()).getByText('Monday is a hard sparring day, so that visit can only be mobility and easy cardio. Saturday is the day after hard sparring, with no hard sparring the day after it, so the visit becomes a strength session. The easy work it held is listed under Goes down.')).toBeTruthy();
 const effects=within(block()).getByRole('group',{name:'What this change does to your training'});
 for(const line of ['Loaded squat-type sets: 0 to 18','Loaded deadlift-type sets: 0 to 18','Loaded pressing sets: 0 to 18','Pulling sets: 0 to 18','Easy cardio minutes: 405 to 342 (lower in 9 of 9 weeks)','Mobility minutes: 162 to 108 (lower in 9 of 9 weeks)'])expect(within(effects).getByText(line)).toBeTruthy();
 expect(onCommit).not.toHaveBeenCalled();
 fireEvent.click(within(block()).getByRole('button',{name:'I CAN TRAIN THAT DAY — PREVIEW'}));
 expect(day('Saturday')).toHaveAttribute('aria-pressed','true');expect(day('Monday')).toHaveAttribute('aria-pressed','false');
 expect(within(block()).getByRole('status').textContent).toBe('This preview has your Monday visit moved to Saturday. Nothing is saved until you confirm the programme.');
 expect(onCommit).not.toHaveBeenCalled();expect(ledger.plans[0].profile.days).toEqual(['mon','wed','fri']);
});
it('does not show the offer without hard sparring or for an older athlete',()=>{
 for(const raw of [{...fighter,combat:{},combatMinutes:{}},{...fighter,age:65},{...onSparringDays,age:65}]){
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

// ---- Cycle 8: exactly three hard sparring days, move the lifting to a day after one (an offer, never automatic) ----
// Hard on Tuesday, Thursday and Saturday; gym on Wednesday, Friday and Sunday. Friday sits between two hard days.
const threeHard={...fighter,id:'athlete-local',days:['wed','fri','sun'],minutes:60,combat:{tue:'hard',thu:'hard',sat:'hard'},combatMinutes:{tue:90,thu:90,sat:90}};
const LIFT='Optional change of lifting day';
const completeHealth=()=>{for(let i=1;i<=5;i++)fireEvent.change(screen.getByLabelText('Health question '+i),{target:{value:'no'}});fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));};
it('offers the lifting move only as a preview the athlete asks for, says what changes, gives a way back, and saves it only when the athlete confirms',async()=>{
 const onCommit=vi.fn(async()=>({})),ledger={...emptyAdaptiveLedger(),plans:[createAdaptivePrescription(threeHard)]};
 render(<AdaptiveAthleteSetup ledger={ledger} athlete={{age:30,experience:'some'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 const section=screen.getByRole('region',{name:'Your training preview'}),block=()=>within(section).getByRole('complementary',{name:LIFT});
 const chosen=/^As you chose, your lifting is on Sunday/;
 // Nothing has moved: the offer is shown, the week is the app's own.
 expect(within(block()).getByText('Move your lifting to Sunday?')).toBeTruthy();
 expect(within(block()).getByText('Only if you can do a full lifting session on Sunday every week:')).toBeTruthy();
 expect(within(block()).getByText(/^Your Friday lifting sits between two hard sparring days\. After the swap you lift on Sunday, after hard sparring on Saturday, with no hard sparring scheduled the following day\. Friday becomes the easy visit\.$/)).toBeTruthy();
 expect(within(section).queryByText(chosen)).toBeNull();
 const effects=within(block()).getByRole('group',{name:'What moving your lifting does to your training'});
 expect(within(effects).getByText(/^Nothing\. Squat-type and deadlift-type work, pressing/)).toBeTruthy();
 expect(within(effects).getByText('Loaded leg sets on the day before hard sparring: 72 to 36.')).toBeTruthy();
 expect(within(block()).getByText('Loaded sets on a gym day between two hard sparring days: 144 to 72 across the 9 normal training weeks.')).toBeTruthy();
 expect(onCommit).not.toHaveBeenCalled();
 // The athlete asks for the preview.
 fireEvent.click(within(block()).getByRole('button',{name:'I CAN LIFT ON SUNDAY — PREVIEW'}));
 expect(within(block()).getByRole('status').textContent).toBe('This preview has your lifting on Sunday, after hard sparring on Saturday, and an easy visit on Friday. Your gym days, time and planned work are the same. Your actual workout still depends on your readiness. Nothing is saved until you confirm the programme.');
 expect(within(block()).getByRole('status')).toHaveFocus();
 for(const d of ['Wednesday','Friday','Sunday'])expect(day(d)).toHaveAttribute('aria-pressed','true');
 expect(within(section).getByText(chosen)).toBeTruthy();
 expect(within(section).getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();expect(onCommit).not.toHaveBeenCalled();
 // A way back to the week as it was.
 fireEvent.click(within(block()).getByRole('button',{name:'GO BACK TO THE WEEK AS IT WAS'}));
 expect(within(section).queryByText(chosen)).toBeNull();
 expect(onCommit).not.toHaveBeenCalled();
 // Preview it again and confirm: only now is it saved, as a new programme, with the first one left as it was.
 fireEvent.click(within(block()).getByRole('button',{name:'I CAN LIFT ON SUNDAY — PREVIEW'}));
 completeHealth();fireEvent.click(within(section).getByRole('checkbox',{name:/Use this plan from/}));
 const limit=within(section).queryByRole('checkbox',{name:'Accept this limited training emphasis'});if(limit)fireEvent.click(limit);
 fireEvent.click(within(section).getByRole('button',{name:'CONFIRM PROGRAMME'}));
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));
 const saved=onCommit.mock.calls[0][0].plans;
 expect(saved).toHaveLength(2);expect(saved[0]).toEqual(ledger.plans[0]);
 expect(saved[1].liftAfterHardDay).toBe(true);expect(saved[1].profile.liftAfterHardDay).toBeUndefined();expect(saved[1].profile.days).toEqual(['wed','fri','sun']);
 expect(saved[1].weeks[0].sessions.map(s=>s.day+':'+(s.stress==='easy'?'easy':'training'))).toEqual(['wed:training','fri:easy','sun:training']);
});
it('a fresh preview or any change of choices starts again from the week the app lays out, and the offer is not shown with fewer than three hard days',()=>{
 const onCommit=vi.fn(),ledger={...emptyAdaptiveLedger(),plans:[createAdaptivePrescription(threeHard)]};
 render(<AdaptiveAthleteSetup ledger={ledger} athlete={{age:30,experience:'some'}} today="2026-12-28" onCommit={onCommit}/>);
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 let section=screen.getByRole('region',{name:'Your training preview'});
 fireEvent.click(within(section).getByRole('button',{name:'I CAN LIFT ON SUNDAY — PREVIEW'}));
 expect(within(section).getByText(/^As you chose, your lifting is on Sunday/)).toBeTruthy();
 // pressing PREVIEW MY PLAN again gives the app's own week and the offer, not the moved week
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
 section=screen.getByRole('region',{name:'Your training preview'});
 expect(within(section).queryByText(/^As you chose, your lifting is on Sunday/)).toBeNull();
 expect(within(section).getByRole('button',{name:'I CAN LIFT ON SUNDAY — PREVIEW'})).toBeTruthy();
 expect(onCommit).not.toHaveBeenCalled();
 cleanup();
 // two hard days and a moderate one: this offer is not for that week
 open(fighter);
 expect(within(screen.getByRole('region',{name:'Your training preview'})).queryByRole('complementary',{name:LIFT})).toBeNull();
});
