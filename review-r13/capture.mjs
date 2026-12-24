import {chromium} from "playwright";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const OUT=process.env.RUNNER_TEMP+"/revision-13-evidence";
mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
const entries=[
 ["weekly-partial","W1 — incomplete day","2 of 33 sets today; prior completed session"],
 ["weekly-full","W1 — matched completed days","Identical planned lifts and set counts; all 33 logged"],
 ["summary-partial","N1 — partial current session","2 of 33 sets logged"],
 ["not-all-exercises","N1 — other planned work incomplete","All sets recorded; a planned card was not completed"],
 ["prior-not-complete","N1 — prior session incomplete","Prior exercise completion not recorded"],
 ["different-lifts","N1 — different lifts","Prior bench replaced by a different lift"],
 ["set-counts","N1 — changed set counts","Prior squat had six sets rather than five"],
 ["missing-load","N1 — missing weighted load","A completed weighted set lacks the load"],
 ["no-weighted","N1 — no weighted lifts","Completed bodyweight holds only"],
 ["missing-start","N2 — missing actual start","No start timestamp or first-set time exists"],
 ["corrected-start","N2 — manually corrected start","Set actual start to 09:10; session ended at 10:00"]
];
const checks=[];
const assert=(x,msg)=>{if(!x)throw Error(msg);checks.push(msg);console.log("PASS",msg)};
try{
 for(const [rev,port] of [["12",4176],["13",4177]]){
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,timezoneId:"Europe/London",colorScheme:"dark",reducedMotion:"reduce",serviceWorkers:"block"});
  const page=await ctx.newPage();page.setDefaultTimeout(15000); const received=new Set(); page.on("response",r=>{if(r.ok())received.add(r.url())});
  for(const [name] of entries){
   await page.goto("http://127.0.0.1:"+port+"/optimal-8/review-evidence.html?case="+name);
   if(name.startsWith("weekly")){
    const title=page.getByText("Weekly review",{exact:true});await title.waitFor();const report=title.locator("..");
    if(rev==="13"){
     const workload=await page.getByTestId("weekly-workload").innerText();
     assert(name==="weekly-partial"?workload.includes("Today's session isn't finished yet")&&!/Previously.*kg/.test(workload):workload.includes("matching completed"),rev+" "+name+" workload rule");
    }
    // Vite may reload once while optimising newly encountered modules. Wait for
    // the actual card to settle and retry the browser capture after a reload.
    await page.waitForTimeout(1000);
    for(let attempt=0;;attempt++){
      try{await page.getByText("Weekly review",{exact:true}).locator("..").screenshot({path:join(OUT,rev+"-"+name+".png"),animations:"disabled"});break}
      catch(e){if(attempt>=3)throw e;await page.waitForTimeout(1000);}
    }
   } else {
    await page.getByTestId("workout-summary").waitFor();
    if(name==="corrected-start"){
     await page.getByRole("button",{name:"Set actual start time",exact:true}).click();
     await page.getByLabel("Actual session start").fill("09:10");
     await page.getByRole("button",{name:"Save time",exact:true}).click();
     assert((await page.getByTestId("sum-time").innerText()).includes("50"),rev+" corrected 50 minutes");
    }
    if(rev==="13"){
     const expected={"summary-partial":"2 of 33 sets logged","not-all-exercises":"not all planned exercises were completed","prior-not-complete":"7 Dec wasn't completed","different-lifts":"different lifts from 7 Dec","set-counts":"set counts changed from 7 Dec","missing-load":"load or reps not recorded","no-weighted":"no weighted lifts to compare"};
     if(expected[name]){const text=await page.getByTestId("summary-load-delta").innerText();assert(text.includes(expected[name])&&!/[+−][\d,]+ kg/.test(text),rev+" "+name+" has exact reason and no delta")}
     if(name==="missing-start")assert((await page.getByTestId("sum-time").innerText()).includes("Start time not set"),"Missing start is not invented");
    }
    await page.screenshot({path:join(OUT,rev+"-"+name+".png"),animations:"disabled"});
   }
  }
  if(rev==="13")for(const id of ["getup_1","getup_2"]){
   await page.goto("http://127.0.0.1:"+port+"/optimal-8/review-evidence.html?case="+id);
   const show=page.getByTestId("showme");await show.waitFor();
   assert(await show.getAttribute("data-kind")==="studio",id+" opens studio");
   for(const angle of ["quarter","side"]){
    if(angle==="side")await page.getByTestId("studio-angle-side").click();
    await page.waitForFunction(()=>{const v=document.querySelector('[data-testid="showme"] video');return v&&v.videoWidth>0&&v.currentTime>0},{},{timeout:30000});
    assert(await page.getByTestId("studio-angle-"+angle).getAttribute("aria-pressed")==="true",id+" "+angle+" selected");
    assert([...received].some(url=>url.endsWith(id+"-u1/"+angle+".mp4")),id+" "+angle+" genuine clip fetched");
    await page.screenshot({path:join(OUT,id+"-"+angle+".png"),animations:"disabled"});
    checks.push(id+" "+angle+" actually decoded and advanced");
    }
   }
  await ctx.close();
 }
 const pdf=await browser.newPage();
 const data=f=>"data:image/png;base64,"+readFileSync(join(OUT,f)).toString("base64");
 const pair=(title,desc,a,b,left,right)=>'<section><h1>'+title+'</h1><p>'+desc+'</p><main><article><h2>'+left+'</h2><img src="'+data(a)+'"></article><article><h2>'+right+'</h2><img src="'+data(b)+'"></article></main><footer>Actual React component in Chromium • identical synthetic fixture • no production deployment</footer></section>';
 const body=entries.map(([n,t,d])=>pair(t,d,"12-"+n+".png","13-"+n+".png","Revision 12","Revision 13")).join("")+["getup_1","getup_2"].map((id,i)=>pair("Level "+(i+1)+" Turkish get-up","Both genuine studio video files decoded and played in Revision 13",id+"-quarter.png",id+"-side.png","3/4 view","Side view")).join("");
 await pdf.setContent('<html><head><style>@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:16px Arial;color:#17212b;margin:0}section{height:185mm;break-after:page;display:flex;flex-direction:column}section:last-child{break-after:auto}h1{font-size:24px;margin:0 0 4px}p{margin:0 0 8px}main{display:flex;gap:25px;flex:1;min-height:0}article{width:50%;display:flex;flex-direction:column;align-items:center;min-height:0}h2{font-size:17px;margin:0 0 6px}img{max-width:100%;max-height:142mm;object-fit:contain;min-height:0;border-radius:6px}footer{font-size:11px;margin-top:7px}</style></head><body>'+body+'</body></html>');
 await pdf.pdf({path:join(OUT,"Optimal_Fighter_Revision_13_Evidence.pdf"),printBackground:true,preferCSSPageSize:true});
 writeFileSync(join(OUT,"checks.json"),JSON.stringify({pass:true,checks},null,2));
 console.log(checks.join("\n"));
} catch(e){writeFileSync(join(OUT,"checks.json"),JSON.stringify({pass:false,error:String(e),checks},null,2));throw e;} finally {await browser.close();}
