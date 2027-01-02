import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {AdaptiveAthleteSetup} from './adaptive-athlete-ui.jsx';
import {AthleteIdentityEditor} from './athlete-identity-ui.jsx';
import {emptyAdaptiveLedger} from './adaptive-ledger.js';
import {ADULT_SETUP_SELECTION} from './adult-setup-look.js';
import {createNativeStorage} from './native-storage.js';
import App from './App.jsx';
import {answerAge} from './test-age.js';
const storage=window.storage;
afterEach(()=>{cleanup();window.storage=storage;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
const today='2027-01-02';
function choose(name,value){fireEvent.change(screen.getByLabelText(name),{target:{value}});}
function tap(name){fireEvent.click(screen.getByRole('button',{name,exact:true}));}
function setup(toCommit=vi.fn()){
 render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'new'}} today={today} blocked={false} guided onCommit={toCommit}/>);
 tap('A bit of everything');tap('CONTINUE');return toCommit;
}
function finishKit(){tap('Home, no kit');tap('No');tap('PREVIEW MY PLAN');}
function noSportPlan(){tap('Nothing right now');tap('CONTINUE');tap('Monday');tap('Thursday');tap('30 min');tap('CONTINUE');finishKit();}
function answerHealth(i,v){tap('Health question '+i+' — '+v);}
it('profile validates required experience at the profile, age remains explicit, optional fields and Back available',()=>{
 const onSave=vi.fn();render(<AthleteIdentityEditor value={{age:30}} setup compact onSave={onSave}/>);
 expect(screen.getByText('Optional: body measurements and competition category').closest('details').open).toBe(false);
 tap('CONTINUE');expect(screen.getByText('Choose your training experience first.')).toBeTruthy();expect(onSave).not.toHaveBeenCalled();
 tap('New to this training');expect(screen.getByRole('button',{name:'New to this training'})).toHaveAttribute('aria-pressed','true');
 tap('CONTINUE');expect(onSave).toHaveBeenCalledWith(expect.objectContaining({age:30,experience:'new',height:null,weight:null}));
});
it('empty sport and training questions show the error on the relevant page; back retains answers',()=>{
 setup();tap('Fight sport');tap('CONTINUE');expect(screen.getByRole('alert')).toHaveTextContent('Choose your sport days');tap('Nothing right now');tap('CONTINUE');tap('CONTINUE');expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one extra training day');tap('Monday');tap('Thursday');tap('30 min');tap('CONTINUE');tap('Home, no kit');tap('No');tap('BACK');expect(screen.getByRole('button',{name:'Monday'})).toHaveAttribute('aria-pressed','true');expect(screen.getByRole('button',{name:'30 min'})).toHaveAttribute('aria-pressed','true');tap('CONTINUE');expect(screen.getByRole('button',{name:'Home, no kit'})).toHaveAttribute('aria-pressed','true');
});
for(let concern=1;concern<=5;concern++)it('health concern '+concern+' blocks initial programme after explicit plan acceptance',async()=>{
 const onCommit=setup();noSportPlan();tap('USE THIS PLAN');expect(screen.getByRole('button',{name:'SAVE MY PLAN'})).toBeDisabled();
 for(let i=1;i<=5;i++)answerHealth(i,i===concern?'Yes':'No');
 tap('RECORD HEALTH CONCERN');expect(await screen.findByText(/A concern was reported/)).toBeTruthy();expect(screen.queryByRole('button',{name:'SAVE MY PLAN'})).toBeNull();expect(onCommit).not.toHaveBeenCalled();
});
it('all health answers are deliberate; explicit limited-plan acceptance precedes save',async()=>{
 const onCommit=setup();noSportPlan();expect(screen.getByText(/scheduled gym visit/)).toBeTruthy();expect(screen.getByText(/Use this plan means accepting/)).toBeTruthy();expect(onCommit).not.toHaveBeenCalled();tap('USE THIS PLAN');
 for(let i=1;i<=5;i++)expect(screen.getByRole('button',{name:'Health question '+i+' — No'})).toHaveAttribute('aria-pressed','false');
 for(let i=1;i<=5;i++)answerHealth(i,'No');
 tap('SAVE MY PLAN');await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));
 const next=onCommit.mock.calls[0][0];expect(next.plans[0].profile.days).toEqual(['mon','thu']);expect(next.plans[0].profile.minutes).toMatchObject({mon:30,thu:30});expect(next.screening.status).toBe('no-concerns');
});
function boot(){
 vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES','true');vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY','true');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','beta');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2027,0,2,12));
 const disk={};window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);return disk;
}
it('actual native novice first opening keeps privacy, skips optional lessons and retains recovery route',async()=>{
 boot();await screen.findByTestId('age-gate');await answerAge(30);const w=within(await screen.findByTestId('welcome'));expect(w.getByRole('button',{name:'Privacy'})).toBeTruthy();
 await w.findByTestId('athlete-profile-editor');
 fireEvent.click(w.getByRole('button',{name:'New to this training'}));fireEvent.click(w.getByRole('button',{name:'CONTINUE'}));
 expect(await w.findByRole('region',{name:'Flexible training setup'})).toBeTruthy();expect(w.queryByTestId('first-lessons')).toBeNull();
 tap('FIXED PROGRAMMES');expect(await w.findByRole('button',{name:/12 weeks, then round again/})).toBeTruthy();expect(w.getByRole('button',{name:'BUILD MY PERSONALISED PLAN'})).toBeTruthy();
});
it('native under-18 remains before adult onboarding and stronger selected-state is scoped/accessibly marked',async()=>{
 boot();await screen.findByTestId('age-gate');await answerAge(16);expect(await screen.findByTestId('youth-shell')).toBeTruthy();expect(screen.queryByTestId('welcome')).toBeNull();
 expect(ADULT_SETUP_SELECTION).toContain('#9AC6D4');expect(ADULT_SETUP_SELECTION).toContain('#0C0D10');expect(ADULT_SETUP_SELECTION).toContain('aria-pressed="true"');
});

