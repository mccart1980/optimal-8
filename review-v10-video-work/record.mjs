import {chromium} from "playwright";
import {writeFileSync, mkdirSync} from "node:fs";
const OUT=process.cwd()+"/review-v10-video-work";
const FAST=process.argv.includes("--fast");
const sec=x=>FAST?Math.min(x,0.35)*1000:(x>8?x:Math.min(x,4.5))*1000;
const SPP = {booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const PREP = {...SPP,spp:false};
const settings = {macroBase:1,iron:false,sound:true,soundMode:"loud",autoRest:true,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:PREP},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};

const b=await chromium.launch({headless:true,ignoreDefaultArgs:["--mute-audio"],executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
const ctx=await b.newContext({viewport:{width:1240,height:1020},deviceScaleFactor:1,hasTouch:true,colorScheme:"dark",timezoneId:"Europe/London",serviceWorkers:"block"});
const page=await ctx.newPage();page.setDefaultTimeout(10000);
const origin=Date.now();
const frames=[];const screen=await ctx.newCDPSession(page);let frameIndex=0;
mkdirSync(OUT+"/recordings",{recursive:true});
screen.on("Page.screencastFrame",async evt=>{
 try{await screen.send("Page.screencastFrameAck",{sessionId:evt.sessionId});const ts=evt.metadata.timestamp?evt.metadata.timestamp*1000:Date.now();
 const file=String(frameIndex++).padStart(6,"0")+".jpg";writeFileSync(OUT+"/recordings/"+file,Buffer.from(evt.data,"base64"));frames.push({file,t:ts});
 }catch(e){console.log("Screencast",e.message)}
});
await screen.send("Page.startScreencast",{format:"jpeg",quality:73,maxWidth:1240,maxHeight:1020,everyNthFrame:2});

const errors=[];
page.on("pageerror",e=>{errors.push(e.message);console.log("PAGE ERROR",e.message)});
await ctx.addInitScript(({settings})=>{
 if(!["4173","4174","4176"].includes(location.port))return;
 const colour=location.port==="4173"?"silver":"fighter";
 const RealDate=Date, delta=RealDate.parse("2026-12-14T09:30:00Z")-RealDate.now();
 class DemoDate extends RealDate{constructor(...args){super(...(args.length?args:[RealDate.now()+delta]))}static now(){return RealDate.now()+delta}}
 window.Date=DemoDate;
 if(!sessionStorage.getItem("seeded")){sessionStorage.setItem("seeded","true");
localStorage.setItem("o8s-migrated","true");
      localStorage.setItem("o8s-settings",JSON.stringify({...settings,colours:colour}));
      localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60}));
      localStorage.setItem("o8s-maxhist",JSON.stringify([{lift:"squat",d:"2026-12-14",kg:140,src:"Example working max entry"},{lift:"squat",d:"2026-11-16",kg:130,src:"Example working max entry"},{lift:"bench",d:"2026-12-14",kg:100,src:"Example working max entry"},{lift:"bench",d:"2026-11-16",kg:95,src:"Example working max entry"}]));
      localStorage.setItem("o8s-log",JSON.stringify({"mSw3-sat-s_bj":{w:201,d:"2026-11-21"},"mSw6-sat-s_bj":{w:215,d:"2026-12-12"},"mSw3-sat-s_44":{w:2.65,d:"2026-11-21"},"mSw6-sat-s_44":{w:2.89,d:"2026-12-12"},"mSw3-mon-squat":{n:"Squat",d:"2026-11-16",sets:[{w:100,r:5,ok:true},{w:100,r:5,ok:true}]},"mSw6-mon-squat":{n:"Squat",d:"2026-12-07",sets:[{w:105,r:5,ok:true},{w:105,r:5,ok:true},{w:105,r:5,ok:true},{w:105,r:5,ok:true}]},"mSw6-mon-rdl":{n:"Romanian deadlift",d:"2026-12-07",sets:[{w:75,r:8,ok:true},{w:75,r:8,ok:true},{w:75,r:8,ok:true}]},"mSw7-mon-rdl":{n:"Romanian deadlift",d:"2026-12-14",sets:[{w:77.5,r:8,ok:true}]}}));
      localStorage.setItem("o8s-body",JSON.stringify([{d:"2026-11-16",wa:87},{d:"2026-12-14",wa:85}]));
      localStorage.setItem("o8s-morning",JSON.stringify({"2026-12-02":{kg:82.4,rhr:63,hrv:47},"2026-12-04":{kg:82.1,rhr:64,hrv:45},"2026-12-06":{kg:82.3,rhr:62,hrv:50},"2026-12-08":{kg:82.0,rhr:62,hrv:51},"2026-12-10":{kg:82.2,rhr:61,hrv:52},"2026-12-12":{kg:81.8,rhr:60,hrv:54},"2026-12-14":{kg:81.9,rhr:61,hrv:53}}));
      localStorage.setItem("o8s-eat",JSON.stringify({from:"2026-12-14",days:{"2026-12-14":[{id:"sample-breakfast",at:420,text:"Example breakfast",kcal:680,p:38,c:87,f:20,items:[]}]},foods:[],surplus:[]}));

    
 }
 // Show a visible tap ring in the recording. It is outside the app's logic.
 document.addEventListener("pointerdown",e=>{
   const ring=document.createElement("div");Object.assign(ring.style,{position:"fixed",left:e.clientX+"px",top:e.clientY+"px",width:"44px",height:"44px",transform:"translate(-50%,-50%)",border:"3px solid #a8e0f4",borderRadius:"50%",background:"rgba(148,211,240,.16)",boxShadow:"0 0 0 3px rgba(0,0,0,.65)",zIndex:"2147483647",pointerEvents:"none"});
   document.documentElement.appendChild(ring);setTimeout(()=>ring.remove(),700);
 },true);
 window.__wakeOutcomes=[];
 try{if(navigator.wakeLock?.request){const request=navigator.wakeLock.request.bind(navigator.wakeLock);
   navigator.wakeLock.request=async(...args)=>{try{const k=await request(...args);window.__wakeOutcomes.push("granted");return k}catch(e){window.__wakeOutcomes.push(e.name);throw e}};}}catch{}
 // Capture exact app WebAudio output, not replacement sounds.
 window.__reviewAudio=[];
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(dest,...args){
  const result=connect.call(this,dest,...args);
  try{
    if(dest instanceof AudioDestinationNode && this.context instanceof AudioContext){
      const c=this.context;
      if(!c.__reviewCapture){
        const md=c.createMediaStreamDestination(); const rec=new MediaRecorder(md.stream,{mimeType:"audio/webm;codecs=opus"});
        const o={md,rec,parts:[],start:null,ctx:c}; c.__reviewCapture=o; window.__reviewAudio.push(o);
        rec.ondataavailable=e=>{if(e.data.size)o.parts.push(e.data)};
        rec.onstart=()=>{o.start=performance.timeOrigin+performance.now();};
        const start=()=>{if(c.state==="running"&&rec.state==="inactive")rec.start(1000)};
        c.addEventListener("statechange",start);start();
      }
      connect.call(this,c.__reviewCapture.md);
    }
  }catch(e){console.log("Review audio capture:",String(e))}
  return result;
 };
},{settings});
const f=[page.frameLocator("#current"),page.frameLocator("#rev9"),page.frameLocator("#rev10")];
const ports=[4173,4174,4176];
const t=(i,id)=>f[i].getByTestId(id);
const nav=(i,name)=>f[i].getByRole("navigation",{name:"Tabs"}).getByRole("button",{name,exact:true});
const gym=i=>f[i].locator('[data-page="GYM"]');
const pause=async(s)=>page.waitForTimeout(sec(s));
const stages=[], audits=[], checks=[];
let stageCount=0;
const frame=i=>page.frames().find(x=>x.url().includes(":"+ports[i]+"/"));
async function audit(title){
  const a=await frame(2).evaluate(()=>{
    const bad=[];
    const zoom=Number(getComputedStyle(document.querySelector(".o8-root")||document.body).zoom)||1;
    const vw=innerWidth,vh=innerHeight;
    const visible=(r)=>r.width>0&&r.height>0&&r.right>0&&r.left<vw&&r.bottom>0&&r.top<vh;
    for(const e of document.querySelectorAll("body *")){
      if(e.closest(".o8-sr")||["SCRIPT","STYLE","NOSCRIPT"].includes(e.tagName))continue;
      if(!Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))continue;
      const r=e.getBoundingClientRect(),st=getComputedStyle(e);
      if(!visible(r)||st.visibility==="hidden"||st.display==="none"||st.opacity==="0")continue;
      const px=parseFloat(st.fontSize)*zoom;
      if(px<13.95)bad.push({tag:e.tagName,text:e.textContent.trim().slice(0,65),px,css:st.fontSize});
    }
    return {width:vw,scrollWidth:document.documentElement.scrollWidth,small:bad.slice(0,30),wake:window.__wakeOutcomes};
  });
  audits.push({title,...a});
  if(a.width!==375)throw Error("Expected 375 CSS px; got "+a.width);
  if(a.scrollWidth>a.width+2)throw Error("Horizontal overflow "+title+" "+a.scrollWidth+"/"+a.width);
  if(a.small.length)console.log("SMALL TEXT",title,JSON.stringify(a.small));
}
async function stage(title,note,wait=0){
 stageCount++;stages.push({title,timeMs:Date.now()-origin});
 console.log("STAGE",stageCount,title);
 await page.evaluate(({title,note})=>{document.querySelector("#step").textContent=title;document.querySelector("#note").textContent=note},{title,note});
 if(wait)await pause(wait);
 await audit(title);
 await page.screenshot({path:OUT+"/stage-"+String(stageCount).padStart(2,"0")+".png"});
}
const all=async(fn)=>{for(let i=0;i<3;i++)await fn(i)};
async function click(l){await l.scrollIntoViewIfNeeded({timeout:12000});await l.click({timeout:12000});}
async function closeDocks(){await all(async i=>{const d=t(i,"timer-dock");if(await d.isVisible())await click(d.getByRole("button",{name:"Close timer",exact:true}))})}
async function openGym(i){if(i===0)await click(f[i].locator('[data-tile="GYM"]'));else await click(t(i,"fighter-day-shortcuts").getByRole("button",{name:"Open Gym",exact:true}));await gym(i).waitFor({state:"visible"})}
async function openSound(i){await click(nav(i,"More"));await click(f[i].getByRole("button",{name:"Settings",exact:true}));await t(i,"settings").waitFor({state:"visible"});await click(f[i].getByRole("button",{name:"Sound",exact:true}));}
const setLabels=i=>t(i,"now-card").locator("[data-set-btn] [data-set-label]").allTextContents();
const exact=(condition,message)=>{if(!condition)throw Error(message);checks.push(message)};
const logSet=i=>click(t(i,"log-set"));
try{
 await page.goto("http://127.0.0.1:4175/",{waitUntil:"load"});
 await all(i=>t(i,"week-card").waitFor({state:"visible",timeout:30000}));
 await stage("Today dashboard","Current deployed app, Revision 9 and Revision 10. Identical example programme and records. Actual running builds.",4);
 await all(openGym);
 await stage("Train overview","Revision 10 keeps the established identity, running order and dedicated Train navigation. Muscles and Gym memo are one tap away.",4);
 await click(t(2,"gym-muscles-link"));
 await all(async i=>{if(i!==2)await f[i].getByText("What today works",{exact:false}).first().scrollIntoViewIfNeeded()});
 await t(2,"gym-muscles-anchor").waitFor({state:"visible"});
 exact(await t(2,"gym-muscles-anchor").locator('[role="img"]').count()===2,"Human map has front and back");
 await stage("Human muscle map","A real human anatomical map with a direct shortcut; front and back remain visible while the studio body loads.",4);
 await click(t(2,"gym-memo-link"));
 const memo=t(2,"gym-memo-anchor").locator("textarea");
 await memo.fill("Sample: moved cleanly; keep load next time.");
 exact((await memo.inputValue()).includes("moved cleanly"),"Gym memo accepts edits");
 await stage("Gym memo","Revision 10 jumps directly to session notes. This is example text in the isolated review copy.",3);
 for(let i=0;i<3;i++)await click(gym(i).getByTestId("hero-go"));
 const ck=[t(0,"now-card"),t(1,"gym-inline-check"),t(2,"gym-inline-check")];
 await all(i=>ck[i].waitFor({state:"visible"})); 
 await stage("Readiness without guessing","Revision 10 displays all safety questions before one explicit all-clear. Answer individually remains available; automatic adverse readings cannot be bypassed.",4);
 await click(t(2,"readiness-individual"));
 await stage("Readiness: individual answers","Larger, legible Yes/No buttons. The existing readiness calculation is preserved.",3);
 // Use individual answers here to demonstrate the alternative. All-clear is
 // also verified in the unit test and independently below in a new browser page.
 for(let i=0;i<3;i++){
   for(const row of await ck[i].locator("[data-check-q]").all()){
     if(await row.getAttribute("data-auto")===null)await click(row.getByRole("button",{name:"NO",exact:true}));
   }
 }
 await click(f[0].getByTestId("action-bar").locator(".o8-next"));
 for(let i=1;i<3;i++)await click(gym(i).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
 await all(i=>t(i,"today-now").waitFor({state:"visible"}));
 await stage("Workout begins","No programme or progression changes. Revision 10 reduces warm-up reading; technique instructions remain available when needed.",3);
 const how=t(2,"now-card").getByText("How to move",{exact:true}).first();
 if(await how.count()){await click(how);await stage("Warm-up technique on demand","Short movement rows by default, full written guidance only when opened.",3)}
 await all(i=>click(t(i,"to-day")));
 await all(i=>gym(i).waitFor({state:"visible"}));
 for(let i=0;i<3;i++)await click(gym(i).locator('[data-flow-name="Back Squat"][data-gym-tile]').locator("button").nth(1));
 await all(i=>t(i,"now-card").getByTestId("card-name").waitFor({state:"visible"}));
 exact((await t(2,"workout-previous").textContent())==="105 kg","Dated previous actual 105 kg retained");
 await stage("Exercise: previous and target","Revision 10 gives load, sets × reps and rest an equal visual hierarchy. One-tap Log Set remains fixed at the bottom.",5);
 const initial=await setLabels(2);
 for(const i of [1,2]){
   await click(t(i,"quick-adjust"));await click(t(i,"quick-weight-plus"));
   await click(t(i,"quick-adjust"));
 }
 const changed=await setLabels(2), older=await setLabels(1);
 exact(changed[0]!==initial[0]&&JSON.stringify(changed.slice(1))===JSON.stringify(initial.slice(1)),"X1: only next set changes");
 await all(i=>t(i,"now-card").locator("[data-set-btn]").first().scrollIntoViewIfNeeded());
 await stage("X1: adjust only the next set","Same +2.5 kg action on Revision 9 and Revision 10. Revision 10: only row 1 changes; the other prescribed loads stay as written.",5);
 // Log the adjusted example first set. The current build is the original reference.
 await logSet(0);await logSet(1);await logSet(2);
 await all(i=>t(i,"timer-dock").waitFor({state:"visible",timeout:12000}));
 await stage("Log set and personal best","The next-set rest timer starts automatically. Revision 10 celebrates a genuine recorded best without stopping the workout.",1);
 // Bulk edit after logging. All remaining rows change, logged row stays.
 const locked=(await setLabels(2))[0];
 await click(t(2,"bulk-adjust"));
 await t(2,"now-card").getByLabel("All remaining weights (kg)").fill("130");
 await t(2,"now-card").getByLabel("All remaining reps").fill("2");
 await click(t(2,"now-card").getByRole("button",{name:"Apply to unlogged sets",exact:true}));
 const bulk=await setLabels(2);
 exact(bulk[0]===locked&&bulk.slice(1).every(x=>x==="130 kg × 2"),"X1: bulk edit protects actual logged set");
 exact((await t(2,"timer-dock").innerText()).includes("130 kg × 2"),"Rest target updates when next set changes");
 await t(2,"now-card").locator("[data-set-btn]").first().scrollIntoViewIfNeeded();
 await stage("Bulk edit, preserve actuals","Revision 10 bulk changes apply only to unlogged sets. The rest dock immediately reflects the corrected next load.",5);
 // Expand clock; all three show current countdown.
 await all(i=>click(t(i,"timer-dock").getByRole("button",{name:"Open the timer",exact:true})));
 await all(i=>t(i,"timer-full").waitFor({state:"visible"}));
 await stage("Rest clock at a distance","Thicker ring, legible countdown and actual next-set load on Revision 10. Pause, skip and +15 seconds remain prominent.",5);
 await all(i=>click(t(i,"timer-full").getByRole("button",{name:"MINIMISE",exact:true})));
 await click(t(2,"undo-last-set"));exact(!(await t(2,"timer-dock").isVisible()),"Undo cancels only its own automatic rest");
 await click(t(1,"undo-last-set"));await click(t(0,"now-card").locator('[data-set-btn="1"]'));
 await closeDocks();
 await stage("Undo a mistaken set","Revision 10 cancels the auto-rest started by that specific set. Unrelated manual timers are protected by regression tests.",3);
 // Demonstrations retained, not a mock-up.
 await all(i=>click(t(i,"now-card").getByTestId("showme-open")));
 await all(async i=>{
  await t(i,"showme").waitFor({state:"visible"});
  await frame(i).waitForFunction(()=>{const v=document.querySelector('[data-testid="showme"] video');return v&&v.videoWidth>0&&v.currentTime>0},{},{timeout:18000});
 });
 await stage("Show me the move","Real existing studio exercise clips are playing. No change to approved animation content.",4);
 await all(i=>click(t(i,"showme").getByTestId("studio-angle-side")));
 await stage("Side-angle exercise demo","Switch to the second genuine view. The human muscle highlights remain.",4);
 await all(i=>click(t(i,"showme").getByTestId("showme-close")));
 await all(i=>click(t(i,"to-day")));
 await all(i=>click(nav(i,"Progress")));
 await all(i=>t(i,i===0?"overview":"performance-centre").waitFor({state:"visible"}));
 await stage("Progress: evidence and source","Revision 10 explains where the working max comes from, rather than implying it is a measured set. Actual recorded data only.",5);
 await click(t(2,"performance-centre").getByRole("button",{name:"View Strength performance"}));
 await t(2,"performance-centre").getByText("Strength details",{exact:true}).waitFor({state:"visible"});
 await t(2,"performance-centre").getByText("Strength details",{exact:true}).scrollIntoViewIfNeeded();
 await stage("Strength source and history","Working max source, date where recorded, and previous comparison. Missing provenance is explicitly identified.",3);
 await click(t(2,"performance-centre").getByRole("button",{name:"View Strength performance"}));
 await t(0,"week-vs-last").scrollIntoViewIfNeeded();
 for(const i of [1,2])await t(i,"performance-centre").getByText("Weekly review",{exact:true}).scrollIntoViewIfNeeded();
 await stage("Weekly review","Training days, logged sets, completed days, personal bests and load × reps remain distinct.",4);
 await all(i=>click(nav(i,"Food")));await all(i=>click(f[i].getByRole("button",{name:"TODAY",exact:true})));
 await all(i=>t(i,"food-today").waitFor({state:"visible"}));
 await stage("Food and boxing toggle","Same example food diary. Boxing Tonight remains available where supported.",3);
 await all(i=>click(nav(i,"More")));await all(i=>click(f[i].getByRole("button",{name:"This week",exact:true})));
 await t(2,"fighter-week-calendar").waitFor({state:"visible"});
 await stage("Weekly programme","The calendar presentation is retained; no changes to programming.",3);
 await all(i=>click(nav(i,"More")));await all(i=>click(f[i].getByRole("button",{name:"The season",exact:true})));
 await all(i=>t(i,"season-runs").waitFor({state:"visible"}));
 await stage("Season overview","The same season data, timelines and plans.",3);
 await all(openSound);
 await stage("Sound settings","Revision 10 reduces explanatory clutter. Sound mode and troubleshooting are available on demand.",4);
 for(const i of [1,2]){
  await click(t(i,"all-settings"));await click(f[i].getByRole("button",{name:"Rest clock",exact:true}));
 }
 await stage("Rest clock test","The 20-second test is separate from actual workout logging.",3);
 await click(f[2].locator("#set-cycle:visible").getByRole("button",{name:"TEST 20s",exact:true}));
 await t(2,"timer-full").waitFor({state:"visible"});
 await stage("Listen: approved boxing cue sequence","Revision 10 only. Wait for the 10-second clacker, the three steel ticks and the real ringside bell.",5);
 await t(2,"timer-full").locator('[data-rest-state="warning"]').count().catch(()=>0);
 await frame(2).waitForFunction(()=>document.querySelector('[data-testid="timer-full"]')?.dataset.restState==="warning",{},{timeout:18000});
 await stage("Ten seconds: full amber warning","The entire Revision 10 rest screen is amber during the warning phase; not just the ring.",2);
 await frame(2).waitForFunction(()=>document.querySelector('[data-testid="timer-full"]')?.dataset.restState==="final",{},{timeout:10000});
 await stage("Final three seconds","Steel tick at 3, 2 and 1; red final phase, then bell. Audio is actually recorded from the app.",2);
 await pause(3);
 await stage("Comparison complete","Current build and both revisions used isolated synthetic records. Browser playback and regression tests cannot certify native iPhone haptics or locked-screen audio.",4);
 // Check the all-clear in a fresh real browser. No native platform simulation.
 const ctx2=await b.newContext({viewport:{width:375,height:812},hasTouch:true,colorScheme:"dark",timezoneId:"Europe/London",serviceWorkers:"block"});
 await ctx2.addInitScript(({settings})=>{localStorage.setItem("o8s-migrated","true");localStorage.setItem("o8s-settings",JSON.stringify({...settings,colours:"fighter"}));const RD=Date, delta=RD.parse("2026-12-14T09:30:00Z")-RD.now();class DD extends RD{constructor(...a){super(...(a.length?a:[RD.now()+delta]))}static now(){return RD.now()+delta}}window.Date=DD;},{settings});
 const p2=await ctx2.newPage(); await p2.goto("http://127.0.0.1:4176/optimal-8/");
 await p2.getByTestId("week-card").waitFor({state:"visible",timeout:30000});
 await p2.getByTestId("fighter-day-shortcuts").getByRole("button",{name:"Open Gym",exact:true}).click();
 await p2.getByTestId("hero-go").click();
 await p2.getByTestId("readiness-all-no").waitFor({state:"visible"});
 await p2.getByTestId("readiness-all-no").click();
 await p2.getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}).click();
 await p2.getByTestId("now-card").waitFor({state:"visible"});
 checks.push("Fresh top-level 375 px quick readiness worked");
 await ctx2.close();
 if(errors.length)throw Error("Browser page errors: "+errors.join("; "));
 console.log("COMPLETE",checks);
}catch(e){console.log("FAIL",String(e),e.stack);await page.screenshot({path:OUT+"/failure.png"});process.exitCode=1}
finally{
 const audio=[];
 try{for(const fr of page.frames().filter(x=>/:(4173|4174|4176)\//.test(x.url()))){
  let a=await fr.evaluate(async()=>{const all=window.__reviewAudio||[];const out=[];for(const o of all){if(o.rec.state!=="inactive"){await new Promise(r=>{o.rec.onstop=r;o.rec.stop()})}const blob=new Blob(o.parts,{type:"audio/webm"});const raw=await blob.arrayBuffer();let bin="";const data=new Uint8Array(raw);for(let i=0;i<data.length;i+=8192)bin+=String.fromCharCode(...data.subarray(i,i+8192));out.push({start:o.start,base64:btoa(bin),bytes:blob.size})}return out});
  const side=fr.url().includes(":4173/")?"current":fr.url().includes(":4174/")?"rev9":"rev10";
  for(let i=0;i<a.length;i++){const file=side+"-"+i+".webm";writeFileSync(OUT+"/"+file,Buffer.from(a[i].base64,"base64"));audio.push({file,start:a[i].start,bytes:a[i].bytes});}
 }}catch(e){console.log("Audio extraction failed",String(e))}
 writeFileSync(OUT+"/timing.json",JSON.stringify({origin,stages,audio,errors,checks,audits},null,2));
 await screen.send("Page.stopScreencast").catch(()=>{});writeFileSync(OUT+"/frames.json",JSON.stringify(frames));console.log("Captured frames:",frames.length);await ctx.close();await b.close();
}
