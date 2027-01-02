// Proof of the BUILT iPhone app. Every journey runs in the production bundle that would be signed, on a stand-in for
// the iPhone's own storage (see iphone-bundle-harness.mjs). Invented athletes only.
//   node scripts/iphone-bundle-proof.mjs --native dist-native --live <live app dist> --web dist --previous <build 4 dist-native> --out <dir>
// --live is the app people use today: it makes its own backup file here, with its own button, and that file is what gets loaded.
import {createRequire} from 'node:module';import {execFileSync} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {serve,Phone} from './iphone-bundle-harness.mjs';
import {exerciseTitle} from '../src/exercise-how.js';
import {normalizeWorkoutReading} from '../src/performance-lab/sensor-diary.js';
import {WEEKDAYS as YOUTH_DAYS,movesFor as youthMoves} from '../src/youth-pathway/youth-kit.js';
import {HEALTH as YOUTH_HEALTH} from '../src/youth-pathway/youth-intake.js';
import {emptyYouth,makePlan as makeYouthPlan,savedYouth,logSession as logYouthSession} from '../src/youth-pathway/youth-store.js';
import {checkYouthPlan} from '../src/youth-pathway/youth-check.js';
const arg=k=>{const i=process.argv.indexOf('--'+k);return i<0?null:process.argv[i+1];};
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_FROM||process.cwd())+'/')('playwright');
const OUT=arg('out')||'iphone-proof',ONLY=arg('only');fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
const native=await serve(arg('native')),live=arg('live')?await serve(arg('live'),arg('live-base')||'/optimal-8/'):null,web=arg('web')?await serve(arg('web'),arg('web-base')||'/optimal-8/'):null,previous=arg('previous')?await serve(arg('previous')):null,testApp=arg('test-app')?await serve(arg('test-app')):null;
const results=[];
const sourceVersion=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim().slice(0,7);
const checkSourceVersion=text=>assert.ok(text.includes('version '+sourceVersion),'Settings source revision mismatch: '+text+' expected '+sourceVersion);
async function journey(name,run){
 if(ONLY&&!name.includes(ONLY))return;
 const t=Date.now(),facts={};let error=null;const phones=[];
 const phone=(o={})=>{const p=new Phone(browser,o.app||native,{shots:path.join(OUT,'screens'),name:name.replace(/[^a-z0-9]+/gi,'-').toLowerCase(),...o});phones.push(p);return p;};
 try{await run({phone,facts});for(const p of phones)assert.deepEqual(p.problems,[],'the app logged an error');}
 catch(e){error=String(e.stack||e).slice(0,1600);for(const p of phones)await p.shot('FAILED',true).catch(()=>{});}
 for(const p of phones)await p.context?.close().catch(()=>{});
 results.push({name,ok:!error,seconds:Math.round((Date.now()-t)/1000),facts,...(error?{error}:{})});console.log((error?'FAIL ':'ok   ')+name+(error?'\n'+error:''));
}
const LEDGER='o8s-adaptive-athlete';
const key=p=>Object.keys(p.disk).find(k=>/adaptive/.test(k))||LEDGER;
const ledger=p=>{const x=p.record(key(p));return x?.ledger||null;};
const DAY=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const tab=(page,n)=>page.locator('nav').getByRole('button',{name:n,exact:true}).click();
const region=(page,n)=>page.getByRole('region',{name:n});
// The older Today can open on a single step. This is the person's own way back to the day.
async function leaveStep(page){await page.waitForTimeout(400);const b=page.locator('button').filter({hasText:/^\s*DAY\s*$/});if(await b.count())await b.first().click();await page.locator('nav').waitFor();}
async function more(page,name){await tab(page,'More');const back=page.getByRole('button',{name:'Back to More'});if(await back.count())await back.click();await page.getByTestId('more-menu').getByRole('button',{name:new RegExp('^'+name)}).click();}
// Age comes before everything else, a backup included. An earlier build goes straight to its welcome page.
async function pastAge(page,age=30){
 const gate=page.getByTestId('age-gate');await page.getByTestId('welcome').or(gate).or(page.locator('nav')).first().waitFor();
 if(await gate.count()){await gate.getByLabel('Your age').fill(String(age));await gate.getByRole('button',{name:'CONTINUE'}).click();await gate.waitFor({state:'detached'});}
}
const b2=(page,n)=>page.getByRole('button',{name:n,exact:true}).waitFor();
async function firstOpening(page,a){
 const w=page.getByTestId('welcome');await pastAge(page,a.age);
 const start=w.getByRole('button',{name:'GET STARTED'});if(await start.count())await start.click();
 await page.getByLabel('Age (years)').fill(String(a.age));const discipline=w.getByText('Optional: discipline',{exact:true});if(await discipline.count())await discipline.click();await w.getByRole('button',{name:a.sport,exact:true}).click();await w.getByRole('button',{name:a.level,exact:true}).click();await w.getByRole('button',{name:'CONTINUE',exact:true}).click();
 const planner=region(page,'Flexible training setup'),oldBuilder=w.getByRole('button',{name:'BUILD MY PERSONALISED PLAN'});await planner.or(oldBuilder).first().waitFor();if(await oldBuilder.count())await oldBuilder.click();
 await page.getByTestId('first-lessons').or(planner).first().waitFor();if(await page.getByTestId('first-lessons').count())await w.getByRole('button',{name:'CONTINUE',exact:true}).click();
}
async function planSetup(page,a,{guided,healthHold=false}){
 const s=region(page,'Flexible training setup');await s.waitFor();const b=n=>s.getByRole('button',{name:n,exact:true});
const modern=guided&&await s.getByRole('button',{name:'Get stronger',exact:true}).count()>0;
 if(modern){
  // Same exact fixture, only the new guided controls. No extra capabilities implied.
  const goal={balanced:'A bit of everything',strength:'Get stronger',power:'More explosive',engine:'Fitter for longer',physique:'Build muscle'}[a.priority];assert.ok(goal,'unknown fixture priority');await b(goal).click();
  if(a.priority==='power'){
   assert.ok(a.extra?.includes('Medicine ball')&&a.extra?.includes('Suitable throwing wall'),'power fixture must actually have the confirmed prerequisites');
   await b('I have a medicine ball and suitable throwing wall').click();
  }
  await b('CONTINUE').click();
  await b(a.combat?.length?'Fight sport':'Nothing right now').click();
  for(const [d,v] of a.combat||[]){await b(d).click();await s.getByRole('group',{name:d+' effort'}).getByRole('button',{name:({light:'Easy',moderate:'Medium',hard:'Hard'})[v],exact:true}).click();}
  if(a.combat?.length){
   const lengths=new Set(a.combat.map(x=>x[2]));
   if(lengths.size===1&&[45,60,90,120].includes(a.combat[0][2]))await b(a.combat[0][2]===120?'2 hours':a.combat[0][2]+' min').click();
   else{await b('Different on some days').click();for(const [d,v,m] of a.combat)await s.getByLabel(d+' minutes').selectOption(m==null?'':String(m));}
  }
  await b('CONTINUE').click();
  for(const d of DAY){const on=(await b(d).getAttribute('aria-pressed'))==='true';if(on!==a.days.includes(d))await b(d).click();}
  await b(a.minutes+' min').click();await b('CONTINUE').click();
  const kind=({'BODYWEIGHT ONLY':'Home, no kit','DUMBBELLS + ADJUSTABLE BENCH':'Home, dumbbells','DUMBBELLS + FLAT BENCH':'Home, dumbbells','FULL GYM — REVIEW EQUIPMENT':'Full gym'})[a.kit];assert.ok(kind,'unknown fixture kit');await b(kind).click();
  if(kind!=='Full gym')await b('No').click(); // Old fixture did not include outdoor-route.
  if(kind==='Home, dumbbells')await b(a.kit.includes('ADJUSTABLE')?'Adjustable':'Flat').click();
  if(a.extra?.length){await s.getByText('More kit or preferences',{exact:true}).click();for(const x of a.extra)await s.getByLabel(x,{exact:true}).check();}
  // Default is the same available week. Explicit same-week test retains its explicit selection.
  if(a.thisWeek)await s.getByRole('button',{name:/^This week ·/}).click();
  await b('PREVIEW MY PLAN').click();await region(page,'Your training preview').waitFor();await b('USE THIS PLAN').click();
  for(let i=1;i<=5;i++)await b('Health question '+i+' — '+(healthHold&&i===1?'Yes':'No')).click();
  if(healthHold){const concern=b('RECORD HEALTH CONCERN');if(await concern.count())await concern.click();else await b('SAVE PRIVATE HEALTH CHECK').click();await s.getByText(/A concern was reported/).waitFor();const save=b('SAVE MY PLAN');assert.ok(await save.count()===0||await save.isDisabled(),'a health answer of yes allowed plan confirmation');return;}
  const oldSave=b('SAVE PRIVATE HEALTH CHECK');if(await oldSave.count()){await oldSave.click();await s.getByText(/No concerns reported/).waitFor();}await b('SAVE MY PLAN').click();await region(page,'Your flexible training day').waitFor();return;
 }
 for(const d of DAY){const on=(await b(d).getAttribute('aria-pressed'))==='true';if(on!==a.days.includes(d))await b(d).click();}
 await s.getByLabel(/^Time (per gym visit|for each session)/).selectOption(String(a.minutes));if(guided)await b('CONTINUE').click();
 await s.getByLabel('Main training priority').selectOption(a.priority);await b(a.kit).click();
 if(a.kit.startsWith('FULL GYM')){for(const x of a.extra||[]){const c=s.getByLabel(x,{exact:true});if(await c.count())await c.check();}await s.getByLabel(/I confirm the selected equipment/).check();}
 if(guided)await b('CONTINUE').click();
 if(guided)await s.getByRole('button',{name:a.combat?/^CHOOSE MY (COMBAT|SPORT) DAYS$/:/^NO (COMBAT TRAINING OUTSIDE THE GYM|SPORT OR OTHER TRAINING)$/}).click();
 for(const [d,v,m] of a.combat||[]){await s.locator('label').filter({hasText:new RegExp('^'+d)}).filter({has:page.locator('option[value=hard]')}).locator('select').selectOption(v);await s.getByLabel(new RegExp('^(Combat minutes|Minutes) on '+d)).selectOption(String(m));}
 if(a.thisWeek)await s.getByRole('button',{name:/^THIS WEEK/}).click();
 await b('PREVIEW MY PLAN').click();const preview=region(page,'Your training preview');await preview.waitFor();
 if(await s.getByLabel('Health question 1').count()){for(let i=1;i<=5;i++)await s.getByLabel('Health question '+i).selectOption(healthHold&&i===1?'yes':'no');await b('SAVE PRIVATE HEALTH CHECK').click();}else if(healthHold)assert.fail('fresh pilot did not ask the health questions');
 const limit=s.getByRole('checkbox',{name:'Accept this limited training emphasis'});if(await limit.count())await limit.check();
 await s.getByRole('checkbox',{name:/Use this plan from/}).check();if(healthHold){assert.equal(await b('CONFIRM PROGRAMME').isDisabled(),true,'a health answer of yes allowed plan confirmation');return;}await b('CONFIRM PROGRAMME').click();
 await region(page,'Your flexible training day').waitFor();
}
// Readiness lives on Train, with the workout. Every answer is its own Yes or No, and one button says none of them apply.
async function checks(page){
 await tab(page,'Train');const d=region(page,'Your flexible training day'),q=d.getByRole('group',{name:'Readiness before training'});await q.waitFor();
 for(const n of await q.getByRole('button',{name:/ No$/}).all())await n.click();
 await q.getByRole('button',{name:'SAVE READINESS CHECK'}).click();
 await d.getByText('Ready for the planned session.').first().waitFor();
}
// Today shows the day; its button goes to Train, where the workout is.
async function toWorkout(page){const d=region(page,'Your flexible training day'),b=d.getByRole('button',{name:/^(OPEN WORKOUT|CARRY ON)/});if(await b.count())await b.first().click();else if(!await d.getByRole('button',{name:/^(START|RESUME) WORKOUT$/}).count())await tab(page,'Train');return d;}
const cardOf=(page,w,b)=>w.locator('article').filter({has:page.getByRole('heading',{name:exerciseTitle(b),exact:true})}).first();
const openCard=async art=>{if(!(await art.getByRole('button',{name:'HIDE DETAILS'}).count()))await art.getByRole('button',{name:/^LOG (\d+ SETS?|INTERVALS|TIME)$/}).first().click();};
async function stopEarly(d){const f=d.locator('details').filter({hasText:'Stopping early?'}).first();if(!(await f.evaluate(e=>e.open)))await f.locator('summary').first().click();await d.getByLabel('End early and keep records').selectOption('time');await d.getByRole('button',{name:'STOP AND KEEP PARTIAL RECORD'}).click();await d.getByText(/Ended early/).first().waitFor();}
// Logs the whole workout as an athlete would. miss: leave this many sets out at the end.
async function train(p,{kg=20,miss=0,stopAfter=null,prescribedReserve=false,spare=0}={}){
 const page=p.page,d=await toWorkout(page);
 await d.getByRole('button',{name:/^(START|RESUME) WORKOUT$/}).click();const w=region(page,'Adaptive workout');await w.getByText(/\d+ of \d+ exercises logged/).first().waitFor();
 const rec=()=>Object.values(ledger(p).sessions).find(s=>s.status==='started');
 let r=rec();const total=r.dose.blocks.reduce((n,b)=>n+(b.sets||0),0);let logged=Object.keys(r.sets).length;const target=stopAfter??total-miss;
 for(const b of r.dose.blocks){
  const art=cardOf(page,w,b);await openCard(art);
  if(b.sets)for(let i=0;i<b.sets&&logged<target;i++){
   if(rec().sets[b.id+':'+i])continue;
   const f=art.locator('fieldset').nth(i),name=n=>f.getByLabel(n);
   if(b.reps&&!b.unloaded){const wt=f.locator('input').first();await wt.fill(String(b.unilateral?kg/2:kg));}
   const want=b.reps?b.reps[1]:b.holdSeconds||b.distanceM,box=f.getByLabel(new RegExp(b.reps?'Reps$':b.holdSeconds?'Seconds held$':'Metres carried$'));await box.fill(String(want));
   const rir=f.getByLabel(/RIR$/);if(await rir.count())await rir.fill(String(prescribedReserve?b.effort.min+spare:2));
   await f.getByRole('button',{name:'LOG SET'}).click();await f.getByRole('button',{name:'UPDATE LOGGED SET'}).waitFor();logged++;
  }
 }
 return {total,logged};
}
const novice={age:30,sport:'General strength and fitness',level:'New to this training',days:['Monday','Wednesday','Friday'],minutes:45,priority:'balanced',kit:'DUMBBELLS + ADJUSTABLE BENCH'};
const trained={age:27,sport:'Boxing',level:'Some experience',days:['Monday','Wednesday','Friday'],minutes:60,priority:'strength',kit:'FULL GYM — REVIEW EQUIPMENT',combat:[['Tuesday','light',60],['Saturday','hard',90]]};
const elite={age:24,sport:'MMA',level:'Experienced athlete',days:['Monday','Tuesday','Thursday','Friday','Sunday'],minutes:90,priority:'power',kit:'FULL GYM — REVIEW EQUIPMENT',extra:['Trap bar','Medicine ball','Suitable throwing wall','Clear exercise and landing space','I can already land and balance smoothly on two feet without pain'],combat:[['Monday','light',60],['Wednesday','hard',90],['Saturday','moderate',90]]};
const everyDay=l=>l.plans[0].weeks[0].sessions.map(s=>s.date);

