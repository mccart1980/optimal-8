import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {TodayTargetCard,FoodTargetSection} from './today-target-ui.jsx';
import {physiqueCalorieTargets} from './physique-goal.js';
afterEach(cleanup);
const goal={goal:'muscle',kg:80,maintenance:2900,maintenanceSource:'known',useTargets:true,adult:true,focus:[]};
const card=(props={})=>{const type=props.type||'gym';return <TodayTargetCard trainingType="gym" type={type} target={'target' in props?props.target:physiqueCalorieTargets(goal,{type,kg:80})} goal={goal} kg={80} age={30} today="2026-12-28" onSetup={()=>{}} {...props}/>;};

it('shows today’s own target, where it comes from and why, without contacting anything when there is no coach connection',()=>{
 render(card({type:'hard'}));
 const mine=within(screen.getByRole('region',{name:'Today\'s food target'}));
 expect(mine.getByText('3,300 kcal · 144 g protein · 519 g carbs · 72 g fat')).toBeTruthy();
 expect(mine.getByText(/Your own target, from the nutrition set-up you filled in on this phone\. Today counts as a hard training day\./)).toBeTruthy();
 expect(mine.getByText('Why this number')).toBeTruthy();
 expect(mine.getByText('200 kcal is added because today is a hard training day.')).toBeTruthy();
 expect(screen.getByText('The food log below counts against your own target.')).toBeTruthy();
 expect(screen.getByText('Gym training')).toBeTruthy();
});

it('shows an accepted coach target beside a different own target and says the app picks neither',async()=>{
 const controller={coachNutritionMine:vi.fn(async()=>({teams:[{id:'t1',name:'Fictional Fight Team',safetyActive:true},{id:'t2',name:'Second Fictional Team',safetyActive:false}],targets:[{id:'n9',team:'t1',accepted:null}]})),coachNutritionDay:vi.fn(async()=>({dayType:'training',target:{id:'n1',kcal:2500,protein:150,carbs:300,fat:78,effective:'2026-12-21',accepted:1}}))};
 render(card({coachController:controller}));
 const theirs=within(await screen.findByRole('region',{name:'Coach food target from Fictional Fight Team'}));
 expect(theirs.getByText('2,500 kcal · 150 g protein · 300 g carbs · 78 g fat')).toBeTruthy();
 expect(theirs.getByText('From your coach at Fictional Fight Team, for a training day. You accepted it; it applies from 2026-12-21.')).toBeTruthy();
 expect(screen.getByText(/The app does not pick one for you\. The log below counts against your own target\./)).toBeTruthy();
 expect(screen.getByText('Coach targets from Second Fictional Team are paused. They come back when you refresh your private check in Coach Mode.')).toBeTruthy();
 expect(screen.getByText('Your coach has proposed a food target you have not answered. Review it in Coach Mode.')).toBeTruthy();
 // Only the day asked for, only teams that are not paused.
 expect(controller.coachNutritionDay).toHaveBeenCalledTimes(1);expect(controller.coachNutritionDay).toHaveBeenCalledWith({team:'t1',day:'2026-12-28'});
 // The athlete's own number is untouched.
 expect(screen.getByText('3,100 kcal · 144 g protein · 469 g carbs · 72 g fat')).toBeTruthy();
});

it('with no target it gives the cause, keeps logging open and offers the set-up; a coach service failure changes nothing',async()=>{
 const onSetup=vi.fn(),controller={coachNutritionMine:vi.fn(async()=>{throw Error('offline');}),coachNutritionDay:vi.fn()};
 render(card({target:null,goal:{...goal,useTargets:false},coachController:controller,onSetup}));
 const none=within(screen.getByRole('region',{name:'No food target today'}));
 expect(none.getByText('No personalised budget is set for today. Your past food log is preserved.')).toBeTruthy();
 expect(none.getByText('You chose to log food without a target. That is a fine way to use the app.')).toBeTruthy();
 expect(none.getByText('You can keep logging either way.')).toBeTruthy();
 fireEvent.click(none.getByRole('button',{name:'SET UP MY NUTRITION'}));expect(onSetup).toHaveBeenCalledTimes(1);
 expect(await screen.findByText('Coach targets could not be checked just now. Nothing was changed.')).toBeTruthy();
 expect(screen.getByText('The food log below adds up what you eat. It is not counting against a target today.')).toBeTruthy();
 expect(controller.coachNutritionDay).not.toHaveBeenCalled();
});

