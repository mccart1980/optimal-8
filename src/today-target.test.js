import {it,expect} from 'vitest';
import {physiqueCalorieTargets} from './physique-goal.js';
import {todayTargetView,noOwnTarget,ownTargetReasons,targetLine,targetDifferences} from './today-target.js';

const goal={goal:'muscle',kg:80,maintenance:2900,maintenanceSource:'known',useTargets:true,adult:true,focus:[]};
const own=(type,g=goal)=>physiqueCalorieTargets(g,{type,kg:80});
const coachTeam=(o={})=>({id:'t1',name:'Fictional Fight Team',paused:false,dayType:'training',target:{id:'n1',kcal:2500,protein:150,carbs:300,fat:78,effective:'2026-12-21',accepted:1},...o});

it('solo athlete: shows the app’s own number unchanged, says where it comes from and why, and that the log counts against it',()=>{
 for(const type of ['gym','hard','rest']){
  const target=own(type),v=todayTargetView({trainingType:type==='rest'?'rest':'gym',type,target,goal,kg:80});
  expect(v.own.numbers).toBe(targetLine(target));   // the explainer never recalculates
  expect(v.own.from).toMatch(/Your own target/);expect(v.none).toBeNull();expect(v.coachTargets).toEqual([]);expect(v.notices).toEqual([]);
  expect(v.counted).toBe('The food log below counts against your own target.');
  expect(v.own.why[0]).toBe('It starts from 2,900 kcal, the amount you told the app keeps your weight steady on an ordinary gym day.');
 }
 expect(ownTargetReasons(goal,{type:'hard',kg:80,target:own('hard')})).toContain('200 kcal is added because today is a hard training day.');
 expect(ownTargetReasons(goal,{type:'rest',kg:80,target:own('rest')})).toContain('150 kcal is taken off because today is a rest day.');
 expect(ownTargetReasons(goal,{type:'gym',kg:80,target:own('gym')})).toContain('200 kcal is added for your muscle-gain goal.');
});

it('the day changing changes the day type and the number shown, nothing else',()=>{
 const monday=todayTargetView({trainingType:'gym',type:'gym',target:own('gym'),goal,kg:80}),sunday=todayTargetView({trainingType:'rest',type:'rest',target:own('rest'),goal,kg:80});
 expect(monday.day).toBe('Gym training');expect(sunday.day).toBe('Rest day');
 expect(monday.own.numbers).not.toBe(sunday.own.numbers);expect(sunday.own.dayType).toBe('a rest day');
});

it('coached with a different target: shows both, says what differs and that the app picks neither, and never replaces either number',()=>{
 const target=own('gym'),v=todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'ready',pending:0,checkedAt:1,teams:[coachTeam()]}});
 expect(v.own.numbers).toBe(targetLine(target));
 expect(v.coachTargets).toEqual([{team:'Fictional Fight Team',numbers:'2,500 kcal · 150 g protein · 300 g carbs · 78 g fat',kcal:2500,dayType:'training day',effective:'2026-12-21'}]);
 expect(v.notices).toEqual(['Your coach’s target at Fictional Fight Team differs from your own: 600 kcal less, 169 g less carbohydrate. The app does not pick one for you. The log below counts against your own target. Ask your coach which one to follow.']);
 // The same target: nothing to warn about. Differences too small to matter on a plate are not flagged either.
 const mirror=(o={})=>coachTeam({target:{...coachTeam().target,kcal:target.kcal,protein:target.p,carbs:target.c,fat:target.f,...o}});
 const view=team=>todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'ready',pending:0,checkedAt:1,teams:[team]}});
 expect(view(mirror()).notices).toEqual([]);
 expect(view(mirror({kcal:target.kcal+49,protein:target.p+9,carbs:target.c-9,fat:target.f+9})).notices).toEqual([]);
 // Two coaches who disagree are both shown.
 const two=todayTargetView({trainingType:'gym',type:'gym',target:null,goal:null,coach:{status:'ready',pending:0,checkedAt:1,teams:[coachTeam(),coachTeam({id:'t2',name:'Second Fictional Team',target:{...coachTeam().target,kcal:2700}})]}});
 expect(two.coachTargets).toHaveLength(2);expect(two.notices.join(' ')).toMatch(/Your coaches have set different targets/);
});

