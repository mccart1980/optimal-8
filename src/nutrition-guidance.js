// Athlete-entered external professional guidance, never a Fighter-calculated
// nutrition prescription or proof the user has been clinically assessed.
// Private device-only reference, separate from active budgets and backups.
export const NUTRITION_GUIDANCE_KEY='o8s-nutrition-guidance';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const within=(d,today)=>validDate(d)&&validDate(today)&&d<=today&&Date.parse(today+'T12:00:00Z')-Date.parse(d+'T12:00:00Z')<30*86400000;
const keys=(obj,expected)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===expected.slice().sort().join(',');
export function validateGuidanceDay(raw){
 if(!keys(raw,['kcal','p','c','f'])||![raw.kcal,raw.p,raw.c,raw.f].every(Number.isSafeInteger)||raw.kcal<1600||raw.kcal>6500||raw.p<=0||raw.p>1000||raw.c<=0||raw.c>1600||raw.f<=0||raw.f>700)return null;
 if(Math.abs(raw.kcal-(4*raw.p+4*raw.c+9*raw.f))>4)return null;
 return {kcal:raw.kcal,p:raw.p,c:raw.c,f:raw.f};
}
// These are data integrity/protective app ranges, not physiological floors
// or a recommendation. Never use them to infer a safe deficit or adequacy.
export function validateExternalGuidance(raw){
 if(!keys(raw,['schema','reviewedOn','standardContext','source','days'])||raw.schema!==1||raw.source!=='athlete-reported-dietitian'||raw.standardContext!==true||!validDate(raw.reviewedOn)||!raw.days||typeof raw.days!=='object'||Array.isArray(raw.days)||!Object.keys(raw.days).length||Object.keys(raw.days).some(k=>!['gym','hard','rest'].includes(k)))return null;
 const days={};
 for(const [k,v] of Object.entries(raw.days)){const valid=validateGuidanceDay(v);if(!valid)return null;days[k]=valid;}
 return {schema:1,reviewedOn:raw.reviewedOn,standardContext:true,source:'athlete-reported-dietitian',days};
}
export function createExternalGuidance({age,today,reviewedOn,standardContext,confirmed,blocked,days}={}){
 if(!Number.isInteger(age)||age<18||age>100||blocked||confirmed!==true||standardContext!==true||!within(reviewedOn,today))throw Error('Confirm recent individual dietitian guidance and ordinary adult nutrition first.');
 const result=validateExternalGuidance({schema:1,reviewedOn,standardContext:true,source:'athlete-reported-dietitian',days});
 if(!result)throw Error('Enter all four exact values for each chosen day type, with consistent calorie and gram totals within the app record limits.');
 return result;
}
export function externalGuidanceForDay(raw,{age,today,type,blocked=false,activeBudget=false}={}){
 if(!Number.isInteger(age)||age<18||age>100||blocked||activeBudget||!['gym','rest','hard'].includes(type))return null;
 const valid=validateExternalGuidance(raw);if(!valid||!within(valid.reviewedOn,today)||!valid.days[type])return null;
 return {...valid.days[type],reviewedOn:valid.reviewedOn,source:valid.source,referenceOnly:true};
}
