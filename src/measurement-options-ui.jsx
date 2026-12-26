import React from "react";
import {C,RAD,bdy,dsp,Lab,Note} from "./ui.jsx";
import {Input} from "./now.jsx";
import {MEASUREMENT_MODES,EFFORT_GUIDE,TALK_TEST,effortValue,equipmentSelected,toggleEquipment} from "./measurement-options.js";

export function MeasurementChoices({value,onChange}) {
  return <section data-testid="measurement-choices" style={{marginTop:16}}>
    <Lab>Measurement equipment</Lab>
    <div role="group" aria-label="Measurement equipment" style={{display:"grid",gap:8}}>
      {MEASUREMENT_MODES.map(([id,label,description])=><button key={id} type="button" aria-label={label} aria-pressed={equipmentSelected(value,id)}
        onClick={()=>onChange(toggleEquipment(value,id))} style={{minHeight:64,textAlign:"left",background:equipmentSelected(value,id)?C.raise:C.card,border:"1.5px solid "+(equipmentSelected(value,id)?C.brass:C.line),borderRadius:RAD.m,padding:12,color:C.chalk,cursor:"pointer"}}>
        <span style={{...dsp,display:"block",fontSize:18,fontWeight:800,color:equipmentSelected(value,id)?C.brass:C.chalk}}>{label}{equipmentSelected(value,id)?" ✓":""}</span>
        <span style={{...bdy,display:"block",fontSize:15,lineHeight:1.4,color:C.ash,marginTop:4}}>{description}</span>
      </button>)}
    </div>
    <Note>Select all that apply. Readings are optional; leave anything unmeasured blank. Change your choices in Settings → Measurements.</Note>
  </section>;
}
export function ConversationalPace() {
  return <div data-testid="easy-zone-no-wearable" style={{background:C.raise,borderRadius:RAD.m,padding:14,marginTop:14}}>
    <Lab>Easy zone · talk test</Lab><Note c={C.chalk}>{TALK_TEST}</Note>
    <Note>Record actual time, distance or output when your session asks for it. No bpm target is inferred.</Note>
  </div>;
}
export function SessionEffort({value,onChange,previous}) {
  return <div data-testid="session-effort" style={{marginTop:12}}>
    <Input label="SESSION EFFORT (0–10) · OPTIONAL" v={value} on={raw=>{const checked=effortValue(raw);if(checked!==null)onChange(checked);}} ph="0–10" />
    <Note>{EFFORT_GUIDE}</Note>
    {previous!=null?<Note c={C.brass}>Last time: {previous}/10 · compare alongside your actual output.</Note>:null}
  </div>;
}