for(const [who,a] of [['novice',novice],['trained fighter',trained],['elite fighter',elite]])await journey(who+': first opening to a finished workout, then closed and reopened',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,a);await planSetup(page,a,{guided:true});
 await p.shot('plan-confirmed');const l=ledger(p);assert.equal(l.plans.length,1);assert.equal(l.plans[0].start||l.plans[0].effective,'2026-12-28');
 facts.gymDaysInWeekOne=everyDay(l).length;assert.equal(facts.gymDaysInWeekOne,a.days.length);
 page=await p.reopen();assert.equal(await page.getByTestId('welcome').count(),0,'setup must not come back');
 assert.match(await page.getByTestId('app-title').innerText(),/^My plan · Week 1 of 12$/);
 // go to the first day with a gym session that can be trained
 const first=ledger(p).plans[0].weeks[0].sessions[0];if(first.date!=='2026-12-28')page=await p.reopen(first.date+'T09:00:00');
 await checks(page);const done=await train(p,{kg:20});Object.assign(facts,{sets:done.total});
 await p.shot('all-sets-logged');
 // the checks are out of the way once training starts, and one tap brings them back
 const day=region(page,'Your flexible training day');assert.equal(await day.getByRole('group',{name:'Readiness before training'}).count(),0);assert.equal(await day.getByRole('button',{name:'REVIEW MY CHECKS'}).count(),1);
 // timed work cannot be finished by a tap alone, so finish by the honest route the app offers
 const w=region(page,'Adaptive workout');for(const b of Object.values(ledger(p).sessions)[0].dose.blocks.filter(b=>!b.sets)){
  const art=cardOf(page,w,b);await openCard(art);
  // done as written is one tap; anything else is typed, and both are the athlete's own words
  await art.getByRole('button',{name:/^DONE · /}).first().click();await art.getByRole('img',{name:'Done'}).waitFor();
 }
 await w.getByRole('button',{name:'FINISH WORKOUT'}).click();await w.getByText('Workout finished').first().waitFor();
 const saved=Object.values(ledger(p).sessions)[0];assert.equal(saved.status,'completed');assert.equal(Object.values(saved.sets).filter(s=>s.completed).length,done.total);
 page=await p.reopen();assert.deepEqual(Object.values(ledger(p).sessions)[0],saved,'reopening must not change the record');
 await tab(page,'Progress');const g=region(page,'Flexible training progress');await g.getByText(/^1 finished/).waitFor();await g.getByText('What you logged').click();assert.match(await g.innerText(),/20 kg × \d+ reps|\d+ reps/);await p.shot('progress');
 await tab(page,'Food');await region(page,'Flexible training nutrition').waitFor();
});
await journey('missed set, wrong number put right, day changed, old workout kept',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);
 const t=await train(p,{kg:20,miss:2});const w=region(page,'Adaptive workout');assert.equal(t.logged,t.total-2);
 // close the app in the middle of the workout
 page=await p.reopen();assert.equal(Object.keys(Object.values(ledger(p).sessions)[0].sets).length,t.logged,'a half-done workout must survive closing the app');
 const d=region(page,'Your flexible training day');await toWorkout(page);await d.getByRole('button',{name:'RESUME WORKOUT'}).click();
 // put a wrong number right, then take a set away, and check both are what the phone has saved
 const first=Object.values(ledger(p).sessions)[0].dose.blocks[0],art=cardOf(page,region(page,'Adaptive workout'),first);
 await openCard(art);const f=art.locator('fieldset').first();await f.locator('input').first().fill('22.5');await f.getByRole('button',{name:'UPDATE LOGGED SET'}).click();await page.waitForTimeout(150);assert.equal(Object.values(ledger(p).sessions)[0].sets[first.id+':0'].weight,22.5);
 await art.locator('fieldset').nth(1).getByRole('button',{name:'UNDO THIS SET'}).click();await page.waitForTimeout(150);assert.equal(Object.values(ledger(p).sessions)[0].sets[first.id+':1'],undefined);
 await stopEarly(d);
 const before=structuredClone(Object.values(ledger(p).sessions)[0]);
 await more(page,'Flexible training');const moved={...novice,days:['Tuesday','Thursday','Saturday']};await planSetup(page,moved,{guided:false});
 const l=ledger(p);assert.equal(l.plans.length,2);assert.deepEqual(l.plans[1].profile.days,['tue','thu','sat']);assert.deepEqual(Object.values(l.sessions)[0],before);assert.ok(l.plans[1].start?l.plans[1].start>'2026-12-28':l.plans[1].effective>'2026-12-28');
 page=await p.reopen('2027-01-05T09:00:00');await region(page,'Your flexible training day').getByRole('button',{name:'OPEN WORKOUT'}).waitFor();facts.newDayOpens='Tue 5 Jan';
});
await journey('a rest started in a workout asks the phone for its alert, and ending the workout cancels it',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);
 await more(page,'Settings');await page.getByRole('button',{name:/^Rest clock/}).first().click();const allow=page.getByRole('button',{name:/ALLOW|TURN ON|ENABLE/}).first();if(await allow.count())await allow.click().catch(()=>{});
 await tab(page,'Today');await train(p,{kg:20,stopAfter:1});const one=Object.values(ledger(p).sessions)[0].dose.blocks[0];await openCard(cardOf(page,region(page,'Adaptive workout'),one));p.asked.length=0;await region(page,'Your flexible training day').getByRole('button',{name:/^START REST · \d+:\d\d$/}).first().click();await page.waitForTimeout(500);await p.shot('rest-clock');
 const plan=p.asked.find(x=>/schedule/.test(x.method));facts.phoneAsked=p.asked.map(x=>x.method).filter((x,i,a)=>a.indexOf(x)===i);facts.schedule=plan?JSON.stringify(plan.args).slice(0,300):null;assert.ok(plan,'the phone was never asked to sound the end of the rest');
 const end=plan.args.alerts.find(x=>x.kind==='rest-end');assert.ok(end,'no end-of-rest alert');p.asked.length=0;
 const d=region(page,'Your flexible training day');await stopEarly(d);await page.waitForTimeout(400);
 assert.ok(p.asked.some(x=>x.method==='cancelEnd'),'the phone would still ring after the workout ended');facts.cancelled=true;
});
await journey('second visit shows the last numbers and what to do next',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 for(const date of ['2026-12-28','2027-01-04']){page=await p.reopen(date+'T09:00:00');await checks(page);await train(p,{kg:20});const w=region(page,'Adaptive workout');await w.getByRole('button',{name:'FINISH WORKOUT'}).click();await w.getByText('Workout finished').first().waitFor();}
 page=await p.reopen('2027-01-11T09:00:00');await checks(page);const d=await toWorkout(page);await d.getByRole('button',{name:'START WORKOUT'}).click();
 const last=d.getByLabel('Previous exercise record').first();await last.waitFor();facts.shown=(await last.innerText()).replace(/\s+/g,' ').slice(0,260);assert.match(facts.shown,/4 Jan/);assert.match(facts.shown,/20 kg/);await p.shot('last-time');
});
await journey('the smallest weight change is typed a key at a time, saved once, used, and can be forgotten',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 const finish=async()=>{const w=region(page,'Adaptive workout');for(const b of Object.values(ledger(p).sessions).find(s=>s.status==='started').dose.blocks.filter(b=>!b.sets)){const art=cardOf(page,w,b);await openCard(art);await art.getByRole('button',{name:/^DONE · /}).first().click();await art.getByRole('img',{name:'Done'}).waitFor();}await w.getByRole('button',{name:'FINISH WORKOUT'}).click();await w.getByText('Workout finished').first().waitFor();};
 await checks(page);await train(p,{kg:50,prescribedReserve:true,spare:1});await finish();
 page=await p.reopen('2026-12-30T09:00:00');await checks(page);const d=await toWorkout(page);await d.getByRole('button',{name:'START WORKOUT'}).click();const w=region(page,'Adaptive workout');await w.getByText(/\d+ of \d+ exercises logged/).first().waitFor();
 const box=()=>w.getByLabel(/available weight increment kg$/).filter({visible:true});let art=null;
 for(const b of Object.values(ledger(p).sessions).find(s=>s.date==='2026-12-30').dose.blocks.filter(b=>b.sets)){const a=cardOf(page,w,b);await openCard(a);if(await box().count()){art=a;facts.lift=b.id;break;}}
 assert.ok(art,'no lift was ready to go up');const prev=art.getByLabel('Previous exercise record'),said=async()=>(await prev.locator('strong').first().innerText()).replace(/\s+/g,' '),save=art.getByRole('button',{name:'SAVE WEIGHT CHANGE'});
 const before=await said();facts.before=before;await box().click();
 for(const c of '2.5'){await page.keyboard.type(c);await page.waitForTimeout(60);assert.equal(await box().count(),1,'the box went away after typing '+c);assert.match(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')||''),/available weight increment kg$/);assert.equal(await said(),before,'the advice moved before the number was saved');}
 assert.equal(await box().inputValue(),'2.5');assert.equal(ledger(p).loadSteps,undefined);await p.shot('typing');
 for(const bad of ['-1','0','51','2.555']){await box().fill(bad);assert.equal(await save.isDisabled(),true,bad+' must not be savable');}await box().fill('');assert.equal(await save.isDisabled(),true);
 await box().fill('2.5');await save.click();await page.waitForTimeout(150);facts.steps=ledger(p).loadSteps;assert.deepEqual(Object.values(facts.steps),[2.5]);facts.after=await said();assert.notEqual(facts.after,before);await p.shot('saved');
 // open the section, and take it back
 await prev.getByText('Why, and change it').click();await art.getByRole('button',{name:'FORGET SAVED CHANGE'}).click();await page.waitForTimeout(150);assert.deepEqual(ledger(p).loadSteps||{},{});assert.equal(await said(),before);assert.equal(await box().inputValue(),'');
});
await journey('the end of a plan: the next step is on the page, and the next plan keeps the records',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);await train(p,{kg:20,stopAfter:2});await stopEarly(region(page,'Your flexible training day'));const kept=structuredClone(ledger(p).sessions);
 page=await p.reopen('2027-03-16T09:00:00');await page.getByText('This is the last week of your plan.').waitFor();
 page=await p.reopen('2027-03-22T09:00:00');const d=region(page,'Your flexible training day');await d.getByRole('heading',{name:'Your 12 weeks are done'}).waitFor();facts.said=(await d.getByTestId('plan-finished').innerText()).replace(/\s+/g,' ');await p.shot('done');
 await d.getByRole('button',{name:'CHOOSE MY NEXT PLAN'}).click();await planSetup(page,novice,{guided:false});
 const l=ledger(p);assert.equal(l.plans.length,2);assert.deepEqual(l.sessions,kept);assert.match(await page.getByTestId('app-title').innerText(),/Week 1 of 12|My plan/);facts.nextStarts=l.plans[1].start||l.plans[1].effective;
});
await journey('set up on a Tuesday and train the same week',async({phone,facts})=>{
 const p=phone({now:'2026-12-29T18:00:00'});let page=await p.open();await firstOpening(page,novice);await planSetup(page,{...novice,thisWeek:true},{guided:true});
 const l=ledger(p);assert.equal(l.plans[0].start||l.plans[0].effective,'2026-12-28');await p.shot('tuesday');
 page=await p.reopen('2026-12-30T07:00:00');await checks(page);const t=await train(p,{kg:15});assert.ok(t.logged>0);facts.firstWorkout='Wed 30 Dec';
 page=await p.reopen('2027-01-04T07:00:00');await region(page,'Your flexible training day').getByRole('button',{name:'OPEN WORKOUT'}).waitFor();assert.match(await page.getByTestId('app-title').innerText(),/Week 2 of 12/);
});

