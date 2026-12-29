// Claude, Cycle 8 final retest. DIAGNOSTIC ONLY, on my development branch.
// It changes no app code, it is not part of the frozen candidate, and it always passes: it MEASURES and prints.
//
// Why it exists. src/physique-goal-ui.test.jsx has failed six times in 49 full runs since 28 December, in three
// different cases, always inside its suggest() helper. Its waits were lengthened twice and it still fails. With the
// newest helper the failure reads: the SUGGEST TRAINING FOCUS button was still disabled ten seconds after the consent
// box was clicked. The button is enabled by the consent tick alone (src/physique-vision-ui.jsx), so something cleared
// the tick. The panel clears it in a start-up effect that runs whenever its photo or its analysis service changes.
//
// The question. When the photo arrives and the panel appears on screen, has React already run that start-up effect
// by the time a test clicks the consent box? If not, the effect runs after the click and wipes the tick for good.
//
//   A. the click lands the moment the panel appears, before React's effects  -> is the tick wiped?
//   B. control: React is allowed to finish its effects first                  -> the tick must stay (asserted)
//   C. the natural order, with Testing Library's own findByTestId, as suggest() does it, many times over, with a
//      slow render (the real welcome screen is slow in jsdom) and with a fast one  -> how often is the tick lost?
//
// Every result is printed on one line starting CLAUDE-DIAGNOSTIC so it can be read from the run's log.
import React,{useEffect,useState} from "react";
import {describe,it,expect,afterEach} from "vitest";
import {render,screen,cleanup,fireEvent,act} from "@testing-library/react";
import {PhysiqueVisionPanel} from "./physique-vision-ui.jsx";
import {createPhysiqueVisionFlow} from "./physique-vision.js";
const photo="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";
const policy={approved:true,version:"test-v1",processor:"Synthetic processor",retention:"Synthetic test; no external data transfer.",privacyURL:"https://example.invalid/privacy"};
const flow=()=>createPhysiqueVisionFlow({policy,request:async()=>({status:"suggestion",primary:"upper",secondary:"chest",direction:"muscle",visibility:"clear"})});
const say=x=>console.log("CLAUDE-DIAGNOSTIC "+JSON.stringify(x));
const probe={effectsRan:false};let showPhoto=()=>{};
// A render that takes `ms` of work, standing in for the rest of the real screen.
function Slow({ms}){if(ms){const t=performance.now();while(performance.now()-t<ms){/* work */}}return null;}
// A sibling whose own effect tells us whether React has run the effects of the commit that showed the panel.
function Probe({on}){useEffect(()=>{if(on)probe.effectsRan=true;},[on]);return null;}
function Host({f,slowMs}){const [p,setP]=useState("");showPhoto=setP;return <div><Slow ms={p?slowMs:0}/><PhysiqueVisionPanel photo={p} flow={f} onAccept={()=>{}}/><Probe on={!!p}/></div>;}
const box=()=>screen.getByLabelText(/I agree to send/),button=()=>screen.getByRole("button",{name:"SUGGEST TRAINING FOCUS"});
const outsideAct=fn=>{const was=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=false;try{return fn();}finally{globalThis.IS_REACT_ACT_ENVIRONMENT=was;}};
afterEach(()=>{cleanup();globalThis.IS_REACT_ACT_ENVIRONMENT=true;probe.effectsRan=false;});

