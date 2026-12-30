import {isTestApp} from "./beta-report.js";
import React, { useRef, useState, useEffect } from "react";
import {BOXING_DAYS,currentMonday,profileSetup} from "./athlete-setup.js";
import {AthleteIdentityEditor} from "./athlete-identity-ui.jsx";
import {PhysiqueGoalEditor} from "./physique-goal-ui.jsx";
import {measurementMode} from "./measurement-options.js";
import {MeasurementChoices} from "./measurement-options-ui.jsx";
import {NativeAccountPanel} from "./native-account-ui.jsx";
import {getNativeAccountRuntime} from "./native-account-runtime.js";
import { C, soft, dsp, bdy, mno, RAD, Icon, Btn, Seg, Fld, Note, Lab, CheckDot, TEXT_STEPS, THEME_STEPS, num } from "./ui.jsx";

/* ================================================================
   THE WELCOME — the first thing a new phone sees, once.

   Four short screens: what the app is, what you want to run, your
   working maxes, and how you want it to look and sound. A backup can
   be loaded from the first screen, so moving to a new phone (or adding
   the app again for a new icon) is one tap.

   It shows only on a phone with nothing saved. Everything it sets can
   be changed later in More → Settings and Progress → Lifts.
   ================================================================ */

/* (brief 96) the mark: the home-screen icon itself, the minotaur, in the phone's own icon shape
   (its corners are about 22% of its width: the icon's shape, not a card's corner) */
export const ICON_CORNER = 0.2237;
export function Mark({ size }) {
  const n = size || 132;
  return <img src={import.meta.env.BASE_URL + "icons/icon-512.png"} alt="" aria-hidden="true" width={n} height={n}
    style={{ display: "block", width: n, height: n, borderRadius: n * ICON_CORNER }} />;
}

/* what can run when no fight is booked: its key, its name, its length, one line */
export const RUNS = [
  ["spp", "Strength, Power and Physique", "12 weeks, then round again", "Size, then strength, then power, with the engine held."],
  ["prep", "Prep", "A 16-week cycle, then round again", "Everything built together, tilting from volume to speed, with three hard engine sessions a week."],
];
const POINTS = [
  ["today", "Your day, in order", "Open it and it shows the next thing to do. Nothing to plan."],
  ["skip", "Timers that run the session", "Rounds, rests and intervals, with a bell and a clock you can read across the gym."],
  ["progress", "Numbers that move", "Strength, bar speed, jumps, the engine and the tape, each with its trend."],
];

