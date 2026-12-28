import {it,expect} from 'vitest';
import {physiqueCalorieTargets} from './physique-goal.js';
import {todayTargetView,noOwnTarget,ownTargetReasons,targetLine,targetDifferences,resolveLogTarget} from './today-target.js';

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
 expect(v.coachTargets).toEqual([{team:'Fictional Fight Team',teamId:'t1',numbers:'2,500 kcal · 150 g protein · 300 g carbs · 78 g fat',kcal:2500,dayType:'training day',effective:'2026-12-21'}]);
 // Every number that differs on the card is named, including the small ones.
 expect(v.notices).toEqual(['Your coach’s target at Fictional Fight Team differs from your own: 600 kcal less, 6 g more protein, 169 g less carbohydrate, 6 g more fat. The app does not pick one for you. The log below counts against your own target. Ask your coach which one to follow.']);
 // The same target: nothing to warn about. One gram of difference is still a difference the athlete can see, so it is named.
 const mirror=(o={})=>coachTeam({target:{...coachTeam().target,kcal:target.kcal,protein:target.p,carbs:target.c,fat:target.f,...o}});
 const view=team=>todayTargetView({trainingType:'gym',type:'gym',target,goal,kg:80,coach:{status:'ready',pending:0,checkedAt:1,teams:[team]}});
 expect(view(mirror()).notices).toEqual([]);
 expect(view(mirror({fat:target.f+1})).notices).toEqual(['Your coach’s target at Fictional Fight Team differs from your own: 1 g more fat. The app does not pick one for you. The log below counts against your own target. Ask your coach which one to follow.']);
 expect(view(mirror({kcal:target.kcal+1})).notices[0]).toMatch(/differs from your own: 1 kcal more\./);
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
 expect(targetDifferences({kcal:3000,p:150,c:400,f:80},{kcal:3050,p:150,c:410,f:79})).toEqual(['50 kcal more','10 g more carbohydrate','1 g less fat']);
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
 // Unreachable: said, with what happens next. Offline is named when the phone knows it.
 expect(todayTargetView({...base,coach:{status:'unavailable',teams:[],pending:0}}).notices).toEqual(['Coach targets could not be checked just now. Nothing was changed.','The app will check again by itself shortly.']);
 expect(todayTargetView({...base,coach:{status:'unavailable',teams:[],pending:0,offline:true}}).notices).toEqual(['Coach targets could not be checked just now. Nothing was changed.','This phone looks offline. The app will check again as soon as it is back online.']);
 // Offline between checks: said at once, while the target confirmed a moment ago stays until its own check or limit.
 const dropped=todayTargetView({...base,coach:{status:'ready',pending:0,offline:true,checkedAt:5,teams:[coachTeam()]}});
 expect(dropped.offlineNow).toBe(true);expect(dropped.coachTargets.map(c=>c.team)).toEqual(['Fictional Fight Team']);
 expect(todayTargetView({...base,coach:{status:'ready',pending:0,offline:true,teams:[]}}).offlineNow).toBe(false);   // nobody to check: nothing to say
 expect(todayTargetView({...base,coach:{status:'ready',pending:0,offline:false,teams:[coachTeam()]}}).offlineNow).toBe(false);
 // Waiting: a team on the list that has not answered yet is named as being checked, and is neither a target nor a failure.
 const waiting=todayTargetView({...base,coach:{status:'ready',pending:0,teams:[coachTeam({checking:true,target:null,dayType:null}),coachTeam({id:'t2',name:'Second Fictional Team'})]}});
 expect(waiting.checking).toEqual(['Fictional Fight Team']);expect(waiting.coachTargets.map(c=>c.team)).toEqual(['Second Fictional Team']);expect(waiting.notices.some(n=>/could not be checked|no longer shared/.test(n))).toBe(false);
 expect(resolveLogTarget({choice:{source:'coach',team:'t1',name:'Fictional Fight Team'},own:base.target,coach:{status:'ready',teams:[coachTeam({checking:true,target:null,dayType:null})]}}).note).toBe('You chose your coach’s target at Fictional Fight Team, but it is being checked. The log is counting against your own target until it can be confirmed.');
 // A target that was on this screen and is then no longer shared is said so, whether the team has gone or it now has no target.
 const said='The coach target from Fictional Fight Team is no longer shared with you, so it is not shown. Nothing you logged was changed.';
 expect(todayTargetView({...base,coach:{status:'ready',pending:0,teams:[],had:{t1:'Fictional Fight Team'}}}).notices).toEqual([said]);
 expect(todayTargetView({...base,coach:{status:'ready',pending:0,teams:[coachTeam({target:null,dayType:'training'})],had:{t1:'Fictional Fight Team'}}}).notices).toEqual([said]);
 // For the team the food log was counting against, the line about the log says it once; it is not said twice.
 const chosen=todayTargetView({...base,choice:{source:'coach',team:'t1',name:'Fictional Fight Team'},coach:{status:'ready',pending:0,teams:[],had:{t1:'Fictional Fight Team'}}});
 expect(chosen.notices).toEqual(['You chose your coach’s target at Fictional Fight Team, but that coach no longer shares a food target with you. The log is counting against your own target until it can be confirmed.']);
 // Not said while it is still shared, being checked, paused or unreadable: those have their own words.
 for(const over of [{},{checking:true,target:null},{paused:true,target:null},{failed:true,target:null}])expect(todayTargetView({...base,coach:{status:'ready',pending:0,teams:[coachTeam(over)],had:{t1:'Fictional Fight Team'}}}).notices.includes(said)).toBe(false);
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

