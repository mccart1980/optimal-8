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
 tap('Monday');tap('Thursday');choose('Time for each session','30');tap('CONTINUE');
 tap('BODYWEIGHT ONLY');tap('CONTINUE');
 return toCommit;
}
it('profile validates required experience at the profile, age remains explicit, optional fields and Back available',()=>{
 const onSave=vi.fn();render(<AthleteIdentityEditor value={{age:30}} setup compact onSave={onSave}/>);
 expect(screen.getByText('Optional: body measurements and competition category').closest('details').open).toBe(false);
 tap('CONTINUE');expect(screen.getByText('Choose your training experience first.')).toBeTruthy();expect(onSave).not.toHaveBeenCalled();
 tap('New to this training');expect(screen.getByRole('button',{name:'New to this training'})).toHaveAttribute('aria-pressed','true');
 tap('CONTINUE');expect(onSave).toHaveBeenCalledWith(expect.objectContaining({age:30,experience:'new',height:null,weight:null}));
});
it('opening and hiding sport choices does not count as confirming no sport; Back keeps truthful days and kit',()=>{
 setup();tap('CHOOSE MY SPORT DAYS');tap('HIDE MY SPORT DAYS');
 expect(screen.getByRole('button',{name:'PREVIEW MY PLAN'})).toBeDisabled();
 tap('BACK TO PREVIOUS TRAINING STEP');expect(screen.getByRole('button',{name:'BODYWEIGHT ONLY'})).toHaveAttribute('aria-pressed','true');
 tap('BACK TO PREVIOUS TRAINING STEP');expect(screen.getByRole('button',{name:'Monday'})).toHaveAttribute('aria-pressed','true');expect(screen.getByRole('button',{name:'Thursday'})).toHaveAttribute('aria-pressed','true');expect(screen.getByLabelText('Time for each session')).toHaveValue('30');
 tap('CONTINUE');tap('CONTINUE');tap('NO SPORT OR OTHER TRAINING');expect(screen.getByRole('button',{name:'PREVIEW MY PLAN'})).toBeEnabled();
});
for(let concern=1;concern<=5;concern++)it('health concern '+concern+' blocks initial programme even after explicit plan confirmation',async()=>{
 const onCommit=setup();tap('NO SPORT OR OTHER TRAINING');tap('PREVIEW MY PLAN');
 expect(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'})).toBeDisabled();
 expect(screen.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 for(let i=1;i<=5;i++)choose('Health question '+i,i===concern?'yes':'no');
 tap('SAVE PRIVATE HEALTH CHECK');expect(await screen.findByText(/A concern was reported/)).toBeTruthy();
 const limited=screen.queryByRole('checkbox',{name:'Accept this limited training emphasis'});if(limited)fireEvent.click(limited);
 fireEvent.click(screen.getByRole('checkbox',{name:/Use this plan from/}));
 expect(screen.getByText('Complete the health check above first.')).toBeTruthy();expect(screen.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();expect(onCommit).not.toHaveBeenCalled();
});
it('all health answers must be deliberate and no profile, kit or sport confirmation is inferred; actual plan saves only after full confirmation',async()=>{
 const onCommit=setup();tap('NO SPORT OR OTHER TRAINING');tap('PREVIEW MY PLAN');expect(screen.getByText(/scheduled gym visit/)).toBeTruthy();
 for(let i=1;i<=5;i++)expect(screen.getByLabelText('Health question '+i)).toHaveValue('');
 for(let i=1;i<=5;i++)choose('Health question '+i,'no');
 tap('SAVE PRIVATE HEALTH CHECK');expect(await screen.findByText(/No concerns reported/)).toBeTruthy();
 expect(screen.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();
 const limited=screen.queryByRole('checkbox',{name:'Accept this limited training emphasis'});if(limited){fireEvent.click(screen.getByRole('checkbox',{name:/Use this plan from/}));expect(screen.getByText(/Tick “Accept this limited training emphasis” above first/)).toBeTruthy();expect(screen.getByRole('button',{name:'CONFIRM PROGRAMME'})).toBeDisabled();fireEvent.click(limited);}else fireEvent.click(screen.getByRole('checkbox',{name:/Use this plan from/}));tap('CONFIRM PROGRAMME');
 await waitFor(()=>expect(onCommit).toHaveBeenCalledTimes(1));
 const next=onCommit.mock.calls[0][0];expect(next.plans[0].profile.days).toEqual(['mon','thu']);expect(next.plans[0].profile.minutes).toMatchObject({mon:30,thu:30});expect(next.screening.status).toBe('no-concerns');
});
function boot(){
 vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES','true');vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY','true');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT','beta');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2027,0,2,12));
 const disk={};window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);return disk;
}
it('actual native novice first opening keeps privacy, skips optional lessons and retains recovery route',async()=>{
 boot();await screen.findByTestId('age-gate');await answerAge(30);const w=within(await screen.findByTestId('welcome'));expect(w.getByRole('button',{name:'Privacy'})).toBeTruthy();
 fireEvent.click(w.getByRole('button',{name:'GET STARTED'}));await w.findByTestId('athlete-profile-editor');
 fireEvent.click(w.getByRole('button',{name:'General strength and fitness'}));fireEvent.click(w.getByRole('button',{name:'New to this training'}));fireEvent.click(w.getByRole('button',{name:'CONTINUE'}));
 expect(w.getByText('Optional: physique goal and food targets').closest('details').open).toBe(false);
 fireEvent.click(w.getByRole('button',{name:'BUILD MY PERSONALISED PLAN'}));expect(await w.findByRole('region',{name:'Flexible training setup'})).toBeTruthy();expect(w.queryByTestId('first-lessons')).toBeNull();
 fireEvent.click(w.getByRole('button',{name:'BACK TO YOUR GOAL'}));expect(await w.findByRole('button',{name:'BUILD MY PERSONALISED PLAN'})).toBeTruthy();
});
it('native under-18 remains before adult onboarding and stronger selected-state is scoped/accessibly marked',async()=>{
 boot();await screen.findByTestId('age-gate');await answerAge(16);expect(await screen.findByTestId('youth-shell')).toBeTruthy();expect(screen.queryByTestId('welcome')).toBeNull();
 expect(ADULT_SETUP_SELECTION).toContain('#9AC6D4');expect(ADULT_SETUP_SELECTION).toContain('#0C0D10');expect(ADULT_SETUP_SELECTION).toContain('aria-pressed="true"');
});

it('one to six extra training days are genuinely optional, not a six-day plan compressed; different durations survive Back',()=>{
 render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:30,experience:'some'}} today={today} blocked={false} guided onCommit={vi.fn()}/>);
 tap('Monday');expect(screen.getByText(/1 day selected/)).toBeTruthy();tap('CONTINUE');tap('BODYWEIGHT ONLY');tap('BACK TO PREVIOUS TRAINING STEP');
 for(const d of ['Tuesday','Wednesday','Thursday','Friday','Saturday'])tap(d);
 expect(screen.getByRole('button',{name:'Sunday'})).toBeDisabled();
 fireEvent.click(screen.getByLabelText('Different lengths on different days'));choose('Monday gym time','30');choose('Saturday gym time','60');tap('CONTINUE');tap('BACK TO PREVIOUS TRAINING STEP');
 expect(screen.getByLabelText('Monday gym time')).toHaveValue('30');expect(screen.getByLabelText('Saturday gym time')).toHaveValue('60');expect(screen.getByText(/6 days selected/)).toBeTruthy();
});

it('a sport day removed and selected again never silently restores former minutes',async()=>{
 setup();tap('CHOOSE MY SPORT DAYS');choose('Tuesday','hard');choose('Minutes on Tuesday','90');expect(screen.getByLabelText('Minutes on Tuesday')).toHaveValue('90');
 choose('Tuesday','none');expect(screen.queryByLabelText('Minutes on Tuesday')).toBeNull();expect(screen.getByRole('button',{name:'PREVIEW MY PLAN'})).toBeDisabled();
 choose('Tuesday','hard');expect(screen.getByLabelText('Minutes on Tuesday')).toHaveValue('');tap('PREVIEW MY PLAN');
 expect(await screen.findByText(/duration unknown/)).toBeTruthy();
});
