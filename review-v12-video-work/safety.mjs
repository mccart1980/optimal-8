import {chromium} from "playwright";
import {writeFileSync, mkdirSync} from "node:fs";
const OUT=process.cwd()+"/review-v12-video-work";
const FAST=process.argv.includes("--fast");
const sec=x=>FAST?Math.min(x,0.35)*1000:(x>8?x:Math.min(x,4.5))*1000;
const SPP = {booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const PREP = {...SPP,spp:false};
const settings = {macroBase:1,iron:false,sound:true,soundMode:"loud",autoRest:true,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:PREP},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};

const b=await chromium.launch({headless:true,ignoreDefaultArgs:["--mute-audio"],executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
const checks=[];const exact=(cond,msg)=>{if(!cond)throw Error(msg);checks.push(msg);console.log("PASS",msg)};
try{
 const ctx2=await b.newContext({viewport:{width:375,height:812},hasTouch:true,colorScheme:"dark",timezoneId:"Europe/London",serviceWorkers:"allow"});
 await ctx2.addInitScript(({settings})=>{
   if(!localStorage.getItem("o8s-settings")){
     localStorage.setItem("o8s-migrated","true");localStorage.setItem("o8s-settings",JSON.stringify({...settings,colours:"fighter"}));
     localStorage.setItem("o8s-ready",JSON.stringify({"mSw7-mon":"G"}));
     localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70}));
   }
   const RD=Date,delta=RD.parse("2026-12-14T09:30:00Z")-RD.now();class DD extends RD{constructor(...a){super(...(a.length?a:[RD.now()+delta]))}static now(){return RD.now()+delta}}window.Date=DD;
 },{settings});
 let p2=await ctx2.newPage();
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
 const url="http://127.0.0.1:4176/optimal-8/";
 await p2.goto(url);await open2();
 await p2.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:60000});
 const cached=await p2.evaluate(async()=>{const names=await caches.keys();const files=(await Promise.all(names.map(async k=>(await (await caches.open(k)).keys()).map(x=>x.url)))).flat();return files});
 exact(cached.some(x=>x.includes("/optimal-8/index.html")) && cached.some(x=>x.includes("/timekeeper/")&&x.includes(".mp3")),"Installed offline cache includes application and actual boxing cue files");
 await ctx2.setOffline(true);
 await p2.close();p2=await ctx2.newPage();await p2.goto(url);await open2();
 exact(await p2.getByTestId("now-card").isVisible(),"New page starts the installed app while completely offline");
 await ctx2.setOffline(true);
 await p2.getByTestId("quick-adjust").click();
 await p2.getByTestId("quick-weight-plus").click();
 await p2.getByTestId("log-set").click();
 const getSaved=()=>p2.evaluate(()=>JSON.parse(localStorage.getItem("o8s-log")||"{}")["mSw7-mon-squat"]?.sets?.[0]);
 let saved=await getSaved();exact(saved?.ok===true&&Number(saved.w)===127.5,"Loaded app logs and persists set with network disabled");
 await p2.getByTestId("to-day").click();await p2.getByTestId("gym-memo-link").click();
 await p2.getByTestId("gym-memo-anchor").locator("textarea").fill("Offline synthetic memo");
 exact(await p2.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem("o8s-notes")||"{}")).includes("Offline synthetic memo")),"Memo persists with network disabled");
 await p2.close();p2=await ctx2.newPage();await p2.goto(url);await open2();
 exact(await p2.locator('[data-set-btn="1"][data-set-logged="1"]').count()===1,"Logged row survives page reload");
 exact(await p2.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem("o8s-notes")||"{}")).includes("Offline synthetic memo")),"Memo survives page reload");
 await ctx2.setOffline(true);await p2.getByTestId("undo-last-set").click();
 saved=await getSaved();exact(saved?.ok===false,"Undo persists with network disabled");
 await p2.close();p2=await ctx2.newPage();await p2.goto(url);await open2();
 exact(await p2.locator('[data-set-btn="1"][data-set-logged="1"]').count()===0,"Undone row stays undone after reload");
 await p2.screenshot({path:OUT+"/safety-offline.png"});
 await ctx2.setOffline(false);
 // Restore across a genuinely separate browser profile, not the same storage.
 const openBackup=async(p)=>{
   if(await p.getByTestId("to-day").isVisible())await p.getByTestId("to-day").click();
   await p.getByRole("navigation",{name:"Tabs"}).getByRole("button",{name:"More",exact:true}).click();
   await p.getByRole("button",{name:"Settings",exact:true}).click();
   await p.getByRole("button",{name:"Backup",exact:true}).click();
 };
 await openBackup(p2);
 await p2.getByRole("button",{name:"EXPORT",exact:true}).click();
 const io=p2.getByPlaceholder("Paste a backup here, then tap load");
 await io.waitFor({state:"visible"});
 const savedBackup=await io.inputValue();
 const data=JSON.parse(savedBackup);
 exact(data.log["mSw7-mon-squat"].sets[0].ok===false&&JSON.stringify(data.notes).includes("Offline synthetic memo"),"Export contains actual undone row and offline memo");
 const dload=p2.waitForEvent("download",{timeout:15000});
 await p2.getByRole("button",{name:"EXPORT TO FILE",exact:true}).click();
 const download=await dload;
 const file=OUT+"/safety-test-backup.json";await download.saveAs(file);
 const ctx3=await b.newContext({viewport:{width:375,height:812},hasTouch:true,colorScheme:"dark",timezoneId:"Europe/London",serviceWorkers:"allow"});
 await ctx3.addInitScript(({settings})=>{
 if(!localStorage.getItem("o8s-settings")){localStorage.setItem("o8s-migrated","true");localStorage.setItem("o8s-settings",JSON.stringify({...settings,colours:"fighter"}));}
 const RD=Date,delta=RD.parse("2026-12-14T09:30:00Z")-RD.now();class DD extends RD{constructor(...a){super(...(a.length?a:[RD.now()+delta]))}static now(){return RD.now()+delta}}window.Date=DD;
 },{settings});
 const p3=await ctx3.newPage();await p3.goto(url);await p3.getByTestId("week-card").waitFor({state:"visible",timeout:30000});
 await openBackup(p3);
 await p3.locator('#set-backup input[type=file]').setInputFiles(file);
 await p3.getByText("Backup loaded",{exact:true}).waitFor({state:"visible"});
 await p3.getByRole("button",{name:"EXPORT",exact:true}).click();
 const io3=p3.getByPlaceholder("Paste a backup here, then tap load");
 const restored=JSON.parse(await io3.inputValue());
 for(const key of ["log","done","notes","maxes","maxHist","body","morning","readyMap","eat","fdays","photos"]){exact(JSON.stringify(restored[key])===JSON.stringify(data[key]),"Backup file restores "+key+" exactly")}
 await p3.getByRole("button",{name:"IMPORT",exact:true}).click();await io3.fill("{}");
 await p3.getByRole("button",{name:"LOAD THIS BACKUP",exact:true}).click();
 await p3.getByText("That isn't a Fighter backup. Nothing was changed.",{exact:true}).waitFor({state:"visible"});
 await p3.getByRole("button",{name:"EXPORT",exact:true}).click();
 exact(JSON.stringify(JSON.parse(await io3.inputValue()).log)===JSON.stringify(data.log),"Invalid JSON cannot erase records");
 await p3.reload();await p3.getByTestId("week-card").or(p3.getByTestId("settings")).first().waitFor({state:"visible",timeout:30000});
 exact(await p3.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem("o8s-notes")||"{}")).includes("Offline synthetic memo")),"Restored memo survives reload in independent profile");
 await p3.screenshot({path:OUT+"/safety-restore.png"});await ctx3.close();await ctx2.close();
console.log("COMPLETE",checks);
writeFileSync(OUT+"/safety-results.json",JSON.stringify({checks,pass:true},null,2))
}catch(e){console.error(e);writeFileSync(OUT+"/safety-results.json",JSON.stringify({checks,pass:false,error:String(e)},null,2));process.exitCode=1}
finally{await b.close()}
