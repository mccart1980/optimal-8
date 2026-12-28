import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {TodayTargetCard} from './today-target-ui.jsx';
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
