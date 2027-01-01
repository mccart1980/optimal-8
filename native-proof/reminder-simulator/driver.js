/* Proof-only native WKWebView driver: actual Settings UI, OS pending requests via test collector. */
(()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const visible=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).display!=="none"&&getComputedStyle(e).visibility!=="hidden");
 const norm=v=>String(v||"").replace(/\s+/g," ").trim();
 const find=(selector,root=document)=>[...root.querySelectorAll(selector)].find(visible);
 const named=(name,root=document)=>[...root.querySelectorAll("button")].filter(visible).find(e=>norm(e.textContent)===name||norm(e.getAttribute("aria-label"))===name);
 const wait=async(fn,description,timeout=20000)=>{const from=performance.now();while(performance.now()-from<timeout){const x=fn();if(x)return x;await sleep(100);}throw Error("Timed out: "+description);};
 const tap=async e=>{e.scrollIntoView({block:"center",behavior:"instant"});e.click();await sleep(250);};
 const setValue=(e,value)=>{const prototype=e.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(prototype,"value").set.call(e,value);e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));};
 const pending=()=>window.__FIGHTER_REMINDER_PENDING__||[];
 const reminder=id=>pending().find(x=>x.id==="fighter.training.reminder.weekly");
 const timer=()=>pending().find(x=>x.id==="fighter.timer.end");
 const evidence={source:null,platform:"actual iPhone simulator / WKWebView + XCTest system permission tap",stages:[],passed:false,error:null};
 const step=(name,detail=null)=>{evidence.stages.push({name,detail});window.__FIGHTER_REMINDER_PROGRESS__=JSON.stringify(evidence);};
 async function run(){
  try{
   await wait(()=>typeof window.storage?.snapshot==="function","native store",30000);
   if((await storage.get("o8s-reminder-proof-fixture"))?.value!=="true")return;
   evidence.source=(await fetch("/fighter-product.json").then(r=>r.json())).commit;
   await wait(()=>find(".o8-root"),"app root",30000);
   const nav=await wait(()=>named("More",document.querySelector("nav")||document),"More tab");await tap(nav);
   await tap(await wait(()=>named("Settings")||[...document.querySelectorAll('[data-testid="more-menu"] button')].filter(visible).find(b=>norm(b.textContent).startsWith("Settings")),"Settings"));
   await tap(await wait(()=>find('[data-settings-category="reminders"]'),"Training reminders"));
   const ui=await wait(()=>find('[aria-label="Training reminders and milestones"]'),"reminder panel");
   await wait(()=>find('[data-testid="training-reminder-status"]')?.textContent.includes("off"),"default off");
   const day=ui.querySelector('select[aria-label="Reminder day"]'),time=ui.querySelector('input[aria-label="Reminder time"]');
   if(day.value!==""||time.value!==""||!named("SET WEEKLY REMINDER",ui).disabled||reminder())throw Error("New reminder not default off");
   const bridge=window.Capacitor?.Plugins?.FighterTimekeeper;
   if(!bridge)throw Error("Native bridge unavailable");
   const initial=await bridge.trainingReminderStatus();
   if(initial.scheduled!==false)throw Error("OS did not confirm default off");
   step("default off with blank choices",initial);
   await tap(named("VIEW SAVED-RECORD MILESTONES",ui));
   const mile=await wait(()=>find('[data-testid="training-milestones"]'),"saved milestones");
   if(!/1\s*fixed workout end entry/.test(norm(mile.textContent))||!/0\s*flexible workout records marked completed/.test(norm(mile.textContent)))throw Error("Unexpected saved record milestone "+norm(mile.textContent));
   step("factual milestones",norm(mile.textContent));
   setValue(day,"2");setValue(time,"07:30");
   await wait(()=>!named("SET WEEKLY REMINDER",ui).disabled,"chosen day/time");
   step("permission requested by explicit save");
   await tap(named("SET WEEKLY REMINDER",ui));
   await wait(()=>find('[data-testid="training-reminder-status"]')?.textContent.includes("scheduled"),"real OS permission and reminder schedule",45000);
   let req=await wait(()=>{const r=reminder();return r?.weekday===2&&r.hour===7&&r.minute===30&&r.repeats?r:null;},"actual OS weekly request");
   if(req.body!=="A reminder you scheduled. Check your plan when convenient.")throw Error("Notification body not neutral");
   step("OS schedule confirmed",req);
   const timerResult=await bridge.scheduleEnd({endAt:Date.now()+3600000,rest:true});
   if(timerResult?.scheduled!==true)throw Error("Native timer failed to schedule");
   await wait(()=>timer(),"actual OS timer request");
   step("timer pending alongside reminder",pending());
   setValue(day,"5");setValue(time,"18:45");await tap(named("CHANGE REMINDER",ui));
   req=await wait(()=>{const r=reminder();return r?.weekday===5&&r.hour===18&&r.minute===45&&r.repeats&&timer()?r:null;},"changed reminder, timer preserved");
   if(pending().filter(x=>x.id==="fighter.training.reminder.weekly").length!==1)throw Error("Extra reminder");
   step("changed exactly one reminder; timer preserved",pending());
   await wait(()=>named("TURN REMINDER OFF",ui)&&!named("TURN REMINDER OFF",ui).disabled,"cancel available");
   await tap(named("TURN REMINDER OFF",ui));
   await wait(()=>!reminder()&&timer()&&find('[data-testid="training-reminder-status"]')?.textContent.includes("off"),"reminder canceled, timer preserved");
   step("cancel confirmed; timer preserved",pending());
   setValue(day,"3");setValue(time,"09:00");await tap(named("SET WEEKLY REMINDER",ui));
   await wait(()=>reminder()?.weekday===3,"reschedule before youth gate");
   const st=JSON.parse((await storage.get("o8s-settings")).value);
   await storage.set("o8s-settings",JSON.stringify({...st,ageGiven:17,athleteProfile:{...st.athleteProfile,age:17}}));
   const youthStatus=await bridge.trainingReminderStatus();
   if(youthStatus.scheduled!==false)throw Error("Youth status scheduled");
   await wait(()=>!reminder()&&timer(),"native youth cancel; timer preserved");
   let rejected=false;try{await bridge.setTrainingReminder({weekday:3,hour:9,minute:0});}catch{rejected=true;}
   if(!rejected)throw Error("Native youth reminder not rejected");
   step("native saved age gate; timer preserved",pending());
   await storage.set("o8s-settings",JSON.stringify(st));
   await bridge.cancelEnd();
   await wait(()=>!timer()&&!reminder(),"clean disposable simulator notifications");
   evidence.passed=true;
  }catch(e){evidence.error=String(e);evidence.visibleText=norm(document.body.textContent).slice(0,1000);}
  window.__FIGHTER_REMINDER_RESULT__=JSON.stringify(evidence);
  const marker=document.createElement("div");marker.style.cssText="position:fixed;top:70px;left:5px;z-index:99999;background:#fff;color:#000;padding:8px";marker.textContent=evidence.passed?"Native reminder proof passed":"Native reminder proof failed";marker.setAttribute("role","status");document.body.appendChild(marker);
 }
 if(document.readyState==="loading")window.addEventListener("DOMContentLoaded",()=>run(),{once:true});else run();
})();
