import {chromium} from "playwright";
import {writeFileSync} from "node:fs";
const SPP={booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const PREP={...SPP,spp:false};
const settings={macroBase:1,iron:false,sound:false,soundMode:"loud",autoRest:false,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",welcome:false,colours:"fighter",plans:[{from:"2026-10-26",made:"2026-10-25",inputs:PREP},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
const c=await b.newContext({viewport:{width:375,height:812},hasTouch:true,timezoneId:"Europe/London",serviceWorkers:"block"});
await c.addInitScript(({settings})=>{
 if(!localStorage.getItem("o8s-settings")){localStorage.setItem("o8s-migrated","true");localStorage.setItem("o8s-settings",JSON.stringify(settings));localStorage.setItem("o8s-ready",'{"mSw7-mon":"G"}');localStorage.setItem("o8s-maxes",'{"squat":140,"bench":100,"tbdl":180,"pp":70,"cw_squat":120,"cw_tbdl":160,"cw_bench":90,"cw_pp":60}');}
 const RD=Date,delta=RD.parse("2026-12-14T09:30:00Z")-RD.now();class DD extends RD{constructor(...a){super(...(a.length?a:[RD.now()+delta]))}static now(){return RD.now()+delta}}window.Date=DD;
},{settings});
const p=await c.newPage();p.setDefaultTimeout(5000);
try{
 await p.goto(process.argv[2]||"http://127.0.0.1:4176/optimal-8/");
 await p.getByTestId("fighter-day-shortcuts").getByRole("button",{name:"Open Gym",exact:true}).click();
 const g=p.locator('[data-page="GYM"]');await g.waitFor();
 const items=await g.locator("[data-flow-id]:visible").evaluateAll(es=>es.map(e=>({id:e.dataset.flowId,n:e.dataset.flowName})));
 console.log(items);
 for(const item of items){
   const tile=g.locator('[data-flow-id='+JSON.stringify(item.id)+']:visible').first();
   await tile.locator("button").nth(1).click();
   const now=p.getByTestId("now-card");await now.waitFor();
   let count=0;
   for(let j=0;j<35;j++){
     const row=now.locator('[data-set-btn]:not([data-set-logged]):visible').first();if(!await row.count())break;
     const circle=row.locator("[data-set-log]");
     if(await circle.count())await circle.click();else await row.click();
     count++;
   }
   console.log(item.n,count);
   await p.getByTestId("to-day").click();
   const tick=tile.getByRole("button",{name:/^Tick /});if(await tick.isVisible())await tick.click();
 }
 const data=await p.evaluate(()=>({log:JSON.parse(localStorage.getItem("o8s-log")||"{}"),done:JSON.parse(localStorage.getItem("o8s-done")||"{}")}));
 console.log("LOG",JSON.stringify(data));writeFileSync("review-v12-video-work/full-fixture.json",JSON.stringify(data,null,2));
 await g.getByRole("button",{name:"End the workout and see its summary"}).click();
 if(await g.getByRole("button",{name:"END ANYWAY",exact:true}).isVisible())await g.getByRole("button",{name:"END ANYWAY",exact:true}).click();
 const sum=p.getByTestId("workout-summary");await sum.waitFor();
 const title=await p.getByTestId("summary-title").innerText();
 const sets=await p.getByTestId("sum-sets").innerText();
 if(title!=="SESSION COMPLETE"||!sets.includes("33 of 33"))throw Error("Fixture not fully logged: "+title+" "+sets);
 console.log("SUMMARY",await sum.innerText());
 const complete=await p.evaluate(()=>({log:JSON.parse(localStorage.getItem("o8s-log")||"{}"),done:JSON.parse(localStorage.getItem("o8s-done")||"{}")}));
 // The previous week is synthetic: same actual set counts, 2.5 kg less
 // where a numeric positive load exists. Other readings are unchanged.
 // Synthetic working weights for the recorded sets whose default targets were
 // blank. The sets themselves were actually logged via the app above.
 const exampleLoads={rdl:80,rfess:20,s_chop_hi:15,s_t_calf_l:20};
 for(const [id,w] of Object.entries(exampleLoads)){
   const e=complete.log["mSw7-mon-"+id];
   if(e?.sets)e.sets=e.sets.map(t=>t?{...t,w:String(w)}:t);
 }
 for(const [key,e] of Object.entries(complete.log)){
   if(!key.startsWith("mSw7-mon-")||!Array.isArray(e.sets))continue;
   const prev=key.replace("mSw7-mon-","mSw6-mon-");
   complete.log[prev]={...e,d:"2026-12-07",sets:e.sets.map(t=>t?{...t,...(t.w!==""&&t.w!=null&&Number(t.w)>2.5?{w:Number(t.w)-2.5}:{}),loggedAt:t.loggedAt?Number(t.loggedAt)-7*86400000:undefined}:t)};
 }
 writeFileSync("review-v12-video-work/full-fixture.json",JSON.stringify(complete,null,2));await p.screenshot({path:"review-v12-video-work/full-example.png"});
}catch(e){console.log(e);await p.screenshot({path:"review-v12-video-work/full-error.png"});process.exitCode=1}finally{await b.close()}
