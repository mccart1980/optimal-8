import React,{useState,useRef,useEffect} from 'react';
import {C,Btn,Note,Lab,bdy,RAD} from './ui.jsx';
import {WEEKDAYS,PRIORITIES} from './adaptive-schedule.js';
import {selectableEquipmentIds,equipmentLabel} from './adaptive-catalog.js';
import {verifiedCoachManifest} from './coach-manifest-contract.js';
import {verifyCoachDigest} from './coach-local-activation.js';
import {focusDelivery,focusGoalUnavailable} from './adaptive-focus-delivery.js';
import {CoachManifestPreview} from './coach-manifest-preview-ui.jsx';
import {CoachAdjustmentEditor} from './coach-adjustment-editor.jsx';
import {saveCoachDraft,readCoachDraft,dropCoachDraft,saveTeamGym,readTeamGym} from './coach-drafts.js';
import {isAbilityId,abilityCoachText} from './coach-abilities.js';
const dayNames=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const experienceNames={new:'New to this training',some:'Some experience',experienced:'Experienced athlete'};
const priorityNames={balanced:'Balanced performance',strength:'Strength',power:'Explosive power',engine:'Engine / conditioning',physique:'Physique'};

const input={width:'100%',minHeight:48,boxSizing:'border-box',minWidth:0,fontSize:16,color:C.chalk,background:C.raise,border:'1px solid '+C.line,borderRadius:RAD.s,padding:8};
const label={...bdy,display:'block',marginTop:8,overflowWrap:'anywhere'};
const fieldset={minWidth:0,margin:'12px 0',padding:10,overflowWrap:'anywhere'};
// Long single words on these buttons must still fit a 320-wide phone at the largest text size, inside two nested boxes.
const narrow={padding:'14px 6px',overflowWrap:'anywhere'};
const toggle=(a,v)=>a.includes(v)?a.filter(x=>x!==v):[...a,v];
const followingMonday=()=>{const now=new Date(),d=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate(),12));d.setUTCDate(d.getUTCDate()+(8-d.getUTCDay())%7);return d.toISOString().slice(0,10);};
// `staged` shows the form one step at a time (the Coach Mode page uses it). Without it every step is open, as before.
export function CoachAuthoring({controller,team,athlete,busy,onPropose,label:athleteLabel,account=null,startOpen=false,staged=false}){
 // The coach's own unsent entries for this athlete, and the team's usual
 // equipment, kept in memory only (see coach-drafts.js). Confirmation ticks,
 // the preview and the approval are never restored.
 const kept=useRef(undefined);if(kept.current===undefined)kept.current={draft:account?readCoachDraft(account,team,athlete):null,gym:account?readTeamGym(account,team):null};
 const saved=kept.current.draft,gym=kept.current.gym;
 const [opened,setOpened]=useState(!!startOpen),[days,setDays]=useState(saved?.days||[]),[minutes,setMinutes]=useState(saved?.minutes||{}),[usual,setUsual]=useState(saved?.usual??gym?.usual??''),[priority,setPriority]=useState(saved?.priority||'balanced'),[experience,setExperience]=useState(saved?.experience||''),[equipment,setEquipment]=useState(saved?.equipment||gym?.equipment||[]),[gearConfirmed,setGearConfirmed]=useState(false),[combat,setCombat]=useState(saved?.combat||{}),[combatMinutes,setCombatMinutes]=useState(saved?.combatMinutes||{}),[start,setStart]=useState(()=>saved?.start||followingMonday()),[adult,setAdult]=useState(false),[standard,setStandard]=useState(false),[draft,setDraft]=useState(null),[confirm,setConfirm]=useState(false),[acceptLimited,setAcceptLimited]=useState(false),[previewBusy,setPreviewBusy]=useState(false),[notice,setNotice]=useState(''),[adjustments,setAdjustments]=useState([]);
 const generation=useRef(0);
 useEffect(()=>()=>{generation.current+=1;},[]);
 useEffect(()=>{if(startOpen)setOpened(true);},[startOpen]);
 useEffect(()=>{if(!account||!opened||!(days.length||experience||equipment.length||Object.keys(combat).length))return;saveCoachDraft(account,team,athlete,{start,experience,priority,days,minutes,usual,equipment,combat,combatMinutes});},[account,team,athlete,opened,start,experience,priority,days,minutes,usual,equipment,combat,combatMinutes]);
 const edited=fn=>v=>{generation.current+=1;fn(v);setAdjustments([]);setDraft(null);setConfirm(false);setAcceptLimited(false);setNotice('');};
 const constraints=(edits=adjustments)=>({start,adultConfirmed:adult,standardTrainingConfirmed:standard,days:WEEKDAYS.filter(d=>days.includes(d)),minutes:Object.fromEntries(days.map(d=>[d,minutes[d]])),priority,experience,equipment,combat:Object.fromEntries(WEEKDAYS.map(d=>[d,combat[d]])),combatMinutes:Object.fromEntries(WEEKDAYS.map(d=>[d,combat[d]==='none'?0:combatMinutes[d]??null])),...(edits.length?{adjustments:edits}:{})});
 const ready=days.length>=1&&days.every(d=>[30,45,60,90].includes(minutes[d]))&&experience&&gearConfirmed&&WEEKDAYS.every(d=>['none','light','moderate','hard'].includes(combat[d]))&&start&&adult&&standard;
 const disabled=busy||previewBusy;
 // The form in five steps. One step is open at a time; a closed step keeps its entries, shows them in one line,
 // and cannot be reached by touch, keyboard or screen reader until it is opened again.
 const [stage,setStage]=useState('athlete'),stepBox=useRef({}),moved=useRef(false);
 const go=id=>{moved.current=true;setStage(id);};
 // After the coach opens a step, bring its heading to the top so its first control is on screen.
 useEffect(()=>{if(!staged||!moved.current)return;const el=stepBox.current[stage];if(el&&typeof el.scrollIntoView==='function')el.scrollIntoView({block:'start'});},[stage,staged]);
 // A closed step is taken out of reach of touch, keyboard and screen reader.
 const reach=open=>el=>{if(!el)return;if(open)el.removeAttribute('inert');else el.setAttribute('inert','');};
 const gearCount=equipment.filter(e=>!isAbilityId(e)).length,abilityCount=equipment.filter(isAbilityId).length,combatSet=WEEKDAYS.filter(d=>combat[d]).length;
 const STEPS=[
  ['athlete','The athlete',adult&&standard&&!!experience&&!!start,experience?experienceNames[experience]+' · '+priorityNames[priority]+(adult&&standard?'':' · confirmations still to tick'):'Not started'],
  ['days','Gym days',days.length>=1&&days.every(d=>[30,45,60,90].includes(minutes[d])),days.length?days.map(d=>dayNames[WEEKDAYS.indexOf(d)].slice(0,3)+(minutes[d]?' '+minutes[d]:'')).join(', '):'No days chosen yet'],
  ['kit','Equipment',gearConfirmed,gearCount+(gearCount===1?' item':' items')+(gearConfirmed?'':' · list not confirmed yet')],
  ['abilities','What the athlete can do',true,abilityCount?abilityCount+(abilityCount===1?' ability':' abilities')+' for the athlete to confirm':'Optional · none ticked'],
  ['combat','Combat week',WEEKDAYS.every(d=>['none','light','moderate','hard'].includes(combat[d])),combatSet===7?(WEEKDAYS.filter(d=>combat[d]!=='none').map(d=>dayNames[WEEKDAYS.indexOf(d)].slice(0,3)+' '+combat[d]).join(', ')||'No other combat training'):combatSet+' of 7 days answered'],
  ['review','Preview and propose',!!draft,draft?'Previewed. Review it, then propose.':'Not previewed yet']];
 const stageHead={...bdy,display:'block',width:'100%',minHeight:48,textAlign:'left',background:'transparent',border:0,borderTop:'1px solid '+C.line,padding:'10px 0',color:C.chalk,fontSize:16,cursor:'pointer',overflowWrap:'anywhere'};
 const step=(id,children)=>{
  if(!staged)return children;
  const i=STEPS.findIndex(x=>x[0]===id),[,title,done,say]=STEPS[i],open=stage===id,next=STEPS[i+1];
  return <div data-stage={id} ref={el=>{stepBox.current[id]=el;}}>
   <button type="button" style={stageHead} aria-expanded={open} aria-controls={'coach-step-'+id} onClick={()=>go(open?'':id)}><strong style={{display:'block'}}>Step {i+1} of {STEPS.length} · {title}</strong><span style={{display:'block',color:done?C.ash:C.oxide,lineHeight:1.45}}>{done?'Done · ':''}{say}</span></button>
   <div id={'coach-step-'+id} ref={reach(open)} style={open?null:{height:0,overflow:'hidden'}}>{children}{next?<Btn dis={disabled} s={{width:'100%',marginTop:8,marginBottom:8}} label={'Next step: '+next[1]} on={()=>go(next[0])}>NEXT: {next[1].toUpperCase()}</Btn>:null}</div>
  </div>;
 };
 const missing=STEPS.filter(x=>x[0]!=='review'&&!x[2]).map(x=>x[1]);
 const preview=async(edits=adjustments)=>{
  if(disabled||!ready)return;
  if(!Array.isArray(edits))edits=adjustments;
  setPreviewBusy(true);setConfirm(false);setAcceptLimited(false);setNotice('');
  const gen=++generation.current;const reviewed=constraints(edits);
  try{const result=await controller.coachPreviewAdaptive({team,athlete,constraints:reviewed});const plan=verifiedCoachManifest(result.plan);
   await verifyCoachDigest(plan.manifest,plan.manifestSha256);
   if(gen===generation.current){
    if(!!focusDelivery(plan.manifest)?.limited!==result.limited)throw Error('Programme limitation could not be verified.');
    setAdjustments(edits);setDraft({plan,limited:result.limited,constraints:reviewed});
   }
  }catch(e){if(gen===generation.current)setNotice(e.message||'The programme could not be previewed.');}
  finally{if(gen===generation.current)setPreviewBusy(false);}
 };
 const propose=async()=>{
  if(disabled||!draft||!confirm||focusGoalUnavailable(draft.plan.manifest)||(draft.limited&&!acceptLimited))return;
  if(JSON.stringify(draft.constraints)!==JSON.stringify(constraints())){setDraft(null);setConfirm(false);setNotice('Inputs changed. Preview again.');return;}
  const result=await onPropose({team,athlete,constraints:draft.constraints,reviewedDigest:draft.plan.manifestSha256,confirmed:true,acceptLimited});
  if(result){if(account){dropCoachDraft(account,team,athlete);saveTeamGym(account,team,{equipment,usual:usual||null});}setDraft(null);setConfirm(false);setAcceptLimited(false);setNotice('The exact reviewed programme was proposed. The athlete must accept it.');setOpened(false);}
 };
 const check=(text,value,setter,unavailable=false)=><label style={{...label,display:'flex',gap:8,minHeight:44}}><input type="checkbox" disabled={disabled||unavailable} checked={value} onChange={e=>edited(setter)(e.target.checked)}/>{text}</label>;
 return <section aria-label="Personalised coach programme">
 <Btn dis={disabled} fill s={{width:'100%',marginTop:8}} on={()=>{setOpened(!opened);setDraft(null);setConfirm(false);setAcceptLimited(false);setNotice('');}}>{opened?'CLOSE PROGRAMME AUTHORING':'DESIGN PERSONALISED PROGRAMME'}</Btn>
 {opened?<div style={{border:'1px solid '+C.line,borderRadius:RAD.s,padding:12,marginTop:8}}>
 <Lab>For {athleteLabel}</Lab>{saved?<Note c={C.chalk}>Your unsent entries were kept. The confirmation ticks and the preview were not: tick them and preview again.</Note>:null}<Note>Build a 12-week programme around this athlete's actual time, equipment, experience and combat schedule. Only enter agreed training constraints. No private health records are accessed.</Note>
 {step('athlete',<>
 <fieldset style={fieldset} disabled={disabled}><legend>Adult standard-training programme</legend>
 {check('I confirmed this is an adult athlete',adult,setAdult)}
 {check('Standard training is appropriate; no booked fight camp or unresolved clearance restriction',standard,setStandard)}
 <label style={label}>Programme start (Monday)<input type="date" style={input} value={start} onChange={e=>edited(setStart)(e.target.value)}/></label>
 <label style={label}>Athlete experience<select aria-label="Athlete experience" style={input} value={experience} onChange={e=>edited(setExperience)(e.target.value)}><option value="">Choose</option><option value="new">New to this training</option><option value="some">Some experience</option><option value="experienced">Experienced athlete</option></select></label>{experience?<Note>Selected experience: {experienceNames[experience]}</Note>:null}
 <label style={label}>Athlete priority<select aria-label="Athlete priority" style={input} value={priority} onChange={e=>edited(setPriority)(e.target.value)}>{PRIORITIES.map(p=><option key={p} value={p}>{priorityNames[p]}</option>)}</select></label><Note>Selected priority: {priorityNames[priority]}</Note>
 </fieldset>
 </>)}
 {step('days',<>
 <fieldset style={fieldset} disabled={disabled}><legend>Gym days and available time</legend>
 <label style={label}>Usual visit time (fills each day you tick)<select aria-label="Usual visit time" style={input} value={usual} onChange={e=>{const v=e.target.value?Number(e.target.value):'';edited(setUsual)(v);if(v)setMinutes(Object.fromEntries(days.map(d=>[d,v])));}}><option value="">Choose day by day</option>{[30,45,60,90].map(v=><option key={v} value={v}>{v} minutes</option>)}</select></label>
 {WEEKDAYS.map((d,i)=><div key={d}>{check(dayNames[i]+' gym visit',days.includes(d),()=>{const on=!days.includes(d);setDays(toggle(days,d));if(on&&usual&&!minutes[d])setMinutes({...minutes,[d]:Number(usual)});},!days.includes(d)&&days.length>=6)}{days.includes(d)?<label style={label}>{dayNames[i]} time<select aria-label={dayNames[i]+' time'} style={input} value={minutes[d]||''} onChange={e=>edited(setMinutes)({...minutes,[d]:Number(e.target.value)})}><option value="">Choose duration</option>{[30,45,60,90].map(v=><option key={v} value={v}>{v} minutes</option>)}</select></label>:null}</div>)}
 <Note>Choose up to six days.</Note>
 </fieldset>
 </>)}
 {step('kit',<>
 <fieldset style={fieldset} disabled={disabled}><legend>Available equipment</legend>
 {!saved&&gym?<Note c={C.chalk}>Carried over from the last programme you built for this team. Check the list before you confirm it.</Note>:null}
 {selectableEquipmentIds.filter(e=>!isAbilityId(e)).map(e=><React.Fragment key={e}>{check(equipmentLabel(e),equipment.includes(e),()=>{setEquipment(toggle(equipment,e));setGearConfirmed(false);})}</React.Fragment>)}
 {check('Equipment selection is complete (none is also allowed)',gearConfirmed,setGearConfirmed)}
 </fieldset>
 </>)}
 {step('abilities',<>
 <fieldset style={fieldset} disabled={disabled}><legend>What the athlete can already do (optional)</legend>
 <Note>Tick only what the athlete has told you. Each one allows exercises that depend on it. Your tick is not their word: the athlete must confirm it themselves before they can accept. If they cannot, they decline and you build again without it.</Note>
 {selectableEquipmentIds.filter(isAbilityId).map(e=><React.Fragment key={e}>{check(abilityCoachText(e),equipment.includes(e),()=>setEquipment(toggle(equipment,e)))}</React.Fragment>)}
 </fieldset>
 </>)}
 {step('combat',<>
 <fieldset style={fieldset} disabled={disabled}><legend>Combat training outside this gym plan</legend>
 <Btn dis={disabled} s={{width:'100%',marginBottom:8,...narrow}} on={()=>{edited(setCombat)(Object.fromEntries(WEEKDAYS.map(d=>[d,'none'])));setCombatMinutes({});}}>NO ADDITIONAL COMBAT TRAINING</Btn>
 {WEEKDAYS.map((d,i)=><div key={d}><label style={label}>{dayNames[i]} combat workload<select aria-label={dayNames[i]+' combat workload'} style={input} value={combat[d]||''} onChange={e=>edited(setCombat)({...combat,[d]:e.target.value})}><option value="">Review workload</option>{['none','light','moderate','hard'].map(x=><option key={x} value={x}>{x}</option>)}</select></label>{combat[d]&&combat[d]!=='none'&&<label style={label}>{dayNames[i]} combat minutes<select aria-label={dayNames[i]+' combat minutes'} style={input} value={combatMinutes[d]??''} onChange={e=>edited(setCombatMinutes)({...combatMinutes,[d]:e.target.value?Number(e.target.value):null})}><option value="">Unknown</option>{[15,30,45,60,75,90,120,150,180,240].map(x=><option key={x} value={x}>{x} min</option>)}</select></label>}</div>)}
 </fieldset>
 </>)}
 {step('review',<>
 {days.length>0&&days.every(d=>combat[d]==='hard')?<Note c={C.warn}>All selected gym days are hard sparring days. Choose another gym day where possible; these visits are limited to recovery.</Note>:null}
 {staged&&missing.length?<Note c={C.oxide}>Still needed before the preview: {missing.join(', ')}.</Note>:null}
 <Btn fill dis={disabled||!ready||days.length>6} s={{width:'100%',marginTop:10,...narrow}} on={preview}>{previewBusy?'PREPARING PROGRAMME…':'PREVIEW THE PROGRAMME'}</Btn>
 {draft?<div style={{marginTop:12}}><Lab>Review exact prescription</Lab><Note>Starts {draft.plan.effective}. No assignment is saved yet.</Note>{draft.plan.manifest.warnings.filter(w=>w!==focusDelivery(draft.plan.manifest)?.text).map(w=><Note key={w}>{w}</Note>)}<CoachManifestPreview plan={draft.plan}/><CoachAdjustmentEditor key={draft.plan.manifestSha256} plan={draft.plan.manifest} edits={adjustments} disabled={disabled} onEdits={preview}/>
 {focusGoalUnavailable(draft.plan.manifest)?<p role="alert">This power or engine goal contains no matching training. Change the constraints or choose a balanced foundation before proposing.</p>:null}{draft.limited&&!focusGoalUnavailable(draft.plan.manifest)?<label style={{...label,display:'flex',gap:8,minHeight:44}}><input type="checkbox" disabled={disabled} checked={acceptLimited} onChange={e=>setAcceptLimited(e.target.checked)}/>I understand the selected focus cannot be fully delivered and accept this limited plan</label>:null}
 <label style={{...label,display:'flex',gap:8,minHeight:44}}><input type="checkbox" disabled={disabled} checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>I reviewed this exact programme and want to propose it to {athleteLabel}.</label>
 <Btn fill dis={disabled||!confirm||focusGoalUnavailable(draft.plan.manifest)||(draft.limited&&!acceptLimited)} s={{width:'100%'}} on={propose}>PROPOSE REVIEWED PROGRAMME</Btn>
 </div>:null}
 </>)}
 </div>:null}
 {notice?<div role="status"><Note>{notice}</Note></div>:null}
 </section>;
}
