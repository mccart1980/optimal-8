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
 const startButton=d.getByRole('button',{name:/^(START|RESUME) WORKOUT$/});if(await startButton.count())await startButton.click();const w=region(page,'Adaptive workout');await w.getByText(/\d+ of \d+ exercises logged/).first().waitFor();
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

async function finishAll(p){
 const page=p.page,w=region(page,'Adaptive workout'),s=Object.values(ledger(p).sessions).find(x=>x.status==='started');
 for(const b of s.dose.blocks.filter(b=>!b.sets)){const art=cardOf(page,w,b);await openCard(art);await art.getByRole('button',{name:/^DONE · /}).first().click();await art.getByRole('img',{name:'Done'}).waitFor();}
 await w.getByRole('button',{name:'FINISH WORKOUT'}).click();await w.getByText('Workout finished').first().waitFor();return w;
}

// An actual first week through all three pre-booked visits. The time is the
async function bounds(page,row){
 const data=await row.evaluate(el=>{const list=[el,...el.querySelectorAll('.o8-adaptive-glance-inputs input,.o8-adaptive-glance-log,.o8-adaptive-glance-actions > button,legend,strong[data-testid]')].filter(e=>e.getClientRects().length);return {viewport:innerWidth,document:document.documentElement.scrollWidth,zoom:getComputedStyle(document.querySelector('.o8-root')).getPropertyValue('--o8-zoom'),nodes:list.map(e=>{const r=e.getBoundingClientRect();return {name:e.getAttribute('aria-label')||e.textContent?.trim()?.slice(0,60)||e.tagName,w:r.width,h:r.height,left:r.left,right:r.right,client:e.clientWidth,scroll:e.scrollWidth,tag:e.tagName}})};});
 assert.equal(data.document,data.viewport);for(const n of data.nodes){assert.ok(n.left>=-1&&n.right<=data.viewport+1,'horizontal overflow '+JSON.stringify(n));if(n.tag==='BUTTON'||n.tag==='INPUT')assert.ok(n.w>=44&&n.h>=44,'small target '+JSON.stringify(n));assert.ok(n.scroll<=n.client+2||n.client===0,'clipped '+JSON.stringify(n));}return data;
}
for(const [width,height,textSize] of [[320,568,'xl'],[390,844,'n']])await journey('adaptive glance '+width+' '+textSize+' actual prior, zero, correction and partial',async({phone,facts})=>{
 const p=phone({width,height});let page=await p.open();await pastAge(page,novice.age);if(textSize==='xl')await page.getByLabel('Welcome text size').selectOption('xl');await firstOpening(page,novice);await planSetup(page,novice,{guided:true});await checks(page);
 const d=await toWorkout(page);await d.getByRole('button',{name:'START WORKOUT'}).click();let w=region(page,'Adaptive workout');await w.getByText(/\d+ of \d+ exercises logged/).first().waitFor();
 const first=Object.values(ledger(p).sessions).find(s=>s.status==='started');const b=first.dose.blocks.find(b=>b.sets&&b.reps&&!b.unloaded&&b.effort?.method==='rir');assert.ok(b);
 let art=cardOf(page,w,b);await openCard(art);let row=art.locator('fieldset').first();await art.getByRole('button',{name:'HIDE DETAILS'}).waitFor();console.log('first open '+await art.innerText());await row.waitFor();
 await art.getByTestId('adaptive-prior-record').waitFor();assert.match(await art.getByTestId('adaptive-prior-record').innerText(),/No previous record for this exercise/);
 assert.equal(await row.getByLabel(/weight kg/).inputValue(),'');
 await row.scrollIntoViewIfNeeded();facts.first=await bounds(page,row);await p.shot('first-target');
 const log=async(kg,reps,rir)=>{await row.getByLabel(/weight kg/).fill(String(kg));await row.getByLabel(/Reps$/).fill(String(reps));await row.getByLabel(/RIR$/).fill(String(rir));const save=row.getByRole('button',{name:/^(LOG SET|UPDATE LOGGED SET)$/});await save.click();await row.getByRole('button',{name:'UPDATE LOGGED SET'}).waitFor();};
 await log(0,1,b.effort.min);assert.equal(ledger(p).sessions[first.id].sets[b.id+':0'].weight,0);assert.equal(ledger(p).sessions[first.id].sets[b.id+':0'].reps,1);
 assert.equal(await row.getByTestId('adaptive-recorded-set').innerText(),'0 kg × 1 reps');
 const before=structuredClone(ledger(p).sessions[first.id].sets[b.id+':0']);await row.getByLabel(/weight kg/).fill('1.5');assert.deepEqual(ledger(p).sessions[first.id].sets[b.id+':0'],before);assert.equal(await row.getByTestId('adaptive-recorded-set').innerText(),'0 kg × 1 reps');
 await log(6,b.reps[1],b.effort.min);assert.equal(ledger(p).sessions[first.id].sets[b.id+':0'].weight,6);
 await row.getByRole('button',{name:'UNDO THIS SET'}).click();await row.getByRole('button',{name:'LOG SET'}).waitFor();assert.equal(ledger(p).sessions[first.id].sets[b.id+':0'],undefined);
 const done=await train(p,{kg:6,prescribedReserve:true});await finishAll(p);assert.equal(ledger(p).sessions[first.id].status,'completed');const old=structuredClone(ledger(p).sessions[first.id]);
 const later=ledger(p).plans[0].weeks.flatMap(x=>x.sessions).find(s=>s.date>first.date&&s.blocks.some(x=>x.id===b.id));assert.ok(later,'matching scheduled exercise needed');
 page=await p.reopen(later.date+'T09:00:00');await checks(page);await (await toWorkout(page)).getByRole('button',{name:'START WORKOUT'}).click();w=region(page,'Adaptive workout');await w.getByText(/\d+ of \d+ exercises logged/).first().waitFor();const next=Object.values(ledger(p).sessions).find(s=>s.status==='started');const match=next.dose.blocks.find(x=>x.id===b.id);assert.ok(match);art=cardOf(page,w,match);await openCard(art);row=art.locator('fieldset').first();
 const previous=art.getByTestId('adaptive-prior-record');assert.match(await previous.innerText(),/6 kg|3 kg/);assert.match(await previous.innerText(),/Last time/);
 await previous.scrollIntoViewIfNeeded();await p.shot('matching-prior-guidance');await row.scrollIntoViewIfNeeded();facts.ongoing=await bounds(page,row);await p.shot('ongoing-target');
 await log(0,1,b.effort.min);assert.equal(await row.getByTestId('adaptive-recorded-set').innerText(),'0 kg × 1 reps');facts.recorded=await bounds(page,row);await p.shot('recorded-low-zero');
 await stopEarly(region(page,'Your flexible training day'));const saved=structuredClone(ledger(p).sessions[next.id]);assert.equal(saved.status,'stopped');assert.equal(saved.sets[b.id+':0'].weight,0);assert.equal(saved.sets[b.id+':0'].reps,1);
 page=await p.reopen();assert.deepEqual(ledger(p).sessions[first.id],old);assert.deepEqual(ledger(p).sessions[next.id],saved);
 facts.zeroAndLowPreserved=true;facts.firstVisitSets=done.total;facts.previous=await old.sets[b.id+':0'].weight;console.log(JSON.stringify(facts));
});
await browser.close();for(const s of [native,live,web,previous,testApp])s?.close();
const failed=results.filter(r=>!r.ok).length;fs.writeFileSync(path.join(OUT,'iphone-bundle-proof.json'),JSON.stringify({note:'The built iPhone bundle on a stand-in for the iPhone. Not a real phone.',journeys:results.length,failed,results},null,1));
console.log(results.length+' journeys, '+failed+' failed');process.exitCode=failed?1:0;

