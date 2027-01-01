// YOUR OWN FOOD, ONE TAP EACH (flexible programme, adults). Ordinary food logging made quicker, nothing more.
// Why: keeping a food record is consistently linked with better results, the link is with how often people log and
// not how long they spend, and people stop when logging is a chore. So the quickest thing to log should be what
// this athlete has already logged. Sources and limits: docs/evidence/adult-food-quick-log.md.
//
// Boundaries, each held by a test:
//  - it reads the athlete's own food log and stores nothing new;
//  - it sets no target and changes none: a repeated meal carries the numbers it was logged with;
//  - it offers only what this athlete logged. No menu, no food and no drink is put there by the app;
//  - the screen that uses it is for adults (under 18s never reach the food page).
import {mealsOf,eaten} from './food.js';

const SPAN=28,MAX=12,CHIPS=6,RECENT_SPAN=14;
const key=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
const isoDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
const back=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const ok=x=>!!x&&typeof x==='object'&&key(x.text)!==''&&Number.isFinite(x.at)&&[x.kcal,x.p,x.c,x.f].every(v=>Number.isFinite(v)&&v>=0);
const datesIn=(days,today,span)=>isoDate(today)&&days&&typeof days==='object'?Object.keys(days).filter(d=>isoDate(d)&&d<=today&&d>back(today,span)&&Array.isArray(days[d])).sort():[];

// The last things logged, newest first, each once: the quick buttons under the box.
// A chip carries the saved numerical snapshot, not a text recipe for today's catalogue.
const savedMacros=x=>[x?.kcal,x?.p,x?.c,x?.f].every(v=>Number.isFinite(v)&&v>=0);
const savedItem=x=>!!x&&typeof x.n==='string'&&typeof x.a==='string'&&savedMacros(x);
export function ownRecent(days,today,n=CHIPS){
 const seen=new Set(),out=[];if(!Number.isInteger(n)||n<=0)return out;
 for(const d of datesIn(days,today,RECENT_SPAN).reverse())for(const x of days[d].filter(ok).sort((a,b)=>b.at-a.at)){
  const k=key(x.text);if(seen.has(k))continue;
  const snapshotItems=Array.isArray(x.items)&&x.items.length&&x.items.every(savedItem)?x.items.map(i=>({n:i.n,a:i.a,kcal:i.kcal,p:i.p,c:i.c,f:i.f})):null;
  seen.add(k);out.push({id:'own:recent:'+k,slot:null,n:String(x.text).trim(),kcal:x.kcal,p:x.p,c:x.c,f:x.f,...(snapshotItems?{snapshotItems}:{})});if(out.length>=n)return out;
 }
 return out;
}

// What this athlete has eaten in the last four weeks, most often first: single things, and whole meals (things logged
// within the hour of each other). Each carries the numbers from the last time it was logged.
export function ownMeals(days,today,{span=SPAN,max=MAX}={}){
 const found=new Map();
 const note=(id,n,m,when,parts)=>{
  const e=found.get(id);
  if(!e){found.set(id,{id,slot:null,n,kcal:m.kcal,p:m.p,c:m.c,f:m.f,times:1,last:when,parts});return;}
  e.times++;if(when>=e.last)Object.assign(e,{last:when,n,kcal:m.kcal,p:m.p,c:m.c,f:m.f});
 };
 for(const d of datesIn(days,today,span)){
  const list=days[d].filter(ok),stamp=x=>d+':'+String(Math.max(0,Math.round(x.at))).padStart(5,'0');
  for(const x of list)note('own:'+key(x.text),String(x.text).trim(),x,stamp(x),1);
  for(const meal of mealsOf(list)){
   if(meal.items.length<2)continue;
   const names=meal.items.map(x=>String(x.text).trim());
   note('own:meal:'+names.map(key).sort().join(' + '),names.join(', '),eaten(meal.items),stamp(meal.items[0]),meal.items.length);
  }
 }
 return [...found.values()].sort((a,b)=>b.times-a.times||b.parts-a.parts||(a.last<b.last?1:a.last>b.last?-1:0)||a.id.localeCompare(b.id)).slice(0,Math.max(0,max));
}