// ---- the old app's own backup file ----
function oldRecord({booked}){
 const rows=['squat','bench','tbdl','pullup'],log={},done={};
 for(let w=1;w<=12;w++)for(const d of ['mon','wed','fri']){done['mSw'+w+'-'+d]=['A','B'];rows.forEach((x,i)=>{log['mSw'+w+'-'+d+'-'+x]={sets:Array.from({length:4},(_,n)=>({w:String(60+i*10+w*2.5),r:'5',ok:true,loggedAt:Date.UTC(2026,8,7+w*7,9,n)}))};});}
 const inputs=booked?{booked:true,fight:'2027-03-13',rounds:6,mins:3,rest:60,weighIn:'before',fitness:'good',emphasis:'none'}:{booked:false,spp:true,rounds:6,mins:3,rest:60,weighIn:'before',fitness:'good',emphasis:'none'};
 const rec={settings:{start:'2026-10-05',v12:true,v16:true,welcome:false,sound:false,colours:'silver',textSize:'l',boxDays:{tue:1,thu:1},season:inputs,plans:[{from:'2026-10-05',made:'2026-10-05',inputs}],base:{hrv:60,hr:52}},
  log,done,maxes:{squat:140,bench:100,tbdl:180},maxhist:[{d:'2026-11-02',k:'squat',w:140},{d:'2026-11-02',k:'bench',w:100}],body:[{d:'2026-12-20',w:80.4}],
  notes:{'mSw3-mon-squat':'Belt on the last set'},ready:{'2026-12-20':{a:['n','n','n','n','n']}},morning:{'2026-12-20':{kg:80.4,hrv:62,hr:51},'2026-12-27':{kg:80.1,hrv:64,hr:50}},
  photos:{'2026-12-01':{front:'data:image/jpeg;base64,'+'A'.repeat(200000)}},tape:[{d:'2026-12-01',waist:84}],foods:[{id:'oats',name:'Oats',k:380,p:13}],eat:{foods:[],usual:{}},fweek:5,migrated:true};
 return Object.fromEntries(Object.entries(rec).map(([k,v])=>['o8s-'+k,JSON.stringify(v)]));
}
async function backupFromLiveApp(o,shots){
 const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true,timezoneId:'Europe/London',locale:'en-GB'});const page=await c.newPage();
 await page.addInitScript(rec=>{if(!localStorage.getItem('o8s-settings'))for(const [k,v] of Object.entries(rec))localStorage.setItem(k,v);delete Navigator.prototype.canShare;},oldRecord(o));
 await page.clock.setSystemTime(new Date('2026-12-28T09:00:00'));await page.goto(live.url);await page.locator('.o8-root').waitFor();await page.waitForFunction(()=>!document.body.innerText.includes('LOADING…'));
 await page.locator('nav').getByRole('button',{name:'More',exact:true}).click();await page.getByTestId('more-menu').getByRole('button',{name:/^Settings/}).click();
 await page.getByRole('button',{name:/^Backup/}).first().click();const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'EXPORT TO FILE'}).click()]);
 const text=fs.readFileSync(await file.path(),'utf8');if(shots)await page.screenshot({path:path.join(OUT,'live-backup.png')});await c.close();return text;
}
async function load(page,text,name='fighter-backup.json'){
 await pastAge(page);
 if(await page.getByTestId('welcome').count())await page.getByTestId('welcome-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(text)});
 else{await more(page,'Settings');await page.getByRole('button',{name:/^Backup/}).first().click();const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'IMPORT FROM FILE',exact:true}).click()]);await chooser.setFiles({name,mimeType:'application/json',buffer:Buffer.from(text)});}
}
const FIELDS={done:'done',log:'log',maxes:'maxes',maxHist:'maxhist',body:'body',readyMap:'ready',notes:'notes',morning:'morning',photos:'photos',tape:'tape',foods:'foods',eat:'eat',fweek:'fweek'};
const sameRecord=(p,file)=>{const d=JSON.parse(file);for(const [f,k] of Object.entries(FIELDS))assert.deepEqual(p.record('o8s-'+k),d[f],'section '+f+' changed on the way');for(const k of ['start','textSize','colours','boxDays','season','plans','base'])assert.deepEqual(p.record('o8s-settings')[k],d.st[k],'setting '+k+' changed on the way');return Object.keys(d).length;};
if(live){
 await journey('old record, no camp booked: loads whole, keeps the old programme, opens the new one, and goes back',async({phone,facts})=>{
  const file=await backupFromLiveApp({booked:false},true);facts.fileMB=+(file.length/1e6).toFixed(2);
  const p=phone();let page=await p.open();await load(page,file);await page.getByText('Backup loaded').waitFor();facts.sections=sameRecord(p,file);
  page=await p.reopen();sameRecord(p,file);const oldTitle=await page.getByTestId('app-title').innerText();assert.doesNotMatch(oldTitle,/My plan/);facts.oldProgramme=oldTitle;await p.shot('old-programme-today');
  await tab(page,'Progress');await page.waitForTimeout(400);const oldProgress=(await page.locator('.o8-root').innerText());assert.match(oldProgress,/140|squat/i);await p.shot('old-progress');
  // no age on the old record: one clear reason and a way to fix it
  await more(page,'Flexible training');const s=region(page,'Flexible training setup');await s.getByText('Add your age in Athlete profile. The new programmes need it.').waitFor();assert.equal(await s.getByText(/camp is booked/).count(),0);await p.shot('age-needed');
  await s.getByRole('button',{name:'OPEN ATHLETE PROFILE'}).click();await page.getByLabel('Age (years)').fill('35');await page.getByRole('button',{name:'Experienced athlete',exact:true}).click();await page.getByRole('button',{name:'SAVE PROFILE'}).click();await page.getByRole('button',{name:'PROFILE SAVED'}).waitFor();
  await more(page,'Flexible training');await planSetup(page,{...trained,level:'Experienced athlete'},{guided:false});sameRecord(p,file);assert.match(await page.getByTestId('app-title').innerText(),/My plan/);
  await tab(page,'Progress');await page.getByRole('button',{name:'VIEW PREVIOUS PROGRAMME RECORDS'}).click();await page.getByRole('button',{name:'HIDE PREVIOUS PROGRAMME RECORDS'}).waitFor();assert.match(await page.locator('.o8-root').innerText(),/140|squat/i);await p.shot('previous-records-open');
  await more(page,'Flexible training');await page.getByRole('button',{name:'GO BACK TO MY EARLIER PROGRAMME'}).click();await page.waitForTimeout(300);assert.equal(await page.getByTestId('app-title').innerText(),oldTitle);assert.equal(ledger(p).plans.length,1);
  page=await p.reopen();assert.equal(await page.getByTestId('app-title').innerText(),oldTitle);await more(page,'Flexible training');await page.getByRole('button',{name:'USE MY NEW PLAN'}).click();await region(page,'Your flexible training day').waitFor();sameRecord(p,file);
 });
 await journey('old record with a camp booked: camp carries on, new programmes stay locked with the reason',async({phone,facts})=>{
  const file=await backupFromLiveApp({booked:true});const p=phone();let page=await p.open();await load(page,file);await page.getByText('Backup loaded').waitFor();sameRecord(p,file);
  page=await p.reopen();facts.programme=await page.getByTestId('app-title').innerText();assert.doesNotMatch(facts.programme,/My plan/);await p.shot('camp-today');
  await more(page,'Athlete profile');await page.getByLabel('Age (years)').fill('35');await page.getByRole('button',{name:'Experienced athlete',exact:true}).click();await page.getByRole('button',{name:'SAVE PROFILE'}).click();await page.getByRole('button',{name:'PROFILE SAVED'}).waitFor();
  await more(page,'Flexible training');const s=region(page,'Flexible training setup');await s.getByText(/A fight camp is booked in your record/).waitFor();await p.shot('locked');
  assert.equal(await s.getByRole('button',{name:'PREVIEW MY PLAN'}).count(),0,'no way to make a plan');assert.equal(ledger(p)?.plans.length||0,0);sameRecord(p,file);
  await tab(page,'Progress');await page.waitForTimeout(300);assert.match(await page.locator('.o8-root').innerText(),/140|squat/i);
 });
 await journey('old record with an open head-injury check: the hold comes across and the new programmes stay locked',async({phone,facts})=>{
  const file=JSON.parse(await backupFromLiveApp({booked:false}));
  // a fight that has been and gone, with the head check answered yes and not cleared
  const past={booked:true,fight:'2026-12-19',rounds:6,mins:3,rest:60,weighIn:'before',fitness:'good',emphasis:'none'};file.st.plans=[{from:'2026-10-05',made:'2026-10-05',inputs:past}];file.st.season=past;file.st.head={'2026-12-19':{a:'yes'}};
  const p=phone();let page=await p.open();await load(page,JSON.stringify(file));await page.getByText('Backup loaded').waitFor();page=await p.reopen();assert.deepEqual(p.record('o8s-settings').head,file.st.head);await p.shot('head-hold');await leaveStep(page);
  await more(page,'Flexible training');const s=region(page,'Flexible training setup');await s.getByText('Not open yet').waitFor();facts.reasons=(await s.getByRole('alert').innerText()).split('\n').filter(Boolean);assert.ok(facts.reasons.some(x=>/head injury check/i.test(x)),JSON.stringify(facts.reasons));assert.equal(await s.getByRole('button',{name:'PREVIEW MY PLAN'}).count(),0);await p.shot('head-locked');
  // the camp is ended in Settings but the symptoms are still there: the hold must not end with the camp
  await p.close();const st=p.record('o8s-settings');st.season={booked:false,spp:true};st.plans=[...st.plans,{from:'2026-12-28',made:'2026-12-28',inputs:st.season}];st.athleteProfile={age:35,experience:'experienced'};p.disk['o8s-settings']=JSON.stringify(st);
  page=await p.open();await leaveStep(page);await more(page,'Flexible training');assert.equal(await region(page,'Flexible training setup').getByRole('button',{name:'PREVIEW MY PLAN'}).count(),0,'ending the camp opened the new programmes with a head injury unresolved');await p.shot('camp-ended-head-still-open');
  await region(page,'Head injury check').getByRole('button',{name:/A DOCTOR HAS CLEARED ME/}).click();await region(page,'Flexible training setup').getByRole('button',{name:'PREVIEW MY PLAN'}).waitFor();assert.equal(p.record('o8s-settings').head['2026-12-19'].cleared,'2026-12-28');facts.clearedBy='the athlete, by the same words the app already uses';
 });
 await journey('a new plan and then a booked camp: the plan locks and one tap opens the camp',async({phone})=>{
  const file=await backupFromLiveApp({booked:false}),p=phone();let page=await p.open();await load(page,file);await page.getByText('Backup loaded').waitFor();
  await more(page,'Athlete profile');await page.getByLabel('Age (years)').fill('35');await page.getByRole('button',{name:'Experienced athlete',exact:true}).click();await page.getByRole('button',{name:'SAVE PROFILE'}).click();await page.getByRole('button',{name:'PROFILE SAVED'}).waitFor();
  await more(page,'Flexible training');await planSetup(page,trained,{guided:false});await p.close();
  const st=p.record('o8s-settings');st.season={booked:true,fight:'2027-03-13',rounds:6,mins:3,rest:60,weighIn:'before',fitness:'good',emphasis:'none'};st.plans=[...st.plans,{from:'2026-12-28',made:'2026-12-28',inputs:st.season}];p.disk['o8s-settings']=JSON.stringify(st);
  page=await p.open();const d=region(page,'Your flexible training day');await d.getByText('A fight camp is booked',{exact:true}).waitFor();await p.shot('plan-locked');
  await tab(page,'Train');const q=d.getByRole('group',{name:'Readiness before training'});if(await q.count()){for(const n of await q.getByRole('button',{name:/ No$/}).all())await n.click();await q.getByRole('button',{name:'SAVE READINESS CHECK'}).click();assert.equal(await d.getByRole('button',{name:'START WORKOUT'}).isDisabled(),true,'a booked camp must hold the new programme');}
  await d.getByRole('button',{name:'OPEN MY CAMP PROGRAMME'}).click();await page.waitForTimeout(300);assert.doesNotMatch(await page.getByTestId('app-title').innerText(),/My plan/);assert.equal(ledger(p).plans.length,1);
 });
 await journey('bad files and a failed save change nothing',async({phone,facts})=>{
  const file=await backupFromLiveApp({booked:false}),p=phone();let page=await p.open();await load(page,file);await page.getByText('Backup loaded').waitFor();
  // the app writes its own empty food settings a moment after opening; let that settle, so only a bad file can move anything
  page=await p.reopen();await tab(page,'Food');await page.waitForTimeout(400);page=await p.reopen();const before=structuredClone(p.disk);facts.foodSettingsWrittenByTheAppItself=JSON.stringify(p.record('o8s-fuel')).slice(0,80);
  const records=()=>Object.fromEntries(Object.entries(p.disk).filter(([k])=>!/view|timer|backed|account/.test(k))),was=JSON.stringify(Object.fromEntries(Object.entries(before).filter(([k])=>!/view|timer|backed|account/.test(k))));
  const bad={'cut short':file.slice(0,-400),'not a backup':'{"hello":1}','not even text':'\u0000\u0001 nonsense','log is a list':JSON.stringify({...JSON.parse(file),log:[]})};
  const changed=()=>{const a=JSON.parse(was),b=records();return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]).map(k=>k+': '+String(a[k]).slice(0,60)+' -> '+String(b[k]).slice(0,120));};
  for(const [n,t] of Object.entries(bad)){await load(page,t,n+'.json');await page.waitForTimeout(350);assert.deepEqual(changed(),[],n+' changed the record');}
  const other=JSON.parse(file);other.maxes={squat:1};p.failWrites=99;await load(page,JSON.stringify(other));await page.getByText(/Restore failed. Your previous records are unchanged/).waitFor();p.failWrites=0;assert.deepEqual(changed(),[],'a failed save changed the record');
  page=await p.reopen();assert.equal(p.record('o8s-maxes').squat,140);facts.refused=Object.keys(bad);
 });
 await journey('an unsaved strap or Watch capture blocks restore; sensor generation rotates only on atomic success',async({phone,facts})=>{
  const file=await backupFromLiveApp({booked:false}),p=phone({disk:oldRecord({booked:false})});
  const diaryKey='o8-sensor-diagnostics-v1',prefKey='o8-native-sensor-source-v1';
  const diary=JSON.stringify({version:1,generation:'old-profile',records:[]}),prefs=JSON.stringify({morning:'chest-strap',workout:'apple-watch',generation:'old-profile'});
  p.disk[diaryKey]=diary;p.disk[prefKey]=prefs;
  let page=await p.open();const oldLog=p.disk['o8s-log'];
  const unchanged=()=>{assert.equal(p.disk[diaryKey],diary);assert.equal(p.disk[prefKey],prefs);assert.equal(p.disk['o8s-log'],oldLog);};
  const cleared=()=>p.calls.filter(x=>x==='FighterHeartRate.clearCapture'||x==='FighterWatch.clearCapture').length;
  p.strapCapture={sessionId:'strap-pending',workoutId:'fixture-session',active:true};
  await load(page,file);await page.getByText(/Finish and save or discard your current sensor capture first/).waitFor();unchanged();assert.equal(cleared(),0);
  p.strapCapture=null;p.watchCapture={sessionId:'watch-pending',active:false};
  await load(page,file);await page.getByText(/Finish and save or discard your current Watch capture first/).waitFor();unchanged();assert.equal(cleared(),0);
  p.watchCapture=null;p.failWrites=99;await load(page,file);await page.getByText(/Restore failed. Your previous records are unchanged/).waitFor();p.failWrites=0;unchanged();assert.equal(cleared(),0);
  await load(page,file);await page.getByText('Backup loaded').waitFor();sameRecord(p,file);const d=p.record(diaryKey),q=p.record(prefKey);
  assert.notEqual(d.generation,'old-profile');assert.equal(q.generation,d.generation);assert.deepEqual(d.records,[]);assert.equal(q.morning,'none');assert.equal(q.workout,'none');assert.equal(cleared(),2);
  page=await p.reopen();assert.equal(p.record(diaryKey).generation,d.generation);assert.equal(p.record(prefKey).generation,d.generation);
  facts.captureGuard='strap and Watch; no clearing until successful atomic replacement';
 });
 await journey('the app is killed in the middle of loading a record: all old or all new, never half',async({phone,facts})=>{
  const file=await backupFromLiveApp({booked:false});facts.after={};
  for(const ms of [0,40,120]){
   const p=phone({name:'killed-at-'+ms});let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});const was=structuredClone(p.disk);
   // the phone takes a while to save, as a real one does with a large record; the app dies while it waits
   const call=p.call.bind(p);let landed=false;p.call=(a,b,o)=>{if(b==='write'&&Object.keys(o.values||{}).length>5){if(ms)landed=true;else throw Error('killed');}return call(a,b,o);};
   await load(page,file).catch(()=>{});await page.waitForTimeout(ms);await p.context.close();p.call=call;p.problems.length=0;
   page=await p.open();const isNew=JSON.stringify(p.record('o8s-maxes'))===JSON.stringify(JSON.parse(file).maxes);
   if(isNew)sameRecord(p,file);else{assert.deepEqual(ledger(p),JSON.parse(was[key({disk:was})]).ledger);assert.equal(p.disk['o8s-log'],was['o8s-log']);}
   facts.after[ms+' ms']=isNew?'all new':'all old';assert.equal(await page.getByText('Training records unavailable').count(),0);if(landed)assert.ok(true);
  }
 });
 await journey('a very large record opens quickly and stays quick',async({phone,facts})=>{
  const file=JSON.parse(await backupFromLiveApp({booked:false}));for(let w=1;w<=150;w++)for(const d of ['mon','wed','fri'])for(const x of ['squat','bench','tbdl','pullup','row','press'])file.log['mSw'+(w+20)+'-'+d+'-'+x]={sets:Array.from({length:4},()=>({w:'100',r:'5',ok:true,loggedAt:1757000000000}))};
  for(let i=0;i<20;i++)file.photos['2026-'+String(1+i%12).padStart(2,'0')+'-'+String(1+i).padStart(2,'0')]={front:'data:image/jpeg;base64,'+'A'.repeat(400000)};
  const text=JSON.stringify(file),p=phone();let page=await p.open();await load(page,text);await page.getByText('Backup loaded').waitFor();await p.close();facts.fileMB=+(text.length/1e6).toFixed(1);
  const t=Date.now();page=await p.open();facts.openMs=Date.now()-t;const u=Date.now();await tab(page,'Progress');await page.waitForTimeout(50);await tab(page,'Today');facts.tabsMs=Date.now()-u;assert.ok(facts.openMs<6000,'took '+facts.openMs+' ms to open');
 });
}
if(previous)await journey('updating from TestFlight build 4 keeps what was logged in it',async({phone,facts})=>{
 const old=phone({app:previous,disk:oldRecord({booked:false}),name:'build-4'});await old.open();await old.page.waitForTimeout(400);await tab(old.page,'Progress');await old.page.waitForTimeout(200);await old.close();
 const p=phone({disk:old.disk});const was=structuredClone(old.disk);let page=await p.open();await pastAge(page,35);await page.locator('nav').waitFor();await page.waitForTimeout(400);
 for(const k of ['o8s-log','o8s-done','o8s-maxes','o8s-maxhist','o8s-morning','o8s-notes','o8s-photos','o8s-body'])assert.equal(p.disk[k],was[k],k+' changed on update');
 facts.title=await page.getByTestId('app-title').innerText();assert.doesNotMatch(facts.title,/My plan/);assert.equal(await page.getByTestId('welcome').count(),0);await more(page,'Flexible training');await region(page,'Flexible training setup').waitFor();
});
if(testApp)await journey('the separate test app states the age-appropriate pilot status and the personal app never does',async({phone,facts})=>{
 const mark='TEST APP · invited adults only',p=phone({app:testApp,name:'test-app'});let page=await p.open();
 const gate=page.getByTestId('age-gate');await gate.getByTestId('test-app').waitFor();assert.equal(await gate.getByTestId('test-app').innerText(),'TEST APP');assert.equal(await page.locator('nav').count(),0);
 await gate.getByLabel('Your age').fill('101');assert.equal(await gate.getByRole('button',{name:'CONTINUE'}).isDisabled(),true);
 await gate.getByLabel('Your age').fill(String(novice.age));assert.equal(await gate.getByTestId('test-app').innerText(),'TEST APP','typing an age is not confirming it');
 await pastAge(page,novice.age);const w=page.getByTestId('welcome');await w.getByText(mark,{exact:true}).waitFor();
 const testInfo=w.getByText('Test app information',{exact:true});if(await testInfo.count())await testInfo.click();
 await w.getByText(/enter your real age, health and readiness answers/).waitFor();assert.match(await w.innerText(),/kept on this phone/);assert.match(await w.innerText(),/Never reset your separate personal app/);assert.match(await w.innerText(),/New testers do not need to reset/);
 await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 for(const t of ['Today','Train','Progress','Food','More']){await tab(page,t);assert.equal(await page.locator('header').getByText(mark,{exact:true}).count(),1,t);}await p.shot('marked');
 await more(page,'Settings');await page.getByRole('button',{name:/^App version/}).first().click();facts.version=await page.getByTestId('app-version').innerText();assert.match(facts.version,/^TEST APP/);checkSourceVersion(facts.version);
 page=await p.reopen();await page.locator('header').getByText(mark,{exact:true}).waitFor();assert.equal(await page.getByTestId('age-gate').count(),0);facts.adultReopened=true;
 const own=phone({name:'personal'});page=await own.open();await page.getByTestId('age-gate').waitFor();assert.equal(await page.getByTestId('test-app').count(),0);await firstOpening(page,novice);await planSetup(page,novice,{guided:true});assert.equal(await page.getByTestId('test-app').count(),0);assert.equal(await page.getByText(/Invited adults: enter your real age/).count(),0);facts.personalUnmarked=true;
});
if(testApp)await journey('beta adult pilot still blocks a positive health screen and a pain hold before and after reopening',async({phone,facts})=>{
 const a=phone({app:testApp,name:'beta-health-hold'});let page=await a.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true,healthHold:true});assert.equal(ledger(a)?.plans?.length||0,0);facts.healthHeld=true;
 const p=phone({app:testApp,name:'beta-pain-hold'});page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);await train(p,{kg:6,stopAfter:1,prescribedReserve:true});const before=structuredClone(Object.values(ledger(p).sessions)[0]);
 const d=region(page,'Your flexible training day');await d.getByRole('button',{name:'REVIEW MY CHECKS'}).click();const q=d.getByRole('group',{name:'Readiness before training'});await q.getByRole('button',{name:/Any new, sharp or worsening.* Yes$/}).click();await q.getByRole('button',{name:'SAVE READINESS CHECK'}).click();
 await d.getByText(/New, sharp or worsening pain reported/).first().waitFor();await tab(page,'Today');assert.equal(await d.getByRole('button',{name:'CARRY ON',exact:true}).count(),0);
 page=await p.reopen();await page.locator('header').getByText('TEST APP · invited adults only',{exact:true}).waitFor();await tab(page,'Train');const workout=region(page,'Adaptive workout');const resume=workout.getByRole('button',{name:'RESUME WORKOUT',exact:true});if(await resume.count())assert.equal(await resume.isEnabled(),false);
 for(const b of await workout.getByRole('button',{name:/^(LOG SET|UPDATE LOGGED SET|START REST|OPEN NEXT EXERCISE|I HAVE TIME FOR ALL OF IT)$/}).all())assert.equal(await b.isEnabled(),false);
 assert.deepEqual(ledger(p).sessions[before.id],before);facts.painHeld=true;
});
if(testApp)await journey('beta under-18 remains made-up records only after reopening and when asked again',async({phone,facts})=>{
 for(const age of [15,16,17]){
 const p=phone({app:testApp,name:'beta-youth-'+age});let page=await p.open();await page.getByTestId('age-gate').getByText('TEST APP',{exact:true}).waitFor();await pastAge(page,age);
 let shell=page.getByTestId('youth-shell');await shell.getByText('TEST APP · made-up records only',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);assert.equal(await page.getByText('TEST APP · invited adults only',{exact:true}).count(),0);
 page=await p.reopen();shell=page.getByTestId('youth-shell');await shell.getByText('TEST APP · made-up records only',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);
 if(age===16){await shell.getByText('Backup and age',{exact:true}).click();await shell.getByRole('button',{name:'THAT ISN’T MY AGE'}).click();await shell.getByRole('button',{name:'ASK ME AGAIN'}).click();await page.getByTestId('age-gate').getByText('TEST APP',{exact:true}).waitFor();await pastAge(page,16);await page.getByTestId('youth-shell').getByText('TEST APP · made-up records only',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);}
 }
 facts.ages=[15,16,17];facts.reopened=true;facts.correctedAgeNeutral=true;
});
await journey('everything made in the new app comes back from its own backup',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);await train(p,{kg:22});
 await page.evaluate(()=>{window.__sent=null;Navigator.prototype.canShare=()=>true;Navigator.prototype.share=async d=>{window.__sent=await d.files[0].text();};});
 await more(page,'Settings');await page.getByRole('button',{name:/^Backup/}).first().click();await page.getByRole('button',{name:'EXPORT TO FILE'}).click();await page.waitForFunction(()=>window.__sent);const text=await page.evaluate(()=>window.__sent);
 const q=phone({name:'second-phone'});let two=await q.open();await load(two,text);await two.getByText('Backup loaded').waitFor();two=await q.reopen();assert.deepEqual(ledger(q),ledger(p));await region(two,'Your flexible training day').waitFor();facts.setsCarried=Object.keys(Object.values(ledger(q).sessions)[0].sets).length;
 // no share sheet: the app must not claim a file was saved
 await page.evaluate(()=>{Navigator.prototype.canShare=()=>false;});await page.getByRole('button',{name:'EXPORT TO FILE'}).click();await page.getByText(/Couldn't make the file/).first().waitFor();
});
// ---- limited kit, no connection, heart rate, and the fixed programme with history ----
const bodyweight={age:19,sport:'General strength and fitness',level:'New to this training',days:['Tuesday','Thursday','Saturday'],minutes:30,priority:'balanced',kit:'BODYWEIGHT ONLY'};
async function finishAll(p){
 const page=p.page,w=region(page,'Adaptive workout'),s=Object.values(ledger(p).sessions).find(x=>x.status==='started');
 for(const b of s.dose.blocks.filter(b=>!b.sets)){const art=cardOf(page,w,b);await openCard(art);await art.getByRole('button',{name:/^DONE · /}).first().click();await art.getByRole('img',{name:'Done'}).waitFor();}
 await w.getByRole('button',{name:'FINISH WORKOUT'}).click();await w.getByText('Workout finished').first().waitFor();return w;
}

