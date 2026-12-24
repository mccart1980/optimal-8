import React,{useState,useRef,useEffect} from "react";
import {C,dsp,bdy,cap,Btn,RAD,FS} from "./ui.jsx";
import {stopAudition} from "./sound.js";
const FILES=[["clacker","Clacker"],["countdown","Steel ticks · 3–2–1"],["bell","Bell"],["full","Full sequence"]];
export function TimekeeperCheck() {
  const audio=useRef(null),[status,setStatus]=useState(""),[which,setWhich]=useState("");
  useEffect(()=>()=>{if(audio.current){audio.current.pause();audio.current.src="";}},[]);
  const play=(id,label)=>{
    stopAudition();const el=audio.current;if(!el)return;el.pause();el.src=import.meta.env.BASE_URL+"timekeeper/"+id+".mp3";setWhich(id);setStatus("Starting "+label.toLowerCase()+"…");
    const p=el.play();if(p?.catch)p.catch(()=>setStatus("Playback was blocked. Tap the player, turn silent mode off, and check media volume."));
  };
  return <details data-testid="speaker-check" style={{marginTop:14,border:"1px solid "+C.edge,borderRadius:RAD.m,padding:12}}>
    <summary style={{...dsp,fontSize:FS.body,fontWeight:800,color:C.chalk,cursor:"pointer"}}>Can't hear the sounds? Speaker check</summary>
    <p style={{...bdy,fontSize:FS.meta,color:C.ash,lineHeight:1.45}}>These play the same recordings through your phone's media player, separately from the workout timer. If they play here but not on the timer, that's an audio engine issue.</p>
    <div style={{display:"grid",gap:7}}>{FILES.map(([id,label])=><Btn key={id} s={{width:"100%"}} on={()=>play(id,label)}>{label.toUpperCase()}</Btn>)}</div>
    <audio data-testid="speaker-audio" ref={audio} controls playsInline preload="none" style={{width:"100%",marginTop:12,display:which?"block":"none"}} onPlaying={()=>setStatus("Media player started. Can you hear the cue?")} onError={()=>setStatus("The recording couldn't be played. Check your connection and speaker volume.")} onEnded={()=>setStatus("Test finished.")}/>
    <p role="status" data-testid="speaker-status" style={{...bdy,color:C.ash,fontSize:FS.meta,minHeight:20,marginBottom:0}}>{status}</p>
  </details>;
}
