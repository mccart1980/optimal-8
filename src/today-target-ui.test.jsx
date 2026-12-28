import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {holdClock,pass,passUntil} from './test/clock.js';
import {TodayTargetCard,FoodTargetSection,COACH_TARGET_FRESH_MS as FRESH,COACH_TARGET_TICK_MS as TICK} from './today-target-ui.jsx';
import {CHECK_TIMEOUT_MS as LIMIT} from './coach-freshness.js';
import {physiqueCalorieTargets} from './physique-goal.js';
afterEach(()=>{cleanup();vi.useRealTimers();});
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

// The re-check rules are watched at the app's real times (two minutes, fifteen seconds) on a clock the test
// moves by hand. The card asks again at the first 15-second tick after its last question is two minutes old,
// so the gap between two questions is never under two minutes and never over two minutes and one tick.
const ONE=1000,NEXT=FRESH+TICK+2*ONE;
// A stand-in coach service that notes the time of every question it is asked.
const service=(mine,day=async()=>dayTarget)=>{const asked=[];return {asked,coachNutritionMine:vi.fn((...a)=>{asked.push(Date.now());return mine(...a);}),coachNutritionDay:vi.fn(day)};};
const gapsHold=asked=>asked.slice(1).every((t,i)=>t-asked[i]>=FRESH&&t-asked[i]<=FRESH+TICK+ONE);
const nextQuestion=async asked=>{const n=asked.length;await passUntil(()=>expect(asked).toHaveLength(n+1),NEXT,ONE);return asked[n];};
const coachRegion=name=>()=>screen.queryByRole('region',{name:'Coach food target from '+name});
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