// An actual first week through all three pre-booked visits. The time is the
// engine's estimate including preparation, rest and buffers, not timed human exercise.
for(const [label,athlete,width] of [['dumbbells and bench',novice,390],['bodyweight only',bodyweight,375]])await journey('novice first three sessions: '+label+' with durable progress',async({phone,facts})=>{
 const p=phone({width});let page=await p.open();await firstOpening(page,athlete);await planSetup(page,athlete,{guided:true});
 const plan=ledger(p).plans[0],sessions=plan.weeks[0].sessions;assert.equal(sessions.length,3);const finished=[];
 facts.visitEstimates=[];facts.feedback=[];facts.viewport=width;await p.shot('plan-confirmed');
 for(const [i,planned] of sessions.entries()){
  page=await p.reopen(planned.date+'T09:00:00');const day=region(page,'Your flexible training day');await day.waitFor();
  const duration=planned.warmUpMinutes+planned.coolDownMinutes+planned.setupBufferMinutes+planned.blocks.reduce((n,b)=>n+b.minutes,0);
  assert.equal(duration,planned.plannedMinutes);assert.ok(duration<=athlete.minutes,'planned visit exceeds the athlete-selected booking');
  assert.match(await day.innerText(),new RegExp(duration+' min'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'Today overflows the mobile viewport');
  facts.visitEstimates.push({date:planned.date,available:athlete.minutes,plannedMinutes:duration,warm:planned.warmUpMinutes,cool:planned.coolDownMinutes,buffer:planned.setupBufferMinutes,exerciseMinutes:planned.blocks.reduce((n,b)=>n+b.minutes,0),exercises:planned.blocks.map(exerciseTitle)});
  await checks(page);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'Train overflows the mobile viewport');const done=await train(p,{kg:label==='bodyweight only'?0:6,prescribedReserve:true});
  assert.equal(done.logged,done.total);
  const w=await finishAll(p);const saved=structuredClone(ledger(p).sessions[planned.id]);assert.equal(saved.status,'completed');
  assert.equal(Object.values(saved.sets).filter(s=>s.completed).length,done.total);
  for(const b of saved.dose.blocks){
   if(b.sets){for(let j=0;j<b.sets;j++){const row=saved.sets[b.id+':'+j];assert.equal(row.completed,true);
    if(b.reps)assert.ok(row.reps>=b.reps[0]);if(b.effort?.method==='rir')assert.ok(row.rir>=b.effort.min);
    if(b.holdSeconds)assert.ok(row.seconds>=b.holdSeconds);if(b.distanceM)assert.ok(row.distanceM>=b.distanceM);
   }}else {assert.equal(saved.blocks[b.id].completed,true);assert.ok(saved.blocks[b.id].seconds>=b.minutes*60);}
  }
  if(label==='bodyweight only')assert.doesNotMatch((await w.innerText()),/dumbbell|barbell|\bbench\b|cable|machine|kettlebell/i);
  const wins=w.getByTestId('session-wins');await wins.waitFor();const text=await wins.innerText();
  const kind=await w.getByTestId('workout-finish-result').getAttribute('data-win-kind');if(kind==='week')assert.match(text,/All 3 gym days done this week/);else if(kind==='count')assert.match(text,new RegExp('Gym day '+(i+1)+' of 3 this week'));else assert.match(text,new RegExp('Trained on '+(i+1)+' of 3 planned gym days this week'));
  if(done.total>0)assert.match(text,new RegExp(done.total+' sets? logged'));
  const kg=Math.round(Object.values(saved.sets).reduce((n,r)=>n+(r.weight||0)*(r.reps||0),0));
  if(kg)assert.ok(text.includes('Total lifted: '+kg.toLocaleString('en-GB')+' kg.'));else assert.doesNotMatch(text,/Total lifted/);
  if(i===0)assert.match(text,/First time logged:/);
  assert.doesNotMatch(text,/Up from last time:/,'same weight and prescribed reps cannot imply progress');
  facts.feedback.push({date:planned.date,sets:done.total,text});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'completed session feedback overflows the mobile viewport');await p.shot('session-'+(i+1)+'-feedback');
  finished.push(saved);
  page=await p.reopen();for(const old of finished)assert.deepEqual(ledger(p).sessions[old.id],old,'finished record changed on reopening');
  await tab(page,'Progress');const progress=region(page,'Flexible training progress');await progress.getByText(new RegExp('^'+(i+1)+' finished')).waitFor();assert.match(await progress.innerText(),new RegExp('Gym days trained so far: '+(i+1)));
  await p.shot('session-'+(i+1)+'-progress');
 }
 facts.durationMeaning='planned minutes, not real elapsed training or proof of physiological improvement';
});

