import {MEASUREMENT_IDS} from "./measurement-options.js";
// Dates are local programme Mondays. Do not silently shift a chosen start day.
export const BOXING_DAYS=["mon","tue","wed","thu","fri","sat","sun"];
const validTime=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
export function currentMonday(now=new Date()){
 const d=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 d.setDate(d.getDate()-(d.getDay()+6)%7);
 return iso(d);
}
export function profileSetup({start,breaks,boxDays,measurementMode,gymStartTime},minimum=currentMonday()){
 if(typeof start!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(start))throw Error("Choose your programme start Monday.");
 const [y,m,d]=start.split("-").map(Number),date=new Date(y,m-1,d,12);
 if(iso(date)!==start||date.getDay()!==1||start<minimum)throw Error("Choose this Monday or a future Monday.");
 if(!Array.isArray(breaks)||breaks.length!==2||!breaks.every(validTime)||breaks[0]>=breaks[1])throw Error("Enter two meal-break times in order.");
 if(gymStartTime!==undefined && gymStartTime!=="" && !validTime(gymStartTime))throw Error("Choose a valid gym start time, or leave it flexible.");
 if(measurementMode!==undefined && !MEASUREMENT_IDS.includes(measurementMode))throw Error("Choose the equipment you use.");
 return {start,breaks:[...breaks],boxDays:Object.fromEntries(BOXING_DAYS.filter(day=>boxDays?.[day]).map(day=>[day,1])),...(measurementMode!==undefined?{measurementMode}:{}),...(gymStartTime!==undefined?{gymStartTime}:{})};
}
