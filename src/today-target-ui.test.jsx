import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {holdClock,pass,passUntil} from './test/clock.js';
import {TodayTargetCard,FoodTargetSection,COACH_TARGET_FRESH_MS as FRESH,COACH_TARGET_TICK_MS as TICK,COACH_TARGET_RETRY_MS as RETRY,coachTargetGapMs} from './today-target-ui.jsx';
import {CHECK_TIMEOUT_MS as LIMIT} from './coach-freshness.js';
import {createAccountAPI} from './account-api.js';
import {createAccountSync} from './account-sync.js';
import {physiqueCalorieTargets} from './physique-goal.js';
afterEach(()=>{cleanup();vi.useRealTimers();delete window.storage;delete window.navigator.onLine;});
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

// The re-check rules are watched at the app's real times on a clock the test moves by hand: FRESH is how old a
// question must be before the card asks again (1 min 45 s), TICK how often the card looks (15 s), LIMIT how long
// it waits for an answer (15 s). The card asks at the first look after its last question is FRESH old, so the gap
// between two questions is never under FRESH and never over FRESH plus one look.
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

it('a coach target is checked again once its re-check time is up and not before; if that check fails it is taken off the screen',async()=>{
 holdClock();let ok=true;
 const controller=service(async()=>{if(!ok)throw Error('offline');return answer();}),{asked}=controller;
 render(card({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team');
 await passUntil(()=>expect(shown()).not.toBeNull());
 expect(asked).toHaveLength(1);
 await pass(FRESH-TICK);
 expect(asked).toHaveLength(1);                      // not asked again before its re-check time
 await pass(2*TICK);
 expect(asked).toHaveLength(2);                      // asked once the re-check time is up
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
 await pass(FRESH-TICK);expect(shown()).not.toBeNull();   // the last confirmed answer, still inside its re-check time
 await nextQuestion(asked);await pass(ONE);
 expect(shown()).toBeNull();                               // gone at the next check
 expect(screen.queryByText(/could not be checked/)).toBeNull();
 // It was on the screen a moment ago, so its going is said, not left for the athlete to notice.
 expect(screen.getByText('The coach target from Fictional Fight Team is no longer shared with you, so it is not shown. Nothing you logged was changed.')).toBeTruthy();
 mode='shared';
 await nextQuestion(asked);await pass(ONE);
 expect(shown()).not.toBeNull();
 expect(screen.queryByText(/no longer shared/)).toBeNull();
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
 await pass(FRESH-TICK);expect(logText()).toBe('coach:2500');   // the last confirmed answer, still inside its re-check time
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
 // After the failure the card asked again sooner, twice (thirty seconds after the failed check ended, then sixty),
 // before going back to its usual wait. It never waited longer than usual.
 const since=asked.filter(t=>t>=quiet).map((t,i,a)=>i?t-a[i-1]:0).slice(1);
 expect(since.length).toBeGreaterThanOrEqual(3);
 for(const [i,least] of [LIMIT+RETRY,LIMIT+2*RETRY,FRESH].entries()){expect(since[i]).toBeGreaterThanOrEqual(least);expect(since[i]).toBeLessThanOrEqual(least+TICK+ONE);}
 expect(asked.slice(1).every((t,i)=>t-asked[i]<=FRESH+TICK+ONE)).toBe(true);
});

// The app's real account controller and service client, over a stand-in network. The controller takes one request
// at a time, and the client gives up on a request after fifteen seconds; neither is imitated here.
const TWO_TEAMS=[{id:'t1',name:'Fictional Fight Team',safetyActive:true},{id:'t2',name:'Second Fictional Team',safetyActive:true}];
const realController=({hangs,kcal,teams=()=>TWO_TEAMS})=>{
 const sent=[],reply=data=>({ok:true,status:200,json:async()=>data});
 const fetcher=(url,{signal,body})=>new Promise((resolve,reject)=>{
  const path=new URL(url).pathname,ask=body?JSON.parse(body):null;sent.push({path,team:ask?.team||null,at:Date.now()});
  signal.addEventListener('abort',()=>reject(Object.assign(Error('The request was stopped.'),{name:'AbortError'})));
  if(path==='/v1/coach/nutrition-mine')return resolve(reply(answer({teams:teams()})));
  if(path==='/v1/coach/nutrition-day'){if(hangs().includes(ask.team))return;return resolve(reply({...dayTarget,target:{...dayTarget.target,kcal:kcal(ask.team)}}));}
  reject(Error('Unexpected request '+path));
 });
 const api=createAccountAPI({endpoint:'https://service.example.invalid',fetcher});
 const controller=createAccountSync({api,device:{readMeta:async()=>({accountId:'fictional-athlete'})},vault:{read:async()=>({token:'synthetic-session',account:{id:'fictional-athlete'},expiresAt:Date.now()+86400000})}});
 return {controller,sent};
};

it('with the real account controller, which takes one request at a time: a team whose request hangs leaves the screen after its own fifteen seconds, and the other team is still asked, shown and used',async()=>{
 holdClock();let hangs=[],second=2700;
 const {controller,sent}=realController({hangs:()=>hangs,kcal:team=>team==='t1'?2500:second});
 render(section({coachController:controller}));
 const one=coachRegion('Fictional Fight Team'),two=coachRegion('Second Fictional Team');
 await passUntil(()=>expect(two()).not.toBeNull());
 expect(one()).not.toBeNull();
 expect(sent.map(r=>r.path+(r.team?' '+r.team:''))).toEqual(['/v1/coach/nutrition-mine','/v1/coach/nutrition-day t1','/v1/coach/nutrition-day t2']);
 fireEvent.click(screen.getByRole('button',{name:'My coach’s target at Second Fictional Team'}));
 await passUntil(()=>expect(logText()).toBe('coach:2700'));
 // From the next check the first team's request hangs, and the second team's coach has changed their number.
 hangs=['t1'];second=2800;
 const mines=()=>sent.filter(r=>r.path==='/v1/coach/nutrition-mine'),n=mines().length;
 await passUntil(()=>expect(mines()).toHaveLength(n+1),NEXT,ONE);
 const quiet=mines()[n].at;
 await pass(10*ONE-(Date.now()-quiet));
 expect(one()).not.toBeNull();expect(two()).not.toBeNull();   // ten seconds in: the first team is still inside its time
 // The team the food log counts against is asked first, so its new number is already in use and the hanging
 // team, asked after it, holds nothing up.
 expect(logText()).toBe('coach:2800');
 expect(sent.filter(r=>r.at>=quiet).map(r=>r.path+(r.team?' '+r.team:''))).toEqual(['/v1/coach/nutrition-mine','/v1/coach/nutrition-day t2','/v1/coach/nutrition-day t1']);
 await pass(LIMIT+2*ONE-(Date.now()-quiet));                  // the first team's fifteen seconds are up
 expect(one()).toBeNull();
 expect(screen.getByText('The coach target from Fictional Fight Team could not be checked just now, so it is not shown.')).toBeTruthy();
 expect(two()).not.toBeNull();expect(logText()).toBe('coach:2800');   // its fresh answer is on screen and in use
 // Five more minutes with the first team still hanging, watched second by second: the second team's target never
 // leaves the screen and the food log never leaves the target the athlete chose.
 const secondShown=()=>!!document.querySelector('[aria-label="Coach food target from Second Fictional Team"]');
 expect(secondShown()).toBe(true);
 let left=false;
 for(let i=0;i<300;i++){await pass(ONE);if(!secondShown()||logText()!=='coach:2800')left=true;}
 expect(left).toBe(false);
 expect(one()).toBeNull();
 // A team that failed is asked last from then on, so it cannot hold the other one up.
 const days=sent.filter(r=>r.path==='/v1/coach/nutrition-day').map(r=>r.team);
 expect(days.length).toBeGreaterThanOrEqual(8);expect(days.slice(-2)).toEqual(['t2','t1']);
 // And when the first team answers again, it comes back.
 hangs=[];
 await passUntil(()=>expect(one()).not.toBeNull(),NEXT+LIMIT,ONE);
 expect(two()).not.toBeNull();expect(logText()).toBe('coach:2800');
});

const sentPaths=sent=>sent.map(r=>r.path+(r.team?' '+r.team:''));
const beingChecked=()=>screen.queryByRole('status',{name:'Coach targets being checked'});

it('on first load every team is shown as being checked at once, and each one appears the moment it answers; a hanging first team is said, never silent',async()=>{
 holdClock();
 const {controller,sent}=realController({hangs:()=>['t1'],kcal:()=>2700});
 render(section({coachController:controller}));
 const one=coachRegion('Fictional Fight Team'),two=coachRegion('Second Fictional Team');
 await pass(ONE);
 expect(within(beingChecked()).getByText('Checking the coach target from Fictional Fight Team now.')).toBeTruthy();
 expect(within(beingChecked()).getByText('Checking the coach target from Second Fictional Team now.')).toBeTruthy();
 expect(screen.queryByText(/could not be checked/)).toBeNull();   // waiting is not failing
 expect(logText()).toBe('own:3100');
 await pass(9*ONE);
 // The real controller takes one request at a time: while the first team's request hangs, the second cannot be sent.
 expect(sentPaths(sent)).toEqual(['/v1/coach/nutrition-mine','/v1/coach/nutrition-day t1']);
 expect(two()).toBeNull();expect(within(beingChecked()).getByText('Checking the coach target from Second Fictional Team now.')).toBeTruthy();
 await pass(LIMIT-10*ONE+2*ONE);                                  // the first team's fifteen seconds are up
 expect(two()).not.toBeNull();expect(one()).toBeNull();
 expect(screen.getByText('The coach target from Fictional Fight Team could not be checked just now, so it is not shown.')).toBeTruthy();
 expect(screen.getByText('The app will check again by itself shortly.')).toBeTruthy();
 expect(beingChecked()).toBeNull();
 expect(logText()).toBe('own:3100');                              // nothing was chosen, so nothing changed
});

it('the team the food log counts against is asked first, so a hanging team cannot keep the athlete’s chosen target off the screen on first load',async()=>{
 holdClock();
 window.storage={get:async()=>({value:JSON.stringify({source:'coach',team:'t2',name:'Second Fictional Team'})}),set:async()=>{},subscribe:()=>()=>{}};
 const {controller,sent}=realController({hangs:()=>['t1'],kcal:()=>2700});
 render(section({coachController:controller}));
 await passUntil(()=>expect(logText()).toBe('coach:2700'),3*ONE);
 await passUntil(()=>expect(sentPaths(sent)).toEqual(['/v1/coach/nutrition-mine','/v1/coach/nutrition-day t2','/v1/coach/nutrition-day t1']),3*ONE);
 expect(coachRegion('Second Fictional Team')()).not.toBeNull();
 expect(within(beingChecked()).getByText('Checking the coach target from Fictional Fight Team now.')).toBeTruthy();
 // Six minutes with the first team hanging throughout: once in use, the chosen target is never dropped.
 let left=false;
 for(let i=0;i<360;i++){await pass(ONE);if(logText()!=='coach:2700')left=true;}
 expect(left).toBe(false);
});

it('with four teams and three of them hanging at once, the healthy team is re-checked early enough that its target never leaves the screen',async()=>{
 holdClock();let hangs=[];
 const four=[...TWO_TEAMS,{id:'t3',name:'Third Fictional Team',safetyActive:true},{id:'t4',name:'Fourth Fictional Team',safetyActive:true}];
 const {controller,sent}=realController({hangs:()=>hangs,kcal:()=>2700,teams:()=>four});
 render(section({coachController:controller}));
 await passUntil(()=>expect(coachRegion('Fourth Fictional Team')()).not.toBeNull());
 for(const t of four)expect(coachRegion(t.name)()).not.toBeNull();
 // From the next check three teams hang together. The healthy one is the last on the list and nobody chose it,
 // so that round it is asked last, forty-five seconds after the round began.
 hangs=['t1','t2','t3'];
 const shown=()=>!!document.querySelector('[aria-label="Coach food target from Fourth Fictional Team"]');
 let left=false;
 for(let i=0;i<420;i++){await pass(ONE);if(!shown())left=true;}
 expect(left).toBe(false);
 for(const name of ['Fictional Fight Team','Second Fictional Team','Third Fictional Team'])expect(coachRegion(name)()).toBeNull();
 // Four teams are re-checked every 1 min 15 s rather than every 1 min 45 s, which is what leaves room for three time limits.
 const mines=sent.filter(r=>r.path==='/v1/coach/nutrition-mine').map(r=>r.at);
 expect(mines[1]-mines[0]).toBeGreaterThanOrEqual(coachTargetGapMs(4));expect(mines[1]-mines[0]).toBeLessThanOrEqual(coachTargetGapMs(4)+TICK+ONE);
 // And once the three have failed they are asked after the healthy one.
 expect(sent.filter(r=>r.path==='/v1/coach/nutrition-day').map(r=>r.team).slice(-4)).toEqual(['t4','t1','t2','t3']);
});

it('the wait between checks shortens as teams are added, and never goes under two looks',()=>{
 expect([0,1,2,3,4,5,6,7,12].map(n=>coachTargetGapMs(n))).toEqual([FRESH,FRESH,FRESH,FRESH-LIMIT,FRESH-2*LIMIT,FRESH-3*LIMIT,FRESH-4*LIMIT,2*TICK,2*TICK]);
 // Worst case for the last team asked: every team before it uses its whole time limit. Its answer is then at most
 // this old when it is replaced, which must stay inside the 2 min 15 s after which a target leaves the screen.
 for(const n of [2,3,4,5,6])expect(coachTargetGapMs(n)+(n-1)*LIMIT).toBeLessThan(FRESH+2*LIMIT);
});

it('after a failed check the card asks again thirty seconds later instead of waiting the full time, and the target comes back',async()=>{
 holdClock();let ok=true;
 const controller=service(async()=>{if(!ok)throw Error('service error');return answer();}),{asked}=controller;
 render(card({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team');
 await passUntil(()=>expect(shown()).not.toBeNull());
 ok=false;
 const failed=await nextQuestion(asked);await pass(ONE);
 expect(shown()).toBeNull();
 expect(screen.getByText('Coach targets could not be checked just now. Nothing was changed.')).toBeTruthy();
 expect(screen.getByText('The app will check again by itself shortly.')).toBeTruthy();
 ok=true;
 const again=await nextQuestion(asked);await pass(ONE);
 expect(again-failed).toBeGreaterThanOrEqual(RETRY);expect(again-failed).toBeLessThanOrEqual(RETRY+TICK+ONE);
 expect(shown()).not.toBeNull();
 expect(screen.queryByText(/could not be checked|check again by itself/)).toBeNull();
 const usual=await nextQuestion(asked);                           // then the usual wait again
 expect(usual-again).toBeGreaterThanOrEqual(FRESH);
});

it('offline is said plainly, and the card checks again the moment the phone is back online',async()=>{
 holdClock();let online=true;
 Object.defineProperty(window.navigator,'onLine',{configurable:true,get:()=>online});
 const controller=service(async()=>{if(!online)throw new TypeError('Failed to fetch');return answer();}),{asked}=controller;
 render(card({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team');
 await passUntil(()=>expect(shown()).not.toBeNull());
 online=false;
 await nextQuestion(asked);await pass(ONE);
 expect(shown()).toBeNull();
 expect(screen.getByText('Coach targets could not be checked just now. Nothing was changed.')).toBeTruthy();
 expect(screen.getByText('This phone looks offline. The app will check again as soon as it is back online.')).toBeTruthy();
 expect(screen.queryByText('The app will check again by itself shortly.')).toBeNull();
 online=true;
 const n=asked.length,at=Date.now();
 fireEvent(window,new Event('online'));
 await pass(ONE);
 expect(asked).toHaveLength(n+1);expect(asked[n]-at).toBeLessThanOrEqual(ONE);
 expect(shown()).not.toBeNull();
 expect(screen.queryByText(/looks offline|could not be checked/)).toBeNull();
});

it('going offline while a coach target is on screen is said at once; the target stays until its own check, then leaves, and comes back with the connection',async()=>{
 holdClock();let online=true;
 Object.defineProperty(window.navigator,'onLine',{configurable:true,get:()=>online});
 const controller=service(async()=>{if(!online)throw new TypeError('Failed to fetch');return answer();}),{asked}=controller;
 render(section({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team'),said=()=>screen.queryByRole('status',{name:'Phone offline'});
 fireEvent.click(await passUntil(()=>screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team'})));
 await passUntil(()=>expect(logText()).toBe('coach:2500'));
 expect(said()).toBeNull();
 await pass(20*ONE);
 // The signal drops between two checks.
 online=false;fireEvent(window,new Event('offline'));
 await pass(ONE);
 expect(said().textContent).toBe('This phone looks offline. A coach target shown here cannot be checked again until it is back online, and leaves this card if it stays unchecked. The app will check the moment it is.');
 // Nothing was hidden by the signal dropping: the target was confirmed seconds ago, and the log keeps the athlete's choice.
 expect(shown()).not.toBeNull();expect(logText()).toBe('coach:2500');
 expect(screen.queryByText(/could not be checked/)).toBeNull();
 expect(asked).toHaveLength(1);                                    // and no extra question was sent
 // Back online before the next check: the line goes, the target never left, and it is checked at once.
 online=true;fireEvent(window,new Event('online'));
 await pass(ONE);
 expect(said()).toBeNull();expect(shown()).not.toBeNull();expect(logText()).toBe('coach:2500');expect(asked).toHaveLength(2);
 // Offline again, and this time it stays offline past the next check: that check fails, and the target leaves at once.
 online=false;fireEvent(window,new Event('offline'));
 await pass(ONE);
 expect(said()).not.toBeNull();expect(shown()).not.toBeNull();
 await nextQuestion(asked);await pass(ONE);
 expect(shown()).toBeNull();expect(logText()).toBe('own:3100');
 expect(screen.getByText('This phone looks offline. The app will check again as soon as it is back online.')).toBeTruthy();
 expect(screen.getByRole('button',{name:'My coach’s target at Fictional Fight Team (not available right now)'}).getAttribute('aria-pressed')).toBe('true');
 // The connection returns: checked at once, and the athlete's choice resumes without being made again.
 online=true;fireEvent(window,new Event('online'));
 await pass(ONE);
 expect(shown()).not.toBeNull();expect(logText()).toBe('coach:2500');
 expect(screen.queryByText(/looks offline/)).toBeNull();
});

it('keeps the offline warning when an outstanding response arrives, and rechecks after a busy round on reconnect',async()=>{
 holdClock();let online=true,resolveMine;
 Object.defineProperty(window.navigator,'onLine',{configurable:true,get:()=>online});
 const controller=service(async()=>answer()),{asked}=controller;
 render(section({coachController:controller}));
 const shown=coachRegion('Fictional Fight Team'),said=()=>screen.queryByRole('status',{name:'Phone offline'});
 await passUntil(()=>expect(shown()).not.toBeNull());
 controller.coachNutritionMine.mockImplementationOnce(()=>{asked.push(Date.now());return new Promise(r=>{resolveMine=r;});});
 await nextQuestion(asked);
 online=false;fireEvent(window,new Event('offline'));await pass(ONE);
 expect(said()).not.toBeNull();expect(shown()).not.toBeNull();
 resolveMine(answer());await pass(ONE);
 expect(said()).not.toBeNull();expect(shown()).not.toBeNull();
 online=true;fireEvent(window,new Event('online'));await pass(ONE);
 expect(said()).toBeNull();expect(shown()).not.toBeNull();
 let resolveNext;
 controller.coachNutritionMine.mockImplementationOnce(()=>{asked.push(Date.now());return new Promise(r=>{resolveNext=r;});});
 await nextQuestion(asked);online=false;fireEvent(window,new Event('offline'));await pass(ONE);online=true;fireEvent(window,new Event('online'));await pass(ONE);
 const n=asked.length;resolveNext(answer());await passUntil(()=>expect(asked.length).toBe(n+1));
 expect(shown()).not.toBeNull();expect(said()).toBeNull();
});
