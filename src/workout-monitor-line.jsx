import React,{useEffect,useState} from 'react';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {C,FS,RAD,bdy,Icon} from './ui.jsx';
import {HelpLink} from './help-ui.jsx';
import {readAutoWorkoutHR} from './native-workout-heart-rate.js';
// One line on the workout about the heart-rate recording: working, or what to do about it. It only reads. Starting, stopping
// and saving belong to native-workout-heart-rate.js. Nothing shows for someone who hasn't turned automatic recording on.
const available=()=>import.meta.env.MODE==='native'&&Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
export function monitorWords(source,s){
 if(!s)return null;
 if(source==='chest-strap')return s.workoutProof&&s.phase==='connected'&&s.workoutProof.currentBpm!=null?{ok:true,text:'Heart rate '+Math.round(s.workoutProof.currentBpm)+' bpm · recording from your strap'}:s.workoutProof?{ok:false,text:'Lost your strap’s signal. What it recorded is kept. Check it’s snug and wet.',help:'fix-strap'}:s.phase==='connected'?{ok:true,text:'Strap connected'}:{ok:false,text:'No signal from your strap yet. Wet the pads and check it’s on.',help:'fix-strap'};
 if(source==='apple-watch')return s.capture?{ok:true,text:'Recording heart rate on your Watch'}:{ok:false,text:s.reachable===true?'Your Watch hasn’t started recording. Check it for a prompt.':'Open the app on your Watch to record heart rate.',help:'fix-watch'};
 return null;
}
export function WorkoutMonitorLine({active}){
 const [words,setWords]=useState(null);
 useEffect(()=>{if(!active||!available()){setWords(null);return;}let live=true,busy=false;
  const look=async()=>{if(busy||document.visibilityState==='hidden')return;busy=true;try{const {enabled,source}=await readAutoWorkoutHR();const s=enabled?await registerPlugin(source==='chest-strap'?'FighterHeartRate':'FighterWatch').status():null;if(live)setWords(enabled?monitorWords(source,s):null);}catch{if(live)setWords(null);}finally{busy=false;}};
  look();const id=setInterval(look,4000);return()=>{live=false;clearInterval(id);};},[active]);
 if(!words)return null;
 return <div role="status" data-testid="workout-monitor" style={{...bdy,display:'flex',alignItems:'center',gap:8,minHeight:44,fontSize:FS.meta,color:words.ok?C.ash:C.chalk,background:words.ok?'transparent':C.raise,borderRadius:RAD.s,padding:words.ok?0:'4px 4px 4px 10px',marginBottom:10}}><span aria-hidden="true" style={{display:'flex',color:words.ok?C.accent:C.warn}}><Icon n="heart" size={18}/></span><span style={{flex:1,minWidth:0,lineHeight:1.35}}>{words.text}</span>{words.help?<HelpLink topic={words.help}/>:null}</div>;
}
