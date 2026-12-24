import {chromium} from "playwright";
import {existsSync,mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const OUT=process.env.EVIDENCE_OUT||join(process.env.RUNNER_TEMP,"revision-15-evidence");
mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||["/usr/bin/google-chrome","/usr/bin/chromium"].find(existsSync),args:["--no-sandbox","--disable-dev-shm-usage"]});
const base="http://127.0.0.1:4179/optimal-8/";
const defaults={booked:false,classic:false,spp:false,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const camp={...defaults,booked:true,fight:"2027-03-13"};
const scenarios=[
 ["strength","Strength & Power","2026-12-14","2026-11-02",{...defaults,spp:true},"Back Squat",{}],
 ["prep","Prep","2026-12-12","2026-11-30",defaults,"Back Squat",{}],
 ["camp","Camp","2027-02-13","2027-01-04",camp,"One-Arm Landmine Push Press",{}],
 ["transition","Transition","2027-03-15","2027-01-04",camp,null,{head:{"2027-03-13":{a:"no",at:"2027-03-14"}}}],
];
let checks=[];const assert=(b,m)=>{if(!b)throw Error(m);checks.push(m);console.log("PASS",m)};
const stored=async(page,k)=>page.evaluate(k=>JSON.parse(localStorage.getItem("o8s-"+k)||"{}"),k);
const screen=async(page,name)=>page.screenshot({path:join(OUT,name+".png"),animations:"disabled"});
try {
 for (const [id,title,day,from,inputs,lift,other] of scenarios) {
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:"Europe/London",colorScheme:"dark",reducedMotion:"reduce",serviceWorkers:"allow"});
  const page=await ctx.newPage();page.setDefaultTimeout(20000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(day+"T06:00:00Z"));
  const settings={v12:true,v16:true,welcome:false,start:from,macroBase:1,autoRest:false,sound:false,season:inputs,plans:[{from,made:from,inputs}],...other};
  await page.addInitScript(({settings})=>{
   if(localStorage.getItem("r15-seeded"))return;
   localStorage.setItem("r15-seeded","1");
   localStorage.setItem("o8s-migrated","true");
   localStorage.setItem("o8s-settings",JSON.stringify(settings));
   localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60}));
   localStorage.setItem("o8s-log",JSON.stringify({"historical-record":{w:"100",r:"5"}}));
  },{settings});
  await page.goto(base,{waitUntil:"load"});
  await page.getByTestId("fighter-day-shortcuts").waitFor();
  assert((await page.getByTestId("app-title").textContent()).includes(title),id+" programme title");
  assert(await page.evaluate(()=>document.documentElement.dataset.colours)==="fighter",id+" default colour scheme");
  const before=(await stored(page,"settings")).plans;
  await screen(page,id+"-default");
  const nav=page.getByRole("navigation",{name:"Tabs"});const go=async n=>nav.getByRole("button",{name:n,exact:true}).click();
  const chooseSettings=async()=>{await go("More");await page.getByRole("button",{name:"Settings",exact:true}).click();await page.getByRole("button",{name:"Appearance",exact:true}).click()};
  for(const [label,palette] of [["SILVER","silver"],["BLUE","blue"],["FIGHTER","fighter"]]){
   await chooseSettings();
   await page.getByTestId("colours-pick").getByRole("button",{name:label}).click();
   assert(await page.evaluate(()=>document.documentElement.dataset.colours)===palette,id+" "+palette+" palette");
   await go("Progress");await page.getByTestId("performance-centre").waitFor();
   await go("Food");await page.getByTestId("food-add").waitFor();
   await go("Train");await page.locator('[data-page="GYM"]').waitFor({state:"visible"});
   await go("Today");await page.getByTestId("fighter-day-shortcuts").waitFor();
   assert(JSON.stringify((await stored(page,"settings")).plans)===JSON.stringify(before),id+" "+palette+" unchanged training plan");
   if(palette==="silver"){
    await page.reload({waitUntil:"load"});await page.getByTestId("fighter-day-shortcuts").waitFor();
    assert(await page.evaluate(()=>document.documentElement.dataset.colours)==="silver",id+" explicit Silver persisted after reload");
    assert(JSON.stringify((await stored(page,"settings")).plans)===JSON.stringify(before),id+" unchanged programme after reopening");
   }
  }
  if(lift){
   await chooseSettings();await page.getByTestId("colours-pick").getByRole("button",{name:"SILVER"}).click();
   await go("Train");
   const gym=page.locator('[data-page="GYM"]');
   await gym.locator('[data-flow-name="'+lift+'"]').getByRole("button").nth(1).click();
   await gym.getByTestId("readiness-all-no").click();
   await gym.getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}).click();
   const card=page.getByTestId("now-card");await card.getByTestId("workout-context").waitFor();
   await card.locator('[data-set-log="1"]').click();
   await page.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem("o8s-log")||"{}")).some(v=>v.sets?.some(r=>r?.ok&&Number.isFinite(r.loggedAt))));
   assert(await card.locator('[data-set-btn="1"]').getAttribute("data-set-logged")==="1",id+" recorded new set in Silver");
   await screen(page,id+"-silver-log");
   await card.locator('[data-set-log="1"]').click();
   assert(await card.locator('[data-set-btn="1"]').getAttribute("data-set-logged")===null,id+" undo set in Silver");
   const records=await stored(page,"log");assert(Object.values(records).some(v=>v.at==="06:00"&&typeof v.ts==="number"),id+" actual session start");
  }
  assert(JSON.stringify((await stored(page,"log"))["historical-record"])===JSON.stringify({w:"100",r:"5"}),id+" historical record preserved");
  assert(errors.length===0,id+" no page errors: "+errors.join("; "));
  await ctx.close();
 }
}finally{writeFileSync(join(OUT,"checks.json"),JSON.stringify(checks,null,2));await browser.close()}