it('one to six extra training days are optional, different durations survive Back',()=>{
 setup();tap('Nothing right now');tap('CONTINUE');tap('Monday');expect(screen.getByText(/1 day selected/)).toBeTruthy();for(const d of ['Tuesday','Wednesday','Thursday','Friday','Saturday'])tap(d);expect(screen.getByRole('button',{name:'Sunday'})).toBeDisabled();fireEvent.click(screen.getByLabelText('Different lengths on different days'));choose('Monday gym time','30');choose('Saturday gym time','60');tap('CONTINUE');tap('BACK');expect(screen.getByLabelText('Monday gym time')).toHaveValue('30');expect(screen.getByLabelText('Saturday gym time')).toHaveValue('60');expect(screen.getByText(/6 days selected/)).toBeTruthy();
});
it('a sport day removed and selected again never silently restores former minutes',()=>{
 setup();tap('Fight sport');tap('Tuesday');tap('Hard');tap('90 min');tap('Tuesday');tap('Tuesday');tap('Hard');tap('Different on some days');expect(screen.getByLabelText('Tuesday minutes')).toHaveValue('');tap('CONTINUE');
});
it('power prerequisites are asked before the rest of the form and strength first is explicit',()=>{
 render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'new'}} today={today} blocked={false} guided onCommit={vi.fn()}/>);tap('More explosive');tap('Neither');tap('CONTINUE');expect(screen.getByRole('alert')).toHaveTextContent('Choose the equipment or strength-first option');tap('STRENGTH FIRST');expect(screen.getByRole('button',{name:'Get stronger'})).toHaveAttribute('aria-pressed','true');tap('CONTINUE');expect(screen.getByText('What do you already do?')).toBeTruthy();
});

it('guided stage zero exposes one Back when parent supplies the cancellation callback',()=>{const cancel=vi.fn();render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'new'}} today={today} blocked={false} guided onCommit={vi.fn()} onCancel={cancel}/>);expect(screen.getAllByRole('button',{name:'BACK',exact:true})).toHaveLength(1);tap('BACK');expect(cancel).toHaveBeenCalledTimes(1);tap('Get stronger');tap('CONTINUE');expect(screen.getAllByRole('button',{name:'BACK',exact:true})).toHaveLength(1);tap('BACK');expect(screen.getByRole('button',{name:'Get stronger'})).toHaveAttribute('aria-pressed','true');});

it('midweek first-use review shows real later full-week dates, named choices and a plain limited-plan summary',()=>{
 setup();expect(screen.getByRole('group',{name:'What do you already do?'})).toBeTruthy();tap('Nothing right now');tap('CONTINUE');expect(screen.getByRole('group',{name:'Extra training days'})).toBeTruthy();tap('Monday');tap('Saturday');tap('30 min');tap('CONTINUE');expect(screen.getByRole('group',{name:'Where will you train?'})).toBeTruthy();finishKit();
 expect(screen.getByText(/From Mon,? 4 Jan:/)).toBeTruthy();expect(screen.getByText('What your plan delivers and why')).toBeTruthy();expect(screen.queryByText('Review the limits below before accepting.')).toBeNull();
});