// A congested fighting week with an actual hard combat day and a workout on
// that day. The visible line must refer to the recorded combat decision;
// no claim about the athlete being fully rested or physiological outcomes.
await journey('combat restriction is visible on Today and Train without opening notes',async({phone,facts})=>{
 const a={...trained,days:['Monday','Wednesday','Saturday'],combat:[['Monday','hard',90],['Wednesday','hard',90],['Friday','hard',90]]};
 const p=phone({width:375});let page=await p.open();await firstOpening(page,a);await planSetup(page,a,{guided:true});
 const plan=ledger(p).plans[0],s=plan.weeks[0].sessions.find(x=>x.day==='mon');
 assert.equal(plan.profile.combat.mon,'hard');assert.ok(s);assert.equal(s.stress,'easy');assert.ok(!s.blocks.some(b=>['strength','accessory','interval'].includes(b.kind)||b.kind==='power'&&!b.techniqueOnly));
 const read=async()=>{const reason=region(page,'Your flexible training day').getByTestId('day-why');await reason.waitFor();assert.match(await reason.innerText(),/hard combat training today|hard sport today|hard combat today/i);return (await reason.innerText()).trim();};
 facts.planReason={adjustment:s.adjustment,warnings:s.warnings,planWarnings:plan.warnings.filter(w=>/No jumps or throws|combat schedule/.test(w))};
 facts.today=await read();await p.shot('today-reason');await tab(page,'Train');facts.train=await read();assert.equal(facts.train,facts.today);await p.shot('train-reason');
});
await journey('pain held partial workout is review-only, with no writable resume after reopening',async({phone,facts})=>{
 const p=phone({width:375});let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 await checks(page);await train(p,{kg:6,stopAfter:1,prescribedReserve:true});const before=structuredClone(Object.values(ledger(p).sessions)[0]);assert.equal(before.status,'started');assert.equal(Object.keys(before.sets).length,1);
 const d=region(page,'Your flexible training day');await d.getByRole('button',{name:'REVIEW MY CHECKS'}).click();const q=d.getByRole('group',{name:'Readiness before training'});
 await q.getByRole('button',{name:/Any new, sharp or worsening.* Yes$/}).click();await q.getByRole('button',{name:'SAVE READINESS CHECK'}).click();
 await d.getByText(/New, sharp or worsening pain reported/).first().waitFor();assert.deepEqual(ledger(p).sessions[before.id],before);
 await tab(page,'Today');assert.equal(await d.getByRole('button',{name:'CARRY ON',exact:true}).count(),0,'held workout promises continuation on Today');
 assert.match(await d.innerText(),/pain|not cleared|review/i);await p.shot('hold-today');
 page=await p.reopen();await tab(page,'Train');const workout=region(page,'Adaptive workout');const resume=workout.getByRole('button',{name:'RESUME WORKOUT',exact:true});
 if(await resume.count())assert.equal(await resume.isEnabled(),false,'held workout can resume');
 const log=workout.getByRole('button',{name:/^(LOG SET|UPDATE LOGGED SET|START REST|OPEN NEXT EXERCISE|I HAVE TIME FOR ALL OF IT)$/});for(const button of await log.all())assert.equal(await button.isEnabled(),false,'held workout offers writable action '+await button.innerText());
 for(const card of await workout.locator('article[data-exercise]').all()){
  const see=card.getByRole('button',{name:'SEE DETAILS',exact:true});if(await see.count())await see.click();
  assert.equal(await card.getByTestId('inline-studio').count(),0,'held workout auto-plays a film');
  const noVideo=card.getByTestId('adaptive-no-video');if(await noVideo.count())assert.doesNotMatch(await noVideo.innerText(),/Follow the coaching instructions/i);
  assert.equal(await card.getByLabel('Before work sets').count(),0,'held workout invites a warm-up lift');
 }
 assert.deepEqual(ledger(p).sessions[before.id],before);assert.match(await workout.innerText(),/pain|not cleared|do not train/i);await p.shot('hold-train');
 Object.assign(facts,{held:true,loggedBeforeHold:Object.keys(before.sets).length,recordUnchanged:true});
});


