import React,{useEffect,useState} from "react";
import {C,RAD,FS,dsp,bdy} from "./ui.jsx";
import {nativeReminders,nativeReminderAvailable,reminderDays,reminderChoice,savedTrainingMilestones} from "./training-reminders.js";
const pad=n=>String(n).padStart(2,"0");
const control={width:"100%",minHeight:48,boxSizing:"border-box",fontSize:FS.body,background:C.raise,color:C.chalk,border:"1px solid "+C.line,borderRadius:RAD.s,padding:9};
const action={...control,...dsp,fontWeight:800,cursor:"pointer",background:C.card2};
export function TrainingReminderPanel({adult,today,controller=nativeReminders,storage=typeof window!=="undefined"?window.storage:null,available=nativeReminderAvailable()}){
  const [status,setStatus]=useState(null),[day,setDay]=useState(""),[time,setTime]=useState(""),[busy,setBusy]=useState(true),[error,setError]=useState(""),[milestones,setMilestones]=useState(null),[mileError,setMileError]=useState("");
  const can=adult===true&&available===true;
  useEffect(()=>{
    if(!can){setBusy(false);return;}
    let alive=true;
    const refresh=async()=>{
      setBusy(true);setError("");
      try{const r=await controller.status();if(alive){setStatus(r);setDay(r.scheduled?String(r.weekday):"");setTime(r.scheduled?pad(r.hour)+":"+pad(r.minute):"");}}
      catch{if(alive){setStatus(null);setError("Reminder status could not be confirmed.");}}
      finally{if(alive)setBusy(false);}
    };
    refresh();
    const resume=()=>{if(!document.hidden)refresh();};
    document.addEventListener("visibilitychange",resume);
    return()=>{alive=false;document.removeEventListener("visibilitychange",resume);};
  },[can,controller]);
  async function save(){
    if(!can||busy||!reminderChoice(day,time))return;
    setBusy(true);setError("");
    try{
      const r=await controller.save(day,time);setStatus(r);
      if(!r.scheduled)setError(r.permission?"No reminder was scheduled. Try again.":"Notifications are not allowed. You can change this in iPhone Settings.");
    }catch{
      setStatus(null);setError("Could not confirm a reminder. Check status before trying again.");
      try{setStatus(await controller.status());}catch{}
    }finally{setBusy(false);}
  }
  async function cancel(){
    if(!can||busy)return;
    setBusy(true);setError("");
    try{setStatus(await controller.cancel());setDay("");setTime("");}
    catch{setStatus(null);setError("Could not confirm cancellation. Check iPhone notification settings.");}
    finally{setBusy(false);}
  }
  async function readMilestones(){
    setMileError("");
    if(milestones!==null){setMilestones(null);return;}
    try{setMilestones(await savedTrainingMilestones(storage,today));}
    catch{setMileError("Saved records could not be read. No milestone was estimated.");}
  }
  if(!adult)return null;
  return <section aria-label="Training reminders and milestones" style={{display:"grid",gap:10,...bdy,fontSize:FS.body,color:C.chalk}}>
    <p style={{margin:0}}>A reminder is optional. Choose one weekly day and time that suits you. It does not change your training plan or tell you to train through a hold.</p>
    {available?<><div role="status" data-testid="training-reminder-status">{busy?"Checking reminder…":status?.scheduled?"Weekly reminder scheduled.":status===null?"Reminder status not confirmed.":"Training reminder is off."}</div>
    <label>Day of the week<select aria-label="Reminder day" value={day} disabled={busy} onChange={e=>setDay(e.target.value)} style={{...control,display:"block",marginTop:5}}><option value="">Choose day</option>{reminderDays.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <label>Local time<input type="time" aria-label="Reminder time" value={time} disabled={busy} onChange={e=>setTime(e.target.value)} style={{...control,display:"block",marginTop:5}} /></label>
    <button type="button" style={action} disabled={busy||!status||!reminderChoice(day,time)} onClick={save}>{status?.scheduled?"CHANGE REMINDER":"SET WEEKLY REMINDER"}</button>
    {(status?.scheduled||status===null)&&<button type="button" style={action} disabled={busy} onClick={cancel}>TURN REMINDER OFF</button>}
    {error&&<p role="alert" style={{margin:0,color:C.warn}}>{error}</p>}
    <p style={{margin:0,color:C.ash}}>Uses your iPhone's local notifications only. No workout information is sent or displayed in a notification. Delivery depends on notification settings and Focus.</p></>:<p role="status">Training reminders are available in the iPhone app only.</p>}
    <button type="button" style={action} onClick={readMilestones}>{milestones===null?"VIEW SAVED-RECORD MILESTONES":"HIDE SAVED-RECORD MILESTONES"}</button>
    {mileError&&<p role="alert">{mileError}</p>}
    {milestones!==null&&<div data-testid="training-milestones"><p><strong>{milestones.fixedEnded}</strong> fixed workout end {milestones.fixedEnded===1?"entry":"entries"} with a saved time (includes workouts ended early).</p><p><strong>{milestones.flexibleCompleted}</strong> flexible workout {milestones.flexibleCompleted===1?"record":"records"} marked completed.</p><p>Your records, not targets or a streak.</p></div>}
  </section>;
}
