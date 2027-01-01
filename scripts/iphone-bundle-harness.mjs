// Drives the BUILT iPhone bundle (dist-native) in a phone-sized browser, with a stand-in for the iPhone's own
// storage, sound, Health and lock-screen plugins. The page is the production page: nothing in it is a test build.
// The stand-in keeps the rules of ios/App/App/FighterRecordStore.swift: one snapshot, whole-write or nothing, and
// only recognised record keys. It cannot prove a real iPhone; it proves the bundle that would be put on one.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.mp4':'video/mp4','.webmanifest':'application/manifest+json'};
export async function serve(dir,base='/'){
 dir=path.resolve(dir);if(!fs.existsSync(path.join(dir,'index.html')))throw Error('Nothing built at '+dir);
 const server=http.createServer((q,r)=>{
  let p=decodeURIComponent(new URL(q.url,'http://x').pathname);
  if(base!=='/'&&!p.startsWith(base)){r.writeHead(404);return r.end();}
  p='/'+p.slice(base.length);const f=path.join(dir,path.normalize(p==='/'?'/index.html':p));
  if(!f.startsWith(path.resolve(dir))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 return {url:'http://127.0.0.1:'+server.address().port+base,close:()=>server.close()};
}
const VALID=/^o[5-8]s?-[a-zA-Z0-9-]+$/;
const PLUGINS={FighterStore:['readAll','write'],FighterTimekeeper:['permission','requestPermission','scheduleEnd','schedulePlan','cancelEnd','playCue','speechVoices','speakInstruction','stopSpeech','impact','keepAwake','trainingReminderStatus','setTrainingReminder','cancelTrainingReminder'],
 FighterHealth:['requestRead','latest'],FighterLiveActivity:['sync'],FighterCommerce:['products','entitlements','restore'],FighterAccountVault:['read','write','clear'],
 FighterHeartRate:['status','clearCapture','endWorkoutCapture','releaseDiagnostic'],FighterWatch:['status','clearCapture','stopSession']};
export class Phone{
 // One phone: its records outlive each opening of the app, as they do on an iPhone.
 constructor(browser,app,{disk={},now='2026-12-28T09:00:00',shots=null,name='phone',width=390,height=844}={}){Object.assign(this,{browser,app,disk:{...disk},now,shots,name,width,height,problems:[],calls:[],asked:[],failWrites:0,writes:0,n:0});}
 call(plugin,method,o={}){
  this.calls.push(plugin+'.'+method);if((plugin==='FighterTimekeeper'&&!['trainingReminderStatus','setTrainingReminder','cancelTrainingReminder'].includes(method))||plugin==='FighterLiveActivity')this.asked.push({method:(plugin==='FighterLiveActivity'?'live-':'')+method,args:o});
  // Synthetic bridge state only. It models the real native status and
  // explicit cleanup methods; it never synthesizes a physiological sample.
  if(plugin==='FighterHeartRate'){
   const current=()=>({phase:'idle',stateVersion:0,devices:[],connectionId:null,selectedId:null,workoutProof:this.strapCapture??null});
   if(method==='status'||method==='releaseDiagnostic')return current();
   if(method==='clearCapture'){if(this.strapCapture)throw Error('Unexpected clear of unsaved strap capture.');return current();}
   if(method==='endWorkoutCapture'){if(this.strapCapture?.workoutId===o.workoutId)this.strapCapture={...this.strapCapture,active:false};return current();}
   throw Error('Unmodelled strap method '+method);
  }
  if(plugin==='FighterWatch'){
   const current=()=>({supported:true,activated:true,paired:false,watchInstalled:false,reachable:false,storageFault:false,capture:this.watchCapture??null});
   if(method==='status')return current();
   if(method==='clearCapture'){if(this.watchCapture)throw Error('Unexpected clear of unsaved Watch capture.');return current();}
   if(method==='stopSession'){if(this.watchCapture?.sessionId===o.sessionId)this.watchCapture={...this.watchCapture,active:false};return current();}
   throw Error('Unmodelled Watch method '+method);
  }
  if(plugin==='FighterStore'&&method==='readAll')return {values:{...this.disk}};
  if(plugin==='FighterStore'&&method==='write'){
   const values=o.values||{},remove=o.remove||[];
   if(this.failWrites>0){this.failWrites--;throw Error('Fighter records could not be saved.');}
   if(![...Object.keys(values),...remove].every(k=>VALID.test(k))||!Object.values(values).every(v=>typeof v==='string'))throw Error('Fighter records could not be saved.');
   this.disk={...this.disk,...values};for(const k of remove)delete this.disk[k];this.writes++;return {};
  }
  if(plugin==='FighterTimekeeper'){
   if(method==='trainingReminderStatus')return this.trainingReminder||{permission:true,scheduled:false};
   if(method==='cancelTrainingReminder'){this.trainingReminder=null;return {permission:true,scheduled:false};}
   if(method==='setTrainingReminder'){this.trainingReminder={permission:true,scheduled:true,weekday:o.weekday,hour:o.hour,minute:o.minute,nextAt:Date.now()+86400000};return this.trainingReminder;}
   if(method==='permission'||method==='requestPermission')return {enabled:true,sounds:true,notAsked:false};
   if(method==='speechVoices')return {voices:[{id:'v1',name:'Test voice',language:'en-GB'}]};
   return {started:true,scheduled:true};
  }
  if(plugin==='FighterAccountVault')return method==='read'?{value:null}:{};
  if(plugin==='FighterHealth')return method==='latest'?{readings:[]}:{requested:true};
  return {};
 }
 async open(){
  this.context=await this.browser.newContext({viewport:{width:this.width,height:this.height},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true,timezoneId:'Europe/London',locale:'en-GB'});
  const page=this.page=await this.context.newPage();page.setDefaultTimeout(15000);
  await page.exposeFunction('__iphone',(p,m,o)=>{try{return {ok:this.call(p,m,o)};}catch(e){return {error:e.message};}});
  await page.addInitScript(plugins=>{
   window.webkit={messageHandlers:{bridge:{postMessage(){}}}};
   window.Capacitor={PluginHeaders:Object.entries(plugins).map(([name,ms])=>({name,methods:[...ms.map(m=>({name:m,rtype:'promise'})),{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'none'}]})),
    nativePromise:async(p,m,o)=>{const r=await window.__iphone(p,m,JSON.parse(JSON.stringify(o||{})));if(r.error)throw Error(r.error);return r.ok;},
    nativeCallback:()=>'1',triggerEvent(){},handleError(){}};
  },PLUGINS);
  await page.clock.setSystemTime(new Date(this.now));
  page.on('pageerror',e=>this.problems.push('page error: '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_/.test(m.text()))this.problems.push('console: '+m.text().slice(0,300));});
  await page.goto(this.app.url);await page.locator('.o8-root').waitFor();
  await page.waitForFunction(()=>!document.body.innerText.includes('LOADING…'));
  return page;
 }
 async close(){await this.page.waitForTimeout(250);await this.context.close();}
 async reopen(now){if(now)this.now=now;await this.close();return this.open();}
 async shot(label,full=false){if(!this.shots)return;fs.mkdirSync(this.shots,{recursive:true});await this.page.screenshot({path:path.join(this.shots,this.name+'-'+String(++this.n).padStart(2,'0')+'-'+label+'.png'),fullPage:full});}
 record(key){return this.disk[key]==null?null:JSON.parse(this.disk[key]);}
}
