import {chromium} from "playwright";
import {writeFileSync, mkdirSync} from "node:fs";
const OUT=process.cwd()+"/review-video-work";
const FAST=process.argv.includes("--fast");
const sec=x=>FAST?Math.min(x,0.35)*1000:x*1000;
const SPP = {booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const PREP = {...SPP,spp:false};
const settings = {macroBase:1,iron:false,sound:true,soundMode:"loud",autoRest:true,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:PREP},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};

const b=await chromium.launch({headless:true,ignoreDefaultArgs:["--mute-audio"],executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
const ctx=await b.newContext({viewport:{width:960,height:1200},deviceScaleFactor:1,hasTouch:true,colorScheme:"dark",timezoneId:"Europe/London",serviceWorkers:"block"});
const page=await ctx.newPage();page.setDefaultTimeout(10000);
const origin=Date.now();
const frames=[];const screen=await ctx.newCDPSession(page);let frameIndex=0;
mkdirSync(OUT+"/recordings",{recursive:true});
screen.on("Page.screencastFrame",async evt=>{
 try{await screen.send("Page.screencastFrameAck",{sessionId:evt.sessionId});const ts=evt.metadata.timestamp?evt.metadata.timestamp*1000:Date.now();
 const file=String(frameIndex++).padStart(6,"0")+".jpg";writeFileSync(OUT+"/recordings/"+file,Buffer.from(evt.data,"base64"));frames.push({file,t:ts});
 }catch(e){console.log("Screencast",e.message)}
});
await screen.send("Page.startScreencast",{format:"jpeg",quality:88,maxWidth:960,maxHeight:1200,everyNthFrame:1});

const errors=[];
page.on("pageerror",e=>{errors.push(e.message);console.log("PAGE ERROR",e.message)});
await ctx.addInitScript(({settings})=>{
 if(!["4173","4174"].includes(location.port))return;
 const colour=location.port==="4173"?"silver":"fighter";
 const RealDate=Date, delta=RealDate.parse("2026-12-14T09:30:00Z")-RealDate.now();
 class DemoDate extends RealDate{constructor(...args){super(...(args.length?args:[RealDate.now()+delta]))}static now(){return RealDate.now()+delta}}
 window.Date=DemoDate;
 if(!sessionStorage.getItem("seeded")){sessionStorage.setItem("seeded","true");
localStorage.setItem("o8s-migrated","true");
      localStorage.setItem("o8s-settings",JSON.stringify({...settings,colours:colour}));
      localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60}));
      localStorage.setItem("o8s-maxhist",JSON.stringify([{lift:"squat",d:"2026-12-14",kg:140,src:"Example"},{lift:"squat",d:"2026-11-16",kg:130,src:"Example"},{lift:"bench",d:"2026-12-14",kg:100,src:"Example"},{lift:"bench",d:"2026-11-16",kg:95,src:"Example"}]));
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
const f=[page.frameLocator("#before"),page.frameLocator("#after")];
const t=(i,id)=>f[i].getByTestId(id);
const nav=(i,name)=>f[i].getByRole("navigation",{name:"Tabs"}).getByRole("button",{name,exact:true});
const gym=i=>f[i].locator('[data-page="GYM"]');
const pause=async(s)=>page.waitForTimeout(sec(s));
const stages=[];
let stageCount=0;
async function stage(title,note,wait=0){
 stageCount++; stages.push({title,timeMs:Date.now()-origin});
 console.log("STAGE",stageCount,title);
 await page.evaluate(({title,note})=>{document.querySelector("#step").textContent=title;document.querySelector("#note").textContent=note},{title,note});
 if(wait)await pause(wait);
 await page.screenshot({path:OUT+"/stage-"+String(stageCount).padStart(2,"0")+".png"});
}
const both=async(fn)=>(async()=>{await fn(0);await fn(1)})();
async function click(l){await l.scrollIntoViewIfNeeded({timeout:10000});await l.click({timeout:10000});}
async function closeDocks(){await both(async i=>{const d=t(i,"timer-dock");if(await d.isVisible())await click(d.getByRole("button",{name:"Close timer",exact:true}))})}
async function showSettings(i){await click(nav(i,"More"));await click(f[i].getByRole("button",{name:"Settings",exact:true}));await t(i,"settings").waitFor({state:"visible"})}
async function openSound(i){await showSettings(i);await click(f[i].getByRole("button",{name:"Sound",exact:true}));}
try{
 await page.goto("http://127.0.0.1:4175/",{waitUntil:"load"});
 await both(i=>t(i,"week-card").waitFor({state:"visible",timeout:30000}));
 await stage("01 · Today dashboard","Same programme, same dates and the same example workout history. Actual builds, not mockups.",4);
 await page.screenshot({path:OUT+"/first.png"});
 // Gym paths
 await click(f[0].locator('[data-tile="GYM"]'));await click(t(1,"fighter-day-shortcuts").getByRole("button",{name:"Open Gym",exact:true}));
 await both(i=>gym(i).waitFor({state:"visible"}));
 await stage("02 · Entering Gym","The new training overview has its own navigation, session progress, brand artwork and rest clock.",4);
 // Show human muscle map on Gym before readiness, if present below.
 const map=t(1,"gym-muscle-map");
 const what=f[1].getByText("What today works",{exact:false}).first();
 if(await what.count() && await f[0].getByText("What today works",{exact:false}).count()){
  await f[0].getByText("What today works",{exact:false}).first().scrollIntoViewIfNeeded();await what.scrollIntoViewIfNeeded();
  await stage("03 · Muscles worked today","The redesign retains the human muscle map, not a Minotaur anatomical diagram.",4);
 }else{
  console.log("Human map heading not found, skipping stage");
 }
 await both(i=>click(gym(i).getByTestId("hero-go")));
 const checks=[t(0,"now-card"),t(1,"gym-inline-check")];
 await checks[0].waitFor({state:"visible"});await checks[1].waitFor({state:"visible"});
 await t(1,"gym-readiness").scrollIntoViewIfNeeded();
 await stage("04 · Readiness check","Current: a separate daily-flow card. Proposed: complete the same questions without leaving Gym.",5);
 for(let i=0;i<2;i++){
  for(const row of await checks[i].locator("[data-check-q]").all()){
   if(await row.getAttribute("data-auto")===null){await click(row.getByRole("button",{name:"NO",exact:true}));await pause(.2)}
  }
 }
 await click(f[0].getByTestId("action-bar").locator(".o8-next"));
 await click(gym(1).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
 await both(i=>t(i,"today-now").waitFor({state:"visible"}));
 await stage("05 · Starting the workout","The approved programme and readiness rules are unchanged. Both enter the planned workout.",3);
 await both(i=>click(t(i,"to-day")));await both(i=>gym(i).waitFor({state:"visible"}));
 // Focus the same squat on both.
 for(let i=0;i<2;i++)await click(gym(i).locator('[data-flow-name="Back Squat"][data-gym-tile]').locator("button").nth(1));
 await both(i=>t(i,"now-card").getByTestId("card-name").waitFor({state:"visible"}));
 if(await t(1,"workout-previous").textContent()!=="105 kg")throw Error("Incorrect sample previous weight");
 await stage("06 · Back squat: previous versus target","Same prescription: 125 kg × 3. The redesign gives last week's actual 105 kg × 5 its own dated panel.",6);
 await both(i=>t(i,"now-card").locator('[data-set-btn="1"]').scrollIntoViewIfNeeded());
 await stage("07 · Logging a set","Set-by-set comparisons show what was logged before and what is planned today. Tap LOG SET 1 on each.",3);
 await click(f[0].getByRole("button",{name:/LOG SET 1/}));await click(t(1,"log-set"));
 await both(i=>t(i,"timer-dock").waitFor({state:"visible",timeout:10000}));
 await stage("08 · Automatic between-set rest","Both start a rest timer. New design improves visual hierarchy, controls and access to the countdown.",4);
 await both(i=>click(t(i,"timer-dock").getByRole("button",{name:"Open the timer",exact:true})));
 await both(i=>t(i,"timer-full").waitFor({state:"visible"}));
 await stage("09 · Full-screen rest clock","Actual countdown in each build. The new ring and controls are designed for quick glances during training.",6);
 for (let i=0;i<2;i++){
  const timer=t(i,"timer-full");
  const close=timer.getByRole("button",{name:"CLOSE TIMER",exact:true});
  if(await close.count())await click(close);
  else if(await timer.getByRole("button",{name:/minimise|close/i}).count())await click(timer.getByRole("button",{name:/minimise|close/i}).first());
  else throw Error("Missing close control "+i+" "+await timer.innerText());
 }
 await closeDocks();
 await stage("10 · Correcting a logged set","The updated exercise screen has an explicit undo-last-set action; the previous session stays unchanged.",2);
 await click(t(1,"undo-last-set")); 
 await click(t(0,"now-card").locator('[data-set-btn="1"]'));
 await pause(2);
 await closeDocks();
 // video playback
 await both(i=>click(t(i,"now-card").getByTestId("showme-open")));
 const mods=[t(0,"showme"),t(1,"showme")];
 await both(async i=>{await mods[i].waitFor({state:"visible"});const frame=page.frames().find(x=>x.url().includes(":"+[4173,4174][i]+"/"));await frame.waitForFunction(()=>{const v=document.querySelector('[data-testid="showme"] video');return v&&v.videoWidth>0&&v.currentTime>0},{},{timeout:15000})});
 await stage("11 · Show Me exercise demonstration","Both use the actual studio athlete and exercise media. The redesigned interface keeps the existing exercise content.",7);
 await both(i=>click(mods[i].getByTestId("studio-angle-side"))); await both(i=>mods[i].locator("video").scrollIntoViewIfNeeded());
 await stage("12 · Changing the exercise angle","Switch to the side view to judge the movement. This is playing footage, not a static picture.",6);
 await both(i=>click(mods[i].getByTestId("showme-close")));
 await both(i=>click(t(i,"to-day")));
 await both(i=>click(nav(i,"Progress")));
 await both(i=>t(i,i===0?"overview":"performance-centre").waitFor({state:"visible"}));
 await stage("13 · Progress and performance","Same sample training history. The new performance centre groups metrics into seven clear areas.",6);
 await click(t(1,"performance-centre").getByRole("button",{name:"View Strength performance"}));
 await t(1,"performance-centre").getByText("Strength details",{exact:true}).waitFor({state:"visible"});
 await stage("14 · Strength detail","Open the new strength card to see recorded changes instead of relying on an overall summary.",4);
 await click(t(1,"performance-centre").getByRole("button",{name:"View Strength performance"}));
 await t(0,"week-vs-last").scrollIntoViewIfNeeded();
 await t(1,"performance-centre").getByText("Weekly review",{exact:true}).scrollIntoViewIfNeeded();
 await stage("15 · Weekly review","The current weekly comparison alongside the redesign's workload and best-set summary.",6);
 await both(i=>click(nav(i,"Food")));await both(i=>click(f[i].getByRole("button",{name:"TODAY",exact:true})));
 await both(i=>t(i,"food-today").waitFor({state:"visible"}));
 await stage("16 · Food diary","The same example food entry, with the revised visual language and clearer navigation.",4);
 await both(i=>click(nav(i,"More")));await both(i=>click(f[i].getByRole("button",{name:"This week",exact:true})));
 await t(1,"fighter-week-calendar").waitFor({state:"visible"});
 await stage("17 · Weekly programme","A visual calendar on the redesign helps users see and select the training day.",4);
 await both(i=>click(nav(i,"More")));await both(i=>click(f[i].getByRole("button",{name:"The season",exact:true})));
 await both(i=>t(i,"season-runs").waitFor({state:"visible"}));
 await stage("18 · Season overview","The same training cycles presented with a clearer timeline and phase structure.",4);
 await both(i=>openSound(i));
 await stage("19 · Boxing sound controls","Original timer sound test on the left; revised sound settings and separate cue trials on the right.",4);
 // Real audio captured from original and updated WebAudio, one at a time.
 await stage("20 · Listen: current app","CURRENT app only — the existing bell, clacker, countdown beeps and final bell.",1);
 await click(f[0].getByRole("button",{name:"TEST THE BELL",exact:true})); await pause(9);
 await stage("21 · Listen: proposed app","PROPOSED app only — the approved deeper clacker, three steel ticks and bell.",1);
 await click(f[1].getByRole("button",{name:"TEST FULL SEQUENCE",exact:true})); await pause(16);
 // New independent between-set test.
 await click(t(1,"all-settings"));
 await click(f[1].getByRole("button",{name:"Rest clock",exact:true}));
 await stage("22 · Standalone rest test","The new 20-second rest test can be run without performing a workout.",3);
 await click(f[1].locator("#set-cycle:visible").getByRole("button",{name:"TEST 20s",exact:true}));
 await t(1,"timer-full").waitFor({state:"visible"});
 await stage("23 · Actual 20-second rest test","Listen for the clacker at 10 seconds, steel ticks at 3–2–1, then the bell. Proposed build only.",21);
 await stage("24 · Review complete","Both builds used the same sample programme and logs. No live application or personal workout data was changed.",5);
 await page.screenshot({path:OUT+"/last.png"});
 console.log("COMPLETE");
}catch(e){console.log("FAIL",String(e),e.stack);await page.screenshot({path:OUT+"/failure.png"});process.exitCode=1}
finally {
 const audio=[];
 try{for(const frame of page.frames().filter(x=>/:(4173|4174)\//.test(x.url()))){
  let a=await frame.evaluate(async()=>{const all=window.__reviewAudio||[];const out=[];for(const o of all){if(o.rec.state!=="inactive"){await new Promise(r=>{o.rec.onstop=r;o.rec.stop()})}const blob=new Blob(o.parts,{type:"audio/webm"});const raw=await blob.arrayBuffer();let bin="";const data=new Uint8Array(raw);for(let i=0;i<data.length;i+=8192)bin+=String.fromCharCode(...data.subarray(i,i+8192));out.push({start:o.start,base64:btoa(bin),bytes:blob.size})}return out});
  const side=frame.url().includes(":4173/")?"current":"proposal";
  for(let i=0;i<a.length;i++){const file=side+"-"+i+".webm";writeFileSync(OUT+"/"+file,Buffer.from(a[i].base64,"base64"));audio.push({file,start:a[i].start,bytes:a[i].bytes});}
 }}catch(e){console.log("Audio extraction failed",String(e))}
 writeFileSync(OUT+"/timing.json",JSON.stringify({origin,stages,audio,errors},null,2));
 await screen.send("Page.stopScreencast").catch(()=>{});writeFileSync(OUT+"/frames.json",JSON.stringify(frames));console.log("Captured frames:",frames.length);await ctx.close();await b.close();
}