// A short, replayable map of the real app. It never changes a plan or logs a workout.
export function QuickStartGuide({onNavigate,adaptive=false}){
 const steps=[
  ["today","Today",adaptive?"See your real training, combat or rest day. On gym days, save the readiness check, then open your workout.":"Start here each day. Follow the next activity, open Gym and answer the quick readiness questions."],
  ["bar","Train",adaptive?"Start your workout, tap Show me where available, and log the actual sets or intervals. Start with a comfortable load and use the rest countdown between sets.":"Open an exercise. Tap Show me to watch the movement, follow the sets and reps, enter what you lifted, then log the set. Use the rest countdown before your next set."],
  ["skip","Timers",adaptive?"Use the rest countdown between sets or the interval clock to guide work and recovery. The clacker, ticks and bell signal when to get ready and when time is up. Timer expiry does not log an exercise.":"The session clock tracks time in the gym. The exercise countdown measures your rest or work interval; the clacker, ticks and bell signal when to get ready and when time is up."],
  ["food","Food",adaptive?"Log what you eat. Set personalised nutrition in Your physique if you want daily calorie and macro targets.":"See your calories and protein, carbs and fat for today. Log what you eat; Fighter totals it for you."],
  ["progress","Progress",adaptive?"Review your logged sessions, including any you stopped early. Previous weights are shown on relevant exercise cards.":"Review your training history, strength, measurements and fitness as you improve."],
  ["body","Your physique","Add a reference photo, choose the areas you want to develop and set your nutrition. Find it again in More → Your physique."]
 ];
 return <section data-testid="quick-start-guide" style={{margin:"14px 0"}}>
  <h2 style={{...dsp,fontSize:24,margin:"0 0 8px",color:C.chalk}}>Your first day, step by step</h2>
  <Note>Start with Today. Everything else is there when you need it.</Note>
  <div style={{display:"grid",gap:8}}>{steps.map(([icon,title,desc],i)=><div key={title} style={{display:"flex",gap:12,background:C.card,border:"1px solid "+C.line,borderRadius:RAD.m,padding:12}}>
   <span aria-hidden="true" style={{display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,width:42,height:42,borderRadius:RAD.s,background:soft(C.accent),color:C.accent}}><Icon n={icon} size={22}/></span>
   <div style={{flex:1,minWidth:0}}><strong style={{display:"block",fontSize:18,color:C.chalk}}>{i+1}. {title}</strong><span style={{display:"block",fontSize:15,lineHeight:1.42,color:C.ash,marginTop:4}}>{desc}</span>
   {onNavigate&&title!=="Timers"?<Btn small c={C.accent} s={{marginTop:8}} on={()=>onNavigate(title)}>OPEN {title.toUpperCase()}</Btn>:null}</div>
  </div>)}</div>
 </section>;
}
export function Welcome({ st, upd, maxes, onMaxes, onRun, onRestore, onDone, alertsControl, onAdaptiveStart, onCoachStart, adaptiveSetup }) {
  const native=import.meta.env.MODE==="native",total=native?6:4;
  const [step, setStep] = useState(0);
  const [flexible,setFlexible]=useState(false),[showFixed,setShowFixed]=useState(false);
  const [profile,setProfile]=useState({start:st.start||currentMonday(),breaks:st.breaks||["09:00","12:30"],boxDays:st.boxDays||{},gymStartTime:st.gymStartTime||"",measurementMode:measurementMode(st)||"none"});
  const [accountOpen,setAccountOpen]=useState(false);
  const accountRuntime=native?getNativeAccountRuntime():null;
  const [run, setRun] = useState("spp");
  const [mx, setMx] = useState({ squat: "", bench: "", tbdl: "" });
  const [maxMode,setMaxMode]=useState("");
  const [msg, setMsg] = useState("");
  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  useEffect(()=>{if(scrollRef.current)scrollRef.current.scrollTop=0;},[step]);
  const physiqueRef=useRef(null);
  const next = () => {setMsg("");setStep(step + 1);};
  const saveProfile=()=>{try{onRun(run,profileSetup(profile));next();}catch(e){setMsg(e.message);}};
  const H = ({ children }) => <h1 style={Object.assign({}, dsp, { margin: "0 0 8px", fontSize: 28, fontWeight: 800, letterSpacing: -.5, lineHeight: 1.12, color: C.chalk })}>{children}</h1>;
  const P = ({ children }) => <p style={Object.assign({}, bdy, { margin: "0 0 18px", fontSize: 18, lineHeight: 1.45, color: C.ash })}>{children}</p>;
  const saveMaxes = () => { const out = {}; ["squat", "bench", "tbdl"].forEach((k) => { const n = num(String(mx[k]).replace(",", ".")); if (n > 0) out[k] = native&&maxMode==="guided" ? Math.max(2.5,Math.round(n*1.08/2.5)*2.5) : n; });
    if (Object.keys(out).length) onMaxes(Object.assign({}, maxes || {}, out)); next(); };
  return (
    <div data-testid="welcome" className="fade" style={{ position: "fixed", inset: 0, zIndex: 200, background: C.ink, overflow: "hidden" }}>
      <div ref={scrollRef} data-testid="welcome-scroll" style={{position:"absolute",top:"env(safe-area-inset-top, 0px)",bottom:"env(safe-area-inset-bottom, 0px)",left:0,right:0,overflowY:"auto",WebkitOverflowScrolling:"touch"}}>
      <div style={{ maxWidth: 480, margin: "0 auto", minHeight: "100%", display: "flex", flexDirection: "column", boxSizing:"border-box", padding: "18px 22px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", minHeight: 48, marginBottom: 6 }}>
          {step > 0 && !(flexible&&step===3) ? <button onClick={() => setStep(step - 1)} aria-label="Back a step" style={{ width: 48, height: 48, borderRadius: 999, border: "none", cursor: "pointer", padding: 0, background: soft(C.ash), color: C.chalk, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon n="left" size={22} w={2.6} /></button> : null}
          <div style={{ flex:1,paddingLeft:step?10:0,fontSize:14,fontWeight:700,color:C.ash }}>{native&&flexible&&step===3?"Your personalised plan":native?(["Welcome","About you","Your goal","Your week","Your starting weights","Quick start"][step]+" · "+(step+1)+"/"+total):""}</div>
          {!(flexible&&step===3)&&<div data-testid="welcome-dots" aria-label={"Step " + (step + 1) + " of " + total} style={{ display: "flex", gap: 6 }}>
            {Array.from({length:total},(_,i)=>i).map((i) => <span key={i} style={{ width: i === step ? 22 : 8, height: 8, borderRadius: 999, background: i === step ? C.brass : C.ring, transition: "width .25s ease, background-color .25s ease" }} />)}
          </div>}
        </div>

        {isTestApp() ? <div data-testid="test-app" style={{ alignSelf: "center", fontSize: 14, fontWeight: 800, letterSpacing: .4, color: "#FFFFFF", background: "#B3202C", borderRadius: 6, padding: "2px 8px", marginBottom: 8 }}>TEST APP · made-up records only</div> : null}
        {step === 0 ? (
          <div key="s0" className="rise" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", margin: "10px 0 22px" }}>
              <Mark size={132} />
              <div style={Object.assign({}, dsp, { fontSize: 40, fontWeight: 800, letterSpacing: .4, color: C.chalk, marginTop: 4 })}>OPTIMAL FIGHTER</div>
              <div style={Object.assign({}, bdy, { fontSize: 18, lineHeight: 1.4, color: C.ash, marginTop: 6, maxWidth: 320 })}>Build strength, explosive power, a better engine and the physique you want. Your training, your way.</div>
            </div>
            <div style={{ background: C.card, border: "1px solid " + C.line, borderRadius: RAD.l, boxShadow: C.shadow, padding: "6px 16px", marginBottom: 20 }}>
              {(native ? [["body","Your physique, your goal","Show us the physique you aspire to. Choose the features you want to develop and Fighter brings your training focus and personalised nutrition together."],...POINTS] : POINTS).map((p, i) => (
                <div key={p[0]} style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "13px 0", borderTop: i ? "1px solid " + C.line : "none" }}>
                  <span style={{ width: 40, height: 40, borderRadius: RAD.s, background: soft(C.brass), color: C.brass, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon n={p[0]} size={22} w={2.2} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={Object.assign({}, bdy, { display: "block", fontSize: 18, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{p[1]}</span>
                    <span style={Object.assign({}, bdy, { display: "block", fontSize: 18, color: C.ash, lineHeight: 1.4, marginTop: 2 })}>{p[2]}</span>
                  </span>
                </div>))}
            </div>
            <div style={{ flex: 1 }} />
            <Btn c={C.brass} fill s={{ width: "100%", minHeight: 58, fontSize: 18, letterSpacing: .4 }} on={next}>GET STARTED</Btn>
            <Btn c={C.ash} s={{ width: "100%", marginTop: 10 }} on={() => { setMsg(""); if (fileRef.current) fileRef.current.click(); }}>I HAVE A BACKUP</Btn>
            <input ref={fileRef} data-testid="welcome-file" type="file" accept="application/json,.json" style={{ display: "none" }} aria-hidden="true" tabIndex={-1}
              onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
                const r = new FileReader(); r.onerror = () => setMsg("That file couldn't be read.");
                r.onload = () => { try { const txt = String(r.result || ""), d = JSON.parse(txt); if (!d || typeof d !== "object" || !d.st) throw new Error("not a backup"); onRestore(txt); } catch (err) { setMsg("That file isn't a Fighter backup."); } };
                r.readAsText(f); }} />
            {accountRuntime?<><Btn c={C.ash} s={{width:"100%",marginTop:10}} on={()=>setAccountOpen(v=>!v)}>{onCoachStart?"SIGN IN · ATHLETE OR COACH":"SIGN IN OR CREATE ACCOUNT"}</Btn>{accountOpen?<NativeAccountPanel runtime={accountRuntime} onCoachSelected={onCoachStart}/>:null}</>:null}
            {msg ? <Note c={C.oxide} s={{ textAlign: "center" }}>{msg}</Note> : null}
          </div>) : null}

        {native && step === 1 ? <AthleteIdentityEditor value={st.athleteProfile} setup onSave={athleteProfile=>{upd({athleteProfile});next()}}/> : null}
        {step === (native?2:1) ? (
          <div key="s1" className="rise" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <H>{native?"Your goal and programme":"What do you want to run?"}</H>
            <P>{native?"Tell us the physique or performance you want to work towards. We’ll help you choose the right training focus and nutrition.":"Pick one. You can change it whenever you like."}</P>
            {native?<PhysiqueGoalEditor editorRef={physiqueRef} athlete={st.athleteProfile} value={st.physiqueGoal} onSave={goal=>upd({physiqueGoal:goal})} onRecommend={setRun} setup/>:null}
            {native&&adaptiveSetup?<><Btn c={C.accent} fill s={{width:"100%",minHeight:58,marginBottom:10}} on={()=>{if(physiqueRef.current&&!physiqueRef.current.commit())return;setFlexible(true);next();}}>BUILD MY PERSONALISED PLAN</Btn><Note>Choose your available gym days, time, equipment and what you want to improve. No working maxes needed.</Note><Btn c={C.ash} s={{width:"100%",marginBottom:10}} on={()=>setShowFixed(v=>!v)}>{showFixed?"HIDE FIXED PROGRAMMES":"EXPLORE ORIGINAL FIXED PROGRAMMES"}</Btn></>:null}
            {(!native||!adaptiveSetup||showFixed)&&RUNS.map((r) => { const on = run === r[0]; return (
              <button key={r[0]} onClick={() => setRun(r[0])} aria-pressed={on} data-run={r[0]}
                style={{ display: "flex", gap: 12, alignItems: "center", width: "100%", textAlign: "left", cursor: "pointer", background: C.card, border: "1.5px solid " + (on ? C.brass : C.line), borderRadius: RAD.l, boxShadow: on ? "0 0 0 3px " + soft(C.brass) : C.shadow, padding: "14px 16px", marginBottom: 10 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={Object.assign({}, bdy, { display: "block", fontSize: 18, fontWeight: 800, color: C.chalk, lineHeight: 1.25 })}>{r[1]}</span>
                  <span style={Object.assign({}, mno, { display: "block", fontSize: 14, fontWeight: 700, letterSpacing: .6, color: C.brass, textTransform: "uppercase", marginTop: 3 })}>{r[2]}</span>
                  <span style={Object.assign({}, bdy, { display: "block", fontSize: 18, color: C.ash, lineHeight: 1.4, marginTop: 5 })}>{r[3]}</span>
                </span>
                <CheckDot ok={on} c={C.brass} size={28} />
              </button>); })}
            {(!native||!adaptiveSetup||showFixed)&&<><Note s={{ marginTop: 4 }}>A fight booked? Put the date in More → Settings once you're in, and the app builds the camp back from it.</Note>
            <div style={{ flex: 1, minHeight: 18 }} />
            <Btn c={C.brass} fill s={{ width: "100%", minHeight: 58, fontSize: 18, letterSpacing: .4 }} on={() => { if(native&&physiqueRef.current&&!physiqueRef.current.commit())return; if(!native)onRun(run); setFlexible(false); next(); }}>CONTINUE</Btn></>}
          </div>) : null}

        {native&&step===3&&flexible&&adaptiveSetup?adaptiveSetup({onStageChange:()=>{if(scrollRef.current)scrollRef.current.scrollTop=0;},onCancel:()=>{setFlexible(false);setStep(2);},finalOptions:<><MeasurementChoices value={measurementMode(st)||"none"} onChange={measurementMode=>upd({measurementMode})}/><details><summary style={{fontSize:18,minHeight:44,cursor:'pointer'}}>Quick start: how to use your plan</summary><QuickStartGuide adaptive/></details></>}):null}
        {native && step === 3 && !flexible ? (
          <div key="native-profile" className="rise" style={{flex:1,display:"flex",flexDirection:"column"}}>
            <H>Set up your week</H>
            <P>Choose when your programme starts and how the training day fits your routine. Your programme's exercises and progression stay as written.</P>
            <div style={{background:C.card,border:"1px solid "+C.line,borderRadius:RAD.l,padding:16}}>
              <label style={{display:"block"}}><Lab>Programme starts on Monday</Lab><input aria-label="Programme starts on Monday" type="date" min={currentMonday()} value={profile.start} onChange={e=>setProfile({...profile,start:e.target.value})} style={{width:"100%",minHeight:52,fontSize:18,color:C.chalk,background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.s,padding:8,boxSizing:"border-box"}}/></label>
              <Note>Pick this Monday or a future Monday.</Note>
              <label style={{display:"block",marginTop:12}}><Lab>Usual gym start time (optional)</Lab><input aria-label="Usual gym start time" type="time" value={profile.gymStartTime} onChange={e=>setProfile({...profile,gymStartTime:e.target.value})} style={{width:"100%",minHeight:52,fontSize:18,color:C.chalk,background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.s,padding:8,boxSizing:"border-box"}}/></label>
              <Note>Leave blank for flexible training. You can set a different time directly on any workout.</Note>
              <Lab>Usual meal or work breaks</Lab>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {profile.breaks.map((v,i)=><label key={i} style={{...bdy,fontSize:14,color:C.ash}}>Break {i+1}<input aria-label={"Meal break "+(i+1)} type="time" value={v} onChange={e=>setProfile({...profile,breaks:profile.breaks.map((x,j)=>i===j?e.target.value:x)})} style={{width:"100%",minHeight:48,fontSize:18,color:C.chalk,background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.s,padding:6,boxSizing:"border-box"}}/></label>)}
              </div>
              <div style={{marginTop:16}}><Lab>Boxing evenings (if any)</Lab></div>
              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                {BOXING_DAYS.map(d=><button key={d} type="button" aria-pressed={!!profile.boxDays[d]} aria-label={d[0].toUpperCase()+d.slice(1)+" boxing"} onClick={()=>setProfile({...profile,boxDays:{...profile.boxDays,[d]:!profile.boxDays[d]}})} style={{minWidth:44,minHeight:44,border:"1px solid "+C.line,borderRadius:RAD.s,background:profile.boxDays[d]?C.accent:C.raise,color:profile.boxDays[d]?C.on:C.chalk,fontSize:14}}>{d.toUpperCase()}</button>)}
              </div>
              <Note>Leave unselected if you are not boxing. More → Settings lets you change these later.</Note>
              <MeasurementChoices value={profile.measurementMode} onChange={measurementMode=>setProfile(p=>({...p,measurementMode}))}/>
            </div>
            {msg?<Note c={C.oxide}>{msg}</Note>:null}
            <div style={{flex:1,minHeight:18}}/>
            <Btn c={C.brass} fill s={{width:"100%",minHeight:58,fontSize:18}} on={saveProfile}>CONTINUE</Btn>
          </div>) : null}

        {step === (native?4:2) ? (
          <div key="s2" className="rise" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <H>Your working maxes</H>
            {native?<><P>Not sure what weight to use? Start light, learn the movement and record what you actually lift. You do not need to test your maximum to get started.</P>
              <Btn fill={!maxMode} c={C.accent} s={{width:"100%",marginBottom:8}} on={()=>{setMaxMode("");setMx({squat:"",bench:"",tbdl:""});}}>I'M NOT SURE — START WITHOUT MAXES</Btn>
              <Btn fill={maxMode==="guided"} c={C.accent} s={{width:"100%",marginBottom:8}} on={()=>{if(maxMode!=="guided"){setMaxMode("guided");setMx({squat:"",bench:"",tbdl:""});}}}>HELP ME WORK IT OUT</Btn>
              <Btn fill={maxMode==="advanced"} c={C.ash} s={{width:"100%",marginBottom:10}} on={()=>{if(maxMode!=="advanced"){setMaxMode("advanced");setMx({squat:"",bench:"",tbdl:""});}}}>ADVANCED — ENTER WORKING MAXES</Btn>
              {maxMode==="guided"?<Note>Already know a weight you can lift for 3 clean reps with 1–2 reps left? Enter that weight; Fighter works out the training benchmark. Leave unfamiliar lifts blank. Do not test a new heavy weight just for setup.</Note>:maxMode==="advanced"?<Note>Enter working maxes directly, not a best single. Our benchmark is a clean triple with 1–2 reps left × 1.08, rounded to 2.5 kg.</Note>:null}
              </>:<P>Every load in the app is worked out from these. A working max is your heaviest clean set of 3, with one or two reps left in you, × 1.08. It is never a best single.</P>}
            {(!native||maxMode)?<div style={{ background: C.card, border: "1px solid " + C.line, borderRadius: RAD.l, boxShadow: C.shadow, padding: 16 }}>
              {[["squat", "Back squat"], ["bench", "Bench press"], ["tbdl", "Trap bar deadlift"]].map((f, i) => (
                <label key={f[0]} style={{ display: "block", marginTop: i ? 14 : 0 }}>
                  <span style={Object.assign({}, mno, { display: "block", fontSize: 15, fontWeight: 700, letterSpacing: .6, color: C.ash, textTransform: "uppercase", marginBottom: 6 })}>{f[1]} {native&&maxMode==="guided"?"– weight for 3 reps":""} (kg)</span>
                  <Fld v={mx[f[0]]} on={(val) => setMx(Object.assign({}, mx, { [f[0]]: val }))} ph="kg" a="left" s={{ fontSize: 22, minHeight: 56 }} />
                </label>))}
            </div>:null}
            <Note>Leave any of them blank and put it in later, in Progress → Lifts.</Note>
            <div style={{ flex: 1, minHeight: 18 }} />
            <Btn c={C.brass} fill s={{ width: "100%", minHeight: 58, fontSize: 18, letterSpacing: .4 }} on={saveMaxes}>CONTINUE</Btn>
          </div>) : null}

        {step === (native?5:3) ? (
          <div key="s3" className="rise" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <H>Make it yours</H>
            <P>How it looks and sounds. All of it is in More → Settings afterwards.</P>
            <div style={{ background: C.card, border: "1px solid " + C.line, borderRadius: RAD.l, boxShadow: C.shadow, padding: 16 }}>
              <Lab>Text size</Lab>
              <Seg opts={TEXT_STEPS.map((x) => [x[0], x[1]])} val={st.textSize || "n"} on={(v) => upd({ textSize: v })} />
              <div style={{ height: 16 }} />
              <Lab>Light or dark</Lab>
              <Seg opts={THEME_STEPS} val={st.theme === "light" || st.theme === "auto" ? st.theme : "dark"} on={(v) => upd({ theme: v })} />
              <div style={{ height: 16 }} />
              <Lab>Bells and pips on the timers</Lab>
              <Seg opts={[["on", "ON"], ["off", "OFF"]]} val={st.sound === false ? "off" : "on"} on={(v) => upd({ sound: v === "on" })} />
            </div>
            {native?<><Note>Boxing signals are on by default; spoken instructions are optional and off. On compatible iPhones the running timer appears on the Lock Screen.</Note>{alertsControl}</>:null}
            <Note>AUTO follows the phone: light when the phone is light, dark when it goes dark.</Note>
            {native?<QuickStartGuide/>:null}
            <div style={{ flex: 1, minHeight: 18 }} />
            {native&&onAdaptiveStart&&!adaptiveSetup?<Btn c={C.accent} fill s={{width:"100%",minHeight:58,marginBottom:10}} on={onAdaptiveStart}>BUILD MY FLEXIBLE TRAINING PLAN</Btn>:null}
            <Btn c={C.moss} fill s={{ width: "100%", minHeight: 58, fontSize: 18, letterSpacing: .4 }} on={onDone}>OPEN TODAY</Btn>
          </div>) : null}
      </div>
      </div>
    </div>);
}
