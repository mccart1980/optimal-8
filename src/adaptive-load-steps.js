// Athlete-confirmed equipment increment preference, not a default or a load.
import {ADAPTIVE_CATALOG} from './adaptive-catalog.js';
const groupFor=ex=>ex.gear.includes('dumbbells')?'dumbbells':ex.gear.includes('barbell')?'barbell':ex.gear.includes('trapbar')?'trapbar':'exercise:'+ex.id;
const groups=new Map(ADAPTIVE_CATALOG.filter(e=>['strength','accessory'].includes(e.kind)&&!e.unloaded).map(e=>[e.id,groupFor(e)]));
const all=new Set(groups.values());
export const loadStepKey=exerciseId=>groups.get(exerciseId)||null;
export const loadStepLabel=key=>({dumbbells:'dumbbells',barbell:'barbells',trapbar:'trap bars'})[key]||'this exercise';
export const validLoadStep=step=>Number.isFinite(step)&&step>=0.01&&step<=50&&Math.abs(step*100-Math.round(step*100))<1e-7;
export function loadStepPreferenceValid(value){
 return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length<=all.size&&Object.entries(value).every(([k,v])=>all.has(k)&&validLoadStep(v));
}
export function rememberAdaptiveLoadStep(ledger,exerciseId,step){
 const key=loadStepKey(exerciseId);if(!key||!validLoadStep(step))throw Error('Enter a valid available weight change for this equipment.');
 return {...ledger,loadSteps:{...(ledger.loadSteps||{}),[key]:step}};
}
export function clearAdaptiveLoadStep(ledger,exerciseId){
 const key=loadStepKey(exerciseId);if(!key)throw Error('Weight change is not applicable.');
 const next={...(ledger.loadSteps||{})};delete next[key];return {...ledger,loadSteps:next};
}