it('the same calories with a different split is a difference, and the card says which way',()=>{
 const target=own('gym');
 const split=coachTeam({target:{...coachTeam().target,kcal:target.kcal,protein:target.p,carbs:target.c-180,fat:target.f+80}});
 const v=todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'ready',pending:0,checkedAt:1,teams:[split]}});
 expect(v.notices).toEqual(['Your coach’s target at Fictional Fight Team differs from your own: 180 g less carbohydrate, 80 g more fat. The app does not pick one for you. The log below counts against your own target. Ask your coach which one to follow.']);
 expect(targetDifferences({kcal:3000,p:150,c:400,f:80},{kcal:3000,p:120,c:400,f:80})).toEqual(['30 g less protein']);
 expect(targetDifferences({kcal:3000,p:150,c:400,f:80},{kcal:3050,p:150,c:410,f:80})).toEqual(['50 kcal more','10 g more carbohydrate']);
 expect(targetDifferences({kcal:3000,p:150,c:400,f:80},{kcal:3000,p:150,c:400,f:80})).toEqual([]);
 expect(targetDifferences(null,{kcal:1,p:1,c:1,f:1})).toEqual([]);
 // Two coaches with the same calories and a different split are also flagged.
 const a=coachTeam(),b=coachTeam({id:'t2',name:'Second Fictional Team',target:{...coachTeam().target,carbs:200,fat:122}});
 expect(todayTargetView({trainingType:'gym',type:'gym',target:null,goal:null,coach:{status:'ready',pending:0,checkedAt:1,teams:[a,b]}}).notices.join(' ')).toMatch(/Your coaches have set different targets/);
});

it('a coach target that could not be checked is said plainly and never shown as "no target" or as current',()=>{
 const target=own('gym');
 const v=todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'ready',pending:0,checkedAt:1767000000000,teams:[coachTeam({failed:true,target:null,dayType:null}),coachTeam({id:'t2',name:'Second Fictional Team'})]}});
 expect(v.coachTargets.map(c=>c.team)).toEqual(['Second Fictional Team']);
 expect(v.notices).toContain('The coach target from Fictional Fight Team could not be checked just now, so it is not shown.');
 expect(v.checkedAt).toBe(1767000000000);
 // Nothing to date-stamp when there is no coach connection or the whole check failed.
 expect(todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'ready',pending:0,checkedAt:5,teams:[]}}).checkedAt).toBeNull();
 expect(todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'unavailable',pending:0,checkedAt:0,teams:[]}}).checkedAt).toBeNull();
});

it('coach target only: the coach’s number is shown and the app is honest that the log is not counting against a target',()=>{
 const v=todayTargetView({trainingType:'gym',type:'gym',target:null,goal:{...goal,useTargets:false},coach:{status:'ready',pending:0,teams:[coachTeam()]}});
 expect(v.own).toBeNull();expect(v.none.cause).toBe('logging-only');expect(v.coachTargets).toHaveLength(1);
 expect(v.counted).toBe('The food log below adds up what you eat. It is not counting against a target today.');
});

