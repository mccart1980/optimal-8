import React,{useState,useRef,useEffect} from "react";
import {C,Lab,Btn,Note,RAD} from "./ui.jsx";
import {stopAudition} from "./sound.js";
import {SPRINT_VOICE_PREVIEW_STYLES,SPRINT_VOICE_PREVIEW_SAMPLES,TEMPO_VOICE_PREVIEW_CUES,TEMPO_PREVIEW_END_MS} from "./sprint-voice-preview.js";

export function NativeVoiceSettings({st,upd,blocked=false}){
  const [voices,setVoices]=useState([]),[status,setStatus]=useState("Checking available voices…");
  const mounted=useRef(false),generation=useRef(0),queue=useRef(Promise.resolve());
  const previewTimers=useRef([]),previewOwned=useRef(false);
  const clearTempo=()=>{previewTimers.current.forEach(clearTimeout);previewTimers.current=[];};
  // Serialize the native start/stop calls and ignore superseded results.
  // An explicit preview does not alter the workout speech preference.
  const enqueue=(fn)=>{const job=queue.current.catch(()=>{}).then(fn);queue.current=job.catch(()=>{});return job;};
  useEffect(()=>{let active=true;mounted.current=true;import("./native-timekeeper.js").then(({listNativeSpeechVoices})=>listNativeSpeechVoices()).then(r=>{if(active&&mounted.current){setVoices(Array.isArray(r.voices)?r.voices:[]);setStatus(r.voices?.length?"":"No English voices available.");}}).catch(()=>{if(active&&mounted.current)setStatus("Voices unavailable on this device.");});return()=>{active=false;mounted.current=false;generation.current++;clearTempo();if(previewOwned.current){previewOwned.current=false;enqueue(async()=>{const {stopNativeSpeech}=await import("./native-timekeeper.js");await stopNativeSpeech();}).catch(()=>{});}};},[]);
  const accent={"en-GB":"British","en-US":"American","en-AU":"Australian","en-IE":"Irish","en-IN":"Indian","en-ZA":"South African","en-CA":"Canadian"};
  const styles=SPRINT_VOICE_PREVIEW_STYLES,style=styles.some(v=>v[0]===st.spokenStyle)?st.spokenStyle:"motivational",voice=voices.some(v=>v.id===st.spokenVoice)?st.spokenVoice||"":"";
  const test=()=>{if(blocked)return;previewOwned.current=true;stopAudition();clearTempo();const token=++generation.current;setStatus("Starting sprint voice test…");enqueue(async()=>{if(!mounted.current||generation.current!==token)return;const {speakNativeInstruction}=await import("./native-timekeeper.js");if(!mounted.current||generation.current!==token)return;const result=await speakNativeInstruction(SPRINT_VOICE_PREVIEW_SAMPLES[style],voice,true,style);if(result?.started!==true)throw Error("Voice unavailable");if(mounted.current&&generation.current===token)setStatus("Sprint voice test started. Stop it at any time.");}).catch(()=>{if(mounted.current&&generation.current===token){previewOwned.current=false;setStatus("That voice could not be played. Choose another available voice.");}});};
  const stop=(report=true)=>{clearTempo();const token=++generation.current;const owned=previewOwned.current;previewOwned.current=false;if(!owned){if(mounted.current&&report)setStatus("Voice test stopped.");return;}enqueue(async()=>{const {stopNativeSpeech}=await import("./native-timekeeper.js");await stopNativeSpeech();if(mounted.current&&generation.current===token)setStatus(report?"Voice test stopped.":"");}).catch(()=>{if(mounted.current&&generation.current===token)setStatus("Voice test could not be stopped.");});};
  const testTempo=()=>{if(blocked)return;previewOwned.current=true;stopAudition();clearTempo();const token=++generation.current;setStatus("Starting lift tempo demonstration…");
    enqueue(async()=>{
      const {speakNativeInstruction,stopNativeSpeech}=await import("./native-timekeeper.js");
      if(!mounted.current||generation.current!==token)return;
      await stopNativeSpeech();
      if(!mounted.current||generation.current!==token)return;
      const start=Date.now();
      const fail=()=>{if(!mounted.current||generation.current!==token)return;generation.current++;previewOwned.current=false;clearTempo();stopNativeSpeech().catch(()=>{});setStatus("Tempo voice test stopped because a cue could not be played in time.");};
      for(const cue of TEMPO_VOICE_PREVIEW_CUES)previewTimers.current.push(setTimeout(()=>{
        enqueue(async()=>{
          if(!mounted.current||generation.current!==token)return;
          if(Math.abs(Date.now()-(start+cue.at))>350){fail();return;}
          const result=await speakNativeInstruction(cue.text,voice,true,style);
          if(result?.started!==true)fail();
        }).catch(fail);
      },cue.at));
      previewTimers.current.push(setTimeout(()=>{if(mounted.current&&generation.current===token){previewOwned.current=false;setStatus("Lift voice demonstration finished.");}},TEMPO_PREVIEW_END_MS));
      if(mounted.current&&generation.current===token)setStatus("Lift voice demonstration: 3 seconds lower, 1 second hold, drive on cue.");
    }).catch(()=>{if(mounted.current&&generation.current===token){previewOwned.current=false;setStatus("Lift voice test unavailable on this device.");}});
  };
  useEffect(()=>{if(blocked&&previewOwned.current)stop(false);},[blocked]);
  return <div style={{marginTop:12}}><Lab>Coaching voice test</Lab><select aria-label="Timer voice" value={voice} onChange={e=>{stop(false);upd({spokenVoice:e.target.value});}} style={{width:"100%",minHeight:48,fontSize:18,background:C.raise,color:C.chalk,border:"1px solid "+C.line,borderRadius:RAD.s,padding:8}}><option value="">Automatic (British if available)</option>{voices.map(v=><option key={v.id} value={v.id}>{v.name} · {accent[v.language]||v.language}{v.quality>1?" · enhanced":""}</option>)}</select><div style={{marginTop:12}}><Lab>Coaching style</Lab>{styles.map(([id,label])=><Btn key={id} fill={style===id} c={C.accent} s={{width:"100%",marginBottom:6}} on={()=>{stop(false);upd({spokenStyle:id});}}>{label}</Btn>)}</div><Note>Hear a sample 10 m build-up and 20 m sprint with distance calls and encouragement. This is a simulated voice sequence, not a running timer or live distance measurement.</Note><Btn s={{width:"100%",marginTop:8}} dis={!voices.length||blocked} on={test}>TEST SPRINT VOICE</Btn><Note>Lift coach example: lower on a three-second count, pause for one second and drive on cue. This is a pacing demonstration, not a prescribed lift or recorded rep.</Note><Btn s={{width:"100%",marginTop:8}} dis={!voices.length||blocked} on={testTempo}>TEST LIFT VOICE</Btn><Btn small s={{width:"100%",marginTop:8}} dis={blocked} on={()=>stop()}>STOP VOICE TEST</Btn>{blocked?<Note>Finish or close the workout timer before testing a voice.</Note>:null}<Note>{status||"Uses installed iPhone voices and changes their delivery pace and pitch. No additional charge. Previewing does not enable workout speech."}</Note></div>;
}
