// The real candidate readiness path uses the existing five-question rules.
// It cannot be bypassed by a missing check, unknown age, current fight camp,
// unresolved head check, reported injury/medical restriction, or illness.
import {readiness,isIll} from './metrics.js';
import {healthScreenAllowsPlan} from './adaptive-health-screen.js';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function returningThisWeek(ledger,date){return Object.entries(ledger?.checks||{}).some(([day,check])=>validDate(day)&&day<date&&day>=plus(date,-6)&&check.returningAfterBreak===true);}
export function resolveAthleteGate({ledger,date,answers,medicalRestriction,painConcern,returningAfterBreak=false,headHold=false,campHold=false,adult=false,flag=null,sensorVerified=false}){
 if(!validDate(date)||!adult)return {cleared:false,level:'',reason:'Confirm your adult age before using this programme.'};
 if(headHold||campHold)return {cleared:false,level:'',reason:'Training is not cleared. Resolve the head injury or fight-camp check first.'};
 if(!healthScreenAllowsPlan(ledger?.screening,date))return {cleared:false,level:'',reason:'Complete or review your private health screen. If concerns were reported, seek professional advice before training.'};
 if(medicalRestriction!==false)return {cleared:false,level:'',reason:medicalRestriction?'Medical restriction reported. Do not train until appropriate guidance.':'Answer the medical restriction question.'};
 if(painConcern!==false)return {cleared:false,level:'',reason:painConcern?'New, sharp or worsening pain reported. Do not start or resume this workout; seek appropriate advice.':'Answer the pain question.'};
 if(!Array.isArray(answers)||answers.length!==5||!answers.every(x=>x==='y'||x==='n'))return {cleared:false,level:'',reason:'Answer all five readiness questions.'};
 if(isIll(answers))return {cleared:false,level:'R',reason:'Illness reported. Do not train today.'};
 const recent=[-1,-2].map(n=>{const x=ledger?.checks?.[plus(date,n)];return x?.baseLevel??x?.level??'';});
 // Legacy unlabelled resting-HR/HRV flags are not a verified personal rolling baseline.
 const result=readiness(answers,sensorVerified===true?flag:null,recent);
 const returning=returningAfterBreak===true||returningThisWeek(ledger,date),level=returning&&result.level==='G'?'Y':result.level;
 return {cleared:['G','Y','R'].includes(level),level,baseLevel:result.level,returning,reason:level==='R'?'Recovery only. Stop if symptoms or pain develop.':returning?'Return-to-training week: reduce sets, hold progression and avoid high intensity.':level==='Y'?'Reduced session; keep the prescribed rests.':'Ready for the planned session.'};
}
export function saveAthleteCheck(ledger,date,answers,medicalRestriction,gate,painConcern,returningAfterBreak=false){
 if(!validDate(date)||!Array.isArray(answers)||answers.length!==5||answers.some(x=>!['y','n'].includes(x))||typeof medicalRestriction!=='boolean'||typeof painConcern!=='boolean'||typeof returningAfterBreak!=='boolean'||!gate||!['','G','Y','R'].includes(gate.level)||typeof gate.cleared!=='boolean')throw Error('Complete the real readiness check.');
 if(gate.cleared&&((returningAfterBreak||returningThisWeek(ledger,date))&&gate.level==='G'||medicalRestriction||painConcern||!healthScreenAllowsPlan(ledger.screening,date)||isIll(answers)||!['G','Y','R'].includes(gate.level)))throw Error('Training is not cleared.');
 return {...ledger,checks:{...ledger.checks,[date]:{answers:[...answers],medicalRestriction,painConcern,returningAfterBreak,baseLevel:gate.baseLevel??gate.level,level:gate.level,cleared:gate.cleared}}};
}