for(const [width,height,textSize] of [[320,568,'xl'],[375,667,'xl'],[390,844,'n']])await journey('native live workout animates only its selected approved film and labels missing film: '+width+' '+textSize,async({phone,facts})=>{
 const p=phone({width,height});let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await p.close();const st=p.record('o8s-settings');st.textSize=textSize;p.disk['o8s-settings']=JSON.stringify(st);page=await p.open();await checks(page);
 const day=await toWorkout(page);await day.getByRole('button',{name:'START WORKOUT'}).click();const w=region(page,'Adaptive workout');
 const missing=w.locator('article[data-exercise="goblet"]'),mapped=w.locator('article[data-exercise="chest-row"]');
 await missing.waitFor();await openCard(missing);assert.match(await missing.getByTestId('adaptive-no-video').innerText(),/No video for this exercise yet/);assert.equal(await missing.getByRole('button',{name:'SHOW ME'}).count(),0);
 assert.equal(await w.getByTestId('inline-studio').count(),0);await openCard(mapped);const v=mapped.getByTestId('inline-studio');await v.waitFor();
 const state=await v.evaluate(e=>({src:e.getAttribute('src'),muted:e.muted}));assert.match(state.src,/uniform\/cs_row-u1\/quarter\.mp4$/);assert.equal(state.muted,true);assert.equal(await w.getByTestId('inline-studio').count(),1);
 const layout=await mapped.evaluate(card=>{const head=card.querySelector('.o8-adaptive-exercise-head'),film=head.querySelector('.o8-adaptive-active-film'),title=head.querySelector('h4'),fr=film.getBoundingClientRect(),tr=title.getBoundingClientRect();return {narrow:document.querySelector('.o8-root')?.dataset.narrow==='1',visible:fr.width>0&&fr.height>0,stacked:fr.top>=tr.bottom-1,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};});
 assert.equal(layout.visible,true,'selected film must stay visible, including large text');assert.ok(layout.overflow<=1,'selected film causes horizontal overflow');if(layout.narrow)assert.equal(layout.stacked,true,'narrow header must give title and controls their own row');
 facts.layout=layout;facts.viewport={width,height,textSize};
 assert.equal(await mapped.getByTestId('adaptive-no-video').count(),0);await p.shot('selected-approved');await mapped.getByRole('button',{name:'HIDE DETAILS'}).click();assert.equal(await w.getByTestId('inline-studio').count(),0);
 facts.activeFilm=state;facts.missingExercise='Goblet squat: instruction-only fallback as no approved clip';facts.scope='DOM-selected clip ownership only; actual iPhone playback still not proven';
});
await journey('fresh native 375px welcome permits largest text and readable optional privacy before profile',async({phone,facts})=>{
 const p=phone({width:375,height:667});let page=await p.open();await pastAge(page,30);const shell=page.getByTestId('welcome');await shell.waitFor();assert.deepEqual(await shell.evaluate(el=>({opacity:getComputedStyle(el).opacity,animation:getComputedStyle(el).animationName})),{opacity:'1',animation:'none'},'native Welcome exposes the fixed programme behind it while fading');
 const confirm=()=>page.getByTestId('welcome'),info=()=>confirm().getByTestId('welcome-information');
 await info().getByLabel('Welcome text size').selectOption('xl');await page.waitForTimeout(250);
 const noOverflow=async label=>{const bad=await confirm().evaluate(e=>{const sc=e.querySelector('[data-testid=welcome-scroll]');return sc.scrollWidth>sc.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1;});assert.equal(bad,false,label+' overflows 375px at largest text');};
 await noOverflow('welcome');assert.equal(p.record('o8s-settings').textSize,'xl');await p.shot('largest-welcome');
 const before=JSON.stringify(p.disk);
 const privacy=info().getByRole('button',{name:'Privacy',exact:true});await privacy.click();
 const panel=info().getByRole('region',{name:'Privacy information'});await panel.waitFor();assert.match(await panel.innerText(),/Apple Watch workout to Apple Fitness/);await noOverflow('privacy');await p.shot('privacy',true);
 const terms=info().getByRole('button',{name:'Terms & Conditions',exact:true});await terms.click();await info().getByTestId('terms-page').waitFor();assert.equal(await panel.count(),0);assert.match(await info().getByTestId('terms-page').innerText(),/test version/);await noOverflow('terms');await p.shot('terms',true);
 await terms.click();assert.equal(JSON.stringify(p.disk),before,'reading privacy and terms changed local records');
 page=await p.reopen();assert.equal(await info().getByLabel('Welcome text size').inputValue(),'xl');const proceed=confirm().getByRole('button',{name:'GET STARTED'}).or(confirm().getByTestId('athlete-profile-editor').getByRole('button',{name:'CONTINUE',exact:true})).first();assert.equal(await proceed.isEnabled(),true);
 await firstOpening(page,novice);await planSetup(page,novice,{guided:true});assert.equal(p.record('o8s-settings').textSize,'xl');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await p.shot('first-plan-largest');Object.assign(facts,{viewport:'375 x 667',textSize:'largest',disclosures:'optional and read-only',persisted:true});
});
await journey('no equipment: a bodyweight plan from first opening to a finished workout, every exercise one the athlete can do',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,bodyweight);await planSetup(page,bodyweight,{guided:true});
 const l=ledger(p),first=l.plans[0].weeks[0].sessions[0];
 page=await p.reopen(first.date+'T09:00:00');await checks(page);const done=await train(p,{kg:0});
 const s=Object.values(ledger(p).sessions)[0];facts.exercises=s.dose.blocks.map(b=>exerciseTitle(b));assert.ok(s.dose.blocks.length>=3,'too little to train');
 // nothing in the workout asks for a weight, a bench, a bar or a machine
 const words=await region(page,'Adaptive workout').innerText();assert.doesNotMatch(words,/dumbbell|barbell|\bbench\b|cable|machine|kettlebell/i);
 await finishAll(p);assert.equal(Object.values(ledger(p).sessions)[0].status,'completed');facts.sets=done.total;await p.shot('bodyweight-finished');
});
await journey('no connection: a whole workout is logged, finished and still there when the app is opened again',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 await p.context.setOffline(true);assert.equal(await page.evaluate(()=>navigator.onLine),false);
 await checks(page);const done=await train(p,{kg:20});await finishAll(p);const saved=structuredClone(Object.values(ledger(p).sessions)[0]);assert.equal(saved.status,'completed');
 for(const t of ['Progress','Food','More','Today'])await tab(page,t);await more(page,'Information & Help');await page.getByTestId('help-hrv').click();await page.getByTestId('help-sheet').waitFor();await page.getByRole('button',{name:'Close help'}).click();
 await p.context.setOffline(false);page=await p.reopen();assert.deepEqual(Object.values(ledger(p).sessions)[0],saved);facts.sets=done.total;facts.offline='trained, finished, Help read, nothing lost';
});
const PREF='o8-native-sensor-source-v1',DIARY='o8-sensor-diagnostics-v1';
await journey('heart rate: "recording" is only ever said of this workout, a left-over capture is named, and folding a panel or leaving the tab stops nothing',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 p.disk[PREF]=JSON.stringify({morning:'none',workout:'chest-strap',autoWorkout:true});page=await p.reopen();
 await checks(page);const d=await toWorkout(page);await d.getByRole('button',{name:/^(START|RESUME) WORKOUT$/}).click();
 const w=region(page,'Adaptive workout'),line=w.getByTestId('workout-monitor');await line.waitFor();
 // no strap signal: said plainly, with the way to fix it, and never as recording
 assert.match(await line.innerText(),/No signal from your strap yet/);assert.equal(await line.getAttribute('data-recording'),null);
 // a capture left over from some other workout is not this workout recording
 p.strapCapture={sessionId:'left-over',workoutId:'some-other-workout',active:true};await w.getByText(/^Not recording this workout/).waitFor({timeout:12000});
 assert.doesNotMatch(await line.innerText(),/bpm|recording from/);assert.equal(await line.getAttribute('data-recording'),null);
 // folding and unfolding the sensor panel, and going to another tab and back, never ends or clears a capture
 const from=p.calls.length,fold=w.locator('details').filter({hasText:'Heart rate and bar speed'}).first();
 await fold.locator('summary').first().click();await page.waitForTimeout(300);await fold.locator('summary').first().click();
 await tab(page,'Progress');await page.waitForTimeout(300);await tab(page,'Train');
 // back on Train the workout is still open: nothing to press again, and the status line is back by itself
 assert.equal(await d.getByRole('button',{name:'RESUME WORKOUT'}).count(),0,'looking at another tab closed the workout');await line.waitFor();await page.waitForTimeout(4600);
 const since=p.calls.slice(from);facts.calls=[...new Set(since)];
 assert.deepEqual(since.filter(x=>/endWorkoutCapture|stopSession|clearCapture/.test(x)),[],'folding a panel or changing tab touched the capture');
 assert.ok(since.includes('FighterHeartRate.status'),'the status line stopped looking');assert.deepEqual(p.strapCapture,{sessionId:'left-over',workoutId:'some-other-workout',active:true});
 // the Watch chosen instead: the strap's capture never speaks for it
 p.strapCapture=null;p.disk[PREF]=JSON.stringify({morning:'none',workout:'apple-watch',autoWorkout:true});page=await p.reopen();
 const d2=await toWorkout(page);await d2.getByRole('button',{name:'RESUME WORKOUT'}).click();const w2=region(page,'Adaptive workout'),line2=w2.getByTestId('workout-monitor');await line2.waitFor();
 assert.match(await line2.innerText(),/Open the app on your Watch to record heart rate/);assert.equal(await line2.getAttribute('data-recording'),null);
 const id=Object.values(ledger(p).sessions)[0].id;
 p.watchCapture={sessionId:'bar',workoutId:id,mode:'wrist-motion',active:true};await w2.getByText('Not recording heart rate. Your Watch is measuring bar speed.').waitFor({timeout:12000});
 p.watchCapture={sessionId:'hr',workoutId:id,mode:'heart-rate',active:true};await w2.getByText(/No recent heart rate received|Waiting for your first Watch reading/).waitFor({timeout:12000});assert.equal(await line2.getAttribute('data-recording'),null);
 p.watchCapture={...p.watchCapture,lastBpm:132,lastMeasuredAt:await page.evaluate(()=>Date.now())};await w2.getByText('Heart rate 132 bpm · recording from your Watch').waitFor({timeout:12000});assert.equal(await line2.getAttribute('data-recording'),'1');await p.shot('watch-recording');
 p.watchCapture={...p.watchCapture,lastMeasuredAt:(await page.evaluate(()=>Date.now()))-16000};await w2.getByText(/No recent heart rate received/).waitFor({timeout:12000});assert.equal(await line2.getAttribute('data-recording'),null);
 p.watchCapture=null;p.problems.length=0;
});
// An invented recording, made the way the app's own save makes one. No real person's heart rate.
function inventedRecording(workoutId,startMs,minutes,generation){
 const trace=[];for(let t=0,seg=0;t<=minutes*60000;t+=2000){const m=t/60000;if(m>18&&m<20.5){seg=1;continue;}trace.push({offsetMs:t,bpm:Math.round(104+34*Math.sin(m/3.1)**2+(m>30?18:0)+6*Math.sin(m*1.7)),segment:seg});}
 return normalizeWorkoutReading({sessionId:'invented-'+workoutId,workoutId,profileGeneration:generation,sourceKind:'chest-strap',startedAt:startMs,elapsedMs:minutes*60000,active:false,reason:'ended-by-athlete',invalidCount:0,interruptions:0,observedCount:trace.length,trace,workoutStartMs:startMs,workoutEndMs:startMs+minutes*60000});
}
await journey('a recorded workout shows its average and highest heart rate and a chart, with nothing to type',async({phone,facts})=>{
 const p=phone();let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);await train(p,{kg:20});await finishAll(p);
 const id=Object.values(ledger(p).sessions)[0].id,G='invented-profile-1',rec=inventedRecording(id,Date.parse('2026-12-28T09:02:00Z'),40,G);
 p.disk[DIARY]=JSON.stringify({version:1,generation:G,records:[rec]});p.disk[PREF]=JSON.stringify({morning:'none',workout:'chest-strap',autoWorkout:true,generation:G});
 page=await p.reopen();await tab(page,'Train');const hr=region(page,'Workout heart rate');await hr.waitFor();
 const words=(await hr.innerText()).replace(/\s+/g,' ');facts.shown=words.slice(0,220);
 assert.match(words,new RegExp('Average '+Math.round(rec.meanSampledBpm)+' ?bpm'));assert.match(words,new RegExp('Highest '+rec.observedPeakBpm+' ?bpm'));
 // the gap in the signal is said, and drawn as a break, never filled in
 assert.match(words,/Recorded 9\d% of the workout\./);assert.ok(await hr.getByTestId('hr-chart').locator('polyline').count()>=2,'the gap in the signal was drawn over');
 assert.match(words,/not your maximum/);assert.doesNotMatch(words,/sampled|coverage|verified|physiological/i);
 // measured, so nothing asks for it to be typed
 const day=region(page,'Your flexible training day');assert.equal(await day.getByRole('textbox',{name:/heart rate|bpm/i}).count()+await day.getByRole('spinbutton',{name:/heart rate|bpm/i}).count(),0);await hr.scrollIntoViewIfNeeded();await p.shot('heart-rate-summary');
 assert.equal(p.disk[DIARY],JSON.stringify({version:1,generation:G,records:[rec]}),'showing a recording changed it');
});
// The under-18 questions, answered by an athlete with no club, no kit and two twenty-minute windows.
async function youthAnswers(page){
 const b=n=>page.getByRole('button',{name:n,exact:true}),pick=(g,o)=>page.getByRole('group',{name:g,exact:true}).getByRole('button',{name:o,exact:true}).click();
 await pick('Sport','No club or sport right now');await b('NEXT').click();
 await pick('Keep my own runs','No');await b('NEXT').click();
 await pick('Focus','A bit of everything');await pick('Extra training days','Tuesday');await pick('Extra training days','Saturday');await pick('Usual extra duration','20 min');await b('NEXT').click();
 await page.getByRole('group',{name:'Space',exact:true}).getByRole('button').first().click();await pick('Safe place to run','Yes');await b('No equipment').click();await b('NEXT').click();
 await pick('Running','I do this well');for(const g of await page.getByRole('group').all()){const o=g.getByRole('button',{name:'Teach me',exact:true});if(await o.count())await o.click();}
 await b('NEXT').click();
 for(const g of await page.getByRole('group').all()){const no=g.getByRole('button',{name:'No',exact:true});if(await no.count())await no.click();}await b('SEE MY PLAN').click();
}
await journey('16: age first, a plan of their own from the first opening, and no way to the adult pages',async({phone,facts})=>{
 const p=phone();let page=await p.open();await pastAge(page,16);await page.getByTestId('youth-shell').waitFor();assert.equal(await page.locator('nav').count(),0);assert.equal(await page.getByText(/physique|calorie|photo/i).count(),0);await p.shot('youth-first');
 const b=n=>page.getByRole('button',{name:n,exact:true}),pick=(g,o)=>page.getByRole('group',{name:g,exact:true}).getByRole('button',{name:o,exact:true}).click();
 await youthAnswers(page);
 assert.equal(await b('USE THIS PLAN').isDisabled(),true);await page.getByText(/specialist hasn’t checked/).waitFor();await p.shot('youth-plan');await page.getByLabel(/has read this plan/).check();await b('USE THIS PLAN').click();await b('CHANGE MY ANSWERS').waitFor();
 const plan=p.record('o8s-youth-pathway').plan;facts.sessions=plan.weeks.flatMap(w=>w.sessions).length;assert.ok(facts.sessions>=12);assert.ok(plan.weeks.flatMap(w=>w.sessions).every(s=>s.minutes<=20));
 page=await p.reopen();await b2(page,'CHANGE MY ANSWERS');assert.equal(await page.locator('nav').count(),0);
 await page.getByRole('button',{name:'I’VE HAD A KNOCK TO THE HEAD'}).click();await page.getByRole('button',{name:'YES, SAVE THE KNOCK'}).click();await page.getByTestId('head-hold').waitFor();page=await p.reopen();await page.getByTestId('head-hold').waitFor();await p.shot('youth-hold');
});
await journey('17: feeling ill closes the day and the practice and stays closed; a good day is done once and kept; no adult page opens',async({phone,facts})=>{
 for(const [how,ill] of [['ill',true],['well',false]]){
  const p=phone({name:'youth-'+how});let page=await p.open();await pastAge(page,17);await page.getByTestId('youth-shell').waitFor();const b=n=>page.getByRole('button',{name:n,exact:true});
  await youthAnswers(page);await page.getByLabel(/has read this plan/).check();await b('USE THIS PLAN').click();await b('CHANGE MY ANSWERS').waitFor();
  const plan=p.record('o8s-youth-pathway').plan,first=plan.weeks[0].sessions[0];facts.firstSession=first.date;
  page=await p.reopen(first.date+'T16:30:00');await page.getByText('Before you start').first().waitFor();assert.equal(await page.getByRole('button',{name:'FINISH'}).count(),0,'the session showed before the questions were answered');
  const groups=await page.getByRole('group').all();
  if(ill){
   for(const g of groups){const l=await g.getAttribute('aria-label')||'';if(/feel ill/.test(l))await g.getByRole('button',{name:'Yes',exact:true}).click();}
   await page.getByText('No practice today').first().waitFor();assert.equal(await page.getByRole('button',{name:'FINISH'}).count(),0);assert.equal(p.record('o8s-youth-pathway').dayCheck.stop,'ill');await p.shot('youth-ill');
   page=await p.reopen();await page.getByText('No practice today').first().waitFor();assert.equal(await page.getByRole('button',{name:'FINISH'}).count(),0,'closing the app reopened a day stopped for illness');facts.ill='closed, and still closed after reopening';
  }else{
   for(const g of groups){const no=g.getByRole('button',{name:'No',exact:true});if(await no.count())await no.click();}
   await page.getByText('Good to go.').first().waitFor();await p.shot('youth-session');const words=await page.locator('.o8-root').innerText();facts.session=words.replace(/\s+/g,' ').slice(0,600);assert.doesNotMatch(words,/calorie|physique|weigh yourself|your weight|\d ?kg\b/i);
   await page.getByLabel(/I completed the whole session as written/).check();await page.getByRole('group',{name:'Effort',exact:true}).getByRole('button',{name:'5',exact:true}).click();await page.getByRole('group',{name:'Pain',exact:true}).getByRole('button',{name:'No',exact:true}).click();await b('FINISH').click();await page.getByText('Done for today').first().waitFor();
   const log=Object.values(p.record('o8s-youth-pathway').log);assert.equal(log.length,1);assert.equal(log[0].done,true);assert.equal(log[0].reported,'all');assert.equal(log[0].minutes,null);assert.equal(log[0].did.length,log[0].planned.length);page=await p.reopen();await page.getByText('Done for today').first().waitFor();assert.deepEqual(Object.values(p.record('o8s-youth-pathway').log),log);facts.well='one session, kept';
  }
  assert.equal(await page.locator('nav').count(),0,'an under-18 reached the adult pages');
 }
});
// Synthetic saved plans exercise the real weekly editor/Today path after age routing, never personal data.
const youthDays=(o={})=>Object.fromEntries(YOUTH_DAYS.map(d=>[d,o[d]?{effort:o[d][0],minutes:o[d][1]}:{effort:'none',minutes:0}]));
const youthMins=(o={})=>Object.fromEntries(YOUTH_DAYS.map(d=>[d,o[d]||0]));
function youthWeekFixture(age,club){
 const a={age,sport:club?'combat':'none',coach:club?'yes':'no',schedule:club?'moves':'fixed',coachAgrees:club,parentKnows:true,health:Object.fromEntries(YOUTH_HEALTH.map(q=>[q.id,'no'])),headKnock:'none',check:null,ownRuns:youthMins(club?{}:{wed:40}),ownRunEffort:club?{}:{wed:'hard'},combat:youthDays(club?{tue:['hard',90],thu:['moderate',60]}:{}),fight:club?{rounds:3,roundSeconds:180,restSeconds:60,date:null}:{rounds:null,roundSeconds:null,restSeconds:null,date:null},run:{known:true,km:5,minutes:30,felt:'easy',perWeek:3,weekKm:14,longestKm:6,weeks:10},extra:youthMins({mon:45,wed:45,fri:30,sun:60}),split:false,supervised:[],space:'room',route:true,kit:[],kitConfirmed:true,moves:Object.fromEntries(youthMoves([]).map(m=>[m,'yes'])),pushups:12,pullups:0,focus:'all'};
 const r=makeYouthPlan(a,'2027-01-04','2026-12-30',emptyYouth());assert.ok(r.plan);return savedYouth(emptyYouth(),a,r.plan,'2026-12-30');
}
async function openYouthWeekFixture(p,age,record){
 let page=await p.open();await pastAge(page,age);await page.getByTestId('youth-shell').waitFor();await p.close();p.disk['o8s-youth-pathway']=JSON.stringify(record);page=await p.open();await page.getByTestId('youth-shell').waitFor();assert.equal(await page.locator('nav').count(),0);return page;
}
if(testApp)await journey('youth weekly club move shows actual sport and vacated rest, saved after reopening',async({phone,facts})=>{
 const p=phone({app:testApp,now:'2027-01-04T09:00:00',name:'youth-week-club'}),old=youthWeekFixture(16,true);let page=await openYouthWeekFixture(p,16,old);
 const edit=page.getByRole('region',{name:'Your days this week'});await edit.waitFor();const set=async(day,effort,minutes)=>{const group=edit.getByRole('group',{name:day+' fight training',exact:true});await group.getByRole('button',{name:effort,exact:true}).click();if(minutes)await group.locator('..').getByLabel('Minutes',{exact:true}).fill(String(minutes));};
 await set('Monday','Hard',90);await set('Tuesday','None');await set('Thursday','None');await set('Friday','Not sure',90);await edit.getByRole('button',{name:'SET THIS WEEK'}).click();
 await page.getByText('Your fight training is today’s work.',{exact:true}).waitFor();const kept=p.record('o8s-youth-pathway');assert.equal(kept.plan.weeks[0].combat.mon.effort,'hard');assert.deepEqual(kept.plan.weeks.slice(1),old.plan.weeks.slice(1));assert.deepEqual(checkYouthPlan(kept.plan,kept.plan.profile),[]);assert.equal(await page.locator('nav').count(),0);await p.shot('moved-club');
 page=await p.reopen('2027-01-05T09:00:00');await page.getByText('Rest is part of the plan.',{exact:true}).waitFor();assert.equal(await page.getByText('Your fight training is today’s work.',{exact:true}).count(),0);assert.deepEqual(p.record('o8s-youth-pathway').plan.weeks[0].combat,kept.plan.weeks[0].combat);
 await page.getByRole('button',{name:'MY DAYS CHANGED THIS WEEK'}).click();await page.getByRole('group',{name:'Monday fight training',exact:true}).getByRole('button',{name:'Hard',exact:true}).waitFor();assert.equal(await page.getByRole('group',{name:'Monday fight training',exact:true}).getByRole('button',{name:'Hard',exact:true}).getAttribute('aria-pressed'),'true');
 facts.movedClub=true;facts.vacatedRest=true;facts.persisted=true;
});
if(testApp)await journey('youth run-only week moves hard run and preserves past, no hard stacking on changed days',async({phone,facts})=>{
 const p=phone({app:testApp,now:'2027-01-06T09:00:00',name:'youth-week-run'});let old=youthWeekFixture(17,false);const mon=old.plan.weeks[0].sessions[0];old=logYouthSession(old,mon,{done:true,effort:5,pain:false});let page=await openYouthWeekFixture(p,17,old);
 await page.getByText('Your own run is today’s work.',{exact:true}).waitFor();assert.equal(await page.getByText('Rest is part of the plan.',{exact:true}).count(),0);
 await page.getByRole('button',{name:'MY DAYS CHANGED THIS WEEK'}).click();const edit=page.getByRole('region',{name:'Your days this week'});await edit.waitFor();assert.equal(await edit.getByLabel('Wednesday own run minutes').inputValue(),'40');
 await edit.getByLabel('Wednesday own run minutes').fill('');await edit.getByLabel('Saturday own run minutes').fill('40');
 const effort=edit.getByRole('group',{name:'Saturday own run effort'});assert.equal(await effort.getByRole('button',{name:'Not sure',exact:true}).getAttribute('aria-pressed'),'true');await effort.getByRole('button',{name:'Hard: a race, intervals or a hill run',exact:true}).click();
 await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.waitFor({state:'detached'});const kept=p.record('o8s-youth-pathway'),w=kept.plan.weeks[0];
 assert.equal(w.ownRuns.wed,0);assert.equal(w.ownRuns.sat,40);assert.equal(w.ownRunEffort.sat,'hard');assert.deepEqual(kept.log,old.log);assert.deepEqual(w.sessions.find(s=>s.id===mon.id),mon);assert.deepEqual(kept.plan.weeks.slice(1),old.plan.weeks.slice(1));
 assert.equal(w.sessions.some(s=>s.day==='sun'&&s.stress==='hard'),false);const fresh=w.sessions.filter(s=>s.date>='2027-01-06');assert.deepEqual(checkYouthPlan(kept.plan,kept.plan.profile).filter(f=>fresh.some(s=>f.where==='week 1 '+s.day)),[]);
 page=await p.reopen('2027-01-09T09:00:00');await page.getByText('Your own run is today’s work.',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);await p.shot('moved-run');assert.equal(p.record('o8s-youth-pathway').plan.weeks[0].ownRuns.sat,40);
 await page.getByRole('button',{name:'MY DAYS CHANGED THIS WEEK'}).click();await page.getByLabel('Saturday own run minutes').waitFor();assert.equal(await page.getByLabel('Saturday own run minutes').inputValue(),'40');
 facts.runOnly=true;facts.movedHardRun=true;facts.historyPreserved=true;facts.noFutureFaults=true;facts.persisted=true;
});
// ---- the fixed programme with a history behind it ----
const openFixed=async page=>{
 await tab(page,'Train');const later=page.getByRole('button',{name:'NOT NOW'});if(await later.count())await later.click();
 await page.getByTestId('hero-go').click();const none=page.getByRole('button',{name:'None apply - confirm'});await none.or(page.getByTestId('now-card')).first().waitFor();if(await none.count())await none.click();
 for(const n of ['TRAIN AS PLANNED','CONTINUE TO WORKOUT']){const q=page.getByRole('button',{name:n,exact:true});await page.waitForTimeout(250);if(await q.count())await q.first().click();}
 await page.getByTestId('now-card').waitFor();
};
const fixedCard=async(page,name)=>{await page.getByLabel('SESSION LIST').click();await page.getByTestId('session-list').locator('button').filter({hasText:name}).first().click();await page.getByTestId('now-card').waitFor();await page.waitForTimeout(300);return page.getByTestId('now-card');};
await journey('the fixed programme with a history: short steps first, the full guide one tap away, a set logged, the workout ended and summed up, the old record untouched',async({phone,facts})=>{
 const p=phone({disk:oldRecord({booked:false})});let page=await p.open();await pastAge(page);const before=p.record('o8s-log'),maxes=p.disk['o8s-maxes'];
 await openFixed(page);const names=[];await page.getByLabel('SESSION LIST').click();for(const x of (await page.getByTestId('session-list').locator('button').allInnerTexts()).slice(1))names.push(x.replace(/\s+/g,' ').trim());await page.getByLabel('CLOSE').click();facts.session=names;
 const lift=names.find(n=>/Squat|Deadlift|Bench Press/.test(n)&&!/\+/.test(n));assert.ok(lift,'no main lift in today\'s session: '+names.join(', '));
 const card=await fixedCard(page,lift.replace(/ \d+$/,''));const coach=card.getByTestId('workout-coaching');await coach.waitFor();
 // what to do comes first: at most four short steps, then the set rows; the library's own words are one tap away, not on the page
 const steps=await coach.getByTestId('card-steps').first().locator('li').allInnerTexts();facts.steps=steps;assert.ok(steps.length>=1&&steps.length<=4,'steps: '+steps.length);assert.ok(steps.every(x=>x.length<=170));
 const guide=coach.locator('details').first();assert.equal(await guide.evaluate(e=>e.open),false);assert.match(await guide.locator('summary').innerText(),/^(Full guide|How to do it)$/);
 assert.equal(await card.getByTestId('card-lib').first().isVisible(),false);await guide.locator('summary').click();assert.ok((await card.getByTestId('card-lib').first().innerText()).length>60);await guide.locator('summary').click();
 const order=await card.evaluate(e=>{const a=e.querySelector('[data-testid=card-steps]'),b=e.querySelector('[data-set-log]');return !!(a&&b&&(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING));});assert.equal(order,true,'the steps must come before the set rows');
 assert.equal(await card.getByRole('button',{name:/SHOW ME/}).count()>0,true,'no way to see the move');await p.shot('fixed-card');
 // log the first set with the one big button
 const sets=()=>Object.entries(p.record('o8s-log')).filter(([k,v])=>!(k in before)&&v&&Array.isArray(v.sets)&&v.sets.some(s=>s&&s.ok));
 const weight=card.getByLabel(/WORKING WEIGHT|ADDED WEIGHT/).first();if(await weight.count()&&!(await weight.inputValue()))await weight.fill('60');
 await page.getByTestId('log-set').click();await page.waitForTimeout(500);assert.equal(sets().length,1,'the set was not saved');facts.logged=sets()[0][0];
 // back to the gym page and end it: the summary opens, and says what was done
 await page.getByTestId('to-day').click();await page.getByRole('button',{name:'End the workout and see its summary'}).click();await page.getByTestId('end-ask').getByRole('button',{name:'END ANYWAY'}).click();
 const sum=page.getByTestId('workout-summary');await sum.waitFor();facts.summary=(await sum.innerText()).replace(/\s+/g,' ').slice(0,260);assert.match(facts.summary,/1/);await p.shot('fixed-summary');
 // nothing that was there before has changed
 const after=p.record('o8s-log');for(const k of Object.keys(before))assert.deepEqual(after[k],before[k],'old set '+k+' changed');assert.equal(p.disk['o8s-maxes'],maxes);
 page=await p.reopen();await tab(page,'Train');await page.getByRole('button',{name:'Open the workout summary'}).waitFor();assert.equal(sets().length,1);
 for(const t of ['Progress','Food','More','Today']){await tab(page,t);await page.waitForTimeout(150);}for(const k of Object.keys(before))assert.deepEqual(p.record('o8s-log')[k],before[k]);
});
await journey('fixed Saturday split: the later interval has its own capture and never shows morning heart rate without a new signal',async({phone,facts})=>{
 const day='2027-02-27',dk='mSw2-sat',gymId='fixed:'+day+':'+dk,begin=Date.parse(day+'T09:00:00Z'),end=Date.parse(day+'T10:30:00Z'),now=Date.parse(day+'T14:30:00Z'),G='invented-profile-1';
 const inputs={booked:false,classic:false,spp:true,rounds:6,mins:3,rest:60,weighIn:'before',fitness:'moderate',emphasis:'none'};
 const st={welcome:false,ageGiven:35,v12:true,v16:true,start:'2027-02-15',sound:false,season:inputs,plans:[{from:'2027-02-15',made:'2027-02-14',inputs}],measurementMode:'monitor'};
 const old={[dk+'-check']:{a:['n','n','n','n','n']},[dk+'-later']:{L:{H:1}},[dk+'-actual-start']:{at:'09:00',ts:begin,d:day},[dk+'-wkend']:{at:'10:30',ts:end}};
 const rec=inventedRecording(gymId,begin,90,G);
 const disk={'o8s-settings':JSON.stringify(st),'o8s-migrated':'true','o8s-log':JSON.stringify(old),'o8s-ready':JSON.stringify({[dk]:'G'}),[PREF]:JSON.stringify({morning:'none',workout:'chest-strap',autoWorkout:true,generation:G}),[DIARY]:JSON.stringify({version:1,generation:G,records:[rec]})};
 const p=phone({disk,now:day+'T14:30:00'}),page=await p.open();await tab(page,'Today');await page.getByRole('button',{name:'Open Evening',exact:true}).click();
 const row=page.locator('[data-flow-name="The 4 × 4 Intervals"]');await row.locator('button').nth(1).click();const card=page.getByTestId('now-card');
 const start=card.getByRole('button',{name:'START LATER SESSION'});await start.waitFor();assert.equal(await start.isDisabled(),true);await card.getByRole('checkbox',{name:/I feel well/}).check();await start.click();
 await card.getByText(/No signal from your strap yet/).waitFor();assert.equal(await card.getByTestId('workout-monitor').getAttribute('data-recording'),null);
 assert.equal(await card.getByRole('button',{name:'TYPE HEART RATE IN MYSELF'}).count(),0,'monitored fixed cardio must not invite manual average/peak HR');
 const started=p.record('o8s-log')[dk+'-later-hr'];assert.equal(started.day,day);assert.ok(started.startMs>=now);assert.equal(await card.getByText(/Average |Highest /).count(),0);
 await card.getByRole('button',{name:'FINISH LATER SESSION'}).click();await card.getByText('No heart rate was recorded for this workout.').waitFor();
 const log=p.record('o8s-log');for(const [k,v] of Object.entries(old))assert.deepEqual(log[k],v);assert.ok(log[dk+'-later-hr'].endMs>=started.startMs);assert.deepEqual(p.record(DIARY).records,[rec]);facts.result='Morning record unchanged; separate later window; no invented heart rate';
 await p.shot('split-saturday-no-signal');
});
await journey('the morning heart-rate row says where its numbers came from: nothing, Skipped, Manual, then Recorded from a sensor reading saved for that date; a blank sensor field is not a reading; readiness is not touched',async({phone,facts})=>{
 const DAY='2026-12-28',at=Date.parse(DAY+'T07:10:00Z'),meta=(metric,unit)=>({source:'apple-health',metric,unit,measuredAt:at,quality:'unvalidated-display-only',confirmedAt:at+1000});
 const openMorning=async page=>{await tab(page,'Today');await page.getByRole('button',{name:/Morning/}).first().click();await page.locator('[data-flow-id="m-numbers"]').waitFor();};
 const p=phone({disk:oldRecord({booked:false})});let page=await p.open();await pastAge(page);await openMorning(page);const ready=JSON.stringify(p.record('o8s-ready'));
 let row=page.locator('[data-flow-id="m-numbers"]'),state=row.getByTestId('row-state');
 assert.equal(await state.count(),0);await row.getByRole('button',{name:/^Tick /}).click();assert.equal(await state.innerText(),'Skipped · no reading saved');await p.shot('row-skipped');
 await row.getByRole('button',{name:/^Untick /}).click();assert.equal(await state.count(),0);assert.equal(await row.getByRole('button',{name:/^Tick /}).count(),1);
 /* typed and left without DONE: the saved value alone marks the row, as Manual */
 await row.locator('button').nth(1).click();const card=page.getByTestId('now-card');await card.getByRole('textbox').first().fill('58');await page.getByRole('button',{name:'Back to the page'}).click();
 row=page.locator('[data-flow-id="m-numbers"]');state=row.getByTestId('row-state');await state.waitFor();assert.equal(await state.innerText(),'Manual');assert.equal(await row.locator('[data-row-pres]').innerText(),'Resting heart rate 58');
 assert.equal(await row.getByRole('button',{name:/^Untick /}).count(),1);assert.equal(String(p.record('o8s-morning')[DAY].rhr),'58');assert.equal(p.record('o8s-morning')[DAY].nativeMorning,undefined);await p.shot('row-manual');
 /* a reviewed sensor reading saved for this date */
 const saved={...p.record('o8s-morning'),[DAY]:{rhr:'57',hrv:'48',nativeMorning:{rhr:meta('resting-heart-rate','bpm'),hrv:meta('SDNN','ms')}}};
 const q=phone({disk:{...p.disk,'o8s-morning':JSON.stringify(saved)}});page=await q.open();await pastAge(page);await openMorning(page);row=page.locator('[data-flow-id="m-numbers"]');
 assert.equal(await row.getByTestId('row-state').innerText(),'Recorded · Apple Health');assert.equal(await row.locator('[data-row-pres]').innerText(),'Resting heart rate 57 · HRV 48');assert.equal(await row.getByRole('button',{name:/^Untick /}).count(),1);await q.shot('row-recorded');
 /* the same marks with nothing in them: not a reading, not done */
 const blank={...saved,[DAY]:{rhr:'',hrv:'',nativeMorning:saved[DAY].nativeMorning}};
 const r=phone({disk:{...p.disk,'o8s-morning':JSON.stringify(blank)}});page=await r.open();await pastAge(page);await openMorning(page);row=page.locator('[data-flow-id="m-numbers"]');
 assert.equal(await row.getByTestId('row-state').count(),0);assert.equal(await row.locator('[data-row-pres]').count(),0);assert.equal(await row.getByRole('button',{name:/^Tick /}).count(),1);
 for(const x of [p,q,r])assert.equal(JSON.stringify(x.record('o8s-ready')),ready,'readiness changed');
// Extend the existing joint morning row proof after its valid sensor case.
 const variants=[
  {name:'stale dated sensor',values:{rhr:'57',nativeMorning:{rhr:{...meta('resting-heart-rate','bpm'),measuredAt:at-86400000}}},line:null,pres:null},
  {name:'null tag',values:{rhr:'57',nativeMorning:{rhr:null}},line:null,pres:null},
  {name:'wrong metric',values:{rhr:'57',nativeMorning:{rhr:meta('SDNN','ms')}},line:null,pres:null},
  {name:'wrong numeric',values:{rhr:'not a number'},line:null,pres:null},
  {name:'mixed valid sensor and manual',values:{rhr:'57',hrv:'48',nativeMorning:{rhr:meta('resting-heart-rate','bpm')}},line:'Mixed readings',pres:'Resting heart rate 57 · HRV 48'},
  {name:'valid manual and bad source',values:{rhr:'57',hrv:'48',nativeMorning:{hrv:{...meta('SDNN','ms'),source:'unknown'}}},line:'Manual',pres:'Resting heart rate 57'}
 ];
 for(const v of variants){
  const disk={...p.disk,'o8s-morning':JSON.stringify({...saved,[DAY]:v.values})};
  const z=phone({disk});const screen=await z.open();await pastAge(screen);await openMorning(screen);const row=screen.locator('[data-flow-id="m-numbers"]');
  if(v.line===null){assert.equal(await row.getByTestId('row-state').count(),0,v.name);assert.equal(await row.locator('[data-row-pres]').count(),0,v.name);}
  else{assert.equal(await row.getByTestId('row-state').innerText(),v.line,v.name);assert.equal(await row.locator('[data-row-pres]').innerText(),v.pres,v.name);}
  assert.equal(JSON.stringify(z.record('o8s-ready')),ready,v.name+' changed readiness');
 }


 facts.states=['none','Skipped','Manual','Recorded · Apple Health','blank sensor field: none'];
});
await journey('a paired card shows one exercise at a time: the big button takes them in turn, the rest runs, a tap opens the other, and nothing logged is lost',async({phone,facts})=>{
 const p=phone({disk:oldRecord({booked:false})});let page=await p.open();await pastAge(page);const before=p.record('o8s-log');await openFixed(page);
 await page.getByLabel('SESSION LIST').click();const names=(await page.getByTestId('session-list').locator('button').allInnerTexts()).map(x=>x.replace(/\s+/g,' ').trim());await page.getByLabel('CLOSE').click();
 const pair=names.find(n=>/ \+ /.test(n));assert.ok(pair,'no paired card in today\'s session: '+names.join(', '));facts.pair=pair;
 const card=await fixedCard(page,pair.replace(/ \d+$/,''));const part=i=>card.locator('[data-pair-part="'+i+'"]'),body=i=>part(i).locator('[id^="pair-"]'),shut=async i=>(await part(i).getAttribute('data-pair-folded'))==='1';
 const sets=()=>Object.entries(p.record('o8s-log')).filter(([k,v])=>!(k in before)&&v&&Array.isArray(v.sets)).map(([k,v])=>k.split('-').pop()+':'+v.sets.filter(s=>s&&s.ok).length).sort();
 const ready=async i=>{const w=body(i).getByLabel(/WORKING WEIGHT|ADDED WEIGHT/).first();if(await w.count()&&await w.isVisible()&&!(await w.inputValue()))await w.fill('20');};
 // the first exercise is open; the second is one line with its name and its tally, and its sets are out of sight
 assert.deepEqual([await shut(0),await shut(1)],[false,true]);assert.equal(await body(1).isVisible(),false);
 const row=part(1).getByTestId('pair-open');facts.folded=(await row.innerText()).replace(/\s+/g,' ');assert.match(facts.folded,/0 of \d sets done$/);
 const tall=await card.evaluate(e=>e.scrollHeight);
 // a tap opens it with the way to see the move, and it folds again; opening it lost nothing
 await row.click();assert.equal(await body(1).isVisible(),true);assert.ok(await body(1).getByRole('button',{name:/SHOW ME/}).count()>0,'the folded exercise has no way to see the move');
 await part(1).getByTestId('pair-close').click();assert.equal(await shut(1),true);
 // the one big button takes them in turn
 await ready(0);await page.getByTestId('log-set').click();await part(1).locator(':scope:not([data-pair-folded])').waitFor();
 assert.deepEqual([await shut(0),await shut(1)],[true,false]);assert.match(await part(0).getByTestId('pair-tally').innerText(),/^1 of \d sets done$/);
 await ready(1);await page.getByTestId('log-set').click();await part(0).locator(':scope:not([data-pair-folded])').waitFor();
 assert.deepEqual([await shut(0),await shut(1)],[false,true]);assert.match(await part(1).getByTestId('pair-tally').innerText(),/^1 of \d sets done$/);
 // the rest after the pair is running, on the screen
 await page.getByTestId('timer-count').first().waitFor({timeout:5000});facts.rest=await page.getByTestId('timer-count').first().innerText();
 facts.logged=sets();assert.equal(facts.logged.length,2);assert.ok(facts.logged.every(x=>x.endsWith(':1')),'each exercise should hold one logged set: '+facts.logged);
 await p.shot('pair-card');facts.height={folded:tall,note:'one exercise open, the other one line'};
 // closed and opened again: the sets are still there and it is still the first exercise's turn
 page=await p.reopen();await page.waitForTimeout(600);if(!(await page.getByTestId('now-card').count()))await openFixed(page);const again=await fixedCard(page,pair.replace(/ \d+$/,''));
 assert.equal(await again.locator('[data-pair-part="0"]').getAttribute('data-pair-folded'),null);assert.equal(await again.locator('[data-pair-part="1"]').getAttribute('data-pair-folded'),'1');
 assert.deepEqual(sets(),facts.logged);for(const k of Object.keys(before))assert.deepEqual(p.record('o8s-log')[k],before[k],'old set '+k+' changed');
});
for(const [size,textSize] of [[{width:320,height:568},'xl'],[{width:430,height:932},'n']])await journey('the fixed programme fits the screen: '+size.width+' wide, text '+({xl:'largest'}[textSize]||'normal'),async({phone,facts})=>{
 const disk=oldRecord({booked:false}),st=JSON.parse(disk['o8s-settings']);st.textSize=textSize;st.ageGiven=30;disk['o8s-settings']=JSON.stringify(st);
 const p=phone({...size,disk});let page=await p.open();await pastAge(page);const faults=[];
 const look=async n=>{await page.waitForTimeout(250);const r=await page.evaluate(()=>{const root=document.querySelector('.o8-root'),zoom=+getComputedStyle(root).zoom||1,over=document.documentElement.scrollWidth-document.documentElement.clientWidth;
   const small=[...root.querySelectorAll('*')].filter(e=>e.getClientRects().length&&!e.closest('svg,.o8-sr')&&[...e.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)*zoom<13.9).map(e=>e.textContent.trim().slice(0,30));
   const tiny=[...root.querySelectorAll('button,summary,select')].filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&!e.closest('nav')&&(r.height*zoom<43.5)&&!(e.closest('details:not([open])')&&e.tagName!=='SUMMARY');}).map(e=>(e.innerText||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').slice(0,30)+' '+Math.round(e.getBoundingClientRect().height*zoom));
   return {over,small:[...new Set(small)].slice(0,5),tiny:[...new Set(tiny)].slice(0,6)};});
  if(r.over>1)faults.push(n+' runs '+r.over+' px off the side');if(r.small.length)faults.push(n+' text under 14: '+r.small.join(' | '));if(r.tiny.length)faults.push(n+' targets under 44: '+r.tiny.join(' | '));};
 await look('today');await openFixed(page);await look('card');await page.getByLabel('SESSION LIST').click();await look('session list');await page.getByLabel('CLOSE').click();
 await page.getByTestId('to-day').click();await look('train');
 await tab(page,'Progress');await look('progress');for(const t of ['Lifts','Sprints','Fitness','Body']){await page.getByRole('button',{name:t,exact:true}).first().click();await look('progress '+t);}
 await tab(page,'Food');await look('food');await tab(page,'More');await look('more');
 for(const m of ['This week','The season','Information & Help','Settings']){await more(page,m);await look(m);}
 facts.faults=faults;assert.deepEqual(faults,[]);
});
await journey('damaged records are never replaced with an empty app',async({phone})=>{
 const p=phone({disk:oldRecord({booked:false})}),was=JSON.stringify(p.disk),call=p.call.bind(p);p.call=(a,b,c)=>{if(b==='readAll')throw Error('Fighter records could not be read.');return call(a,b,c);};
 await assert.rejects(Promise.race([p.open(),new Promise((_,no)=>setTimeout(()=>no(Error('did not open')),4000))]));await p.page.getByText('Training records unavailable').waitFor();assert.equal(JSON.stringify(p.disk),was);p.problems.length=0;
});
await journey('no coach mode, no sign-in, and the version says BETA',async({phone,facts})=>{
 const p=phone();const page=await p.open();const w=page.getByTestId('welcome');assert.equal(await w.getByText(/SIGN IN|COACH/).count(),0);await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 await tab(page,'More');assert.equal(await page.getByText('Coach Mode').count(),0);await more(page,'Settings');await page.getByRole('button',{name:/^App version/}).first().click();
 facts.version=await page.getByTestId('app-version').innerText();assert.match(facts.version,/^BETA/);checkSourceVersion(facts.version);await page.getByRole('button',{name:'COPY DETAILS FOR A FAULT REPORT'}).click();const r=await page.getByTestId('fault-report').innerText();facts.report=r.split('\n');assert.doesNotMatch(r,/kg|squat|weight/i);await p.shot('version');
});
for(const [size,textSize] of [[{width:320,height:568},'xl'],[{width:375,height:667},'xl'],[{width:390,height:844},'l'],[{width:430,height:932},'n']])await journey('nothing runs off the side: '+size.width+' wide, text '+({xl:'largest',l:'large'}[textSize]||'normal'),async({phone,facts})=>{
 const p=phone({...size});let page=await p.open();await firstOpening(page,elite);await planSetup(page,elite,{guided:true});await p.close();const st=p.record('o8s-settings');st.textSize=textSize;p.disk['o8s-settings']=JSON.stringify(st);page=await p.open();
 const wide=[];const look=async n=>{const over=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(over>1)wide.push(n+' +'+over);const off=await page.locator('nav button').evaluateAll(b=>b.filter(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+1;}).map(e=>e.innerText));if(off.length)wide.push(n+': '+off.join(',')+' off the bottom bar');const small=await page.evaluate(()=>[...document.querySelectorAll('.o8-plan *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<14).length);assert.equal(small,0,n+': text under 14');const halves=await page.evaluate(()=>{const out=[],w=document.createTreeWalker(document.querySelector('.o8-root'),NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode()){const e=t.parentElement;if(!e||e.closest('.o8-sr,svg,option,textarea')||!e.getClientRects().length)continue;for(const m of t.data.matchAll(/[A-Za-z’']{3,}/g)){const r=document.createRange();r.setStart(t,m.index);r.setEnd(t,m.index+m[0].length);if(new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top))).size>1)out.push(m[0]);}}return out;});assert.deepEqual(halves,[],n+': words broken in half');await p.shot(n);};
 await look('today');await checks(page);await look('train');await region(page,'Your flexible training day').getByRole('button',{name:'START WORKOUT'}).click();await page.waitForTimeout(300);await look('workout');await page.locator('article').nth(1).getByRole('button',{name:/^LOG (\d+ SETS?|INTERVALS|TIME)$/}).first().click();await page.waitForTimeout(500);await look('exercise');
 for(const t of ['Progress','Food','More']){await tab(page,t);await page.waitForTimeout(200);await look(t);}await more(page,'Flexible training');await look('plan-setup');await more(page,'Information & Help');await look('help');await page.getByTestId('help-hrv').click();await page.getByTestId('help-sheet').waitFor();await look('help-topic');await page.getByRole('button',{name:'Close help'}).click();await more(page,'Terms & Conditions');await look('terms');await more(page,'Privacy');await look('privacy');facts.wide=wide;assert.deepEqual(wide,[]);
});
if(web)await journey('the web app does not have the new programmes',async({facts})=>{
 const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const page=await c.newPage();await page.addInitScript(rec=>{for(const [k,v] of Object.entries(rec))localStorage.setItem(k,v);},oldRecord({booked:false}));
 await page.goto(web.url);await page.locator('.o8-root').waitFor();await page.locator('nav').getByRole('button',{name:'More',exact:true}).click();await page.getByTestId('more-menu').waitFor();assert.equal(await page.getByText('Flexible training').count(),0);assert.equal(await page.getByText('Coach Mode').count(),0);facts.web='unchanged';await c.close();
});

