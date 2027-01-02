// Exact native-mode browser proof. Invented people only; no real exercise, data or network service.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
import {serve,Phone} from './iphone-bundle-harness.mjs';
import {HEALTH} from '../src/youth-pathway/youth-intake.js';
import {checkYouthPlan} from '../src/youth-pathway/youth-check.js';
import {YOUTH_KEY,logSession} from '../src/youth-pathway/youth-store.js';
const [betaDir,personalDir,out]=process.argv.slice(2),{chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_FROM||process.cwd())+'/')('playwright');
const beta=await serve(betaDir),personal=await serve(personalDir),browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
fs.mkdirSync(out,{recursive:true});const results=[];
async function selected(btn){assert.equal(await btn.getAttribute('aria-pressed'),'true');const v=await btn.evaluate(e=>({text:e.textContent,bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color,border:getComputedStyle(e).borderTopWidth,transition:getComputedStyle(e).transitionDuration}));assert.match(v.text,/✓/);assert.equal(v.bg,'rgb(154, 198, 212)');assert.equal(v.fg,'rgb(12, 13, 16)');assert.equal(v.border,'2px');assert.equal(v.transition,'0s');}
async function paste90(input,page){await page.context().grantPermissions(['clipboard-read','clipboard-write']);await page.evaluate(()=>navigator.clipboard.writeText('90'));await input.evaluate(el=>{el.dataset.pasted='no';el.addEventListener('paste',()=>{el.dataset.pasted='yes';},{once:true});});await input.focus();await input.press('ControlOrMeta+A');await page.keyboard.press('ControlOrMeta+V');assert.equal(await input.inputValue(),'90');assert.equal(await input.getAttribute('data-pasted'),'yes');}
async function setup(p,age,club){
 let page=await p.open(),actions=0,audits=0,measurements=[];const click=async(b,negative=false)=>{await b.click();negative?audits++:actions++;},fill=async(x,v,negative=false)=>{await x.fill(v);negative?audits++:actions++;};
 const ageGate=page.getByTestId('age-gate');await ageGate.waitFor();await fill(ageGate.getByLabel('Your age'),String(age));await click(ageGate.getByRole('button',{name:'CONTINUE'}));
 const shell=page.getByTestId('youth-shell');await shell.waitFor();const region=shell.getByRole('region',{name:'Youth training questions'});const b=n=>shell.getByRole('button',{name:n,exact:true}),g=n=>shell.getByRole('group',{name:n,exact:true}),pick=(name,answer,negative=false)=>click(g(name).getByRole('button',{name:answer,exact:true}),negative);
 const snapshot=async(name)=>{await region.waitFor();const m=await region.evaluate(e=>({words:e.innerText.trim().split(/\s+/).length,phoneLengths:Number((e.scrollHeight/window.innerHeight).toFixed(2)),overflow:document.documentElement.scrollWidth>window.innerWidth+1}));assert.equal(m.overflow,false);measurements.push({name,...m});await p.shot(name);};
 await shell.getByText('Your training, around your sport',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);await pick('Sport',club?'Boxing, kickboxing, Muay Thai, K1 or MMA':'No club or sport right now');await selected(g('Sport').getByRole('button',{name:club?'Boxing, kickboxing, Muay Thai, K1 or MMA':'No club or sport right now'}));await snapshot('01-sport');await click(b('NEXT'));
 if(club){await pick('Sport days','Tuesday');await pick('Tuesday fight training','Hard');await pick('Sport days','Thursday');await pick('Thursday fight training','Medium');await click(b('Different on some days'),true);
  const x=shell.getByLabel('Tuesday sport minutes',{exact:true});assert.equal(await x.inputValue(),'');await click(b('NEXT'),true);await shell.getByText(/Enter 15 to 240 whole minutes/).waitFor();
  await pick('Usual sport duration','60');assert.equal(await x.inputValue(),'60');await x.focus();await x.press('End');await x.press('Backspace');assert.equal(await x.inputValue(),'6');await x.press('Backspace');assert.equal(await x.inputValue(),'');await x.focus();await page.keyboard.type('9');assert.equal(await x.inputValue(),'9');await page.keyboard.type('0');assert.equal(await x.inputValue(),'90');actions++;await paste90(shell.getByLabel('Thursday sport minutes',{exact:true}),page);actions++;
  await pick('Schedule','They change');await pick('Fight round format','3 × 3 min');
 }
 await pick('Keep my own runs','No');await snapshot('02-existing-week');await click(b('NEXT'));
 await pick('Focus','A bit of everything');for(const d of club?['Wednesday','Saturday']:['Tuesday','Saturday'])await pick('Extra training days',d);await pick('Usual extra duration','20 min');await selected(g('Usual extra duration').getByRole('button',{name:'20 min'}));await snapshot('03-extra-days');await click(b('NEXT'));
 await click(g('Space').getByRole('button').first());await pick('Safe place to run','No');
 if(!club){await click(b('NEXT'),true);await shell.getByText(/Choose No equipment or select the equipment/).waitFor();await shell.getByText('4 of 6',{exact:true}).waitFor();}
 await click(b('No equipment'));await selected(b('No equipment'));await snapshot('04-kit');await click(b('NEXT'));
 await click(b('Use simpler options for unanswered movements'));await pick('Good push-ups','0');await selected(g('Good push-ups').getByRole('button',{name:'0',exact:true}));await snapshot('05-movements');await click(b('NEXT'));
 assert.equal(await shell.getByRole('button',{name:/none apply/i}).count(),0);
 for(const q of HEALTH)await pick(q.ask,'No');await pick('Head knock','No');
 if(!club){await pick(HEALTH[0].ask,'Yes',true);await click(b('SEE MY PLAN'),true);await shell.getByRole('alert').waitFor();assert.equal(await b('USE THIS PLAN').count(),0);await pick(HEALTH[0].ask,'No',true);}
 await snapshot('06-health');await click(b('SEE MY PLAN'));await shell.getByRole('heading',{name:'Your first week'}).waitFor();await p.shot('07-preview');
 assert.equal(await b('USE THIS PLAN').isDisabled(),true);assert.equal(p.record(YOUTH_KEY)?.plan??null,null);
 await click(shell.getByLabel(/A parent or carer has read this plan/));if(club){assert.equal(await b('USE THIS PLAN').isDisabled(),true);await click(shell.getByLabel(/My coach has read this plan/));}await click(b('USE THIS PLAN'));await b('CHANGE MY ANSWERS').or(page.getByRole('region',{name:'Your days this week'})).first().waitFor();
 const rec=p.record(YOUTH_KEY);assert.equal(rec.answers.pushups,0);assert.deepEqual(rec.answers.kit,[]);for(const m of ['running','lunge','landing','pushup'])assert.equal(rec.answers.moves[m],'other');assert.equal(rec.answers.health,undefined);assert.deepEqual(checkYouthPlan(rec.plan,rec.plan.profile),[]);assert.ok(rec.plan.weeks[0].sessions.length);if(club){assert.equal(rec.answers.combat.tue.minutes,90);assert.equal(rec.answers.combat.thu.minutes,90);}
 return {rec,actions,audits,measurements,words:measurements.reduce((n,x)=>n+x.words,0),maxPhoneLengths:Math.max(...measurements.map(x=>x.phoneLengths))};
}
try{
 for(const [age,club,width] of [[16,false,320],[17,true,390]]){
  const p=new Phone(browser,beta,{now:'2027-01-02T09:00:00',width,height:844,shots:out,name:club?'club':'no-club'});
  try{
   const r=await setup(p,age,club);results.push({age,club,width,routeActions:r.actions,auditActions:r.audits,words:r.words,maxPhoneLengths:r.maxPhoneLengths,measurements:r.measurements,weekSessions:r.rec.plan.weeks[0].sessions.length,passed:true});
   const first=r.rec.plan.weeks[0].sessions[0];assert.ok(first);
   if(!club){
    let page=await p.reopen(first.date+'T09:00:00');await page.getByText('Before you start',{exact:true}).waitFor();const gate=page.getByText('Before you start',{exact:true}).locator('..');for(const q of await gate.getByRole('group').all()){const no=q.getByRole('button',{name:'No',exact:true});if(await no.count())await no.click();}
    await page.getByText('Good to go.',{exact:true}).waitFor();await page.getByRole('group',{name:'Effort',exact:true}).getByRole('button',{name:'5',exact:true}).click();await page.getByRole('group',{name:'Pain',exact:true}).getByRole('button',{name:'No',exact:true}).click();await page.getByRole('button',{name:'FINISH',exact:true}).click();
    await page.getByText('Done for today',{exact:true}).waitFor();await page.getByText('1 of '+r.rec.plan.weeks[0].sessions.length+' extra sessions completed this week.',{exact:true}).waitFor();await page.getByText(/^Next: /).waitFor();assert.equal(p.record(YOUTH_KEY).log[first.id].done,true);await p.shot('first-finished');results.push({firstWorkoutSaved:true,nextShown:true,offlineNativeBridge:true});
   }else{
    const rec=logSession(r.rec,first,{done:true,effort:5,pain:false});await p.close();p.disk[YOUTH_KEY]=JSON.stringify(rec);p.now=first.date+'T12:00:00';let page=await p.open();const edit=page.getByRole('region',{name:'Your days this week'});await edit.waitFor();
    const group=edit.getByRole('group',{name:'Monday fight training',exact:true});await group.getByRole('button',{name:'Hard',exact:true}).click();const input=group.locator('..').getByLabel('Minutes');assert.equal(await input.inputValue(),'');await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.getByText('Enter 15 to 240 whole minutes for each sport session before continuing.',{exact:true}).waitFor();assert.deepEqual(p.record(YOUTH_KEY),rec);
    await edit.getByRole('group',{name:'Monday session duration'}).getByRole('button',{name:'60',exact:true}).click();assert.equal(await input.inputValue(),'60');await input.focus();await input.press('End');await input.press('Backspace');await input.press('Backspace');assert.equal(await input.inputValue(),'');await paste90(input,page);await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.waitFor({state:'detached'});const n=p.record(YOUTH_KEY);assert.equal(n.plan.weeks[0].combat.mon.minutes,90);assert.deepEqual(n.log,rec.log);assert.deepEqual(n.plan.weeks.slice(1),rec.plan.weeks.slice(1));assert.deepEqual(n.plan.weeks[0].sessions.find(s=>s.id===first.id),first);await p.shot('weekly-saved');page=await p.reopen();await page.getByTestId('youth-shell').waitFor();assert.equal(p.record(YOUTH_KEY).plan.weeks[0].combat.mon.minutes,90);results.push({weeklyMinutes:90,historyPreserved:true,reopen:true});
   }assert.deepEqual(p.problems,[]);
  }finally{await p.context?.close();}
 }
 const younger=new Phone(browser,beta,{now:'2027-01-02T09:00:00',width:320});let page=await younger.open();await page.getByLabel('Your age').fill('15');await page.getByRole('button',{name:'CONTINUE'}).click();await page.getByText('Not open yet',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);await younger.context.close();
 const own=new Phone(browser,personal,{now:'2027-01-02T09:00:00'});page=await own.open();await page.getByLabel('Your age').fill('30');await page.getByRole('button',{name:'CONTINUE'}).click();await page.getByTestId('welcome').waitFor();assert.equal(await page.getByTestId('test-app').count(),0);assert.equal(await page.getByText('Your training, around your sport',{exact:true}).count(),0);await own.context.close();results.push({under16Closed:true,personalUnchanged:true});
 console.log(JSON.stringify({passed:true,results},null,2));fs.writeFileSync(path.join(out,'youth-onboarding-proof.json'),JSON.stringify({passed:true,results},null,2));
}finally{await browser.close();beta.close();personal.close();}
