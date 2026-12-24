import {chromium} from "playwright";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const OUT=process.env.EVIDENCE_OUT||join(process.env.RUNNER_TEMP,"revision-14-evidence");
mkdirSync(OUT,{recursive:true});
const executablePath=process.env.CHROME_PATH||["/usr/bin/google-chrome","/usr/bin/chromium"].find(existsSync);
const browser=await chromium.launch({headless:true,executablePath,args:["--no-sandbox","--disable-dev-shm-usage"]});
const entries=[
 ["summary-partial","E1 — unfinished current session","'Yet' remains appropriate while today's work is incomplete.","2 of 33 sets logged",true],
 ["not-all-exercises","E3 — all sets, one unfinished card","Actual planned-card count replaces the misleading 'Every one'.","not all planned exercises were completed",true],
 ["prior-not-complete","E1 — prior session incomplete","Definitive reason, no promise that a comparison will become available.","7 Dec wasn't completed",false],
 ["different-lifts","E1 — different lifts","Definitive reason.","different lifts from 7 Dec",false],
 ["set-counts","E1 — changed set counts","Definitive reason.","set counts changed from 7 Dec",false],
 ["missing-load","E1 — missing weighted load","Definitive reason.","load or reps not recorded",false],
 ["no-weighted","E1 — no weighted lifts","Definitive reason.","no weighted lifts to compare",false],
 ["weekly-full","E2 — weekly personal bests","Same six legacy ID-labelled records; human names, one heading."]
];
const checks=[];const assert=(x,msg)=>{if(!x)throw Error(msg);checks.push(msg);console.log("PASS",msg)};
const options={viewport:{width:390,height:844},deviceScaleFactor:2,timezoneId:"Europe/London",colorScheme:"dark",reducedMotion:"reduce",serviceWorkers:"block"};
const SPP={booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const settings={macroBase:1,iron:false,sound:false,autoRest:false,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",colours:"fighter",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:{...SPP,spp:false}},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};
const fake=d=>new Date("2026-12-14T"+d+":00Z");
// Vite can reload on first module optimisation. A DOM assertion before a
// screenshot is not sufficient: wait again, and reject blank/transient frames.
async function stableScreenshot(page,ready,path,clip=null){
 for(let attempt=0;attempt<5;attempt++){
  await page.waitForTimeout(1100);
  await ready.waitFor({state:"visible"});
  try{
   const png=clip?await clip.screenshot({animations:"disabled"}):await page.screenshot({animations:"disabled"});
   if(png.length>40000){writeFileSync(path,png);return}
  }catch(e){if(attempt===4)throw e}
 }
 throw Error("Screenshot failed visual-content size gate: "+path);
}
async function timing(rev,port,peek){
 const ctx=await browser.newContext({...options,isMobile:true,hasTouch:true});const page=await ctx.newPage();page.setDefaultTimeout(15000);
 const base="http://127.0.0.1:"+port+"/optimal-8/", key="mSw7-mon-actual-start";
 await page.clock.setFixedTime(fake(peek?"07:00":"09:10"));
 await page.addInitScript(({settings,peek})=>{
  if(localStorage.getItem("review-r14-boot"))return;
  localStorage.setItem("review-r14-boot","1");
  localStorage.setItem("o8s-migrated","true");localStorage.setItem("o8s-settings",JSON.stringify(settings));
  localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60}));
  if(!peek){localStorage.setItem("o8s-log",JSON.stringify({"mSw7-mon-check":{a:["n","n","n","n","n"]}}));localStorage.setItem("o8s-ready",JSON.stringify({"mSw7-mon":"G"}))}
 },{settings,peek});
 await page.goto(base,{waitUntil:"load"});
 await page.getByTestId("day-tiles").waitFor();
 const gym=page.locator('[data-page="GYM"]');
 if(peek){
   await page.getByTestId("readiness").click();await gym.getByTestId("gym-inline-check").waitFor();
   const marker=await page.evaluate(k=>JSON.parse(localStorage.getItem("o8s-log")||"{}")[k]?.at||null,key);
   if(rev==="14")assert(marker===null,"R14 opening readiness did not start session");
   else assert(marker==="07:00","R13 baseline starts at standalone readiness peek");
   await gym.getByTestId("page-back").click();
   await page.clock.setFixedTime(fake("09:10"));
 }
 await page.getByRole("button",{name:"Open Gym",exact:true}).click();
 if(peek){
   // Same explicit exercise entry for both versions after the peek.
   await gym.locator('[data-flow-name="Back Squat"]').getByRole("button").nth(1).click();
   await gym.getByTestId("readiness-all-no").click();
   await gym.getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}).click();
 }else{
   await gym.getByTestId("hero-go").waitFor();
   assert((await gym.getByTestId("hero-go").innerText()).includes("START SESSION"),"R"+rev+" deliberate Start button visible");
   await gym.getByTestId("session-hero").screenshot({path:join(OUT,rev+"-start-button.png"),animations:"disabled"});
   await gym.getByTestId("hero-go").click();
 }
 const start=await page.evaluate(k=>JSON.parse(localStorage.getItem("o8s-log")||"{}")[k]?.at,key);
 assert(start===(peek&&rev==="13"?"07:00":"09:10"),"R"+rev+" recorded actual start "+start);
 await page.clock.setFixedTime(fake("09:20"));
 if(!peek){
  await page.getByTestId("action-bar").getByRole("button",{name:"Back to the page"}).click();
  await gym.locator('[data-flow-name="Back Squat"]').getByRole("button").nth(1).click();
 }
 await page.getByTestId("now-card").locator("[data-set-log]").first().click();
 const setTime=await page.evaluate(()=>JSON.parse(localStorage.getItem("o8s-log")||"{}")["mSw7-mon-squat"]?.sets?.[0]?.loggedAt);
 assert(setTime===fake("09:20").getTime(),"R"+rev+" real first squat set logged at 09:20");
 await page.getByTestId("action-bar").getByRole("button",{name:"Back to the page"}).click();
 await page.clock.setFixedTime(fake("10:00"));
 await page.getByTestId("end-row").getByRole("button",{name:"End the workout and see its summary"}).click();
 await page.getByTestId("end-ask").getByRole("button",{name:"END ANYWAY"}).click();
 const expected=peek&&rev==="13"?"180 min":"50 min";
 await page.waitForFunction(t=>document.querySelector('[data-testid="sum-time"]')?.innerText.replace(/\s+/g," ").includes(t),expected);
 const timingText=await page.getByTestId("sum-time").innerText();
 assert(timingText.includes("From session start")&&timingText.includes(peek&&rev==="13"?"07:00 to 10:00":"09:10 to 10:00"),"R"+rev+" automatic summary: "+expected+" "+(peek?"after readiness peek":"from Start"));
 await page.screenshot({path:join(OUT,rev+"-"+(peek?"peek-summary":"automatic-summary")+".png"),animations:"disabled"});
 await ctx.close();
}
try{
 for(const [rev,port] of [["13",4176],["14",4177]]){
  const ctx=await browser.newContext(options),page=await ctx.newPage();page.setDefaultTimeout(20000);
  const received=new Set();page.on("response",r=>{if(r.ok())received.add(r.url())});
  const base="http://127.0.0.1:"+port+"/optimal-8/";
  for(const [name,title,description,reason,yet] of entries){
   await page.goto(base+"review-evidence.html?case="+name);
   if(name==="weekly-full"){
     const weekly=page.getByText("Weekly review",{exact:true});await weekly.waitFor();
     const report=weekly.locator("..");
     if(rev==="14"){
       const bests=page.getByTestId("weekly-bests"),text=await bests.innerText();
       assert(text.includes("Estimated strength bests · 6"),"E2 one estimated strength heading");
       assert((text.match(/Estimated strength bests/g)||[]).length===1,"E2 heading only once");
       const names=await bests.locator("b").allTextContents();
       assert(JSON.stringify(names)===JSON.stringify(["Back squat","Romanian deadlift","Bench press","Push press","Trap bar deadlift","Weighted chin-up"]),"E2 six exact exercise names, no codes");
     }
     await stableScreenshot(page,weekly,join(OUT,rev+"-"+name+".png"),report);
   }else{
     await page.getByTestId("workout-summary").waitFor();
     if(rev==="14"){
       const line=await page.getByTestId("summary-load-delta").innerText();
       assert(line.includes((yet?"Not comparable yet: ":"Not comparable: ")+reason),name+" correct current/definitive reason");
       if(name==="not-all-exercises")assert((await page.getByTestId("sum-sets").innerText()).includes("1 planned exercise not done"),"E3 actual unfinished card count");
     }
     await stableScreenshot(page,page.getByTestId("workout-summary"),join(OUT,rev+"-"+name+".png"));
   }
  }
  if(rev==="14")for(const id of ["getup_1","getup_2"]){
   await page.goto(base+"review-evidence.html?case="+id);
   const show=page.getByTestId("showme");await show.waitFor();
   assert(await show.getAttribute("data-kind")==="studio",id+" opens studio");
   for(const angle of ["quarter","side"]){
    if(angle==="side")await page.getByTestId("studio-angle-side").click();
    await page.waitForFunction(()=>{const v=document.querySelector('[data-testid="showme"] video');return v&&v.videoWidth>0&&v.currentTime>0},{},{timeout:30000});
    assert(await page.getByTestId("studio-angle-"+angle).getAttribute("aria-pressed")==="true",id+" "+angle+" selected and playing");
    assert([...received].some(url=>url.endsWith(id+"-u1/"+angle+".mp4")),id+" "+angle+" genuine clip fetched");
    await page.screenshot({path:join(OUT,id+"-"+angle+".png"),animations:"disabled"});
   }
  }
  await ctx.close();
  await timing(rev,port,false);
  await timing(rev,port,true);
 }
 const pdf=await browser.newPage(), data=f=>"data:image/png;base64,"+readFileSync(join(OUT,f)).toString("base64");
 const pair=(title,desc,a,b,left="Revision 13",right="Revision 14",foot="Actual React components in Chromium · identical synthetic fixtures · no production deployment")=>'<section><h1>'+title+'</h1><p>'+desc+'</p><main><article><h2>'+left+'</h2><img src="'+data(a)+'"></article><article><h2>'+right+'</h2><img src="'+data(b)+'"></article></main><footer>'+foot+'</footer></section>';
 const app="Actual full application in Chromium · fake clock and synthetic records · no personal data or deployment";
 const body=entries.map(([n,t,d])=>pair(t,d,"13-"+n+".png","14-"+n+".png")).join("")+
 pair("E4 — Start button at 09:10","Deliberate START SESSION with readiness already completed.","13-start-button.png","14-start-button.png","Revision 13","Revision 14",app)+
 pair("E4 — Automatic summary","Actual UI: Start 09:10, first logged squat set 09:20, end 10:00. Both show 50 min.","13-automatic-summary.png","14-automatic-summary.png","Revision 13","Revision 14",app)+
 pair("E4 — Readiness peek no longer starts a workout","Abandoned readiness at 07:00, deliberate workout 09:10, first set 09:20, end 10:00. R13 180 min; R14 50 min.","13-peek-summary.png","14-peek-summary.png","Revision 13","Revision 14",app)+
 ["getup_1","getup_2"].map((id,i)=>pair("Preserved Turkish get-up Level "+(i+1),"Real video files fetched, decoded and selected; both views retained.",id+"-quarter.png",id+"-side.png","3/4 view","Side view","Actual studio player in Chromium · Revision 14 only")).join("");
 await pdf.setContent('<html><head><style>@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:16px Arial;color:#17212b;margin:0}section{height:185mm;break-after:page;display:flex;flex-direction:column}section:last-child{break-after:auto}h1{font-size:24px;margin:0 0 4px}p{margin:0 0 8px}main{display:flex;gap:25px;flex:1;min-height:0}article{width:50%;display:flex;flex-direction:column;align-items:center;min-height:0}h2{font-size:17px;margin:0 0 6px}img{max-width:100%;max-height:142mm;object-fit:contain;min-height:0;border-radius:6px}footer{font-size:11px;margin-top:7px}</style></head><body>'+body+'</body></html>');
 await pdf.pdf({path:join(OUT,"Optimal_Fighter_Revision_14_Evidence.pdf"),printBackground:true,preferCSSPageSize:true});
 writeFileSync(join(OUT,"checks.json"),JSON.stringify({pass:true,checks},null,2));
 console.log(checks.length+" browser checks passed");
} catch(e){writeFileSync(join(OUT,"checks.json"),JSON.stringify({pass:false,error:String(e),checks},null,2));throw e;} finally{await browser.close()}