it('a coach target is checked again once it is two minutes old and not before; if that check fails it is taken off the screen',async()=>{
 holdClock();let ok=true;
 const controller=service(async()=>{if(!ok)throw Error('offline');return answer();}),{asked}=controller;
 render(card({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team');
 await passUntil(()=>expect(shown()).not.toBeNull());
 expect(asked).toHaveLength(1);
 await pass(FRESH-TICK);
 expect(asked).toHaveLength(1);                      // not asked again inside the two minutes
 await pass(2*TICK);
 expect(asked).toHaveLength(2);                      // asked once the answer is two minutes old
 expect(asked[1]-asked[0]).toBeGreaterThanOrEqual(FRESH);
 expect(shown()).not.toBeNull();                     // a good re-check leaves it steady
 ok=false;
 await nextQuestion(asked);await pass(ONE);          // the next question is refused
 expect(gapsHold(asked)).toBe(true);
 expect(screen.getByText('Coach targets could not be checked just now. Nothing was changed.')).toBeTruthy();
 expect(shown()).toBeNull();
 // The athlete's own target never moved.
 expect(screen.getByText('3,100 kcal · 144 g protein · 469 g carbs · 72 g fat')).toBeTruthy();
});

it('a target withdrawn from another phone leaves the screen at the next check and comes back when it is shared again; a service that stays silent for fifteen seconds counts as a failed check',async()=>{
 holdClock();let mode='shared';
 const controller=service(()=>mode==='silent'?new Promise(()=>{}):Promise.resolve(mode==='withdrawn'?answer({teams:[]}):answer())),{asked}=controller;
 render(card({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team');
 await passUntil(()=>expect(shown()).not.toBeNull());
 mode='withdrawn';
 await pass(FRESH-TICK);expect(shown()).not.toBeNull();   // the last confirmed answer, still inside its two minutes
 await nextQuestion(asked);await pass(ONE);
 expect(shown()).toBeNull();                               // gone at the next check
 expect(screen.queryByText(/could not be checked/)).toBeNull();
 mode='shared';
 await nextQuestion(asked);await pass(ONE);
 expect(shown()).not.toBeNull();
 mode='silent';
 const quiet=await nextQuestion(asked);                    // asked again; this time no answer comes
 await pass(10*ONE-(Date.now()-quiet));
 expect(shown()).not.toBeNull();                           // ten seconds of silence: still inside the time allowed
 await pass(LIMIT+ONE-(Date.now()-quiet));                 // fifteen (and the second the screen takes to settle)
 expect(shown()).toBeNull();
 expect(screen.getByText('Coach targets could not be checked just now. Nothing was changed.')).toBeTruthy();
 expect(gapsHold(asked)).toBe(true);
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
const logText=()=>screen.getByTestId('log').textContent;

it('the food log counts against the coach’s target only after the athlete chooses it, and goes back when they say so',async()=>{
 holdClock();
 const controller=service(async()=>answer()),{asked}=controller;
 render(section({coachController:controller}));
 await passUntil(()=>expect(coachRegion('Fictional Fight Team')()).not.toBeNull());
 // A coach target on screen changes nothing by itself, however many times it is re-checked.
 expect(logText()).toBe('own:3100');
 expect(screen.getByRole('button',{name:'My own target'}).getAttribute('aria-pressed')).toBe('true');
 expect(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'}).getAttribute('aria-pressed')).toBe('false');
 for(let i=0;i<3;i++)await nextQuestion(asked);
 await pass(ONE);
 expect(asked).toHaveLength(4);expect(gapsHold(asked)).toBe(true);
 expect(logText()).toBe('own:3100');
 fireEvent.click(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'}));
 await passUntil(()=>expect(logText()).toBe('coach:2500'));
 expect(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'}).getAttribute('aria-pressed')).toBe('true');
 expect(screen.getByRole('button',{name:'My own target'}).getAttribute('aria-pressed')).toBe('false');
 expect(screen.getByText('The food log below counts against your coach’s target at Fictional Fight Team. You chose this, and you can change it back here at any time.')).toBeTruthy();
 expect(screen.getByText('This is your choice. The app never changes it for you, and what you have already logged is never altered.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'My own target'}));
 await passUntil(()=>expect(logText()).toBe('own:3100'));
 expect(screen.getByText('The food log below counts against your own target.')).toBeTruthy();
});

it('a chosen coach target that can no longer be confirmed hands the log back to the athlete’s own target, names the coach and the reason, and resumes when it is confirmed',async()=>{
 holdClock();let mode='shared';
 const controller=service(()=>mode==='silent'?new Promise(()=>{}):Promise.resolve(mode==='withdrawn'?answer({teams:[]}):answer())),{asked}=controller;
 render(section({coachController:controller}));
 fireEvent.click(await passUntil(()=>screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'})));
 await passUntil(()=>expect(logText()).toBe('coach:2500'));
 mode='withdrawn';
 await pass(FRESH-TICK);expect(logText()).toBe('coach:2500');   // the last confirmed answer, still inside its two minutes
 await nextQuestion(asked);await pass(ONE);
 expect(logText()).toBe('own:3100');
 expect(screen.getByText('You chose your coach’s target at Fictional Fight Team, but that coach no longer shares a food target with you. The log is counting against your own target until it can be confirmed.')).toBeTruthy();
 // The choice still stands, is still named, and the way back is one press away.
 expect(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team (not available right now)'}).getAttribute('aria-pressed')).toBe('true');
 expect(screen.getByRole('button',{name:'My own target'}).getAttribute('aria-pressed')).toBe('false');
 mode='shared';
 await nextQuestion(asked);await pass(ONE);
 expect(logText()).toBe('coach:2500');                           // resumes without the athlete choosing again
 expect(screen.queryByText(/^You chose your coach’s target/)).toBeNull();
 mode='silent';
 const quiet=await nextQuestion(asked);                          // asked again; no answer comes
 await pass(10*ONE-(Date.now()-quiet));
 expect(logText()).toBe('coach:2500');                           // ten seconds of silence: still the chosen target
 await pass(LIMIT+ONE-(Date.now()-quiet));
 expect(logText()).toBe('own:3100');
 expect(screen.getByText('You chose your coach’s target at Fictional Fight Team, but it could not be checked just now. The log is counting against your own target until it can be confirmed.')).toBeTruthy();
 expect(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team (not available right now)'}).getAttribute('aria-pressed')).toBe('true');
 expect(gapsHold(asked)).toBe(true);
});

it('one team going silent takes only its own target off the screen; the other team’s fresh answer is applied at once and the athlete’s chosen log target never leaves it',async()=>{
 holdClock();let stuck=false,kcal=2500;
 const controller=service(async()=>answer({teams:[{id:'t1',name:'Fictional Fight Team',safetyActive:true},{id:'t2',name:'Second Fictional Team',safetyActive:true}]}),({team})=>stuck&&team==='t2'?new Promise(()=>{}):Promise.resolve({...dayTarget,target:{...dayTarget.target,kcal:team==='t1'?kcal:2700}})),{asked}=controller;
 render(section({coachController:controller}));
 const one=coachRegion('Fictional Fight Team'),two=coachRegion('Second Fictional Team');
 await passUntil(()=>expect(two()).not.toBeNull());
 expect(one()).not.toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'}));
 await passUntil(()=>expect(logText()).toBe('coach:2500'));
 // From the next check the second team never answers, and the first team's coach has changed their number.
 stuck=true;kcal=2600;
 const quiet=await nextQuestion(asked);await pass(ONE);
 expect(logText()).toBe('coach:2600');                     // the first team's fresh answer is used at once
 expect(two()).not.toBeNull();                             // the second team is still inside its fifteen seconds
 await pass(10*ONE-(Date.now()-quiet));
 expect(two()).not.toBeNull();
 await pass(LIMIT+ONE-(Date.now()-quiet));                 // its fifteen seconds are up
 expect(two()).toBeNull();
 expect(screen.getByText('The coach target from Second Fictional Team could not be checked just now, so it is not shown.')).toBeTruthy();
 expect(one()).not.toBeNull();expect(logText()).toBe('coach:2600');
 // Five more minutes of silence from the second team, watched second by second: the first team's target
 // never leaves the screen and the food log never leaves the target the athlete chose.
 const firstTeamShown=()=>!!document.querySelector('[aria-label="Coach food target from Fictional Fight Team"]');
 expect(firstTeamShown()).toBe(true);
 let left=false;
 for(let i=0;i<300;i++){await pass(ONE);if(!firstTeamShown()||logText()!=='coach:2600')left=true;}
 expect(left).toBe(false);
 expect(two()).toBeNull();
 expect(asked.length).toBeGreaterThanOrEqual(4);expect(gapsHold(asked)).toBe(true);
});
