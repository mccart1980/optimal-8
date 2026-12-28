// Photographs every gallery scene at phone widths, in both themes and at the
// normal and largest text settings, and measures each one for layout faults.
//   node capture.mjs <gallery url> <output folder>
// Run only in the automated checks, where Playwright is installed outside
// the app's own dependencies. Invented data only.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const [base,out]=process.argv.slice(2);
if(!base||!out){console.error('usage: node capture.mjs <gallery url> <output folder>');process.exit(2);}
mkdirSync(join(out,'full'),{recursive:true});mkdirSync(join(out,'sheets'),{recursive:true});
const WIDTHS=[320,375,390,430],THEMES=['dark','light'],ZOOMS=['1','1.32'];
// The pictures a reviewer reads first: the hardest case, and an ordinary one.
const REVIEW=[{width:320,theme:'dark',zoom:'1.32',perSheet:4,only:null},{width:390,theme:'light',zoom:'1',perSheet:3,only:['sharing','kept-clash','progress','mode-athlete']}];
const browser=await chromium.launch({headless:true,...(existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{})});
const measure=()=>{
 const vw=document.documentElement.clientWidth,found=[],root=document.querySelector('[data-gallery-scene]');
 const say=(kind,el,extra={})=>found.push({kind,tag:el.tagName.toLowerCase(),text:(el.textContent||'').trim().replace(/\s+/g,' ').slice(0,60),...extra});
 if(document.documentElement.scrollWidth>vw+1)found.push({kind:'page-wider-than-screen',by:document.documentElement.scrollWidth-vw});
 for(const el of root.querySelectorAll('*')){
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  const style=getComputedStyle(el),ownText=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  if(r.right>vw+1||r.left<-1)say('outside-screen',el,{left:Math.round(r.left),right:Math.round(r.right)});
  if(ownText){
   if(parseFloat(style.fontSize)<14)say('text-under-14',el,{size:parseFloat(style.fontSize)});
   const range=document.createRange();range.selectNodeContents(el);const t=range.getBoundingClientRect();
   if(t.right>vw+1)say('text-outside-screen',el,{right:Math.round(t.right)});
   else if(t.right>r.right+1.5||t.left<r.left-1.5)say('text-outside-its-box',el,{by:Math.round(Math.max(t.right-r.right,r.left-t.left))});
  }
  // A control or a group of controls that sticks out of the box it sits in.
  if(['FIELDSET','SELECT','INPUT','BUTTON','TEXTAREA'].includes(el.tagName)&&el.parentElement){const pr=el.parentElement.getBoundingClientRect();if(r.right>pr.right+1.5||r.left<pr.left-1.5)say('control-outside-its-box',el,{by:Math.round(Math.max(r.right-pr.right,pr.left-r.left))});}
  if(el.tagName==='BUTTON'){if(r.height<44)say('button-under-44-high',el,{height:Math.round(r.height)});if(el.scrollWidth>el.clientWidth+1)say('button-text-overflow',el,{by:el.scrollWidth-el.clientWidth});}
  if(el.tagName==='INPUT'&&el.type!=='checkbox'){if(parseFloat(style.fontSize)<16)say('entry-text-under-16',el);if(r.height<44)say('entry-under-44-high',el,{height:Math.round(r.height)});}
  if(el.tagName==='INPUT'&&el.type==='checkbox'){const label=el.closest('label'),h=(label||el).getBoundingClientRect().height;if(h<44)say('tick-target-under-44-high',label||el,{height:Math.round(h)});}
 }
 return {found,height:Math.ceil(document.documentElement.scrollHeight)};
};
const report={captured:0,problems:[],scenes:{},consoleErrors:[]};
const LIVE=process.env.GALLERY_LIVE==='1'?'&live=1':'';
const first=await browser.newPage();await first.goto(base+'?scene='+LIVE);const SCENES=await first.evaluate(()=>window.__SCENES__);await first.close();
const shots={};
for(const [scene,{title,steps}] of Object.entries(SCENES))for(const width of WIDTHS)for(const theme of THEMES)for(const zoom of ZOOMS){
 const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:'reduce',timezoneId:'Europe/London'});
 const page=await ctx.newPage(),id=`${scene}-${width}-${theme}-${zoom==='1'?'normal':'largest'}`;
 page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push({id,text:m.text().slice(0,200)});});page.on('pageerror',e=>report.consoleErrors.push({id,text:String(e).slice(0,200)}));
 try{
  await page.goto(`${base}?scene=${scene}&theme=${theme}&zoom=${zoom}`,{waitUntil:'load'});
  for(const [kind,target,value] of steps){
   if(kind==='click')await page.getByRole('button',{name:target,exact:true}).first().click();
   else if(kind==='wait')await page.getByRole('button',{name:target,exact:true}).first().waitFor({timeout:20000});
   else if(kind==='fill')await page.getByLabel(target).fill(value);
   else if(kind==='check')await page.getByLabel(new RegExp(target)).check();
   else if(kind==='expand')await page.locator('[aria-expanded="false"]').first().click();
   await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  const {found,height}=await page.evaluate(measure);
  for(const f of found)report.problems.push({id,scene,width,theme,zoom,...f});
  const file=join(out,'full',id+'.png');await page.screenshot({path:file,fullPage:true,animations:'disabled'});
  shots[id]={file,height,width,title};report.captured++;(report.scenes[scene]??={title,heights:{}}).heights[`${width}-${zoom}`]=height;
 }catch(e){report.problems.push({id,scene,width,theme,zoom,kind:'could-not-capture',text:String(e).slice(0,300)});}
 await ctx.close();
}
// Review sheets: tall pages are cut into columns no taller than 1,500 px so
// the text stays readable, three columns to a sheet, each labelled.
const sheetPage=await browser.newPage({viewport:{width:1200,height:900},deviceScaleFactor:1});
for(const pick of REVIEW){
 const label=`${pick.width}-${pick.theme}-${pick.zoom==='1'?'normal':'largest'}`,columns=[];
 for(const scene of Object.keys(SCENES)){if(pick.only&&!pick.only.includes(scene))continue;const s=shots[`${scene}-${label}`];if(!s)continue;const data=readFileSync(s.file).toString('base64'),parts=Math.ceil(s.height/1500);
  for(let i=0;i<parts;i++)columns.push({title:`${scene}${parts>1?` (${i+1}/${parts})`:''}`,data,offset:i*1500,height:Math.min(1500,s.height-i*1500),width:s.width});}
 for(let n=0,sheet=1;n<columns.length;n+=pick.perSheet,sheet++){
  const html='<body style="margin:0;background:#888;font:14px Arial"><div style="display:flex;gap:12px;padding:12px;align-items:flex-start">'+columns.slice(n,n+pick.perSheet).map(c=>`<div><div style="background:#fff;padding:4px 6px;margin-bottom:4px;width:${c.width-12}px">${c.title}</div><div style="width:${c.width}px;height:${c.height}px;overflow:hidden"><img src="data:image/png;base64,${c.data}" style="display:block;margin-top:-${c.offset}px"></div></div>`).join('')+'</div></body>';
  const name=`sheet-${label}-${String(sheet).padStart(2,'0')}`;console.log(`SHEETINDEX ${name} ${columns.slice(n,n+pick.perSheet).map(c=>c.title).join(' | ')}`);await sheetPage.setContent(html,{waitUntil:'load'});await sheetPage.screenshot({path:join(out,'sheets',name+'.png'),fullPage:true});
  // The picture store cannot be reached from every review tool, so the review
  // sheets are also written into the run's own log as text. Invented data only.
  if(process.env.GALLERY_LOG_SHEETS==='1'){const jpeg=(await sheetPage.screenshot({type:'jpeg',quality:55,fullPage:true})).toString('base64'),size=3000,total=Math.ceil(jpeg.length/size);for(let i=0;i<total;i++)console.log(`SHEETDATA ${name} ${i+1}/${total} ${jpeg.slice(i*size,(i+1)*size)}`);}
 }
}
await browser.close();
const kinds={};for(const p of report.problems)kinds[p.kind]=(kinds[p.kind]||0)+1;
report.summary={scenes:Object.keys(SCENES).length,expected:Object.keys(SCENES).length*WIDTHS.length*THEMES.length*ZOOMS.length,captured:report.captured,problems:report.problems.length,byKind:kinds,consoleErrors:report.consoleErrors.length};
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,1));
console.log(JSON.stringify(report.summary));
// Every problem, grouped, so the whole list fits in the log: what, where, and at which sizes.
const groups=new Map();
for(const p of report.problems){const key=[p.scene,p.kind,p.tag||'',p.kind==='could-not-capture'?p.text.replace(/\s+/g,' ').slice(0,260):(p.text||'').slice(0,48)].join(' | ');const g=groups.get(key)||{sizes:new Set(),worst:0,n:0};g.n++;g.sizes.add(p.width+(p.zoom==='1'?'':'L')+(p.theme==='light'?'':''));g.worst=Math.max(g.worst,p.by||0,p.right?p.right-p.width:0);groups.set(key,g);}
for(const [key,g] of [...groups].slice(0,160))console.log(`PROBLEM ${key} | sizes ${[...g.sizes].sort().join(',')} | worst ${g.worst}px | ${g.n}`);
for(const e of report.consoleErrors.slice(0,12))console.log('CONSOLE '+e.id+' '+e.text.replace(/\s+/g,' ').slice(0,200));
