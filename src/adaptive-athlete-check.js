// The real candidate readiness path uses the existing five-question rules.
// It cannot be bypassed by a missing check, unknown age, current fight camp,
// unresolved head check, reported injury/medical restriction, or illness.
import {readiness,isIll} from './metrics.js';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function resolveAthleteGate({ledger,date,answers,medicalRestriction,headHold=false,campHold=false,adult=false,flag=null}){
 if(!validDate(date)||!adult||headHold||campHold||medicalRestriction!==false)return {cleared:false,level:'',reason:'Training is not cleared. Resolve the medical or fight-camp check first.'};
 if(!Array.isArray(answers)||answers.length!==5||!answers.every(x=>x==='y'||x==='n'))return {cleared:false,level:'',reason:'Answer all five readiness questions.'};
 if(isIll(answers))return {cleared:false,level:'R',reason:'Illness reported. Do not train today.'};
 const recent=[-1,-2].map(n=>ledger?.checks?.[plus(date,n)]?.level||'');
 const result=readiness(answers,flag,recent);
 return {cleared:['G','Y','R'].includes(result.level),level:result.level,reason:result.level==='R'?'Recovery only. Stop if symptoms or pain develop.':result.level==='Y'?'Reduced session; keep the prescribed rests.':'Ready for the planned session.'};
}
export function saveAthleteCheck(ledger,date,answers,medicalRestriction,gate){
 if(!validDate(date)||!Array.isArray(answers)||answers.length!==5||answers.some(x=>!['y','n'].includes(x))||typeof medicalRestriction!=='boolean'||!gate||!['','G','Y','R'].includes(gate.level)||typeof gate.cleared!=='boolean')throw Error('Complete the real readiness check.');
 if(gate.cleared&&(medicalRestriction||isIll(answers)||!['G','Y','R'].includes(gate.level)))throw Error('Training is not cleared.');
 return {...ledger,checks:{...ledger.checks,[date]:{answers:[...answers],medicalRestriction,level:gate.level,cleared:gate.cleared}}};
}
