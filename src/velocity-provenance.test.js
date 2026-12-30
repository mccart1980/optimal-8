import { describe, it, expect } from "vitest";
import { captureVelocity, updateVelocityKg, diagnosticVelocityVerdict, targetFor, ballisticPct, ballisticFault, profileStatus, verdictFor, BALLISTIC_DEFAULT, VELOCITY_LOAD_ADVICE_READY, holdBallisticLoad, latestBallisticHistory } from "./velocity.js";
const day = "2026-12-30";
const points = pairs => pairs.map(([load,speed]) => ({load,speed,d:day}));
describe("camera-free velocity: diagnosis is not load advice", () => {
 it("ballistic fallback never jumps above lower completed actual work, but ordinary lifts are untouched", () => {
   const prior={sets:[{w:15,r:3},{w:20,r:3}]};
   expect(holdBallisticLoad("s_tbjump",[30],prior)).toEqual([15]);
   expect(holdBallisticLoad("throw",[30],{sets:[{w:0}]})).toEqual([0]);
   expect(holdBallisticLoad("s_tbjump",[10],prior)).toEqual([10]);
   expect(holdBallisticLoad("squat",[70],prior)).toEqual([70]);
   expect(holdBallisticLoad("s_tbjump",[30],null)).toEqual([30]);
   expect(prior.sets[0].w).toBe(15);
   const history={
     "mSw1-thu-s_tbjump":{d:"2026-12-17",sets:[{ok:true,w:25}]},
     "mSw2-thu-s_tbjump":{d:"2026-12-24",ez:1,sets:[{ok:true,w:12.5},{ok:false,w:5}]},
     "mSw3-thu-s_tbjump":{d:"2026-12-31",sets:[{ok:true,w:5}]}
   };
   const before=JSON.stringify(history);
   expect(holdBallisticLoad("s_tbjump",[20],latestBallisticHistory(history,"s_tbjump","2026-12-30"))).toEqual([12.5]);
   expect(JSON.stringify(history)).toBe(before);
 });
 it("switching global settings cannot increase old or new unvalidated ballistic loads", () => {
   const p = {tbjump:{points:points([[10,1.9],[20,1.75],[30,1.5],[40,1.4]])}};
   const before=JSON.stringify(p);
   for(const source of [undefined,"app","bar"]) expect(ballisticPct(p,"tbjump",source)).toBe(BALLISTIC_DEFAULT.tbjump);
   expect(JSON.stringify(p)).toBe(before);
   p.tbjump.points.push({load:90,speed:1.2,d:day});
   expect(ballisticFault(p.tbjump,"tbjump")).toMatch(/isn't one of the four/);
   expect(ballisticPct(p,"tbjump","bar")).toBe(20);
 });
 it("unknown and externally reported profiles never qualify positive load advice", () => {
   const p={squat:{work:100,points:points([[50,0.9],[60,0.8],[70,0.7],[80,0.6]])}};
   expect(targetFor(p,"squat","accum",70,100)).toMatchObject({own:true,adds:false});
   expect(targetFor(p,"squat","top",95,100)).toMatchObject({own:false,adds:false});
   const invalid={squat:{points:points([50,60,70,80,85].map(load=>[load,"9"]))}};
   expect(profileStatus(invalid,[{id:"squat"}],day)).toMatchObject({typed:0,done:false});
   const repeated={squat:{points:points([[50,1],[50,.9],[70,.7],[80,.6],[85,.55]])}};
   expect(profileStatus(repeated,[{id:"squat"}],day)).toMatchObject({typed:3,done:false});
   expect(VELOCITY_LOAD_ADVICE_READY).toBe(false);
   for(const speed of ["0.4","0.98"]) expect(diagnosticVelocityVerdict(speed,0.7)).toMatchObject({pct:0,line:"STAY"});
   expect(diagnosticVelocityVerdict("9",0.7)).toBeNull();
   expect(verdictFor("0.98",0.7,true,false).pct).toBe(0);
 });
 it("current captured reading retains source when its preference changes", () => {
   const first=captureVelocity({source:"app",lift:"squat",day,kg:70,kind:"mean-of-two-fastest-reps"});
   const corrected=captureVelocity({previous:first,source:"bar",existing:true,lift:"squat",day,kg:75});
   expect(corrected).toMatchObject({source:"app",actualKg:70,quality:"unverified",day,lift:"squat"});
   expect(first.actualKg).toBe(70);
   expect(captureVelocity({source:"bar",existing:true,lift:"squat",day}).source).toBe("unknown");
   expect(captureVelocity({source:"bar",newCapture:true,previous:first,day:"2026-12-31",lift:"squat"})).toMatchObject({source:"bar",day:"2026-12-31",actualKg:null,quality:"unverified"});
   expect(updateVelocityKg(first, "75")).toMatchObject({actualKg:75,source:"app",quality:"unverified"});
 });
});
