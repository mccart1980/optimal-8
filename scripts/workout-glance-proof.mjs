// Browser journey of the actual compiled app, using invented records only.
import { createRequire } from "node:module";
import { mkdirSync,writeFileSync } from "node:fs";
import { join } from "node:path";
const {chromium}=createRequire(join(process.env.PLAYWRIGHT_FROM,"package.json"))("playwright");
const out=process.env.OUT;
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROME?{executablePath:process.env.CHROME}:{})});
const SPP={booked:false,classic:false,spp:true,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const settings={macroBase:1,iron:false,sound:false,autoRest:true,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,v16:true,start:"2026-10-26",imStart:"2026-10-26",rangeStart:"2026-10-26",levelStart:"2026-10-26",program:"prep",easyPeak:"180",theme:"dark",colours:"fighter",welcome:false,plans:[{from:"2026-10-26",made:"2026-10-25",inputs:{...SPP,spp:false}},{from:"2026-11-02",made:"2026-11-01",inputs:{...SPP,restart:true}}],season:SPP};
const maxes={squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60};
const log={"mSw6-mon-squat":{n:"Squat",d:"2026-12-07",sets:Array.from({length:4},()=>({w:105,r:5,ok:true}))}};
const check=(p,msg)=>{if(!p)throw Error(msg)};
const result=[];
try{
 for(const [version,port] of [["before",4173],["after",4174]])for(const [width,height,size] of [[390,844,"n"],[320,740,"xl"]]){
  const label=version+"-"+width+"-"+size;console.log(label);
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce",timezoneId:"Europe/London",serviceWorkers:"block"});
  const page=await context.newPage();const errors=[]; page.on("pageerror",e=>errors.push(e.message));
  const start=Date.parse("2026-12-14T09:30:00Z"); await page.clock.setFixedTime(new Date(start));
  await page.addInitScript(({settings,size,maxes,log})=>{
   for(const [key,value] of Object.entries({"o8s-settings":{...settings,textSize:size},"o8s-maxes":maxes,"o8s-log":log,"o8s-ready":{"mSw7-mon":"G"}}))localStorage.setItem(key,JSON.stringify(value));
   localStorage.setItem("o8s-migrated","true");
  },{settings,size,maxes,log});
  await page.goto("http://127.0.0.1:"+port+"/",{waitUntil:"load"});
  await page.getByTestId("week-card").waitFor({state:"visible",timeout:30000});
  await page.locator('[data-tile="GYM"]').click();
  const squat=page.locator('[data-page="GYM"] [data-flow-name="Back Squat"]');
  await squat.locator("button").nth(1).click();
  const card=page.getByTestId("now-card"),row=card.locator('[data-set-btn="1"]');
  await row.waitFor({state:"visible"});
  check(await row.locator("[data-set-prev]").textContent()==="105 kg × 5","latest matching set absent");
  const initial=await row.locator("[data-set-label]").textContent();
  await row.scrollIntoViewIfNeeded();
  const snap=async(name)=>{await page.screenshot({path:join(out,label+"-"+name+".png"),animations:"disabled"});};
  const measure=async(selector)=>page.locator(selector).evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,right:r.right,client:e.clientWidth,scroll:e.scrollWidth};}));
  const bounds=async()=>page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,zoom:getComputedStyle(document.querySelector(".o8-root")).getPropertyValue("--o8-zoom"),narrow:!!document.querySelector(".o8-root[data-narrow]")}));
  const before=await bounds(),numbers=await measure("[data-set-prev],[data-set-label]"),buttons=await measure("[data-set-log]");
  await snap("sets");
  if(version==="after"){
   check(before.scroll<=before.viewport+2,"document overflows before log "+JSON.stringify(before));
   check(width!==320||before.narrow,"320XL not routed to narrow UI");
   for(const x of [...numbers,...buttons])check(x.left>=-1&&x.right<=width+1&&x.scroll<=x.client+2,"set value or log button clipped "+JSON.stringify(x));
   for(const x of buttons)check(x.w>=44&&x.h>=44,"tiny set button "+JSON.stringify(x));
  }
  // Deliberate adjustment then correction of only this same pending row.
  await row.getByRole("button",{name:"Adjust next set"}).click();
  await card.getByTestId("quick-weight-plus").click();
  const changed=await row.locator("[data-set-label]").textContent();
  check(changed!==initial,"pending row failed to adjust");
  await row.getByRole("button",{name:"Adjust next set"}).click();
  await row.locator("[data-set-log]").click();
  const dock=page.getByTestId("timer-dock");await dock.waitFor({state:"visible"});
  await snap("rest-dock");
  const dims=await measure('[data-testid="timer-dock"] button');
  if(version==="after")for(const x of dims)check(x.left>=-1&&x.right<=width+1&&x.scroll<=x.client+2,"timer control clips "+JSON.stringify(x));
  await dock.getByRole("button",{name:"Add 15 seconds"}).click();
  await dock.getByRole("button",{name:"PAUSE"}).click();
  check(await dock.getAttribute("data-rest-state")==="paused","pause failed");
  await dock.getByRole("button",{name:"START"}).click();
  const expand=dock.getByRole("button",{name:"Open the timer"});
  if(version==="before"&&!(await expand.isVisible())){
   const issue="Frozen baseline: rest reading/Open the timer has zero visible width at 320XL";
   result.push({label,document:before,numberBounds:numbers,logButtons:buttons,dockButtons:dims,knownFailure:issue});console.log(JSON.stringify(result.at(-1)));
   await context.close();continue;
  }
  await expand.click();
  const full=page.getByTestId("timer-full");await full.waitFor({state:"visible"});
  await snap("rest-full");
  const fullDims=await measure('[data-testid="timer-full"] button');
  if(version==="after")for(const x of fullDims.filter(x=>x.w>0))check(x.left>=-1&&x.right<=width+1,"full timer control clips "+JSON.stringify(x));
  const text=await full.getByTestId("timer-count").textContent();const [m,s]=text.split(":").map(Number);
  const total=m*60+s;await page.clock.setFixedTime(new Date(start+(total-8)*1000));
  await full.waitFor({state:"visible"});
  await page.waitForFunction(()=>document.querySelector('[data-testid="timer-full"]')?.dataset.restState==="warning");
  await snap("rest-warning");
  await page.clock.setFixedTime(new Date(start+(total-2)*1000));
  await page.waitForFunction(()=>document.querySelector('[data-testid="timer-full"]')?.dataset.restState==="final");
  await snap("rest-final");
  await full.getByRole("button",{name:"MINIMISE",exact:true}).click();
  if(version==="after")check(await dock.getByTestId("timer-part").textContent()==="GET READY","final phase text masked");
  await dock.getByRole("button",{name:"PAUSE"}).click();
  if(version==="after")check(await dock.getByTestId("timer-part").textContent()==="PAUSED","paused phase text masked");
  await dock.getByRole("button",{name:"START"}).click();
  await dock.getByRole("button",{name:"SKIP"}).click();
  if(await dock.isVisible())await dock.getByRole("button",{name:"Close timer"}).click();
  await card.getByTestId("undo-last-set").click();
  check(await row.getAttribute("data-set-logged")===null,"undo failed");
  check(await row.locator("[data-set-prev]").textContent()==="105 kg × 5","historical row mutated");
  check(errors.length===0,"page errors "+JSON.stringify(errors));
  result.push({label,initial,changed,document:before,numberBounds:numbers,logButtons:buttons,dockButtons:dims,fullButtons:fullDims,interaction:"adjust/log/rest +15/pause/resume/expand/warning/final/minimise/skip/undo passed"});
  console.log(JSON.stringify(result.at(-1)));
  await context.close();
 }
}finally{writeFileSync(join(out,"results.json"),JSON.stringify(result,null,2));await browser.close();}
