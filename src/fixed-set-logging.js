// Fixed workout actual entries: absent means use the previous/planned offer; an explicitly cleared input never does.
export const actualValue=(row,key,fallback)=>row[key]==null?fallback:row[key];
const decimal=value=>/^\d+(?:\.\d+)?$/.test(String(value).trim())&&Number.isFinite(Number(value));
export const validWeight=value=>decimal(value)&&Number(value)>=0;
export const validCount=(value,kind='reps')=>kind==='reps' ? /^\d+(?:\+\d+)*$/.test(String(value).trim())&&String(value).trim().split('+').every(n=>Number.isSafeInteger(Number(n))&&Number(n)>0) : decimal(value)&&Number(value)>0;
export const fixedActualError=({weight,reps,weightEdited=false,repsEdited=false,loaded,kind})=>loaded&&((weightEdited||String(weight??'').trim()!=='')&&!validWeight(weight))?'Enter a valid weight (0 kg or more).':(repsEdited||String(reps??'').trim()!=='')&&!validCount(reps,kind)?'Enter a valid '+kind+' above zero.':'';