function powerSetup(experience='some'){
 const onCommit=vi.fn();render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:29,experience}} today={today} blocked={false} guided onCommit={onCommit}/>);tap('More explosive');return onCommit;
}
const groupTap=(group,choice)=>fireEvent.click(within(screen.getByRole('group',{name:group})).getByRole('button',{name:choice,exact:true}));
it('new lifter jump-only power is stopped at the goal, and a real ball confirmation can fix it',()=>{
 powerSetup('new');tap('I have clear space and can already land softly without pain');tap('CONTINUE');expect(screen.getByRole('alert')).toHaveTextContent(/medicine ball/);expect(screen.getByText('What do you want most?')).toBeTruthy();tap('I have a medicine ball and suitable throwing wall');tap('CONTINUE');expect(screen.getByText('What do you already do?')).toBeTruthy();
});
it('fighter power needs a fresh day on the days page; adding the offered day retains actual sport and selected original day',async()=>{
 const onCommit=powerSetup();tap('I have a medicine ball and suitable throwing wall');tap('CONTINUE');tap('Fight sport');tap('Tuesday');groupTap('Tuesday effort','Hard');tap('Thursday');groupTap('Thursday effort','Medium');tap('60 min');tap('CONTINUE');tap('Wednesday');tap('45 min');tap('CONTINUE');expect(screen.getByRole('alert')).toHaveTextContent(/Friday, Saturday or Sunday would work/);tap('ADD FRIDAY');expect(screen.getByRole('button',{name:'Wednesday'})).toHaveAttribute('aria-pressed','true');expect(screen.getByRole('button',{name:'Friday'})).toHaveAttribute('aria-pressed','true');tap('CONTINUE');tap('Full gym');tap('PREVIEW MY PLAN');expect(screen.getByRole('region',{name:'Your training preview'})).toBeTruthy();tap('USE THIS PLAN');expect(screen.getByText('Answer all five to save your plan.')).toBeTruthy();for(let i=1;i<=5;i++)tap('Health question '+i+' — No');tap('SAVE MY PLAN');await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));const plan=onCommit.mock.calls[0][0].plans[0];expect(plan.profile).toMatchObject({priority:'power',days:['wed','fri'],minutes:{wed:45,fri:45},combat:{tue:'hard',thu:'moderate'},combatMinutes:{tue:60,thu:60}});expect(plan.equipment).toEqual(expect.arrayContaining(['medball','wall','dumbbells','bike']));
});
it('20 minute power offers 30 explicitly at days page, never silently lengthens it',()=>{
 powerSetup();tap('I have a medicine ball and suitable throwing wall');tap('CONTINUE');tap('Nothing right now');tap('CONTINUE');tap('Monday');tap('Thursday');tap('20 min');tap('CONTINUE');expect(screen.getByRole('alert')).toHaveTextContent(/doesn’t fit in 20 minutes/);expect(screen.getByRole('button',{name:'20 min'})).toHaveAttribute('aria-pressed','true');tap('USE 30 MINUTES');expect(screen.getByRole('button',{name:'30 min'})).toHaveAttribute('aria-pressed','true');tap('CONTINUE');expect(screen.getByText('Where will you train?')).toBeTruthy();
});
it('engine with no route or cardio equipment stops at place; strength first stays here, preserves kit and no route',async()=>{
 const onCommit=vi.fn();render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:29,experience:'some'}} today={today} blocked={false} guided onCommit={onCommit}/>);tap('Fitter for longer');tap('CONTINUE');tap('Nothing right now');tap('CONTINUE');tap('Monday');tap('Thursday');tap('45 min');tap('CONTINUE');tap('Home, dumbbells');tap('No');tap('Adjustable');tap('PREVIEW MY PLAN');expect(screen.getByRole('alert')).toHaveTextContent(/safe place to walk or run/);tap('STRENGTH FIRST');expect(screen.getByText('Where will you train?')).toBeTruthy();expect(screen.getByRole('button',{name:'Home, dumbbells'})).toHaveAttribute('aria-pressed','true');expect(screen.getByRole('button',{name:'No'})).toHaveAttribute('aria-pressed','true');expect(screen.getByRole('button',{name:'Adjustable'})).toHaveAttribute('aria-pressed','true');tap('PREVIEW MY PLAN');tap('USE THIS PLAN');for(let i=1;i<=5;i++)tap('Health question '+i+' — No');tap('SAVE MY PLAN');await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));const plan=onCommit.mock.calls[0][0].plans[0];expect(plan.profile.priority).toBe('strength');expect(plan.equipment).toHaveLength(2);expect(plan.equipment).toEqual(expect.arrayContaining(['dumbbells','bench-adjustable']));expect(plan.profile.days).toEqual(['mon','thu']);
});
