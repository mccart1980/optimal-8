import {chromium} from "playwright";
import {writeFileSync, mkdirSync} from "node:fs";
const OUT=process.cwd()+"/review-v11-video-work";
const FAST=process.argv.includes("--fast");
const sec=x=>FAST?Math.min(x,0.35)*1000:(x>8?x:Math.min(x,4.5))*1000;
const SPP = {booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const PREP = {...SPP,spp:false};
const settings = {macroBase:1,iron:false,sound:true,soundMode:"loud",autoRest:true,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:PREP},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};

const b=await chromium.launch({headless:true,ignoreDefaultArgs:["--mute-audio"],executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
const checks=[];const exact=(cond,msg)=>{if(!cond)throw Error(msg);checks.push(msg);console.log("PASS",msg)};
try{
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
 await p2.locator('[data-testid="week-card"]:visible,[data-testid="now-card"]:visible,[data-page="GYM"]:visible').first().waitFor({state:"visible",timeout:30000});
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
 exact(await p2.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem("o8s-notes")||"{}")).includes("Offline synthetic memo")),"Memo survives page reload");
 await ctx2.setOffline(true);await p2.getByTestId("undo-last-set").click();
 saved=await getSaved();exact(saved?.ok===false,"Undo persists with network disabled");
 await ctx2.setOffline(false);await p2.reload();await open2();
 exact(await p2.locator('[data-set-btn="1"][data-set-logged="1"]').count()===0,"Undone row stays undone after reload");
 await p2.screenshot({path:"review-v11-video-work/offline-final.png"}); await ctx2.close();
console.log("COMPLETE",checks);
writeFileSync(OUT+"/offline-results.json",JSON.stringify({checks,pass:true},null,2))
}catch(e){console.error(e);writeFileSync(OUT+"/offline-results.json",JSON.stringify({checks,pass:false,error:String(e)},null,2));process.exitCode=1}
finally{await b.close()}
