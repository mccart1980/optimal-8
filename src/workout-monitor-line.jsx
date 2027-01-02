import React,{useEffect,useState} from 'react';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {C,FS,RAD,bdy,Icon} from './ui.jsx';
import {HelpLink} from './help-ui.jsx';
import {readAutoWorkoutHR,observeLinkedWorkoutHR} from './native-workout-heart-rate.js';
import {currentWatchReading} from './native-watch.js';
import {LiveHeartRateTrace} from './live-heart-rate-trace.jsx';
import {sensorTraceName,liveTracePointFrame,strapStatusPoint,watchTraceFrame,inactiveTraceFrame} from './live-heart-rate-trace.js';
// One line on the workout about the heart-rate recording: working, or what to do about it. It only reads. Starting, stopping
// and saving belong to native-workout-heart-rate.js. Actual linked recording remains visible when a future automatic preference is changed.
const available=()=>import.meta.env.MODE==='native'&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
// "Recording" is said only of a live capture that belongs to this workout, on its actual linked source. A capture left
// over from another workout, a Watch busy measuring bar speed, a capture that has stopped, a strap with no fresh beat: each
// is said as what it is.
export function monitorWords(source,s,workoutId,now=Date.now()){
 if(!s)return null;
 if(source==='chest-strap'){
  const p=s.workoutProof,mine=!!p&&!!workoutId&&p.workoutId===workoutId;
  if(p&&!mine)return {ok:false,text:'Not recording this workout. Your strap is still holding an earlier recording.',help:'fix-strap'};
  if(mine&&p.active===false)return {ok:false,text:'Your strap has stopped recording. What it recorded is kept.',help:'fix-strap'};
  if(mine)return p.active===true&&s.phase==='connected'&&Number.isFinite(p.currentBpm)&&p.currentBpm>=25&&p.currentBpm<=250?{ok:true,text:'Heart rate '+Math.round(p.currentBpm)+' bpm · recording from your strap'}:{ok:false,text:'Lost your strap’s signal. What it recorded is kept. Check it’s snug and wet.',help:'fix-strap'};
  return s.phase==='connected'?{ok:false,quiet:true,text:'Strap connected. Not recording yet.'}:{ok:false,text:'No signal from your strap yet. Wet the pads and check it’s on.',help:'fix-strap'};
 }
 if(source==='apple-watch'){
  const c=s.capture,mine=!!c&&!!workoutId&&c.workoutId===workoutId&&c.mode==='heart-rate';
  if(c&&!mine)return {ok:false,text:c.mode==='wrist-motion'?'Not recording heart rate. Your Watch is measuring bar speed.':'Not recording this workout. Your Watch is still holding an earlier recording.',help:'fix-watch'};
  if(s.storageFault)return {ok:false,text:'Can’t verify your Watch recording. Check the connection.',help:'fix-watch'};
  if(mine){
   if(c.active===false)return {ok:false,text:'Your Watch has stopped recording. What it recorded is kept.',help:'fix-watch'};
   if(c.active!==true)return {ok:false,text:'Can’t verify your Watch recording yet.',help:'fix-watch'};
   const reading=currentWatchReading(c,now);
   if(!reading)return {ok:false,quiet:true,text:c.lastMeasuredAt==null&&s.reachable===true?'Waiting for your first Watch reading.':'Your Watch may still be recording. No recent heart rate received.',help:'fix-watch'};
   return {ok:true,text:'Heart rate '+reading.bpm+' bpm · recording from your Watch'};
  }
  return {ok:false,text:s.reachable===true?'Your Watch hasn’t started recording. Check it for a prompt.':'Open the app on your Watch to record heart rate.',help:'fix-watch'};
 }
 return null;
}
export function WorkoutMonitorLine({active,workoutId}){
 const [snapshot,setSnapshot]=useState(null);
 const words=active&&snapshot?.workoutId===workoutId?snapshot.words:null;
 const frame=active&&snapshot?.workoutId===workoutId?snapshot.frame:null;
 const announcement=active&&snapshot?.workoutId===workoutId?snapshot.announcement||'':'';
 const setWords=words=>setSnapshot({workoutId,words,frame:null,announcement:''});
 const publish=(words,actual)=>setSnapshot(old=>{
  const previous=old?.workoutId===workoutId?old.frame:null,owner=actual?.owner,now=Date.now();let frame=null;
  if(actual?.conflict||actual?.uncertain)frame=inactiveTraceFrame(previous,'Recording cannot be verified right now.',now);
  else if(owner?.sourceKind==='chest-strap'){
   const cap=owner.capture,point=words?.ok?strapStatusPoint(cap,now):null,name=sensorTraceName(owner.sourceKind,actual.s?.devices?.find(d=>d.id===actual.s?.selectedId)?.name);
   frame=liveTracePointFrame(previous,{source:owner.sourceKind,session:cap.sessionId,name,point,fresh:!!point,reason:words?.ok&&!point?'Receipt time unavailable.':words?.text,now});
  }else if(owner?.sourceKind==='apple-watch')frame=watchTraceFrame(owner.capture,{now,fresh:!!words?.ok,reason:words?.text});
  // Announce connection/recording state only. The independently readable BPM value
  // changes with received samples and must not interrupt someone logging sets.
  const announcement=words?.ok?(owner?.sourceKind==='apple-watch'?'Heart rate recording from your Apple Watch.':'Heart rate recording from your chest strap.'):(words?.text||'');
  return {workoutId,words,frame,announcement};
 });
 useEffect(()=>{if(!active||!available()){setWords(null);return;}let live=true,busy=false;
  const look=async()=>{if(busy||document.visibilityState==='hidden')return;busy=true;try{const {enabled,source}=await readAutoWorkoutHR();
   const actual=await observeLinkedWorkoutHR(workoutId);
   let result=null;
   if(actual.conflict)result={ok:false,text:'Two sensors match this workout. Check the pending capture before saving.'};
   else if(actual.uncertain&&(enabled||actual.owner))result={ok:false,quiet:true,text:'Can’t verify the heart-rate recording right now.'};
   else if(actual.owner)result=monitorWords(actual.owner.sourceKind,actual.owner.sourceKind==='chest-strap'?actual.s:actual.w,workoutId);
   else if(enabled)result=monitorWords(source,source==='chest-strap'?actual.s:actual.w,workoutId);
   if(live)publish(result,actual);}catch{if(live)publish({ok:false,quiet:true,text:'Can’t check the heart-rate recording right now.'},{uncertain:true});}finally{busy=false;}};
  const visible=()=>{if(document.visibilityState!=="hidden"){setWords(null);look();}};document.addEventListener("visibilitychange",visible);
  look();const id=setInterval(look,4000);return()=>{live=false;clearInterval(id);document.removeEventListener("visibilitychange",visible);};},[active,workoutId]);
 if(!active||!available())return null;
 const plain=words?.ok||words?.quiet;
 return <><span role="status" aria-live="polite" aria-atomic="true" data-testid="workout-monitor-announcement" style={{position:'absolute',width:1,height:1,padding:0,margin:-1,overflow:'hidden',clipPath:'inset(50%)',whiteSpace:'nowrap',border:0}}>{announcement}</span>{words?<div data-testid="workout-monitor" data-recording={words.ok?'1':undefined} style={{...bdy,display:'flex',alignItems:'center',gap:8,minHeight:44,fontSize:FS.meta,color:plain?C.ash:C.chalk,background:plain?'transparent':C.raise,borderRadius:RAD.s,padding:plain?0:'4px 4px 4px 10px',marginBottom:10}}><span aria-hidden="true" style={{display:'flex',color:words.ok?C.accent:words.quiet?C.ash:C.warn}}><Icon n="heart" size={18}/></span><span data-testid="workout-monitor-value" aria-live="off" tabIndex={words.ok?0:undefined} style={{flex:1,minWidth:0,lineHeight:1.35}}>{words.text}</span>{words.help?<HelpLink topic={words.help}/>:null}</div>:null}{frame?<div style={{marginBottom:10}}><LiveHeartRateTrace frame={frame} compact/></div>:null}</>;
}