it('the food log counts against a coach target only when the athlete has chosen it and it is confirmed for today',()=>{
 const target=own('gym'),ready=teams=>({status:'ready',pending:0,checkedAt:1,teams}),mine={source:'coach',team:'t1'};
 // Never chosen: the athlete's own target, whatever the coach has set.
 expect(resolveLogTarget({choice:null,own:target,coach:ready([coachTeam()])})).toEqual({target,source:'own',team:null,teamId:null,note:null});
 expect(resolveLogTarget({choice:{source:'own'},own:target,coach:ready([coachTeam()])}).source).toBe('own');
 // Chosen and confirmed: the coach's numbers, nothing else.
 const used=resolveLogTarget({choice:mine,own:target,coach:ready([coachTeam()])});
 expect(used).toEqual({target:{kcal:2500,p:150,c:300,f:78,coach:true},source:'coach',team:'Fictional Fight Team',teamId:'t1',note:null});
 // Chosen but not confirmed: back to the athlete's own, and the reason is given. The choice itself is not thrown away.
 const cases=[[ready([coachTeam({paused:true,target:null})]),/it is paused/],[ready([coachTeam({failed:true,target:null})]),/could not be checked just now/],[ready([coachTeam({target:null})]),/no accepted target from them for today/],[ready([]),/no longer shares a food target with you/],[{status:'unavailable',teams:[],pending:0},/could not be checked just now/],[{status:'loading',teams:[],pending:0},/it is being checked/],[{status:'off',teams:[],pending:0},/not connected to that coach/],[null,/not connected to that coach/]];
 for(const [coach,why] of cases){const r=resolveLogTarget({choice:mine,own:target,coach});expect(r.target).toBe(target);expect(r.source).toBe('own');expect(r.teamId).toBe('t1');expect(r.note).toMatch(why);expect(r.note).toMatch(/counting against your own target until it can be confirmed/);}
 // No target of their own to fall back to: then none, said plainly.
 const none=resolveLogTarget({choice:mine,own:null,coach:ready([])});expect(none.target).toBeNull();expect(none.source).toBe('none');expect(none.note).toMatch(/not counting against a target until it can be confirmed/);
 // A safety pause beats any choice: under 18, fight camp, weight-making, head knock, uncleared check.
 for(const cause of ['age','fight-camp','weight-making','head','check']){const r=resolveLogTarget({choice:mine,own:null,coach:ready([coachTeam()]),blockedBy:[cause]});expect(r.target).toBeNull();expect(r.source).toBe('none');expect(r.note).toMatch(/food targets are paused today/);}
 // Another team's target is never used in place of the chosen one.
 expect(resolveLogTarget({choice:{source:'coach',team:'t9'},own:target,coach:ready([coachTeam()])}).source).toBe('own');
 // Every fallback names the coach's team when the phone knows it: from the fresh answer, or from the name kept with the choice.
 const named={source:'coach',team:'t1',name:'Fictional Fight Team'},start='You chose your coach’s target at Fictional Fight Team, but ';
 for(const [coach] of cases)expect(resolveLogTarget({choice:named,own:target,coach}).note.startsWith(start)).toBe(true);
 expect(resolveLogTarget({choice:named,own:target,coach:ready([])}).note).toBe(start+'that coach no longer shares a food target with you. The log is counting against your own target until it can be confirmed.');
 expect(resolveLogTarget({choice:named,own:target,coach:{status:'unavailable',teams:[],pending:0}}).note).toBe(start+'it could not be checked just now. The log is counting against your own target until it can be confirmed.');
 // A renamed team is called by its current name while the answer is fresh.
 expect(resolveLogTarget({choice:{...named,name:'Old name'},own:target,coach:ready([coachTeam({paused:true,target:null})])}).note.startsWith(start)).toBe(true);
 // With no name known at all the sentence still reads properly.
 expect(resolveLogTarget({choice:mine,own:target,coach:ready([])}).note.startsWith('You chose your coach’s target, but that coach')).toBe(true);
});

