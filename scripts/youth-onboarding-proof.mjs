// Native-mode browser proof for the isolated youth onboarding changes. All people and histories are invented.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {serve,Phone} from './iphone-bundle-harness.mjs';
import {WEEKDAYS,movesFor} from '../src/youth-pathway/youth-kit.js';
import {HEALTH,addDays} from '../src/youth-pathway/youth-intake.js';
import {checkYouthPlan} from '../src/youth-pathway/youth-check.js';
import {YOUTH_KEY,emptyYouth,makePlan,savedYouth,logSession} from '../src/youth-pathway/youth-store.js';
const [betaDir,personalDir,out]=process.argv.slice(2),{chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_FROM||process.cwd())+'/')('playwright');
const beta=await serve(betaDir),personal=await serve(personalDir),browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
fs.mkdirSync(out,{recursive:true});const results=[];
const noOverflow=async page=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'horizontal overflow');
const noAdult=async page=>{assert.equal(await page.locator('nav').count(),0);assert.equal(await page.getByText('TEST APP · invited adults only',{exact:true}).count(),0);};
async function selected(button){assert.equal(await button.getAttribute('aria-pressed'),'true');const t=await button.evaluate(async el=>{const snapshot=()=>({text:el.textContent,bg:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,border:getComputedStyle(el).borderTopWidth});for(let i=0;i<30;i++){const x=snapshot();if(x.bg==='rgb(154, 198, 212)'&&x.color==='rgb(12, 13, 16)')return x;await new Promise(r=>setTimeout(r,25));}return snapshot();});assert.match(t.text,/✓/);assert.equal(t.bg,'rgb(154, 198, 212)');assert.equal(t.color,'rgb(12, 13, 16)');assert.equal(t.border,'2px');}
async function setup(p,age,sport,audit=false){
 let page=await p.open(),actions=0,audits=0;const click=async (b,negative=false)=>{await b.click();negative?audits++:actions++;},fill=async(x,v,negative=false)=>{await x.fill(v);negative?audits++:actions++;};
 const ageGate=page.getByTestId('age-gate');await ageGate.waitFor();await fill(ageGate.getByLabel('Your age'),String(age));await click(ageGate.getByRole('button',{name:'CONTINUE'}));
 const shell=page.getByTestId('youth-shell');await shell.waitFor();await shell.getByText('Your training, around your sport',{exact:true}).waitFor();await noAdult(page);await noOverflow(page);await p.shot('fresh');
 const b=n=>shell.getByRole('button',{name:n,exact:true}),g=n=>shell.getByRole('group',{name:n,exact:true}),pick=async(name,answer,negative=false)=>click(g(name).getByRole('button',{name:answer,exact:true}),negative);
 const club=sport==='combat';
 await pick('Sport',club?'Boxing, kickboxing, Muay Thai, K1 or MMA':'No club or sport right now');await selected(g('Sport').getByRole('button',{name:club?'Boxing, kickboxing, Muay Thai, K1 or MMA':'No club or sport right now'}));
 if(club)await click(shell.getByLabel(/My coach agrees/));await click(shell.getByLabel(/A parent or carer knows/));
 if(audit){await pick(HEALTH[0].ask,'Yes',true);assert.equal(await b('I have read all five and none apply to me').isDisabled(),true);await selected(g(HEALTH[0].ask).getByRole('button',{name:'Yes',exact:true}));await pick(HEALTH[0].ask,'No',true);}
 await click(b('I have read all five and none apply to me'));for(const q of HEALTH)assert.equal(await g(q.ask).getByRole('button',{name:'No',exact:true}).getAttribute('aria-pressed'),'true');
 await pick('Head knock','No');await selected(g('Head knock').getByRole('button',{name:'No',exact:true}));await p.shot('selected-health');await click(b('NEXT'));
 if(club){
  await pick('Schedule','No, they change');await pick('Tuesday fight training','Hard');const x=g('Tuesday fight training').locator('..').getByLabel('Minutes');
  assert.equal(await x.inputValue(),'');await click(b('NEXT'),true);await shell.getByText(/Enter 15 to 240 whole minutes for each sport session/).waitFor();await pick('Tuesday session duration','60');assert.equal(await x.inputValue(),'60');await x.focus();await x.press('End');await x.press('Backspace');assert.equal(await x.inputValue(),'6');await x.press('Backspace');assert.equal(await x.inputValue(),'');await click(b('NEXT'),true);await shell.getByText(/Enter 15 to 240 whole minutes for each sport session/).waitFor();assert.equal(await x.getAttribute('aria-invalid'),'true');
  await x.focus();await page.keyboard.type('9');assert.equal(await x.inputValue(),'9');await page.keyboard.type('0');assert.equal(await x.inputValue(),'90');actions++;await selected(g('Tuesday session duration').getByRole('button',{name:'90',exact:true}));await pick('Tuesday fight training','Medium',true);assert.equal(await x.inputValue(),'90');await pick('Tuesday fight training','Hard',true);
  await pick('Thursday fight training','Medium');const y=g('Thursday fight training').locator('..').getByLabel('Minutes');assert.equal(await y.inputValue(),'');await paste90(y,page);actions++;assert.equal(await y.inputValue(),'90');
  await fill(shell.getByLabel('Rounds in your fights'),'3');await pick('Round length','3 min');await pick('Rest between rounds','1 min');
 }
 assert.equal(await g('Fitness check').getByRole('button',{name:'No check'}).getAttribute('aria-pressed'),'true');await click(b('NEXT'));
 for(const d of club?['Wednesday','Saturday']:['Tuesday','Saturday'])await pick(d+' extra time','20 min');
 await selected(g((club?'Wednesday':'Tuesday')+' extra time').getByRole('button',{name:'20 min'}));assert.equal(await g('Mornings').getByRole('button',{name:'No'}).getAttribute('aria-pressed'),'true');
 await pick('Focus','A bit of everything');await noOverflow(page);await click(b('NEXT'));
 await click(g('Space').getByRole('button').first());await pick('Safe place to run','No');
 if(audit){await click(b('NEXT'),true);await shell.getByText('Choose No equipment or select the equipment you can really use.',{exact:true}).waitFor();await shell.getByText('4 of 6',{exact:true}).waitFor();await click(b('Choose equipment'),true);await click(shell.getByLabel('Dumbbells',{exact:true}),true);await click(b('NEXT'),true);await shell.getByText('5 of 6',{exact:true}).waitFor();await click(b('BACK'),true);}
 await click(b('No equipment'));await selected(b('No equipment'));await p.shot('kit');await click(b('NEXT'));
 await pick('Keep my own runs','No');await pick('Running','Use another for now');await click(b('NEXT'));await click(b('Use simpler options for unanswered movements'));
 await fill(shell.getByLabel('Good push-ups in a row, from your toes'),'0');await click(b('SEE MY PLAN'));await shell.getByText('Your first week is ready to review',{exact:true}).waitFor();await noOverflow(page);await p.shot('first-plan');assert.equal(await b('USE THIS PLAN').isDisabled(),true);
 await click(shell.getByLabel(club?/My coach and a parent or carer have read this plan/:/A parent or carer has read this plan/));await click(b('USE THIS PLAN'));await b('CHANGE MY ANSWERS').or(page.getByRole('region',{name:'Your days this week'})).first().waitFor();const rec=p.record(YOUTH_KEY);
 assert.equal(rec.answers.pushups,0);assert.deepEqual(rec.answers.kit,[]);assert.equal(rec.answers.moves.running,'other');assert.equal(rec.answers.moves.lunge,'other');assert.equal(rec.answers.moves.landing,'other');assert.equal(rec.answers.moves.pushup,'other');assert.equal(rec.answers.health,undefined);assert.deepEqual(checkYouthPlan(rec.plan,rec.plan.profile),[]);if(club){assert.equal(rec.answers.combat.tue.minutes,90);assert.equal(rec.answers.combat.thu.minutes,90);}
 return {rec,actions,audits,firstWeekSessions:rec.plan.weeks[0].sessions.length};
}
async function paste90(input,page){await page.context().grantPermissions(['clipboard-read','clipboard-write']);await page.evaluate(()=>navigator.clipboard.writeText('90'));await input.evaluate(el=>{el.dataset.pasted='no';el.addEventListener('paste',()=>{el.dataset.pasted='yes';},{once:true});});await input.focus();await input.press('ControlOrMeta+A');await page.keyboard.press('ControlOrMeta+V');assert.equal(await input.inputValue(),'90');assert.equal(await input.getAttribute('data-pasted'),'yes');}
try{
 for(const [age,sport,width,audit] of [[16,'none',320,true],[17,'combat',390,false]]){
  const p=new Phone(browser,beta,{now:'2027-01-02T09:00:00',width,height:844,shots:out,name:'fresh-'+sport});
  try{const r=await setup(p,age,sport,audit);results.push({age,sport,width,routeActions:r.actions,auditActions:r.audits,firstWeekSessions:r.firstWeekSessions,passed:true});assert.deepEqual(p.problems,[]);
   if(sport==='combat'){
    // Use a synthetic saved log, not an actual previous athlete record. Edit the real week screen and verify the old work is retained.
    let rec=r.rec;const first=rec.plan.weeks[0].sessions[0];assert.ok(first);rec=logSession(rec,first,{done:true,effort:5,pain:false});await p.close();p.disk[YOUTH_KEY]=JSON.stringify(rec);p.now=first.date+'T12:00:00';let page=await p.open();const edit=page.getByRole('region',{name:'Your days this week'});await edit.waitFor();
    const group=edit.getByRole('group',{name:'Monday fight training',exact:true});await group.getByRole('button',{name:'Hard',exact:true}).click();const x=group.locator('..').getByLabel('Minutes');assert.equal(await x.inputValue(),'');await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.getByText(/Enter 15 to 240 whole minutes/).waitFor();assert.deepEqual(p.record(YOUTH_KEY),rec);await edit.getByRole('group',{name:'Monday session duration'}).getByRole('button',{name:'60',exact:true}).click();assert.equal(await x.inputValue(),'60');await x.focus();await x.press('End');await x.press('Backspace');await x.press('Backspace');assert.equal(await x.inputValue(),'');await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.getByText(/Enter 15 to 240 whole minutes/).waitFor();assert.deepEqual(p.record(YOUTH_KEY),rec);
    await x.focus();await page.keyboard.type('9');assert.equal(await x.inputValue(),'9');await page.keyboard.type('0');assert.equal(await x.inputValue(),'90');await paste90(x,page);await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.waitFor({state:'detached'});const saved=p.record(YOUTH_KEY);assert.equal(saved.plan.weeks[0].combat.mon.minutes,90);assert.deepEqual(saved.log,rec.log);assert.deepEqual(saved.plan.weeks.slice(1),rec.plan.weeks.slice(1));assert.deepEqual(saved.plan.weeks[0].sessions.find(s=>s.id===first.id),first);await p.shot('weekly-saved');page=await p.reopen();await page.getByTestId('youth-shell').waitFor();assert.equal(p.record(YOUTH_KEY).plan.weeks[0].combat.mon.minutes,90);results.push({weeklyMinutes:90,historyPreserved:true,reopen:true,passed:true});
   }
  }finally{await p.context?.close();}
 }
 const younger=new Phone(browser,beta,{now:'2027-01-02T09:00:00',width:320,shots:out,name:'under16'});let page=await younger.open();await page.getByLabel('Your age').fill('15');await page.getByRole('button',{name:'CONTINUE'}).click();await page.getByText('Not open yet',{exact:true}).waitFor();await noAdult(page);await younger.context.close();
 const own=new Phone(browser,personal,{now:'2027-01-02T09:00:00',name:'personal'});page=await own.open();await page.getByLabel('Your age').fill('30');await page.getByRole('button',{name:'CONTINUE'}).click();await page.getByTestId('welcome').waitFor();assert.equal(await page.getByTestId('test-app').count(),0);assert.equal(await page.getByText('Your training, around your sport',{exact:true}).count(),0);await own.context.close();results.push({under16Closed:true,personalUnchanged:true,passed:true});
 console.log(JSON.stringify({passed:true,results},null,2));fs.writeFileSync(path.join(out,'youth-onboarding-proof.json'),JSON.stringify({passed:true,results},null,2));
}finally{await browser.close();beta.close();personal.close();}