// Adult visual next-version proof. No external services; the loopback bundle stands in for local native assets.
const visibleFinish=async(page,locator,{sheet=false}={})=>{
 await locator.waitFor();await page.waitForFunction(el=>document.activeElement===el,await locator.elementHandle());
 const rect=await locator.evaluate((el,sheet)=>{const r=el.getBoundingClientRect(),top=sheet?el.closest('[data-testid=sheet]')?.firstElementChild?.getBoundingClientRect().bottom:document.querySelector('.o8-root header')?.getBoundingClientRect().bottom,nav=sheet?null:document.querySelector('.o8-root nav')?.getBoundingClientRect().top;return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,header:top??0,availableBottom:nav??innerHeight,width:innerWidth,height:innerHeight,focused:document.activeElement===el};},sheet);
 assert.ok(rect.focused);assert.ok(rect.top>=rect.header-2,'finish card is hidden behind the header '+JSON.stringify(rect));assert.ok(rect.bottom<=rect.availableBottom+2,'finish card below viewport '+JSON.stringify(rect));assert.ok(rect.left>=-1&&rect.right<=rect.width+1,'finish card horizontal overflow '+JSON.stringify(rect));return rect;
};
await journey('finish visual: adult first three actual visits, 320px largest text, local bundle only',async({phone,facts})=>{
 const p=phone({width:320,height:568});let page=await p.open();await pastAge(page,novice.age);await page.getByLabel('Welcome text size').selectOption('xl');await firstOpening(page,novice);await planSetup(page,novice,{guided:true});
 const plan=ledger(p).plans[0],visits=plan.weeks[0].sessions,all=plan.weeks.flatMap(w=>w.sessions),kept=[];assert.equal(visits.length,3);facts.visits=[];
 for(const [i,visit] of visits.entries()){
  page=await p.reopen(visit.date+'T09:00:00');await checks(page);const done=await train(p,{kg:6,prescribedReserve:true});const workout=await finishAll(p);const result=workout.getByTestId('workout-finish-result'),bounds=await visibleFinish(page,result);
  const next=all.find(x=>x.date>visit.date);assert.ok(next);const nextText=await result.getByTestId('finish-next-workout').innerText();assert.ok(nextText.includes(next.plannedMinutes+' min'));assert.ok(nextText.includes(new Date(next.date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})));const primary=await result.getByTestId('finish-primary-win').innerText(),kind=await result.getAttribute('data-win-kind');if(i===0){assert.equal(kind,'first-workout');assert.equal(primary,'First workout done.');assert.ok((await result.getByTestId('finish-win-more').innerText()).includes('starting point'));}else if(i===2){assert.equal(kind,'week');assert.equal(primary,'All 3 gym days done this week.');}else if(kind==='count')assert.equal(primary,'Gym day 2 of 3 this week.');else{assert.equal(kind,'first-exercise');assert.match(primary,/First time logged:/);}if(kind==='week'||kind==='count')assert.doesNotMatch(await workout.getByTestId('session-wins').innerText(),/Trained on \d of 3 planned gym days/);
  assert.equal(ledger(p).sessions[visit.id].status,'completed');assert.equal(Object.keys(ledger(p).sessions[visit.id].sets).length,done.total);kept.push(structuredClone(ledger(p).sessions[visit.id]));facts.visits.push({date:visit.date,next:nextText,primary,kind,bounds});await p.shot('finish-'+(i+1));
  page=await p.reopen();for(const prior of kept)assert.deepEqual(ledger(p).sessions[prior.id],prior);await tab(page,'Today');assert.ok((await page.getByTestId('today-next-workout').innerText()).includes(next.plannedMinutes+' min'));await tab(page,'Progress');await region(page,'Flexible training progress').getByText(new RegExp('^'+(i+1)+' finished')).waitFor();await p.shot('progress-'+(i+1));
 }
 facts.scope='compiled local bundle, no external network service, synthetic actual UI records; no physical iPhone or human training claim';console.log('Adaptive finish visual evidence: '+JSON.stringify(facts));
});
await journey('finish visual: adult partial close retains one set, 390px',async({phone,facts})=>{
 const p=phone({width:390,height:844});let page=await p.open();await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);await train(p,{kg:6,stopAfter:1,prescribedReserve:true});await stopEarly(region(page,'Your flexible training day'));
 const result=page.getByTestId('workout-finish-result');facts.bounds=await visibleFinish(page,result);assert.match(await result.innerText(),/Ended early. Your sets are kept/);assert.doesNotMatch(await result.innerText(),/Workout finished/);const old=structuredClone(Object.values(ledger(p).sessions)[0]);assert.equal(old.status,'stopped');assert.equal(Object.keys(old.sets).length,1);await p.shot('partial');console.log('Adaptive partial result bounds: '+JSON.stringify(facts.bounds));page=await p.reopen();assert.deepEqual(ledger(p).sessions[old.id],old);
});
await journey('finish visual: fixed workout actual partial end, 320px largest text',async({phone,facts})=>{
 const disk=oldRecord({booked:false}),st=JSON.parse(disk['o8s-settings']);st.textSize='xl';st.ageGiven=30;st.autoRest=false;disk['o8s-settings']=JSON.stringify(st);
 const p=phone({width:320,height:568,disk});let page=await p.open();await pastAge(page);const old=structuredClone(p.record('o8s-log'));
 await more(page,'This week');const dayRows=page.locator('[data-week-session]');await dayRows.first().waitFor();let next=null;
 for(const d of ['tue','wed','thu','fri','sat','sun']){const label=await page.locator('[data-week-session="'+d+'"]').getAttribute('aria-label'),m=label?.match(/(\d+) MIN/);if(m){next={day:d,minutes:Number(m[1])};break;}}
 assert.ok(next,'fixed week does not show a next dated visit');await openFixed(page);await page.getByLabel('SESSION LIST').click();const names=(await page.getByTestId('session-list').locator('button').allInnerTexts()).slice(1).map(n=>n.replace(/\s+/g,' ').trim());await page.getByLabel('CLOSE').click();
 const lift=names.find(n=>/Squat|Deadlift|Bench Press/.test(n)&&!/\+/.test(n));assert.ok(lift);const card=await fixedCard(page,lift.trim().replace(/ \d+$/,''));const weight=card.getByLabel(/WORKING WEIGHT|ADDED WEIGHT/).first();if(await weight.count()&&!(await weight.inputValue()))await weight.fill('60');await page.getByTestId('log-set').click();await page.waitForTimeout(500);
 await page.getByTestId('to-day').click();const endButton=page.getByRole('button',{name:'End the workout and see its summary'});await endButton.evaluate(el=>el.scrollIntoView({block:'center'}));await endButton.click();await page.getByTestId('end-ask').getByRole('button',{name:'END ANYWAY'}).click();
 const result=page.getByTestId('fixed-finish-result');facts.bounds=await visibleFinish(page,result,{sheet:true});assert.equal(await result.getByTestId('summary-title').innerText(),'SESSION ENDED');assert.ok((await result.getByTestId('finish-next-workout').innerText()).includes(next.minutes+' min.'));assert.ok((await result.getByTestId('finish-next-workout').innerText()).toLowerCase().includes(next.day));facts.next=await result.getByTestId('finish-next-workout').innerText();facts.autoRest='off in this synthetic finish-only journey; rest controls covered independently';await p.shot('fixed-result');console.log('Fixed finish visual evidence: '+JSON.stringify(facts));
 const after=p.record('o8s-log');for(const k of Object.keys(old))assert.deepEqual(after[k],old[k]);page=await p.reopen();for(const k of Object.keys(old))assert.deepEqual(p.record('o8s-log')[k],old[k]);
});

await browser.close();for(const s of [native,live,web,previous,testApp])s?.close();
const failed=results.filter(r=>!r.ok).length;fs.writeFileSync(path.join(OUT,'iphone-bundle-proof.json'),JSON.stringify({note:'The built iPhone bundle on a stand-in for the iPhone. Not a real phone.',journeys:results.length,failed,results},null,1));
console.log(results.length+' journeys, '+failed+' failed');process.exitCode=failed?1:0;
