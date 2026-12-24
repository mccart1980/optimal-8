/* The comparison is a real, dated, completed set record. We prefer the same
   scheduled day last week; then the latest exercise in that week; then the
   latest earlier session. Never compare today's unlogged targets to history. */
import {parseKey,num} from "./metrics.js";
const dateShift=(iso,days)=>{
  const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
};
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d||"");
export function workoutHistory(log,id,today,mode,dateOf){
  if(!valid(today))return {comparison:null,latest:null,recent:[],period:""};
  const results=[];
  for(const [k,e] of Object.entries(log||{})){
    const p=parseKey(k);
    if(!p || p.id!==id || !e)continue;
    const d=valid(e.d)?e.d:dateOf?.(p);
    if(!valid(d)||d>=today)continue;
    // Keep set indices rather than shifting set 3 into set 2 on partial logs.
    const sets=(e.sets||[]).map(x=>{
      if(!x?.ok)return null;
      const w=mode==="bw"?null:num(x.w),r=num(x.r)??(x.r==null||String(x.r).trim()===""?null:String(x.r));
      if((mode==="bw"&&r==null)||(mode!=="bw"&&w==null))return null;
      return {w,r};
    });
    if(sets.some(Boolean))results.push({d,sets,key:k});
  }
  results.sort((a,b)=>b.d.localeCompare(a.d)||b.key.localeCompare(a.key));
  const day=new Date(today+"T12:00:00Z").getUTCDay();
  const mon=dateShift(today,-((day+6)%7)),prevMon=dateShift(mon,-7),prevSun=dateShift(mon,-1);
  const exact=dateShift(today,-7);
  const match=results.find(x=>x.d===exact)||results.find(x=>x.d>=prevMon&&x.d<=prevSun);
  const latest=results[0]||null;
  return {comparison:match||latest,latest,recent:results.slice(0,5),period:match?"Last week":latest?"Last session":""};
}
export function setDisplay(s,mode,unit){
  if(!s)return "—";
  const w=s.w==null?"":(mode==="add"?"+":"")+s.w+" kg";
  const r=s.r==null?"":s.r+(unit||"");
  return w&&r?w+" × "+r:w||r||"—";
}
export function historySummary(record,mode,unit){
  const sets=(record?.sets||[]).filter(Boolean);
  if(!sets.length)return {value:"—",detail:"No recorded sets"};
  const sameWeight=sets.every(x=>x.w===sets[0].w);
  const vals=sets.map(x=>x.w).filter(v=>v!=null);
  const q=unit||" reps";
  if(mode==="bw") {
    const r=sets.map(x=>x.r);
    const same=r.every(v=>v===r[0]);
    return {value:same?r[0]+q:r.filter(v=>v!=null).join(" / ")+(unit||""),detail:sets.length+" completed "+(sets.length===1?"set":"sets")};
  }
  return {value:(mode==="add"?"+":"")+(sameWeight?sets[0].w:Math.min(...vals)+"–"+Math.max(...vals))+" kg",detail:sets.length+" × "+(sets.every(x=>x.r===sets[0].r)&&sets[0].r!=null?sets[0].r+q:sets.map(x=>x.r??"—").join(" / ")+(unit||""))};
}