it('a booked fight camp is named as the reason',()=>{
 render(card({target:null,blockedBy:['fight-camp']}));
 expect(screen.getByText('You have a fight camp booked. The app does not set calorie targets during a camp. Follow the plan from your coach or dietitian.')).toBeTruthy();
});

// Short times so the re-check rules can be watched with real timers.
const QUICK={freshMs:60,tickMs:20,timeoutMs:150};
const answer=(over={})=>({teams:[{id:'t1',name:'Fictional Fight Team',safetyActive:true}],targets:[],...over});
const dayTarget={dayType:'training',target:{id:'n1',kcal:2500,protein:150,carbs:300,fat:78,effective:'2026-12-21',accepted:1}};

it('a coach target that could not be read for one team is flagged, and the other team’s is still shown',async()=>{
 const controller={coachNutritionMine:vi.fn(async()=>answer({teams:[{id:'t1',name:'Fictional Fight Team',safetyActive:true},{id:'t2',name:'Second Fictional Team',safetyActive:true}]})),coachNutritionDay:vi.fn(async({team})=>{if(team==='t1')throw Error('offline');return dayTarget;})};
 render(card({coachController:controller}));
 expect(await screen.findByRole('region',{name:'Coach food target from Second Fictional Team'})).toBeTruthy();
 expect(screen.getByText('The coach target from Fictional Fight Team could not be checked just now, so it is not shown.')).toBeTruthy();
 expect(screen.queryByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeNull();
 expect(screen.getByText(/^Coach targets checked at \d\d:\d\d\.$/)).toBeTruthy();
});

it('a coach target is checked again once it is old; if that check fails it is taken off the screen',async()=>{
 let ok=true;
 const controller={coachNutritionMine:vi.fn(async()=>{if(!ok)throw Error('offline');return answer();}),coachNutritionDay:vi.fn(async()=>dayTarget)};
 render(card({coachController:controller,coachFreshness:QUICK}));
 expect(await screen.findByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeTruthy();
 await waitFor(()=>expect(controller.coachNutritionMine.mock.calls.length).toBeGreaterThan(1),{timeout:4000});
 expect(screen.getByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeTruthy();   // a good re-check leaves it steady
 ok=false;
 expect(await screen.findByText('Coach targets could not be checked just now. Nothing was changed.',{},{timeout:4000})).toBeTruthy();
 expect(screen.queryByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeNull();
 // The athlete's own target never moved.
 expect(screen.getByText('3,100 kcal · 144 g protein · 469 g carbs · 72 g fat')).toBeTruthy();
});

it('a target withdrawn or paused from another phone leaves the screen at the next check, and a silent service counts as a failed check',async()=>{
 let mode='shared';
 const controller={coachNutritionMine:vi.fn(()=>mode==='silent'?new Promise(()=>{}):Promise.resolve(mode==='withdrawn'?answer({teams:[]}):answer())),coachNutritionDay:vi.fn(async()=>dayTarget)};
 render(card({coachController:controller,coachFreshness:QUICK}));
 expect(await screen.findByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeTruthy();
 mode='withdrawn';
 await waitFor(()=>expect(screen.queryByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeNull(),{timeout:4000});
 expect(screen.queryByText(/could not be checked/)).toBeNull();
 mode='shared';
 expect(await screen.findByRole('region',{name:'Coach food target from Fictional Fight Team'},{timeout:4000})).toBeTruthy();
 mode='silent';
 expect(await screen.findByText('Coach targets could not be checked just now. Nothing was changed.',{},{timeout:4000})).toBeTruthy();
 expect(screen.queryByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeNull();
});

it('coming back to the app checks the coach target again straight away',async()=>{
 const controller={coachNutritionMine:vi.fn(async()=>answer()),coachNutritionDay:vi.fn(async()=>dayTarget)};
 render(card({coachController:controller}));
 await screen.findByRole('region',{name:'Coach food target from Fictional Fight Team'});
 expect(controller.coachNutritionMine).toHaveBeenCalledTimes(1);
 fireEvent(document,new Event('visibilitychange'));
 await waitFor(()=>expect(controller.coachNutritionMine).toHaveBeenCalledTimes(2));
 expect(screen.getByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeTruthy();
});

const section=(props={})=><FoodTargetSection trainingType="gym" type="gym" target={physiqueCalorieTargets(goal,{type:'gym',kg:80})} goal={goal} kg={80} age={30} today="2026-12-28" onSetup={()=>{}} {...props}>{log=><p data-testid="log">{log.source}:{log.target?log.target.kcal:'none'}</p>}</FoodTargetSection>;
const logSays=want=>waitFor(()=>expect(screen.getByTestId('log').textContent).toBe(want),{timeout:4000});

it('the food log counts against the coach’s target only after the athlete chooses it, and goes back when they say so',async()=>{
 const controller={coachNutritionMine:vi.fn(async()=>answer()),coachNutritionDay:vi.fn(async()=>dayTarget)};
 render(section({coachController:controller,coachFreshness:QUICK}));
 await screen.findByRole('region',{name:'Coach food target from Fictional Fight Team'});
 // A coach target on screen changes nothing by itself, however many times it is re-checked.
 expect(screen.getByTestId('log').textContent).toBe('own:3100');
 expect(screen.getByRole('button',{name:'My own target'}).getAttribute('aria-pressed')).toBe('true');
 await waitFor(()=>expect(controller.coachNutritionMine.mock.calls.length).toBeGreaterThan(2),{timeout:4000});
 expect(screen.getByTestId('log').textContent).toBe('own:3100');
 fireEvent.click(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'}));
 await logSays('coach:2500');
 expect(screen.getByText('The food log below counts against your coach’s target at Fictional Fight Team. You chose this, and you can change it back here at any time.')).toBeTruthy();
 expect(screen.getByText('This is your choice. The app never changes it for you, and what you have already logged is never altered.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'My own target'}));
 await logSays('own:3100');
 expect(screen.getByText('The food log below counts against your own target.')).toBeTruthy();
});

it('a chosen coach target that can no longer be confirmed hands the log back to the athlete’s own target, says why, and resumes when it is confirmed',async()=>{
 let mode='shared';
 const controller={coachNutritionMine:vi.fn(()=>mode==='silent'?new Promise(()=>{}):Promise.resolve(mode==='withdrawn'?answer({teams:[]}):answer())),coachNutritionDay:vi.fn(async()=>dayTarget)};
 render(section({coachController:controller,coachFreshness:QUICK}));
 fireEvent.click(await screen.findByRole('button',{name:'My coach’s target at Fictional Fight Team'}));
 await logSays('coach:2500');
 mode='withdrawn';
 await logSays('own:3100');
 expect(screen.getByText('You chose your coach’s target, but that coach no longer shares a food target with you. The log is counting against your own target until it can be confirmed.')).toBeTruthy();
 expect(screen.getByRole('button',{name:'My coach’s target (not available right now)'}).getAttribute('aria-pressed')).toBe('true');
 mode='shared';
 await logSays('coach:2500');
 mode='silent';
 await logSays('own:3100');
 expect(screen.getByText(/^You chose your coach’s target, but it could not be checked just now\./)).toBeTruthy();
});

it('each team’s coach target leaves the screen on its own clock while another team keeps answering',async()=>{
 let stuck=false;
 const controller={coachNutritionMine:vi.fn(async()=>answer({teams:[{id:'t1',name:'Fictional Fight Team',safetyActive:true},{id:'t2',name:'Second Fictional Team',safetyActive:true}]})),coachNutritionDay:vi.fn(({team})=>stuck&&team==='t2'?new Promise(()=>{}):Promise.resolve(dayTarget))};
 render(card({coachController:controller,coachFreshness:QUICK}));
 await screen.findByRole('region',{name:'Coach food target from Second Fictional Team'});
 expect(screen.getByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeTruthy();
 stuck=true;
 await waitFor(()=>expect(screen.queryByRole('region',{name:'Coach food target from Second Fictional Team'})).toBeNull(),{timeout:4000});
 expect(screen.getByText('The coach target from Second Fictional Team could not be checked just now, so it is not shown.')).toBeTruthy();
 expect(screen.getByRole('region',{name:'Coach food target from Fictional Fight Team'})).toBeTruthy();
});