it('the card offers the choice only when there is something to choose, and says which target the log is using',()=>{
 const target=own('gym'),ready=teams=>({status:'ready',pending:0,checkedAt:1,teams}),base={trainingType:'gym',type:'gym',target,goal,kg:80};
 expect(todayTargetView(base).options).toEqual([]);
 expect(todayTargetView({...base,coach:ready([coachTeam()])}).options).toEqual([{value:'own',label:'My own target',chosen:true},{value:'t1',team:'Fictional Fight Team',label:'My coach’s target at Fictional Fight Team',chosen:false}]);
 const chosen=todayTargetView({...base,coach:ready([coachTeam()]),choice:{source:'coach',team:'t1'}});
 expect(chosen.options.map(o=>o.chosen)).toEqual([false,true]);
 expect(chosen.counted).toBe('The food log below counts against your coach’s target at Fictional Fight Team. You chose this, and you can change it back here at any time.');
 expect(chosen.notices[0]).toMatch(/The log below counts against your coach’s target at Fictional Fight Team\./);
 // The chosen coach target has gone: the choice still shows, marked unavailable, with the way back.
 const gone=todayTargetView({...base,coach:ready([]),choice:{source:'coach',team:'t1',name:'Fictional Fight Team'}});
 expect(gone.options).toEqual([{value:'own',label:'My own target',chosen:false},{value:'t1',team:'Fictional Fight Team',label:'My coach’s target at Fictional Fight Team (not available right now)',chosen:true,unavailable:true}]);
 expect(gone.counted).toBe('The food log below counts against your own target.');
 expect(gone.notices[0]).toBe('You chose your coach’s target at Fictional Fight Team, but that coach no longer shares a food target with you. The log is counting against your own target until it can be confirmed.');
 // The team is still in the answer but its target cannot be used: named from the answer, even with no name kept.
 const unread=todayTargetView({...base,coach:ready([coachTeam({failed:true,target:null})]),choice:{source:'coach',team:'t1'}});
 expect(unread.options[1]).toEqual({value:'t1',team:'Fictional Fight Team',label:'My coach’s target at Fictional Fight Team (not available right now)',chosen:true,unavailable:true});
 // A choice saved before names were kept, for a team that has gone: no name to show, and the wording still reads properly.
 const old=todayTargetView({...base,coach:ready([]),choice:{source:'coach',team:'t1'}});
 expect(old.options[1]).toEqual({value:'t1',team:null,label:'My coach’s target (not available right now)',chosen:true,unavailable:true});
 expect(old.notices[0]).toMatch(/^You chose your coach’s target, but that coach no longer shares a food target with you\./);
 // Without a target of their own the first option is honest about it.
 expect(todayTargetView({trainingType:'gym',type:'gym',target:null,goal:{...goal,useTargets:false},coach:ready([coachTeam()])}).options[0].label).toBe('No target (just log)');
});