describe("diagnostic: is the consent tick wiped when the click lands before the panel's start-up effect?",()=>{
 it("A. click the moment the panel appears, and B. the control",async()=>{
  // A
  render(<Host f={flow()} slowMs={12}/>);
  const atFirstSight=new Promise(resolve=>{const mo=new MutationObserver(()=>{const b=document.querySelector('input[type="checkbox"]');if(!b)return;mo.disconnect();
   const effectsHadRun=probe.effectsRan;fireEvent.click(b);
   resolve({effectsHadRunWhenThePanelAppeared:effectsHadRun,tickedStraightAfterTheClick:box().checked,buttonDisabledStraightAfterTheClick:button().disabled});});
   mo.observe(document.body,{childList:true,subtree:true});setTimeout(()=>{mo.disconnect();resolve({thePanelNeverAppeared:true});},3000);});
  outsideAct(()=>showPhoto(photo));                     // the photo arrives from storage, outside act, as in the app
  const first=await atFirstSight;
  await new Promise(r=>setTimeout(r,60));await act(async()=>{});   // give React all the time it wants
  const A=first.thePanelNeverAppeared?first:{...first,tickedInTheEnd:box().checked,buttonDisabledInTheEnd:button().disabled};
  say({arrangement:"A: click the moment the panel appears",...A});
  cleanup();probe.effectsRan=false;
  // B
  render(<Host f={flow()} slowMs={12}/>);
  await act(async()=>{showPhoto(photo);});                // React finishes its effects before the test goes on
  const effectsHadRun=probe.effectsRan;fireEvent.click(box());await act(async()=>{});
  const B={effectsHadRunBeforeTheClick:effectsHadRun,tickedInTheEnd:box().checked,buttonDisabledInTheEnd:button().disabled};
  say({arrangement:"B: control, effects finished first",...B});
  expect(B.effectsHadRunBeforeTheClick).toBe(true);expect(B.tickedInTheEnd).toBe(true);expect(B.buttonDisabledInTheEnd).toBe(false);
 });
 it.each([12,0])("C. the natural order with findByTestId, 40 times, render work %i ms",async slowMs=>{
  const tally={arrangement:"C: natural order with findByTestId",renderWorkMs:slowMs,runs:0,clickedBeforeTheEffects:0,tickLost:0,tickLostWhenClickedBeforeTheEffects:0,tickLostWhenClickedAfter:0};
  for(let n=0;n<40;n++){
   probe.effectsRan=false;const r=render(<Host f={flow()} slowMs={slowMs}/>);
   outsideAct(()=>{Promise.resolve().then(()=>showPhoto(photo));});   // from a promise, as the stored photo arrives
   try{await screen.findByTestId("physique-vision-panel");}catch{tally.panelNeverAppeared=(tally.panelNeverAppeared||0)+1;r.unmount();continue;}
   const before=!probe.effectsRan;fireEvent.click(box());
   await new Promise(r=>setTimeout(r,20));await act(async()=>{});
   const lost=!box().checked;tally.runs++;if(before)tally.clickedBeforeTheEffects++;if(lost)tally.tickLost++;if(lost&&before)tally.tickLostWhenClickedBeforeTheEffects++;if(lost&&!before)tally.tickLostWhenClickedAfter++;
   r.unmount();
  }
  say(tally);expect(tally.runs+(tally.panelNeverAppeared||0)).toBe(40);
 });
 // D. Which one-line change to a helper like suggest() removes the fault? The same natural order, 1,500 times each:
 //    "as it is"            findByTestId, then click                                   (the helper today)
 //    "act, then click"     findByTestId, then  await act(async()=>{}),  then click
 //    "one turn in act"     findByTestId, then  await act(async()=>{await new Promise(r=>setTimeout(r,0));}),  then click
 // effectsRanBeforeTheClick must be the full count, and tickLost must be 0, for a change to count as a fix.
 const BEFORE_THE_CLICK={"as it is":async()=>{},"act, then click":async()=>{await act(async()=>{});},"one turn in act":async()=>{await act(async()=>{await new Promise(r=>setTimeout(r,0));});}};
 it.each(Object.keys(BEFORE_THE_CLICK))("D. 1,500 times in the natural order: %s",async name=>{
  const tally={arrangement:"D: "+name,runs:0,clickedBeforeTheEffects:0,tickLost:0,tickLostWhenClickedAfter:0};
  for(let n=0;n<1500;n++){
   probe.effectsRan=false;const r=render(<Host f={flow()} slowMs={0}/>);
   outsideAct(()=>{Promise.resolve().then(()=>showPhoto(photo));});
   try{await screen.findByTestId("physique-vision-panel");}catch{tally.panelNeverAppeared=(tally.panelNeverAppeared||0)+1;r.unmount();continue;}
   await BEFORE_THE_CLICK[name]();
   const before=!probe.effectsRan;fireEvent.click(box());
   await act(async()=>{await new Promise(r=>setTimeout(r,2));});
   const lost=!box().checked;tally.runs++;if(before)tally.clickedBeforeTheEffects++;if(lost)tally.tickLost++;if(lost&&!before)tally.tickLostWhenClickedAfter++;
   r.unmount();
  }
  say(tally);expect(tally.runs+(tally.panelNeverAppeared||0)).toBe(1500);
 },240000);
});