it('paused, withdrawn, waiting and unreachable coach targets are each said plainly',()=>{
 const base={trainingType:'gym',type:'gym',target:own('gym'),goal,kg:80};
 const paused=todayTargetView({...base,coach:{status:'ready',pending:0,teams:[coachTeam({paused:true,target:null,dayType:null})]}});
 expect(paused.coachTargets).toEqual([]);expect(paused.notices).toEqual(['Coach targets from Fictional Fight Team are paused. They come back when you refresh your private check in Coach Mode.']);
 // Withdrawn: the team is simply no longer in the answer, so nothing about it is shown.
 const withdrawn=todayTargetView({...base,coach:{status:'ready',pending:0,teams:[]}});
 expect(withdrawn.coachTargets).toEqual([]);expect(withdrawn.notices).toEqual([]);
 expect(todayTargetView({...base,coach:{status:'ready',pending:2,teams:[]}}).notices).toEqual(['Your coach has proposed 2 food targets you have not answered. Review them in Coach Mode.']);
 expect(todayTargetView({...base,coach:{status:'unavailable',teams:[],pending:0}}).notices).toEqual(['Coach targets could not be checked just now. Nothing was changed.']);
 expect(todayTargetView({...base,coach:{status:'loading',teams:[coachTeam()],pending:1}}).coachTargets).toEqual([]);
 expect(todayTargetView({...base,coach:{status:'off',teams:[],pending:0}}).notices).toEqual([]);
});

it('no target: gives the real cause and the one useful step, and keeps logging open',()=>{
 const cause=(g,o)=>noOwnTarget(g,o).cause;
 expect(cause(null,{type:'gym'})).toBe('not-set-up');
 expect(cause({...goal,useTargets:false},{type:'gym'})).toBe('logging-only');
 expect(cause({...goal,adult:false},{type:'gym'})).toBe('adult');
 expect(cause({...goal,maintenance:null},{type:'gym'})).toBe('incomplete');
 expect(cause(goal,{type:null})).toBe('no-day');
 expect(cause(goal,{type:'gym',blockedBy:['fight-camp']})).toBe('fight-camp');
 expect(cause(goal,{type:'gym',blockedBy:['weight-making']})).toBe('weight-making');
 expect(cause(goal,{type:'gym',blockedBy:['head']})).toBe('head');
 expect(cause(goal,{type:'gym',blockedBy:['age','fight-camp']})).toBe('age');
 expect(cause(goal,{type:'gym',blockedBy:['check']})).toBe('check');
 expect(noOwnTarget(goal,{type:'gym',blockedBy:['check']}).why).toMatch(/readiness check was not cleared/);
 // The app's own rule refuses a target below its lowest amount; the card says so instead of guessing.
 const low={...goal,maintenance:1700};expect(own('gym',low)).toBeNull();expect(cause(low,{type:'gym'})).toBe('below-lowest');
 const v=todayTargetView({trainingType:'gym',type:'gym',target:null,goal,blockedBy:['fight-camp']});
 expect(v.none.why).toMatch(/fight camp booked/);expect(v.counted).toMatch(/adds up what you eat/);
 // A private dietitian reference is named as the source only when the app has no target of its own.
 const guide={kcal:2400,p:150,c:280,f:76,reviewedOn:'2026-12-20'};
 expect(todayTargetView({trainingType:'rest',type:'rest',target:null,goal:null,dietitian:guide}).dietitian).toEqual({numbers:'2,400 kcal · 150 g protein · 280 g carbs · 76 g fat',reviewedOn:'2026-12-20'});
 expect(todayTargetView({trainingType:'gym',type:'gym',target:own('gym'),goal,kg:80,dietitian:guide}).dietitian).toBeNull();
});

it('every line is plain: no jargon words',()=>{
 const all=[todayTargetView({trainingType:'gym',type:'hard',target:own('hard'),goal,kg:80,coach:{status:'ready',pending:1,teams:[coachTeam(),coachTeam({id:'t2',name:'B',paused:true})]}}),todayTargetView({trainingType:'gym',type:'gym',target:null,goal:null})];
 const text=JSON.stringify(all).toLowerCase();
 for(const word of ['macro','deficit','surplus','tdee','prescription','projection','manifest','epoch','eligib'])expect(text).not.toContain(word);
});
