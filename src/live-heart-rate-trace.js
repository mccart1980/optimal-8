// Presentation-only heart-rate samples. No sensor acquisition, persistence, interpolation or training decisions.
export const LIVE_TRACE_MS=90_000,LIVE_TRACE_LIMIT=120;
const validBpm=x=>Number.isFinite(x)&&x>=25&&x<=250;
const validTime=x=>Number.isFinite(x)&&x>=1;
export function sensorTraceName(kind,deviceName){
 if(kind==='apple-watch')return 'Apple Watch';
 if(kind==='chest-strap')return typeof deviceName==='string'&&/\bH10\b/i.test(deviceName)?'Polar H10':'Chest strap';
 return 'Manual entry';
}
const identity=(source,session)=>source&&typeof session==='string'&&session?source+'|'+session:null;
const cleanPoint=(p,now)=>p&&validTime(p.at)&&p.at<=now+2000&&p.at>=now-LIVE_TRACE_MS&&validBpm(p.bpm)&&Number.isSafeInteger(p.segment)&&p.segment>=0?{at:Math.round(p.at),bpm:p.bpm,segment:p.segment}:null;
function trim(points,now){return points.filter(p=>p.at>=now-LIVE_TRACE_MS&&p.at<=now+2000).slice(-LIVE_TRACE_LIMIT);}
export function liveTracePointFrame(previous,{source,session,name,point=null,fresh=false,reason='',now=Date.now()}){
 const key=identity(source,session),same=!!key&&previous?.key===key;
 if(!key)return null;
 let points=same?trim(previous.points||[],now):[],epoch=same?previous.epoch||0:0,sourceSegment=same?previous.sourceSegment:null;
 // A loss of contact or unverifiable ownership is a real break, not a flat BPM line.
 if(same&&previous.fresh&&!fresh)epoch++;
 const next=cleanPoint(point,now);
 if(fresh&&next){
  if(sourceSegment!==null&&sourceSegment!==next.segment)epoch++;
  sourceSegment=next.segment;
  const last=points.at(-1);
  if(!last||next.at>last.at)points.push({...next,segment:epoch});
  // Repeated status polls for the same received sample never add an observation.
  else if(next.at<last.at)fresh=false;
 }else fresh=false;
 points=trim(points,now);
 return {key,source,session,name,points,epoch,sourceSegment,fresh:!!fresh&&points.length>0,reason,now};
}
// H10 status deliberately exposes only the latest validated BPM, sample age and monotonic elapsed.
// This is the received status sample's receipt time, not a new ECG or every beat in the workout.
export function strapStatusPoint(proof,now=Date.now()){
 if(proof?.active!==true||!validBpm(proof.currentBpm)||!validTime(proof.startedAt)||!Number.isFinite(proof.elapsedMs)||proof.elapsedMs<0||!Number.isFinite(proof.receiptAgeMs)||proof.receiptAgeMs<0||proof.receiptAgeMs>5000||proof.receiptAgeMs>proof.elapsedMs||!Number.isSafeInteger(proof.interruptions)||proof.interruptions<0)return null;
 const received=proof.startedAt+proof.elapsedMs-proof.receiptAgeMs;
 // If the absolute wall clock shifted across the workout, don't place a sample at an invented time.
 if(Math.abs(now-(proof.startedAt+proof.elapsedMs))>5000||received>now+2000||received<now-LIVE_TRACE_MS)return null;
 return {at:received,bpm:proof.currentBpm,segment:proof.interruptions};
}
export function watchTraceFrame(c,{now=Date.now(),fresh=false,name='Apple Watch',reason=''}={}){
 const key=identity('apple-watch',c?.sessionId);if(!key||!validTime(c.startedAt))return null;
 const points=[],rows=Array.isArray(c.trace)?c.trace:[],first=Math.max(0,rows.length-LIVE_TRACE_LIMIT);
 for(let i=first;i<rows.length;i++){
  const p=rows[i],next=cleanPoint({at:c.startedAt+p?.offsetMs,bpm:p?.bpm,segment:p?.segment},now);
  if(next&&(!points.length||next.at>points.at(-1).at))points.push(next);
 }
 const latest=points.at(-1);
 // An actual measured timestamp may be newer than the retained trace. Show it only if it is the
 // already-validated current reading and has a finite timestamp; never create a predicted sample.
 const current=fresh?cleanPoint({at:c.lastMeasuredAt,bpm:c.lastBpm,segment:latest?.segment??0},now):null;
 if(current&&(!latest||current.at>latest.at))points.push(current);
 return {key,source:'apple-watch',session:c.sessionId,name,points:trim(points,now),fresh:!!current&&(!latest||current.at>=latest.at),reason,now};
}
export function inactiveTraceFrame(frame,reason,now=Date.now()){
 if(!frame)return null;
 return {...frame,points:trim(frame.points||[],now),fresh:false,reason,now,epoch:(frame.epoch||0)+(frame.fresh?1:0)};
}
export function traceGeometry(frame){
 const now=frame?.now,points=Array.isArray(frame?.points)&&Number.isFinite(now)?frame.points.slice(-LIVE_TRACE_LIMIT):[];
 const min=points.length?Math.min(...points.map(p=>p.bpm)):60,max=points.length?Math.max(...points.map(p=>p.bpm)):100;
 let lo=Math.max(0,Math.floor((min-10)/10)*10),hi=Math.min(250,Math.max(lo+40,Math.ceil((max+10)/10)*10));if(hi-lo<40)lo=hi-40;
 const groups=[];let group=[],last=null;
 const gap=frame?.source==='apple-watch'?12000:5000;
 for(const p of points){
  if(last&&(p.segment!==last.segment||p.at-last.at>gap)){if(group.length)groups.push(group);group=[];}
  group.push({...p,x:Math.max(0,Math.min(300,(p.at-(now-LIVE_TRACE_MS))/LIVE_TRACE_MS*300)),y:80-(p.bpm-lo)/(hi-lo)*72-4});last=p;
 }
 if(group.length)groups.push(group);
 return {lo,hi,groups,latest:groups.at(-1)?.at(-1)||null};
}
