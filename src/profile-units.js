// Canonical profile and nutrition records always use centimetres/kilograms.
// Unit changes are display-only; no existing measurements are reinterpreted.
export const HEIGHT_UNITS=[["cm","Centimetres (cm)"],["m","Metres (m)"],["ft-in","Feet and inches"]];
export const WEIGHT_UNITS=[["kg","Kilograms (kg)"],["lb","Pounds (lb)"],["st-lb","Stone and pounds"]];
export const heightUnit=p=>HEIGHT_UNITS.some(([id])=>p?.heightUnit===id)?p.heightUnit:"cm";
export const weightUnit=p=>WEIGHT_UNITS.some(([id])=>p?.weightUnit===id)?p.weightUnit:"kg";
const LB_KG=0.45359237;
const round=(n,places=6)=>Number(n.toFixed(places));
const empty=x=>x==null||String(x).trim()==="";
const numeric=x=>empty(x)?0:Number(x);
const precise=(n,places)=>String(round(n,places));
export function unitParts(unit,value){
 if(empty(value)||!Number.isFinite(Number(value)))return ["",""];
 const n=Number(value);
 if(unit==="ft-in"||unit==="st-lb"){
  const base=unit==="ft-in"?12:14;
  const total=round(unit==="ft-in"?n/2.54:n/LB_KG,4);
  const first=Math.floor(total/base);
  // Handle carry when rounding puts a remainder on the next whole unit.
  const second=round(total-first*base,2);
  return second>=base?[String(first+1),"0"]:[String(first),String(second)];
 }
 const converted=unit==="m"?n/100:unit==="lb"?n/LB_KG:n;
 return [precise(converted,unit==="m"?4:2),""];
}
export function canonicalMeasurement(unit,parts){
 const [a,b]=parts;
 const split=unit==="ft-in"||unit==="st-lb";
 if(empty(a)&&(!split||empty(b)))return null;
 const first=numeric(a),second=numeric(b);
 if(!Number.isFinite(first)||first<0)return NaN;
 if(split){
  const base=unit==="ft-in"?12:14;
  if(!Number.isInteger(first)||!Number.isFinite(second)||second<0||second>=base)return NaN;
  return round((first*base+second)*(unit==="ft-in"?2.54:LB_KG));
 }
 return round(first*(unit==="m"?100:unit==="lb"?LB_KG:1));
}
