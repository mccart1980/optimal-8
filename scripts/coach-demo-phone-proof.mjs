// Built native bundle, fictional fixtures only. No signing, no external traffic or accounts.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {serve,Phone} from './iphone-bundle-harness.mjs';
const [personalDir,betaDir,out]=process.argv.slice(2);
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_FROM||process.cwd())+'/')('playwright');
const own=await serve(personalDir),beta=await serve(betaDir),browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']});
const results=[];
const disk=age=>({'o8s-migrated':'true','o8s-settings':JSON.stringify({welcome:false,v12:true,v16:true,start:'2026-12-28',colours:'fighter',sound:false,athleteProfile:{age,experience:'new'},season:{booked:false,spp:true},plans:[{from:'2026-12-28',made:'2026-12-28',inputs:{booked:false,spp:true}}]}),'o8s-log':JSON.stringify({fictionalOld:{sets:[{w:'20',r:'8',ok:true}]}})});
async function more(page){await page.locator('nav').getByRole('button',{name:'More',exact:true}).click();await page.getByTestId('more-menu').waitFor();}
try{
 for (const width of [320,390,430]){
  const p=new Phone(browser,beta,{disk:disk(30),width,height:844,now:'2027-01-02T12:00:00'});
  try{
   const page=await p.open();await more(page);const before=structuredClone(p.disk),requests=[];
   page.on('request',r=>{if(!r.url().startsWith(beta.url))requests.push(r.url());});
   await page.getByTestId('more-menu').getByRole('button',{name:/^Coach Demo/}).click();
   const demo=page.getByTestId('coach-demo');await demo.waitFor();assert.ok((await demo.innerText()).includes('nothing saved or sent'));
   assert.equal(await demo.getByRole('button',{name:/PROPOSE A PROGRAMME|ASSIGN PROGRAMME|REMOVE ACCESS|CREATE TEAM|INVITE|SIGN IN/i}).count(),0);
   await demo.getByRole('button',{name:'View the week of Fictional athlete 04'}).click();
   const week=demo.getByRole('region',{name:'Selected athlete week'});await week.getByText(/0 completed · 1 reported not completed · 0 no report/).waitFor();
   await week.getByRole('button',{name:'PREVIOUS'}).click();await week.getByText(/2 completed · 1 reported not completed · 0 no report/).waitFor();
   await week.getByRole('button',{name:'CLOSE REVIEW'}).click();
   await demo.getByRole('button',{name:'View the week of Fictional athlete 07'}).click();
   await demo.getByText(/0 completed · 0 reported not completed · 1 no report/).waitFor();
   await demo.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}).click();await demo.getByRole('article',{name:'Progress for Fictional athlete 08'}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'horizontal overflow');
   assert.equal(p.disk['o8s-log'],before['o8s-log']);assert.equal(p.disk['o8s-adaptive-ledger'],before['o8s-adaptive-ledger']);
   assert.equal(Object.keys(p.disk).filter(k=>/coach-demo|fictional-0/i.test(k)).length,0);
   assert.deepEqual(requests,[]);assert.equal(p.calls.filter(x=>x.startsWith('FighterAccountVault')).length,0);assert.deepEqual(p.problems,[]);
   results.push({width,adultBeta:true,readOnly:true,reportedVsUnknown:true,noNetwork:true,trainingRecordsUnchanged:true});
   if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'coach-demo-'+width+'.png'),fullPage:true});}
  }finally{await p.context?.close();}
 }
 for(const [app,age,variant] of [[own,30,'personal'],[beta,16,'beta-youth']]){
  const p=new Phone(browser,app,{disk:disk(age),now:'2027-01-02T12:00:00'});
  try{const page=await p.open();if(age<18){await page.getByTestId('youth-shell').waitFor();}else await more(page);assert.equal(await page.getByRole('button',{name:/^Coach Demo/}).count(),0);assert.equal(await page.getByTestId('coach-demo').count(),0);results.push({variant,hidden:true});}finally{await p.context?.close();}
 }
 console.log(JSON.stringify({passed:true,results},null,2));if(out)fs.writeFileSync(path.join(out,'coach-demo-proof.json'),JSON.stringify({passed:true,results},null,2));
}finally{await browser.close();own.close();beta.close();}
