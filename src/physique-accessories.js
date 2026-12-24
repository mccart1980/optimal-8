// Explicit optional variants of existing SPP accessory slots only. Never
// alter the base plan, main lifts, power/conditioning, tendon or rehab work.
// Every accepted change is prospective; each variation gets its own log ID.
export const ACCESSORY_CHOICES=[
 {id:"trapUpper",focus:"upper",title:"Upper-trap emphasis",option:"Standing dumbbell shrug",base:"Chest-supported shrug",slot:"DK",
  detail:"Use the standing shrug in the Sunday accessory pair, instead of the chest-supported shrug. Same sets, reps, rest and cable-crunch partner. The standing version emphasises the upper traps rather than scapular retraction."},
 {id:"curlLong",focus:"chest",title:"Biceps long-length variation",option:"Incline dumbbell curl",base:"Preacher curl",slot:"EP",
  detail:"Use the incline curl in the Sunday accessory pair, instead of the preacher curl. Same sets, reps, rest and overhead triceps partner. Start light; load does not carry between variations."}
];
const IDS=ACCESSORY_CHOICES.map(x=>x.id);
const iso=d=>[d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,"0"),String(d.getUTCDate()).padStart(2,"0")].join("-");
function dateOf(s){
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const d=new Date(s+"T12:00:00Z");return Number.isFinite(d.getTime())&&iso(d)===s?d:null;
}
export const cleanAccessoryChoices=list=>IDS.filter(id=>Array.isArray(list)&&list.includes(id));
export function nextAccessoryMonday(now){
 const d=dateOf(now);if(!d)throw Error("Choose a valid date.");d.setUTCDate(d.getUTCDate()+((8-d.getUTCDay())%7||7));return iso(d);
}
export function accessoryHistory(history){
 return (Array.isArray(history)?history:[]).filter(x=>dateOf(x?.at)&&dateOf(x.at).getUTCDay()===1)
   .map(x=>({at:x.at,choices:cleanAccessoryChoices(x.choices)})).sort((a,b)=>a.at.localeCompare(b.at));
}
export function accessoryChoicesAt(history,mon){
 const d=dateOf(mon);if(!d)return [];
 const eligible=accessoryHistory(history).filter(x=>x.at<=mon);
 return eligible.at(-1)?.choices||[];
}
export function scheduleAccessoryChoices(history,choices,today){
 const at=nextAccessoryMonday(today);
 // Only replace a future pending choice at that week; never change old weeks.
 return accessoryHistory(history).filter(x=>x.at!==at).concat([{at,choices:cleanAccessoryChoices(choices)}]).sort((a,b)=>a.at.localeCompare(b.at));
}
const alternatives={
 trapUpper:{slot:"DK",original:"s_csshrug",name:"Dumbbell shrug",id:"s_goal_dumbbell_shrug",title:"Dumbbell Shrug + Cable Crunch",
   cue:"Hold two dumbbells by your sides. Lift the shoulders straight up, pause for one second, then lower under control. Do not roll the shoulders. Start with a comfortable load.",
   why:"Optional upper-trap emphasis: standing dumbbell shrug in place of the chest-supported shrug. The cable crunch, original sets and rests remain."},
 curlLong:{slot:"EP",original:"s_preacher",name:"Incline dumbbell curl",id:"s_goal_incline_curl",title:"Incline Dumbbell Curl + Overhead Triceps Extension",
   cue:"Bench at about 45 degrees, upper arms hanging just behind your body. Curl without letting the elbows travel forward; lower in control. Start with a comfortable, pain-free load.",
   why:"Optional biceps variation: incline dumbbell curl in place of the preacher curl. The overhead extension, original sets and rests remain."}
};
// Only the original named accessory blocks, in the original Sunday session.
// If the canonical plan has changed or the slot is hidden, leave it alone.
export function applyPhysiqueAccessories(blocks,{day,rx,history}={}){
 if(day!=="sun"||!rx?.spp||!rx.mon||rx.comeback||!Array.isArray(blocks))return blocks;
 const chosen=accessoryChoicesAt(history,rx.mon);if(!chosen.length)return blocks;
 return blocks.map(b=>{
  const a=chosen.map(k=>alternatives[k]).find(x=>x.slot===b.L);if(!a||typeof b.items!=="function"||!b.pair)return b;
  const items=b.items(rx);
  if(items.length!==2||items[0]?.id!==a.original||items[0]?.k!=="wr"||!Number.isFinite(items[0].sets))return b;
  return {...b,n:a.title,why:a.why,items:r=>{
   const list=b.items(r);if(list.length!==2||list[0]?.id!==a.original)return list;
   return [{...list[0],n:a.name,id:a.id,cue:a.cue},list[1]];
  }};
 });
}
