// Claude, Cycle 7. Three first-time setup journeys on the real setup screen, from the simplest choices to the most
// advanced, with an accessibility and effort audit at every screen. Invented athletes only; nothing is sent anywhere.
//   node setup-journeys.mjs <gallery url> <output folder>
// Run in the automated checks beside the gallery pictures (Playwright is installed outside the app's own
// dependencies there). It walks each journey twice: an ordinary phone, and the narrowest phone at the largest text.
//
// FAILS the run if: a journey cannot be finished and saved; the page logs an error; a control has no name; a control
// cannot be reached with the keyboard, or the keyboard order is not the reading order; text is under 14 px;
// anything is off the screen; a target is under 44 px; two controls on one screen share a name; focus is lost when
// the step changes or in the gym-day offer; or PREVIEW MY PLAN is disabled with no reason on the screen.
// REPORTS without failing: focus lost after saving the health check (that panel is not changed here), and how many
// screens of scrolling each step takes.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [url,outDir]=process.argv.slice(2);
if(!url||!outDir){console.error('usage: node setup-journeys.mjs <gallery url> <output folder>');process.exit(2);}
mkdirSync(outDir,{recursive:true});
const b=await chromium.launch({headless:true,...(existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{})});
// What is on the screen right now, judged the way a thumb, an eye and a screen reader would.
const audit=()=>{
 const root=document.querySelector('[data-gallery-scene]'),vw=document.documentElement.clientWidth,vh=window.innerHeight,faults=[];
 const say=(kind,el,extra={})=>faults.push({kind,what:(el.getAttribute?.('aria-label')||el.textContent||el.name||el.tagName).trim().replace(/\s+/g,' ').slice(0,60),...extra});
 const shown=el=>{const r=el.getBoundingClientRect(),st=getComputedStyle(el);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&!el.closest('[inert]');};
 const controls=[...root.querySelectorAll('button,select,input,textarea,summary,a[href]')].filter(shown);
 const nameOf=el=>{if(el.getAttribute('aria-label'))return el.getAttribute('aria-label');const by=el.getAttribute('aria-labelledby');if(by)return by.split(/\s+/).map(i=>document.getElementById(i)?.textContent||'').join(' ').trim();
  if(['INPUT','SELECT','TEXTAREA'].includes(el.tagName))return [...(el.labels||[])].map(l=>l.textContent).join(' ').trim();return (el.textContent||'').trim();};
 for(const el of controls){
  const r=el.getBoundingClientRect(),name=nameOf(el);
  if(!name)say('control-without-a-name',el,{tag:el.tagName});
  if(el.tagName==='INPUT'&&['checkbox','radio'].includes(el.type)){const box=(el.closest('label')||el).getBoundingClientRect();if(box.height<44)say('tick-target-under-44',el,{h:Math.round(box.height)});}
  else if(r.height<44||r.width<44)say('target-under-44',el,{w:Math.round(r.width),h:Math.round(r.height)});
  if(['INPUT','SELECT','TEXTAREA'].includes(el.tagName)&&!['checkbox','radio'].includes(el.type)&&parseFloat(getComputedStyle(el).fontSize)<16)say('entry-text-under-16',el);
  if(r.right>vw+1||r.left<-1)say('outside-screen',el);
 }
 for(const el of root.querySelectorAll('*')){if(!shown(el))continue;const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;
  if(parseFloat(getComputedStyle(el).fontSize)<14)say('text-under-14',el,{size:parseFloat(getComputedStyle(el).fontSize)});
  const g=document.createRange();g.selectNodeContents(el);const t=g.getBoundingClientRect();if(t.right>vw+1)say('text-outside-screen',el);}
 if(document.documentElement.scrollWidth>vw+1)faults.push({kind:'page-wider-than-screen'});
 // two controls with the same name on one screen are hard to tell apart by ear
 const names={};for(const el of controls){const n=nameOf(el);if(n)(names[n]=names[n]||[]).push(el);}
 const duplicates=Object.entries(names).filter(([,els])=>els.length>1).map(([n,els])=>n.slice(0,50)+' x'+els.length);
 const disabledMain=[...root.querySelectorAll('button:disabled')].filter(shown).map(el=>el.textContent.trim()).filter(t=>/CONTINUE|PREVIEW MY PLAN|CONFIRM PROGRAMME/.test(t));
 return {heightPx:document.documentElement.scrollHeight,screens:+(document.documentElement.scrollHeight/vh).toFixed(2),controls:controls.length,faults,duplicates,disabledMain,
  status:[...root.querySelectorAll('[role=status]')].filter(shown).map(e=>e.textContent.trim().slice(0,80)),alerts:[...root.querySelectorAll('[role=alert]')].filter(shown).map(e=>e.textContent.trim().slice(0,140)),
  headings:[...root.querySelectorAll('h1,h2,h3,h4')].filter(shown).map(h=>h.tagName+' '+h.textContent.trim().slice(0,50)),
  reasonShown:/Choose one of the two options above to carry on\.|Choose at least one combat day, or choose no combat training\./.test(root.innerText),
  focus:document.activeElement===document.body?'(nothing: focus was lost)':(document.activeElement.tagName+' '+nameOf(document.activeElement)).slice(0,70)};
};
// Tab through the screen from the top: is every usable control reached, and in reading order?
const tabOrder=async p=>{
 // Start from a marker placed before everything, so the count never depends on where focus happened to be.
 const want=await p.evaluate(()=>{document.activeElement?.setAttribute?.('data-had-focus','1');const m=document.createElement('button');m.id='tab-start';m.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.prepend(m);m.focus();
  return [...document.querySelector('[data-gallery-scene]').querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled),summary,a[href]')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&!el.closest('[inert]');}).map((el,i)=>{el.dataset.tabWant=i;return i;});});
 const got=[];for(let i=0;i<want.length*4+6;i++){await p.keyboard.press('Tab');const k=await p.evaluate(()=>document.activeElement?.dataset?.tabWant??null);if(k==null){if(got.length)break;continue;}if(got[got.length-1]!==Number(k))got.push(Number(k));}
 // Put focus back where the athlete had it, so the walk never changes what the next step sees.
 await p.evaluate(()=>{document.getElementById('tab-start')?.remove();document.querySelectorAll('[data-tab-want]').forEach(el=>delete el.dataset.tabWant);const had=document.querySelector('[data-had-focus]');document.activeElement?.blur?.();if(had){had.removeAttribute('data-had-focus');if(had!==document.body)had.focus?.({preventScroll:true});}});
 return {controls:want.length,reached:new Set(got).size,inReadingOrder:got.every((v,i)=>i===0||v>got[i-1])};
};
const journey=async(name,{experience,width=390,zoom='1',theme='dark',steps})=>{
 const ctx=await b.newContext({viewport:{width,height:844},hasTouch:true,colorScheme:theme});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,200)));p.on('console',m=>m.type()==='error'&&!/favicon\.ico/.test(m.location()?.url||'')&&errors.push(m.text().slice(0,200)));
 await p.goto(url+'?scene=setup-first&experience='+experience+'&zoom='+zoom+'&theme='+theme);await p.getByRole('status').first().waitFor();
 const J={name,experience,width,textSize:zoom==='1'?'normal':'largest',taps:0,screens:[],errors};
 const api={p,count:n=>{J.taps+=n;},
  tap:async n=>{await p.getByRole('button',{name:n,exact:true}).click();J.taps++;await p.waitForTimeout(120);},
  tick:async n=>{await p.getByLabel(n,{exact:true}).check();J.taps++;await p.waitForTimeout(80);},
  pick:async(n,label)=>{await p.getByRole('combobox',{name:n,exact:true}).selectOption({label});J.taps+=2;await p.waitForTimeout(100);},
  look:async label=>{const a=await p.evaluate(audit),t=await tabOrder(p);J.screens.push({label,tapsSoFar:J.taps,...a,keyboard:t});}};
 try{await steps(api);}catch(e){J.stoppedAt=String(e.message||e).split('\n')[0].slice(0,200);}
 J.saved=(await p.evaluate(()=>window.__SETUP_SAVED__||0))===1;
 await ctx.close();return J;
};
const finish=async(a,J)=>{
 const region=a.p.getByRole('region',{name:'Your training preview'});
 const selects=await region.getByRole('combobox').all();for(const s of selects){const opts=await s.locator('option').allTextContents();const no=opts.find(o=>/^No\b/.test(o));if(no){await s.selectOption({label:no});a.count(2);}}
 await a.p.waitForTimeout(100);
 if(await a.p.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK',exact:true}).count()){await a.tap('SAVE PRIVATE HEALTH CHECK');}
 await a.look('4 review, health check saved');
 const boxes=await region.getByRole('checkbox').all();for(const c of boxes){if(!(await c.isChecked())){await c.check();a.count(1);}}
 await a.p.waitForTimeout(100);await a.look('4 review, ready to confirm');
 if(await a.p.getByRole('button',{name:'CONFIRM PROGRAMME',exact:true}).isEnabled())await a.tap('CONFIRM PROGRAMME');await a.p.waitForTimeout(300);
};
const DEFS=[];
// 1. The simplest: new to training, two days, half an hour, no equipment, no combat.
DEFS.push(['simplest: new to training, bodyweight, two short days',{experience:'new',steps:async a=>{
 await a.look('1 gym week (empty)');await a.tap('Monday');await a.tap('Thursday');await a.pick('Time per gym visit','30 minutes');await a.look('1 gym week (chosen)');await a.tap('CONTINUE');
 await a.look('2 focus (empty)');await a.tap('BODYWEIGHT ONLY');await a.tick('I confirm the selected equipment is available (none is also valid)');await a.look('2 focus (chosen)');await a.tap('CONTINUE');
 await a.look('3 combat (nothing chosen yet)');await a.tap('NO COMBAT TRAINING OUTSIDE THE GYM');await a.look('3 combat (none chosen)');await a.tap('PREVIEW MY PLAN');await a.look('4 review (first sight)');await finish(a);}}]);
// 2. In between: some experience, dumbbells and a bench, three days of different lengths, strength.
DEFS.push(['middle: some experience, dumbbells and bench, different lengths, strength',{experience:'some',steps:async a=>{
 for(const d of ['Monday','Wednesday','Friday'])await a.tap(d);await a.tick('Different lengths on different days');await a.pick('Monday gym time','60 minutes');await a.pick('Friday gym time','90 minutes');await a.look('1 gym week (different lengths)');await a.tap('CONTINUE');
 await a.pick('Main training priority','Strength');await a.tap('DUMBBELLS + ADJUSTABLE BENCH');await a.tick('I confirm the selected equipment is available (none is also valid)');await a.look('2 focus (chosen)');await a.tap('CONTINUE');
 await a.tap('NO COMBAT TRAINING OUTSIDE THE GYM');await a.look('3 combat (none chosen)');await a.tap('PREVIEW MY PLAN');await a.look('4 review (first sight)');await finish(a);}}]);
// 3. The most advanced: experienced fighter, full gym reviewed item by item, explosive power, three combat days.
DEFS.push(['most advanced: experienced fighter, full gym, explosive power, three combat days',{experience:'experienced',steps:async a=>{
 for(const d of ['Monday','Wednesday','Saturday'])await a.tap(d);await a.pick('Time per gym visit','90 minutes');await a.tap('CONTINUE');
 await a.pick('Main training priority','Explosive power');await a.tap('FULL GYM — REVIEW EQUIPMENT');await a.look('2 focus (full gym open)');
 for(const item of ['Trap bar','Secure pull-up bar','I can already perform 6 controlled, pain-free pull-ups','Medicine ball','Suitable throwing wall','Clear exercise and landing space','I can already land and balance smoothly on two feet without pain','I can already perform 8 pain-free controlled bodyweight squats and stand briskly','A qualified coach has shown me safe barbell setup and I can perform the chosen light barbell lifts with control, including rack safeties where needed'])await a.tick(item);
 await a.tick('I confirm the selected equipment is available (none is also valid)');await a.look('2 focus (full gym ticked)');await a.tap('CONTINUE');
 await a.tap('CHOOSE MY COMBAT DAYS');await a.look('3 combat (days open, nothing chosen)');
 for(const [d,level,mins] of [['Tuesday','Hard sparring','90 min'],['Thursday','Hard sparring','90 min'],['Saturday','Moderate','60 min']]){await a.pick(d,level);await a.pick('Combat minutes on '+d,mins);}
 await a.look('3 combat (chosen)');await a.tap('PREVIEW MY PLAN');await a.look('4 review (first sight)');
 const offer=a.p.getByRole('complementary',{name:'Optional fighter schedule comparison'});if(await offer.count()){await offer.getByRole('button',{name:'CHECK AN ALTERNATIVE GYM DAY'}).click();a.count(1);await a.p.waitForTimeout(200);await a.look('4 review (gym-day offer open)');}
 await finish(a);}}]);
// The same three at the hardest size: narrow phone, largest text.
const out=[];
for(const [name,def] of DEFS)for(const [width,zoom] of [[390,'1'],[320,'1.32']])out.push(await journey(name,{...def,width,zoom}));
await b.close();
const HARD=['control-without-a-name','text-under-14','entry-text-under-16','outside-screen','text-outside-screen','page-wider-than-screen'];
const failures=[],known={focusLostAfterSavingTheHealthCheck:0};
for(const J of out){
 const who=J.name+' ('+J.width+' px, '+J.textSize+' text)';
 if(!J.saved)failures.push(who+': not saved'+(J.stoppedAt?' — stopped at: '+J.stoppedAt:''));
 if(J.errors.length)failures.push(who+': page errors: '+J.errors.slice(0,2).join(' | '));
 for(const s of J.screens){
  for(const f of s.faults)failures.push(who+', '+s.label+': '+f.kind+' — '+f.what);
  if(s.keyboard.reached<s.keyboard.controls)failures.push(who+', '+s.label+': keyboard reaches '+s.keyboard.reached+' of '+s.keyboard.controls+' controls');
  if(!s.keyboard.inReadingOrder)failures.push(who+', '+s.label+': keyboard order is not the reading order');
  // Focus must land on the step line after CONTINUE and PREVIEW MY PLAN, and on the answer in the gym-day offer.
  // Saving the health check still loses it (that panel is not changed here).
  if(s.focus.startsWith('(nothing')){if(s.label.includes('health check saved'))known.focusLostAfterSavingTheHealthCheck++;else if(!s.label.startsWith('1 gym week (empty)'))failures.push(who+', '+s.label+': focus was lost');}
  // A disabled main button is fine when the screen says what is missing; step 3 says nothing.
  if(s.disabledMain.includes('PREVIEW MY PLAN')&&!s.reasonShown)failures.push(who+', '+s.label+': PREVIEW MY PLAN is disabled and the screen does not say why');
  if(s.duplicates.length)failures.push(who+', '+s.label+': two controls share a name — '+s.duplicates.join(', '));
 }
}
const summary=out.map(J=>({journey:J.name,width:J.width,textSize:J.textSize,saved:J.saved,taps:J.taps,screens:J.screens.map(s=>({step:s.label,screensOfScrolling:s.screens,controls:s.controls,keyboard:s.keyboard.reached+'/'+s.keyboard.controls,focusAfter:s.focus}))}));
writeFileSync(join(outDir,'setup-journeys.json'),JSON.stringify({note:'Claude Cycle 7 setup journeys. Invented athletes. Synthetic check in a desktop browser at phone sizes; not a physical phone and not VoiceOver.',failures,knownFaultsReportedNotFailing:known,journeys:out},null,1));
for(const J of summary)console.log(JSON.stringify({journey:J.journey,width:J.width,textSize:J.textSize,saved:J.saved,taps:J.taps,tallestStepInScreens:Math.max(...J.screens.map(s=>s.screensOfScrolling))}));
console.log(JSON.stringify({failures:failures.length,knownFaultsReportedNotFailing:known}));
if(failures.length){for(const f of failures)console.error('FAIL '+f);process.exit(1);}
