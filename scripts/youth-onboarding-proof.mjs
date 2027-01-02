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
 if(club){await pick('Sport days','Tuesday');assert.equal(await g('Tuesday fight training').getByRole('button',{name:'Not sure',exact:true}).getAttribute('aria-pressed'),'false');await pick('Tuesday fight training','Hard');await pick('Sport days','Thursday');await pick('Thursday fight training','Medium');await click(b('Different on some days'),true);
  const x=shell.getByLabel('Tuesday sport minutes',{exact:true});assert.equal(await x.inputValue(),'');await click(b('NEXT'),true);await shell.getByText(/Enter 15 to 240 whole minutes/).waitFor();
  await pick('Usual sport duration','60');assert.equal(await x.inputValue(),'60');await x.focus();await x.press('End');await x.press('Backspace');assert.equal(await x.inputValue(),'6');await x.press('Backspace');assert.equal(await x.inputValue(),'');await x.focus();await page.keyboard.type('9');assert.equal(await x.inputValue(),'9');await page.keyboard.type('0');assert.equal(await x.inputValue(),'90');actions++;await paste90(shell.getByLabel('Thursday sport minutes',{exact:true}),page);actions++;
  await pick('Schedule','They change');await pick('Fight round format','3 × 3 min');
 }
 await pick('Keep my own runs','No');await snapshot('02-existing-week');await click(b('NEXT'));
 await pick('Focus','A bit of everything');for(const d of club?['Wednesday','Saturday']:['Tuesday','Saturday'])await pick('Extra training days',d);await pick('Usual extra duration','20 min');await selected(g('Usual extra duration').getByRole('button',{name:'20 min'}));await snapshot('03-extra-days');await click(b('NEXT'));
 await click(g('Space').getByRole('button').first());await pick('Safe place to run','No');
 if(!club){await click(b('NEXT'),true);await shell.getByText(/Choose No equipment or select the equipment/).waitFor();await shell.getByText('4 of 6',{exact:true}).waitFor();}
 await click(b('No equipment'));await selected(b('No equipment'));await snapshot('04-kit');await click(b('NEXT'));
 for(const name of ['Running','Push-ups from the toes','Lunges and split squats','Small jumps and soft landings'])await g(name).waitFor();assert.equal(await g('Good push-ups').getByRole('button',{name:'0',exact:true}).getAttribute('aria-pressed'),'false');await click(b('Use simpler options for unanswered movements'));await pick('Good push-ups','0');await selected(g('Good push-ups').getByRole('button',{name:'0',exact:true}));await snapshot('05-movements');await click(b('NEXT'));
 assert.equal(await shell.getByRole('button',{name:/none apply/i}).count(),0);
 for(const q of HEALTH)await pick(q.ask,'No');await pick('Head knock','No');
 if(!club){await pick(HEALTH[0].ask,'Yes',true);await click(b('SEE MY PLAN'),true);await shell.getByRole('alert').waitFor();assert.equal(await b('USE THIS PLAN').count(),0);await pick(HEALTH[0].ask,'No',true);}
 await snapshot('06-health');await click(b('SEE MY PLAN'));await shell.getByRole('heading',{name:'Your first week'}).waitFor();await p.shot('07-preview');
 assert.equal(await b('USE THIS PLAN').isDisabled(),true);assert.equal(p.record(YOUTH_KEY)?.plan??null,null);
 await click(shell.getByLabel(/A parent or carer has read this plan/));if(club){assert.equal(await b('USE THIS PLAN').isDisabled(),true);await click(shell.getByLabel(/My coach has read this plan/));}assert.equal(await shell.getByTestId('youth-rules').getAttribute('open'),'');await click(b('USE THIS PLAN'));await b('CHANGE MY ANSWERS').or(page.getByRole('region',{name:'Your days this week'})).first().waitFor();
 const rec=p.record(YOUTH_KEY);assert.equal(rec.answers.pushups,0);assert.deepEqual(rec.answers.kit,[]);for(const m of ['running','lunge','landing','pushup'])assert.equal(rec.answers.moves[m],'other');assert.equal(rec.answers.health,undefined);assert.deepEqual(checkYouthPlan(rec.plan,rec.plan.profile),[]);assert.ok(rec.plan.weeks[0].sessions.length);assert.ok(rec.plan.weeks[0].sessions.every(s=>s.date>='2027-01-02'));if(club){assert.equal(rec.answers.combat.tue.minutes,90);assert.equal(rec.answers.combat.thu.minutes,90);}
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
    await page.getByText('Good to go.',{exact:true}).waitFor();await page.getByLabel(/I completed the whole session as written/).check();await page.getByRole('group',{name:'Effort',exact:true}).getByRole('button',{name:'5',exact:true}).click();await page.getByRole('group',{name:'Pain',exact:true}).getByRole('button',{name:'No',exact:true}).click();await page.getByRole('button',{name:'FINISH',exact:true}).click();
    await page.getByText('Done for today',{exact:true}).waitFor();await page.getByText('1 of '+r.rec.plan.weeks[0].sessions.length+' extra sessions completed this week.',{exact:true}).waitFor();await page.getByText(/^Next: /).waitFor();const e=p.record(YOUTH_KEY).log[first.id];assert.equal(e.done,true);assert.equal(e.reported,'all');assert.equal(e.minutes,null);assert.equal(e.did.length,e.planned.length);await p.shot('first-finished');results.push({firstWorkoutSaved:true,nextShown:true,offlineNativeBridge:true,wholeConfirmed:true,unknownDuration:true});
    const baseline=p.record(YOUTH_KEY), second=baseline.plan.weeks.flatMap(w=>w.sessions).find(s=>s.date>first.date&&s.blocks.length>1);
    assert.ok(second,'need actual multi-block session for partial log');
    for(const [kind,n,button,hasPain] of [['none',0,'SAVE NOT DONE',false],['partial',1,'SAVE PARTIAL',false],['all',-1,'FINISH',false],['partial',1,'SAVE AND STOP',true]]){
      await p.close();p.disk[YOUTH_KEY]=JSON.stringify(baseline);p.now=second.date+'T09:00:00';page=await p.open();const before=page.getByText('Before you start',{exact:true});await before.waitFor();for(const q of await before.locator('..').getByRole('group').all()){const no=q.getByRole('button',{name:'No',exact:true});if(await no.count())await no.click();}
      await page.getByText('Good to go.',{exact:true}).waitFor();const btns=await page.getByRole('button',{name:'DONE',exact:true}).all();assert.ok(btns.length>1);
      for(let i=0;i<(n===-1?btns.length:n);i++)await page.getByRole('button',{name:'DONE',exact:true}).first().click();
      if(n===-1)await page.getByRole('group',{name:'Effort',exact:true}).getByRole('button',{name:'5',exact:true}).click();
      await page.getByRole('group',{name:'Pain',exact:true}).getByRole('button',{name:hasPain?'Yes':'No'}).click();await page.getByRole('button',{name:button,exact:true}).click();
      await page.getByText(kind==='all'?'Done for today':kind==='partial'?'Partly completed today':'Left out today',{exact:true}).waitFor();
      const record=p.record(YOUTH_KEY),e=record.log[second.id];assert.equal(e.reported,kind);assert.equal(e.done,kind==='all');assert.equal(e.pain,hasPain);assert.equal(e.minutes,null);assert.equal(e.did.length,n===-1?btns.length:n);assert.equal(e.planned.length,btns.length);assert.deepEqual(record.log[first.id],baseline.log[first.id]);if(hasPain)assert.equal(record.dayCheck.stop,'pain');
      await p.shot('log-'+kind+(hasPain?'-pain':''));page=await p.reopen();await page.getByTestId('youth-shell').waitFor();assert.deepEqual(p.record(YOUTH_KEY).log[second.id],e);results.push({newLog:kind,pain:hasPain,reportedBlocks:e.did.length,plannedBlocks:e.planned.length,unknownDuration:true,reopen:true});
    }

   }else{
    const rec=logSession(r.rec,first,{done:true,effort:5,pain:false});await p.close();p.disk[YOUTH_KEY]=JSON.stringify(rec);p.now=first.date+'T12:00:00';let page=await p.open();const edit=page.getByRole('region',{name:'Your days this week'});await edit.waitFor();
    const group=edit.getByRole('group',{name:'Monday fight training',exact:true});await group.getByRole('button',{name:'Hard',exact:true}).click();const input=group.locator('..').getByLabel('Minutes');assert.equal(await input.inputValue(),'');await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.getByText('Enter 15 to 240 whole minutes for each sport session before continuing.',{exact:true}).waitFor();assert.deepEqual(p.record(YOUTH_KEY),rec);
    await edit.getByRole('group',{name:'Monday session duration'}).getByRole('button',{name:'60',exact:true}).click();assert.equal(await input.inputValue(),'60');await input.focus();await input.press('End');await input.press('Backspace');await input.press('Backspace');assert.equal(await input.inputValue(),'');await paste90(input,page);await edit.getByRole('button',{name:'SET THIS WEEK'}).click();await edit.waitFor({state:'detached'});const n=p.record(YOUTH_KEY);assert.equal(n.plan.weeks[0].combat.mon.minutes,90);assert.deepEqual(n.log,rec.log);assert.deepEqual(n.plan.weeks.slice(1),rec.plan.weeks.slice(1));assert.deepEqual(n.plan.weeks[0].sessions.find(s=>s.id===first.id),first);await p.shot('weekly-saved');page=await p.reopen();await page.getByTestId('youth-shell').waitFor();assert.equal(p.record(YOUTH_KEY).plan.weeks[0].combat.mon.minutes,90);results.push({weeklyMinutes:90,historyPreserved:true,reopen:true});
   }assert.deepEqual(p.problems,[]);
  }finally{await p.context?.close();}
 }
 // Real entrypoint for the three legitimate overloaded-week limits; no plan can be saved.
 for(const scenario of ['seven-sport','seven-runs','six-long']){
  const p=new Phone(browser,beta,{now:'2027-01-02T09:00:00',width:375,height:844,shots:out,name:scenario});try{
   const page=await p.open(),gate=page.getByTestId('age-gate');await gate.waitFor();await gate.getByLabel('Your age').fill('16');await gate.getByRole('button',{name:'CONTINUE'}).click();
   const shell=page.getByTestId('youth-shell'),b=n=>shell.getByRole('button',{name:n,exact:true}),g=n=>shell.getByRole('group',{name:n,exact:true}),pick=(name,label)=>g(name).getByRole('button',{name:label,exact:true}).click(),names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];await shell.waitFor();
   const runs=scenario==='seven-runs';await pick('Sport',runs?'No club or sport right now':'Boxing, kickboxing, Muay Thai, K1 or MMA');await b('NEXT').click();
   if(runs){await pick('Keep my own runs','Yes');for(const d of names){await shell.getByLabel(d+', minutes',{exact:true}).fill('40');await pick(d+' run','Hard: a race, intervals or a hill run');}}
   else {for(const d of names.slice(0,scenario==='six-long'?6:7)){await pick('Sport days',d);await pick(d+' fight training','Medium');}
     if(scenario==='six-long'){await pick('Usual sport duration','Other');await shell.getByLabel('Usual sport minutes',{exact:true}).fill('180');}else await pick('Usual sport duration','90');
     await pick('Schedule','Same days');await pick('Fight round format','3 × 3 min');await pick('Keep my own runs','No');}
   await b('NEXT').click();await pick('Focus','A bit of everything');await pick('Extra training days','Tuesday');await pick('Usual extra duration','20 min');
   for(const n of ['Yes','No'])assert.equal(await g('Mornings').getByRole('button',{name:n,exact:true}).getAttribute('aria-pressed'),'false');
   await b('NEXT').click();await shell.getByRole('alert').getByText(/morning on sport or run days/).waitFor();await pick('Mornings','No');
   await shell.getByText(scenario==='six-long'?/All your chosen extra days already have sport or runs/:/You already have sport or runs on every day/).waitFor();await p.shot('morning-no');
   await b('NEXT').click();await g('Space').getByRole('button').first().click();await pick('Safe place to run','No');await b('No equipment').click();await b('NEXT').click();
   await b('Use simpler options for unanswered movements').click();await pick('Good push-ups','0');await b('NEXT').click();for(const q of HEALTH)await pick(q.ask,'No');await pick('Head knock','No');await b('SEE MY PLAN').click();
   await shell.getByRole('heading',{name:'No extra training fits yet'}).waitFor();await shell.getByText(scenario==='six-long'?/Nothing has been added. That isn’t a mark against you/:/Nothing can be added safely/).waitFor();assert.equal(await b('USE THIS PLAN').count(),0);assert.equal(p.record(YOUTH_KEY)?.plan??null,null);await p.shot('no-extra');
   await shell.getByText('CHANGE MY ANSWERS',{exact:true}).click();await b('Your extra training').click();await g('Mornings').waitFor();assert.equal(await g('Mornings').getByRole('button',{name:'No',exact:true}).getAttribute('aria-pressed'),'true');assert.deepEqual(p.problems,[]);results.push({scenario,explicitMorning:true,calmLimit:true,noPlanSaved:true,changeAnswers:true});
  }finally{await p.context?.close();}
 }
 const younger=new Phone(browser,beta,{now:'2027-01-02T09:00:00',width:320});let page=await younger.open();await page.getByLabel('Your age').fill('15');await page.getByRole('button',{name:'CONTINUE'}).click();await page.getByText('Not open yet',{exact:true}).waitFor();assert.equal(await page.locator('nav').count(),0);await younger.context.close();
 const own=new Phone(browser,personal,{now:'2027-01-02T09:00:00'});page=await own.open();await page.getByLabel('Your age').fill('30');await page.getByRole('button',{name:'CONTINUE'}).click();await page.getByTestId('welcome').waitFor();assert.equal(await page.getByTestId('test-app').count(),0);assert.equal(await page.getByText('Your training, around your sport',{exact:true}).count(),0);await own.context.close();results.push({under16Closed:true,personalUnchanged:true});
 console.log(JSON.stringify({passed:true,results},null,2));fs.writeFileSync(path.join(out,'youth-onboarding-proof.json'),JSON.stringify({passed:true,results},null,2));
}finally{await browser.close();beta.close();personal.close();}
