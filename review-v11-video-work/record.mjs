import {chromium} from "playwright";
import {writeFileSync, mkdirSync} from "node:fs";
const OUT=process.cwd()+"/review-v11-video-work";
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
      localStorage.setItem("o8s-maxhist",JSON.stringify([{lift:"squat",d:"2026-12-14",kg:140,src:"Manual working max entry"},{lift:"squat",d:"2026-11-16",kg:130,src:"Manual working max entry"},{lift:"bench",d:"2026-12-14",kg:100,src:"Manual working max entry"},{lift:"bench",d:"2026-11-16",kg:95,src:"Manual working max entry"}]));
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
const f=[page.frameLocator("#current"),page.frameLocator("#rev10"),page.frameLocator("#rev11")];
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
    const bad=[],broken=[];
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
      if(e.closest("button,[role=button]")){
        for(const node of Array.from(e.childNodes).filter(n=>n.nodeType===3&&n.textContent.trim())){
          const words=node.textContent.matchAll(/[^\s-]{3,}/g);
          for(const m of words){const range=document.createRange();range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);const rects=[...range.getClientRects()].filter(r=>r.width>0);if(rects.length>1&&new Set(rects.map(r=>Math.round(r.y))).size>1)broken.push({text:m[0],control:e.closest("button,[role=button]").textContent.trim().slice(0,60)});}
        }
      }
    }
    return {width:vw,scrollWidth:document.documentElement.scrollWidth,small:bad.slice(0,30),broken:broken.slice(0,30),wake:window.__wakeOutcomes};
  });
  audits.push({title,...a});
  if(a.width!==375)throw Error("Expected 375 CSS px; got "+a.width);
  if(a.scrollWidth>a.width+2)throw Error("Horizontal overflow "+title+" "+a.scrollWidth+"/"+a.width);
  if(a.small.length)console.log("SMALL TEXT",title,JSON.stringify(a.small));
  if(a.broken.length)throw Error("Broken control word "+title+" "+JSON.stringify(a.broken));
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
 await stage("Today dashboard","Current app, Revision 10 and Revision 11. Identical example programme and records. No production changes.",3);
 await all(openGym);
 const checkColour=await frame(2).evaluate(()=>{let e=document.querySelector('[data-testid="gym-readiness"]');return e&&[...e.querySelectorAll('div')].find(x=>x.textContent==="Check outstanding")?.style.color});
 exact(checkColour&&!checkColour.includes("warn"),"Pending readiness uses neutral text");
 await stage("Train overview","Neutral readiness status, direct human anatomy and Gym memo. The Minotaur remains the session identity.",3);
 await click(t(1,"gym-muscles-link"));await click(t(2,"gym-muscles-link"));
 await f[0].getByText("What today works",{exact:false}).first().scrollIntoViewIfNeeded();
 exact(await t(2,"gym-muscles-anchor").locator('[role="img"]').count()===2,"Human map retains both views");
 await stage("Muscles worked","Human muscle map retained; direct shortcuts in both revisions.",3);
 await click(t(1,"gym-memo-link"));await click(t(2,"gym-memo-link"));
 for(const i of [1,2])await t(i,"gym-memo-anchor").locator("textarea").fill("Example: clean movement; keep load.");
 await stage("Gym memo","A saved session memo stays within the Train flow.",2);
 for(let i=0;i<3;i++)await click(gym(i).getByTestId("hero-go"));
 const ck=[t(0,"now-card"),t(1,"gym-inline-check"),t(2,"gym-inline-check")];
 await all(i=>ck[i].waitFor({state:"visible"}));
 await stage("Readiness","Explicit all-clear; individual answers and safety rules remain. No automatic green-light.",3);
 for(const row of await ck[0].locator("[data-check-q]").all())if(await row.getAttribute("data-auto")===null)await click(row.getByRole("button",{name:"NO",exact:true}));
 await click(f[0].getByTestId("action-bar").locator(".o8-next"));
 for(const i of [1,2]){
  if(await t(i,"readiness-all-no").isVisible()){await click(t(i,"readiness-all-no"));}
  else {for(const row of await ck[i].locator("[data-check-q]").all())if(await row.getAttribute("data-auto")===null)await click(row.getByRole("button",{name:"NO",exact:true}));}
  await click(gym(i).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
 }
 await all(i=>t(i,"today-now").waitFor({state:"visible"}));
 await stage("Workout begins","Readiness continues into the programme; coaching detail stays on demand.",2);
 await all(i=>click(t(i,"to-day")));
 await all(i=>gym(i).waitFor({state:"visible"}));
 for(let i=0;i<3;i++)await click(gym(i).locator('[data-flow-name="Back Squat"][data-gym-tile]').locator("button").nth(1));
 await all(i=>t(i,"now-card").getByTestId("card-name").waitFor({state:"visible"}));
 exact((await t(2,"workout-previous").textContent())==="105 kg","Previous actual correctly retained");
 exact(/^[0-9]{2}:[0-9]{2}$/.test((await t(2,"now-label").textContent()).trim()),"R11 clock-only exercise header");
 await stage("Exercise: less scrolling","Revision 11 removes the repeated edit links. Tap numbers to edit; tap the circle or bottom Log Set to record. Full time and prescription remain.",4);
 const initial=await setLabels(2);
 await click(t(1,"quick-adjust"));await click(t(2,"quick-adjust"));
 exact(!(await t(2,"timer-dock").isVisible()),"Opening a pending row does not log or start rest");
 await stage("Tap the row to edit","The editor opens on the row itself, not as a separate line under every pending set.",3);
 for(const i of [1,2]){await click(t(i,"quick-weight-plus"));await click(t(i,"quick-adjust"))}
 const changed=await setLabels(2);
 exact(changed[0]!==initial[0]&&JSON.stringify(changed.slice(1))===JSON.stringify(initial.slice(1)),"One row changes only; other prescribed sets remain unchanged");
 exact(await t(2,"now-card").locator('[data-set-btn][data-set-logged]').count()===0,"Editing is not recording");
 await stage("One-row adjustment","The 127.5 kg adjustment remains isolated. Set 2 and Set 3 stay at 125 kg.",4);
 await all(logSet);
 await all(i=>t(i,"timer-dock").waitFor({state:"visible",timeout:12000}));
 await stage("Record and celebrate","A genuine estimated strength best is labelled by its actual calculation. It is not a measured one-rep max.",1);
 const locked=(await setLabels(2))[0];
 for(const i of [1,2]){
  await click(t(i,"bulk-adjust"));
  await t(i,"now-card").getByLabel("All remaining weights (kg)").fill("130");
  await t(i,"now-card").getByLabel("All remaining reps").fill("2");
  await click(t(i,"now-card").getByRole("button",{name:"Apply to unlogged sets",exact:true}));
 }
 const bulk=await setLabels(2);
 exact(bulk[0]===locked&&bulk.slice(1).every(x=>x==="130 kg × 2"),"Bulk edit protects previously logged row");
 exact((await t(2,"timer-dock").innerText()).includes("130 kg × 2"),"Rest target updated after bulk edit");
 await stage("Bulk edit while resting","Only pending sets change; actual logged set remains protected. The timer displays the updated next set.",3);
 await all(i=>click(t(i,"timer-dock").getByRole("button",{name:"Open the timer",exact:true})));
 await all(i=>t(i,"timer-full").waitFor({state:"visible"}));
 await stage("Rest clock","The distance-readable timer and exact next load remain intact. Same boxer cues, no new audio.",3);
 await all(i=>click(t(i,"timer-full").getByRole("button",{name:"MINIMISE",exact:true})));
 await click(t(2,"undo-last-set"));exact(!(await t(2,"timer-dock").isVisible()),"Undo cancels its own automatic rest");
 await click(t(1,"undo-last-set"));await click(t(0,"now-card").locator('[data-set-btn="1"]'));
 await closeDocks();
 await stage("Undo without losing context","A mistaken set is reversed, while the edited pending loads are kept.",2);
 await all(logSet);await all(i=>t(i,"timer-dock").waitFor({state:"visible"}));await closeDocks();
 await all(i=>click(t(i,"now-card").getByTestId("showme-open")));
 await all(async i=>{await t(i,"showme").waitFor({state:"visible"});await frame(i).waitForFunction(()=>{const v=document.querySelector('[data-testid="showme"] video');return v&&v.videoWidth>0&&v.currentTime>0},{},{timeout:18000})});
 checks.push("Three actual studio demonstrations played");
 await stage("Show me the move","Real studio clips retained. The newer main-branch animation catalogue is included in Revision 11.",3);
 await all(i=>click(t(i,"showme").getByTestId("studio-angle-side")));
 await stage("Second studio angle","Second studio camera view remains available.",3);
 await all(i=>click(t(i,"showme").getByTestId("showme-close")));
 await all(i=>click(t(i,"to-day")));
 await all(i=>gym(i).waitFor({state:"visible"}));
 // End explicitly early to test partial-workout honesty and the summary.
 for(const i of [0,1,2]){
   const end=gym(i).getByRole("button",{name:"End the workout and see its summary"});
   await click(end);
   const any=gym(i).getByRole("button",{name:"END ANYWAY",exact:true});
   if(await any.isVisible())await click(any);
   await t(i,"workout-summary").waitFor({state:"visible"});
 }
 exact((await t(2,"summary-title").textContent()).includes("SESSION ENDED"),"Partial workout not labelled complete");
 exact(await t(2,"summary-load-delta").isVisible(),"Session workload comparison present");
 await stage("Session summary","Revision 11 shows an honest partial-session end, workload comparison when like-for-like, and quick return actions.",4);
 await click(t(2,"summary-today"));
 for(const i of [0,1])await click(t(i,"summary-close"));
 await all(i=>click(nav(i,"Progress")));
 await all(i=>t(i,i===0?"overview":"performance-centre").waitFor({state:"visible"}));
 exact(await t(2,"primary-progress-tabs").getByRole("button").count()===5,"All five primary Progress tabs visible");
 exact(await frame(2).evaluate(()=>Array.from(document.querySelectorAll('[data-testid="primary-progress-tabs"] button')).every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})), "All five tabs fit inside 375px");
 await stage("Progress navigation","Overview, Lifts, Sprints, Fitness and Body all fit. Other metrics stay directly accessible underneath.",3);
 for(const i of [1,2])await click(t(i,"performance-centre").getByRole("button",{name:"View Strength performance"}));
 await all(async i=>{if(i>0)await t(i,"performance-centre").getByText("Strength details",{exact:true}).scrollIntoViewIfNeeded()});
 exact((await t(2,"strength-two-readings").first().textContent()).includes("130 → 140 kg (+7.7%)"),"Two readings show exact values and percentage, not an exaggerated trend");
 exact(!(await t(2,"performance-centre").innerText()).includes("2026-12-14"),"Progress provenance dates use short readable format");
 await stage("Strength: honest comparisons","Two observed working-max values are text, not a two-point area graph. Dates are short, source remains labelled.",4);
 for(const i of [1,2])await click(t(i,"performance-centre").getByRole("button",{name:"View Strength performance"}));
 await t(0,"week-vs-last").scrollIntoViewIfNeeded();
 for(const i of [1,2])await t(i,"performance-centre").getByText("Weekly review",{exact:true}).scrollIntoViewIfNeeded();
 exact((await t(2,"performance-centre").innerText()).includes("So far this week, against the same days last week"),"Weekly comparison wording is explicit");
 await stage("Weekly review","Like days compared with like days; completed days, logged sets and estimated strength bests stay distinct.",3);
 await all(i=>click(nav(i,"Food")));await all(i=>click(f[i].getByRole("button",{name:"TODAY",exact:true})));
 await all(i=>t(i,"food-today").waitFor({state:"visible"}));
 await stage("Food diary","Shorter programme header; Boxing Tonight and all food controls are retained.",2);
 await all(i=>click(nav(i,"More")));await all(i=>click(f[i].getByRole("button",{name:"This week",exact:true})));
 await t(2,"fighter-week-calendar").waitFor({state:"visible"});
 await stage("Weekly programme","A readable short header and the original programme dates.",2);
 await all(i=>click(nav(i,"More")));await all(i=>click(f[i].getByRole("button",{name:"The season",exact:true})));
 await all(i=>t(i,"season-runs").waitFor({state:"visible"}));
 exact(await t(2,"fighter-season-phases").locator("[data-phase-label]").count()>0,"Phase names have their own line");
 exact((await t(2,"fighter-season-phases").getByRole("button",{name:"Open STRENGTH phase"}).innerText()).includes("Strength"),"Unbroken Strength phase label");
 await stage("Season phase labels","Phase names no longer split mid-word; week ranges occupy their own line. No changes to programming.",3);
 await all(openSound);
 await stage("Sound settings","Approved clacker, steel ticks and bell remain intact. Native iPhone haptics still require native work.",2);
 for(const i of [1,2]){await click(t(i,"all-settings"));await click(f[i].getByRole("button",{name:"Rest clock",exact:true}))}
 await click(f[2].locator("#set-cycle:visible").getByRole("button",{name:"TEST 20s",exact:true}));
 await t(2,"timer-full").waitFor({state:"visible"});
 await stage("Listen: the boxing cue sequence","Revision 11. 10-second clacker, three steel ticks, ringside bell. Actual recorded app audio.",4);
 await frame(2).waitForFunction(()=>document.querySelector('[data-testid="timer-full"]')?.dataset.restState==="warning",{},{timeout:18000});
 await stage("Ten-second warning","Full-screen amber retained.",2);
 await frame(2).waitForFunction(()=>document.querySelector('[data-testid="timer-full"]')?.dataset.restState==="final",{},{timeout:10000});
 await stage("Final three seconds","Crimson phase, three steel ticks, then the bell.",2);
 await pause(3);
 await stage("Comparison complete","Browser tests only; native locked-screen audio, haptics, cloud sync and App Store certification remain separate.",3);
 // Independent fresh-browser test: network loss, local set/memo writes,
 // reload, log/undo persistence. This tests the already loaded app, not
 // an offline cold launch or native background execution.
 const ctx2=await b.newContext({viewport:{width:375,height:812},hasTouch:true,colorScheme:"dark",timezoneId:"Europe/London",serviceWorkers:"block"});
 await ctx2.addInitScript(({settings})=>{
   if(!localStorage.getItem("o8s-settings")){
     localStorage.setItem("o8s-migrated","true");localStorage.setItem("o8s-settings",JSON.stringify({...settings,colours:"fighter"}));
     localStorage.setItem("o8s-ready",JSON.stringify({"mSw7-mon":"G"}));
     localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70}));
   }
   const RD=Date,delta=RD.parse("2026-12-14T09:30:00Z")-RD.now();class DD extends RD{constructor(...a){super(...(a.length?a:[RD.now()+delta]))}static now(){return RD.now()+delta}}window.Date=DD;
 },{settings});
 const p2=await ctx2.newPage();
 const open2=async()=>{
 await p2.getByTestId("week-card").or(p2.getByTestId("now-card")).or(p2.locator('[data-page="GYM"]')).first().waitFor({state:"visible",timeout:30000});
 const now=p2.getByTestId("now-card");
 if(await now.isVisible()&&(await now.getByTestId("card-name").textContent()).includes("Back Squat"))return;
 const g=p2.locator('[data-page="GYM"]');
 if(!(await g.isVisible())){
  if(await p2.getByTestId("to-day").isVisible())await p2.getByTestId("to-day").click();
  else if(await p2.getByTestId("fighter-day-shortcuts").isVisible())await p2.getByTestId("fighter-day-shortcuts").getByRole("button",{name:"Open Gym",exact:true}).click();
  else await p2.getByRole("navigation",{name:"Tabs"}).getByRole("button",{name:"Train",exact:true}).click();
 }
 await p2.locator('[data-flow-name="Back Squat"][data-gym-tile]').locator("button").nth(1).click();
 await now.waitFor({state:"visible"});
};
 await p2.goto("http://127.0.0.1:4176/optimal-8/");await open2();
 await ctx2.setOffline(true);
 await p2.getByTestId("quick-adjust").click();
 await p2.getByTestId("quick-weight-plus").click();
 await p2.getByTestId("log-set").click();
 const getSaved=()=>p2.evaluate(()=>JSON.parse(localStorage.getItem("o8s-log")||"{}")["mSw7-mon-squat"]?.sets?.[0]);
 let saved=await getSaved();exact(saved?.ok===true&&Number(saved.w)===127.5,"Loaded app logs and persists set with network disabled");
 await p2.getByTestId("to-day").click();await p2.getByTestId("gym-memo-link").click();
 await p2.getByTestId("gym-memo-anchor").locator("textarea").fill("Offline synthetic memo");
 exact(await p2.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem("o8s-notes")||"{}")).includes("Offline synthetic memo")),"Memo persists with network disabled");
 await ctx2.setOffline(false);await p2.reload();await open2();
 exact(await p2.locator('[data-set-btn="1"][data-set-logged="1"]').count()===1,"Logged row survives page reload");
 await ctx2.setOffline(true);await p2.getByTestId("undo-last-set").click();
 saved=await getSaved();exact(saved?.ok===false,"Undo persists with network disabled");
 await ctx2.setOffline(false);await p2.reload();await open2();
 exact(await p2.locator('[data-set-btn="1"][data-set-logged="1"]').count()===0,"Undone row stays undone after reload");
 await ctx2.close();
 if(errors.length)throw Error("Browser page errors: "+errors.join("; "));
 console.log("COMPLETE",checks);
}catch(e){console.log("FAIL",String(e),e.stack);await page.screenshot({path:OUT+"/failure.png"});process.exitCode=1}
finally{
 const audio=[];
 try{for(const fr of page.frames().filter(x=>/:(4173|4174|4176)\//.test(x.url()))){
  let a=await fr.evaluate(async()=>{const all=window.__reviewAudio||[];const out=[];for(const o of all){if(o.rec.state!=="inactive"){await new Promise(r=>{o.rec.onstop=r;o.rec.stop()})}const blob=new Blob(o.parts,{type:"audio/webm"});const raw=await blob.arrayBuffer();let bin="";const data=new Uint8Array(raw);for(let i=0;i<data.length;i+=8192)bin+=String.fromCharCode(...data.subarray(i,i+8192));out.push({start:o.start,base64:btoa(bin),bytes:blob.size})}return out});
  const side=fr.url().includes(":4173/")?"current":fr.url().includes(":4174/")?"rev10":"rev11";
  for(let i=0;i<a.length;i++){const file=side+"-"+i+".webm";writeFileSync(OUT+"/"+file,Buffer.from(a[i].base64,"base64"));audio.push({file,start:a[i].start,bytes:a[i].bytes});}
 }}catch(e){console.log("Audio extraction failed",String(e))}
 writeFileSync(OUT+"/timing.json",JSON.stringify({origin,stages,audio,errors,checks,audits},null,2));
 await screen.send("Page.stopScreencast").catch(()=>{});writeFileSync(OUT+"/frames.json",JSON.stringify(frames));console.log("Captured frames:",frames.length);await ctx.close();await b.close();
}
