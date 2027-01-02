// Drives the exact compiled native Beta at phone widths. Invented adult records only.
// No deployment, real athlete data, signing, network service or physical iPhone claim.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {serve,Phone} from './iphone-bundle-harness.mjs';
import {exerciseTitle} from '../src/exercise-how.js';
const [betaDir,out]=process.argv.slice(2),app=await serve(betaDir);
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_FROM||process.cwd())+'/')('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
const results=[];
const cases=[
 {name:'novice-one-day',width:320,height:700,age:30,sport:'General strength and fitness',level:'New to this training',days:['Monday'],minutes:30,priority:'balanced',kit:'BODYWEIGHT ONLY',combat:[],large:true},
 {name:'fighter',width:390,height:844,age:27,sport:'Boxing',level:'Some experience',days:['Monday','Thursday','Saturday'],minutes:60,priority:'strength',kit:'FULL GYM — REVIEW EQUIPMENT',combat:[['Tuesday','light','60'],['Saturday','hard','90']]},
 {name:'novice-two-day-large-text',width:430,height:932,age:35,sport:'General strength and fitness',level:'New to this training',days:['Monday','Thursday'],minutes:45,different:{Monday:'30',Thursday:'45'},priority:'balanced',kit:'DUMBBELLS + ADJUSTABLE BENCH',combat:[],large:true},
 {name:'novice-three-day',width:375,height:812,age:32,sport:'General strength and fitness',level:'New to this training',days:['Monday','Wednesday','Friday'],minutes:45,priority:'balanced',kit:'DUMBBELLS + ADJUSTABLE BENCH',combat:[]}
];
try{
 for(const a of cases){
  const p=new Phone(browser,app,{width:a.width,height:a.height,now:'2027-01-02T12:00:00',name:a.name,shots:out});
  try{
   let page=await p.open();const steps=[],actions=[];
   const click=async(el,label)=>{await el.click();actions.push(label);},pick=async(el,value,label)=>{await el.selectOption(value);actions.push(label);},fill=async(el,value,label)=>{await el.fill(value);actions.push(label);};
   const mark=async name=>{const metrics=await page.evaluate(()=>{const sc=document.querySelector('[data-testid=welcome-scroll]');return {viewport:innerWidth,scrollWidth:sc?.scrollWidth??document.documentElement.scrollWidth,clientWidth:sc?.clientWidth??innerWidth,height:sc?.scrollHeight??document.documentElement.scrollHeight,words:(sc?.innerText??document.body.innerText).trim().split(/\s+/).length,windowHeight:sc?.clientHeight??innerHeight};});assert.ok(metrics.scrollWidth<=metrics.clientWidth+1,name+' has horizontal overflow');steps.push({name,...metrics});await p.shot(name);};
   const gate=page.getByTestId('age-gate');await gate.waitFor();await mark('age');await fill(gate.getByLabel('Your age'),String(a.age),'enter age');await click(gate.getByRole('button',{name:'CONTINUE'}),'confirm age');
   const w=page.getByTestId('welcome');await w.waitFor();assert.equal(await w.getByRole('button',{name:'Privacy',exact:true}).count(),1);
   if(a.large)await pick(w.getByLabel('Welcome text size'),'xl','large text');
   await mark('welcome');await click(w.getByRole('button',{name:'GET STARTED'}),'get started');
   const profile=w.getByTestId('athlete-profile-editor');await profile.waitFor();assert.equal(await profile.locator('details').first().evaluate(e=>e.open),false);
   if(a.combat.length){await click(profile.getByText('Optional: discipline'),'optional discipline');await click(profile.getByRole('button',{name:a.sport,exact:true}),'discipline');}await click(profile.getByRole('button',{name:a.level,exact:true}),'experience');
   const selected=await profile.getByRole('button',{name:a.level,exact:true}).evaluate(e=>({pressed:e.getAttribute('aria-pressed'),fill:getComputedStyle(e).backgroundColor,text:getComputedStyle(e).color,check:getComputedStyle(e,'::after').borderBottomWidth}));
   assert.equal(selected.pressed,'true');assert.equal(selected.fill,'rgb(154, 198, 212)');assert.equal(selected.text,'rgb(12, 13, 16)');assert.ok(parseFloat(selected.check)>=2,'selected check must remain visibly bordered');
   await mark('profile');await click(profile.getByRole('button',{name:'CONTINUE',exact:true}),'save profile');
   await w.getByRole('button',{name:'BUILD MY PERSONALISED PLAN'}).waitFor();assert.equal(await w.getByText('Optional: physique goal and food targets',{exact:true}).evaluate(e=>e.closest('details').open),false);await mark('choose-training');
   await click(w.getByRole('button',{name:'BUILD MY PERSONALISED PLAN'}),'personalised plan');
   const s=page.getByRole('region',{name:'Flexible training setup'});await s.waitFor();assert.equal(await page.getByTestId('first-lessons').count(),0);
   const b=n=>s.getByRole('button',{name:n,exact:true});
   await click(b(a.priority==='strength'?'Get stronger':'A bit of everything'),'goal');await mark('goal');await click(b('CONTINUE'),'goal continue');
   await click(b(a.combat.length?'Fight sport':'Nothing right now'),'sport choice');
   for(const [d,v,m] of a.combat){await click(b(d),'sport day '+d);const effort=s.getByRole('group',{name:d+' effort'});await click(effort.getByRole('button',{name:({light:'Easy',moderate:'Medium',hard:'Hard'})[v]}),'sport effort '+d);}
   if(a.combat.length){await click(b('Different on some days'),'different sport times');for(const [d,v,m] of a.combat)await pick(s.getByLabel(d+' minutes'),m,'sport minutes '+d);}
   await mark('sport');await click(b('CONTINUE'),'sport continue');
   for(const d of a.days)await click(b(d),'day '+d);
   await click(b(a.minutes+' min'),'session time');if(a.different){await s.getByLabel('Different lengths on different days').check();actions.push('different durations');for(const [day,mins] of Object.entries(a.different))await pick(s.getByLabel(day+' gym time'),mins,'time '+day);}await mark('week');await click(b('CONTINUE'),'week continue');
   const kind=a.kit==='BODYWEIGHT ONLY'?'Home, no kit':a.kit.startsWith('FULL GYM')?'Full gym':'Home, dumbbells';await click(b(kind),'equipment');
   if(kind!=='Full gym')await click(b('No'),'safe route no');if(kind==='Home, dumbbells')await click(b('Adjustable'),'bench');
   if(a.combat.length){const next=s.getByRole('button',{name:/Next week ·/});if(await next.count())await click(next,'explicit next week');}
   await mark('kit');await click(b('PREVIEW MY PLAN'),'preview');
   const preview=page.getByRole('region',{name:'Your training preview'});await preview.waitFor();await preview.getByText(/scheduled gym visit/).waitFor();
   await mark('review');await click(b('USE THIS PLAN'),'explicit plan and emphasis acceptance');assert.equal(await b('SAVE MY PLAN').isDisabled(),true);
   for(let i=1;i<=5;i++){const field=s.getByRole('button',{name:'Health question '+i+' — No',exact:true});assert.equal(await field.getAttribute('aria-pressed'),'false');await click(field,'health answer '+i);}
   await click(b('SAVE PRIVATE HEALTH CHECK'),'save health check');await mark('health');
   const before=p.disk['o8s-log'];await click(b('SAVE MY PLAN'),'confirm plan');await page.getByRole('region',{name:'Your flexible training day'}).waitFor();
   const saved=p.record('o8s-adaptive-ledger');assert.ok(saved?.ledger?.plans?.length===1);assert.equal(saved.ledger.screening.status,'no-concerns');assert.equal(p.disk['o8s-log'],before);assert.deepEqual(p.problems,[]);
   assert.deepEqual(saved.ledger.plans[0].profile.days,a.days.map(d=>d.slice(0,3).toLowerCase()));assert.equal(saved.ledger.plans[0].profile.priority,a.priority);if(a.combat.length){assert.equal(saved.ledger.plans[0].profile.combat.sat,'hard');assert.equal(saved.ledger.plans[0].profile.combatMinutes.sat,90);const clash=saved.ledger.plans[0].weeks[0].sessions.find(x=>x.day==='sat');if(clash)assert.ok(clash.blocks.every(b=>!['power','interval'].includes(b.kind)&&b.loadingIntent!=='primary-strength'));}
   assert.equal(await page.getByTestId('welcome').count(),0);await p.shot('first-plan');
   // Reopen on the first scheduled gym date. The saved plan remains exact.
   const first=saved.ledger.plans[0].weeks[0].sessions[0];assert.ok(first);
   page=await p.reopen(first.date+'T09:00:00');assert.equal(await page.getByTestId('welcome').count(),0);
   assert.deepEqual(p.record('o8s-adaptive-ledger').ledger.plans,saved.ledger.plans);
   await page.locator('nav').getByRole('button',{name:'Train',exact:true}).click();
   const day=page.getByRole('region',{name:'Your flexible training day'}),ready=day.getByRole('group',{name:'Readiness before training'});
   await ready.waitFor();for(const n of await ready.getByRole('button',{name:/ No$/}).all())await n.click();
   await ready.getByRole('button',{name:'SAVE READINESS CHECK'}).click();await day.getByText('Ready for the planned session.').first().waitFor();
   const open=day.getByRole('button',{name:/^(OPEN WORKOUT|CARRY ON)/});if(await open.count())await open.first().click();
   await day.getByRole('button',{name:/^(START|RESUME) WORKOUT$/}).click();
   const workout=page.getByRole('region',{name:'Adaptive workout'});await workout.getByText(/\d+ of \d+ exercises logged/).first().waitFor();
   const active=()=>Object.values(p.record('o8s-adaptive-ledger').ledger.sessions).find(x=>x.status==='started');
   const block=active().dose.blocks.find(x=>x.sets);assert.ok(block,'first workout has no set fixture');
   const card=workout.locator('article').filter({has:page.getByRole('heading',{name:exerciseTitle(block),exact:true})}).first();
   if(!await card.getByRole('button',{name:'HIDE DETAILS'}).count())await card.getByRole('button',{name:/^LOG (\d+ SETS?|INTERVALS|TIME)$/}).first().click();
   const field=card.locator('fieldset').first(),value=block.reps?block.reps[1]:block.holdSeconds||block.distanceM;
   if(block.reps&&!block.unloaded)await field.locator('input').first().fill('5');
   await field.getByLabel(new RegExp(block.reps?'Reps$':block.holdSeconds?'Seconds held$':'Metres carried$')).fill(String(value));
   const rir=field.getByLabel(/RIR$/);if(await rir.count())await rir.fill(String(block.effort?.min||3));
   await field.getByRole('button',{name:'LOG SET'}).click();await field.getByRole('button',{name:'UPDATE LOGGED SET'}).waitFor();
   const record=structuredClone(active());assert.equal(Object.keys(record.sets).length,1);await p.shot('first-saved-set');
   page=await p.reopen();assert.deepEqual(p.record('o8s-adaptive-ledger').ledger.sessions[record.id].sets,record.sets);assert.deepEqual(p.problems,[]);
   results.push({name:a.name,width:a.width,journeyScreens:steps.length,wordsBeforePlan:steps.filter(x=>!['review','health'].includes(x.name)).reduce((n,x)=>n+x.words,0),actions:actions.length,actionList:actions,mandatoryTeachingScreen:false,baselineMandatoryTeachingContinue:1,selected,steps,trainingPlanSaved:true,healthAnswers:5,existingLogUnchanged:true,firstWorkoutLoggedAndReopened:true});
  }finally{await p.context?.close();}
 }
 console.log(JSON.stringify({passed:true,results},null,2));if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'adult-onboarding-proof.json'),JSON.stringify({passed:true,results},null,2));}
}finally{await browser.close();app.close();}
