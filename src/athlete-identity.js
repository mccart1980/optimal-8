// Athlete-entered information only. Never infer discipline, category or body
// measurements from photographs. No fight plan is activated by a profile alone.
import {heightUnit,weightUnit} from "./profile-units.js";
export const GENDERS=[["male","Male"],["female","Female"],["nonbinary","Non-binary"],["other","Another gender"],["private","Prefer not to say"]];
export const DISCIPLINES=[
 ["boxing","Boxing"],["kickboxing","Kickboxing"],["muaythai","Muay Thai"],["mma","MMA"],["other","Other combat sport"],["general","General strength and fitness"]
];
export const EXPERIENCE=[["new","New to this training"],["some","Some experience"],["experienced","Experienced athlete"]];
const finite=(value,label,min,max,integer=false)=>{
 if(value==null||String(value).trim()==="")return null;
 const x=Number(value);
 if(!Number.isFinite(x)||x<min||x>max||(integer&&!Number.isInteger(x)))throw Error(label+" must be between "+min+" and "+max+".");
 return x;
};
export function athleteIdentity(d={}){
 const discipline=DISCIPLINES.some(([id])=>id===d.discipline)?d.discipline:null;
 const experience=EXPERIENCE.some(([id])=>id===d.experience)?d.experience:null;
 const compete=d.compete===true;
 const category=compete?String(d.category||"").trim().slice(0,50):"";
 return {gender:GENDERS.some(([id])=>id===d.gender)?d.gender:null,heightUnit:heightUnit(d),weightUnit:weightUnit(d),age:finite(d.age,"Age",13,100,true),height:finite(d.height,"Height (cm)",100,240),
  weight:finite(d.weight,"Weight (kg)",30,250),discipline,experience,compete,category,
  limit:compete?finite(d.limit,"Competition limit (kg)",30,250):null};
}
export const adultForGoal=p=>Number.isInteger(p?.age)&&p.age>=18&&p.age<=100;
export function profileWeight(p){try{return finite(p?.weight,"Weight",30,250)}catch{return null}}
export function competitionLimit(p){try{return p?.compete===true&&adultForGoal(p)?finite(p.limit,"Competition limit",30,250):null}catch{return null}}

// A planning estimate, not a physiological measurement. Uses the adult
// Mifflin-St Jeor REE equation, then an explicitly chosen gym-day activity
// factor. The equation study covered ages 19–78. Do not infer sex/activity.
export const ACTIVITY_CHOICES=[
 ["1.5","Normal gym day, otherwise mostly seated"],["1.7","Normal gym day, on your feet much of the day"],["1.9","Normal gym day, very physical work or additional training"]
];
export function estimateGymDayMaintenance(p,sex,activity){
 let clean;try{clean=athleteIdentity(p)}catch{return null}
 const {age,height,weight}=clean;
 if(!age||age<19||age>78||!height||!weight||weight/(height/100)**2<18.5)return null;
 if(!["male","female"].includes(sex)||!ACTIVITY_CHOICES.some(([v])=>v===activity))return null;
 const ree=10*weight+6.25*height-5*age+(sex==="male"?5:-161);
 const estimate=Math.round(ree*Number(activity)/50)*50;
 return estimate>=1600&&estimate<=6500?estimate:null;
}
// A missing stature or low weight cannot be used to justify a calorie deficit.
// This is only a conservative exclusion, not a body-fat or health assessment.
export function leanDeficitAllowed(p,measuredWeight){
 if(!p?.age||!adultForGoal(p))return false;
 const height=Number(p.height),weight=Number(measuredWeight??profileWeight(p));
 return Number.isFinite(height)&&height>=100&&height<=240&&Number.isFinite(weight)&&weight>=40&&weight<=250&&weight/(height/100)**2>=18.5;
}
