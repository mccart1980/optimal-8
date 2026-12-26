// A preference, not a sensor capability test. Existing records without a
// preference keep their previous measurement screen until the athlete chooses.
export const MEASUREMENT_MODES = Object.freeze([
  ["none", "No wearable", "Use daily questions, session effort and machine readings."],
  ["monitor", "Heart-rate monitor", "Enter readings from your chest strap or other monitor."],
  ["apple", "Apple Watch / Apple Health", "Use available Apple Health readings, with your permission."]
]);
export const MEASUREMENT_IDS = [...MEASUREMENT_MODES.map(([id]) => id), "both"];
export const measurementMode = st => MEASUREMENT_IDS.includes(st?.measurementMode) ? st.measurementMode : null;
export const noWearable = st => measurementMode(st) === "none";
export const appleMeasurements = st => !measurementMode(st) || ["apple","both"].includes(measurementMode(st));
export const equipmentSelected=(value,id)=>value===id||(value==="both"&&["monitor","apple"].includes(id));
export function toggleEquipment(value,id){
 if(id==="none")return "none";
 if(!["monitor","apple"].includes(id))return value;
 const other=id==="monitor"?"apple":"monitor";
 if(value==="both")return other;
 if(value===id)return "none";
 return value===other?"both":id;
}
export const recoveryFields = (fields, st) => noWearable(st) ? fields.filter(f => f.id !== "hrv") : fields;
// Don't turn a missing physiological measurement into a number or a 'normal'
// reading. The same five-question check works using a subjective first answer.
export function measurementQuestions(questions, st, measuredRhr) {
  if (!measurementMode(st) || measuredRhr) return questions;
  return ["Does ordinary movement feel unusually taxing today?", ...questions.slice(1)];
}
export const TALK_TEST = "Easy means a conversational pace: you can speak in full sentences. Slow down if you cannot.";
export const EFFORT_GUIDE = "Log your actual overall effort from 0 (rest) to 10 (maximal). This is not a heart-rate measurement.";
export const SUBJECTIVE_RECOVERY = "No heart-rate drop is estimated. Use the planned recovery interval and notice whether your breathing settles.";
export const isHeartField = f => ["hr","z5"].includes(f?.k) || /HEART RATE|\bHRV\b|\bBPM\b|TOP ZONE/i.test(String(f?.l || ""));
export function isHeartOutput(o, rx) {
  const name = typeof o?.n === "function" ? o.n(rx) : o?.n;
  return /^(?:resting|average|peak|recovery) heart rate\b|^HRV\b/i.test(name || "") || /^bpm$/i.test(String(o?.u || ""));
}
export const outputMeasurementName=(name,st)=>noWearable(st) && typeof name==="string" ? name.replace(/Output at that heart rate/i,"Output at conversational pace") : name;
export const isRecoveryReview = id => /^(?:cwr|wr)_|^c_rhr$|^c_hrv$/.test(String(id||""));
// Keep the original timers' durations and rest instructions. Never derive an
// estimated zone from age/effort or put an effort score into a bpm field.
export function measurementTimer(tm, st) {
  if (!noWearable(st) || tm?.kind !== "z2" || /^20-MIN TEST/.test(tm?.title || "") || /^20-MIN TEST/.test(tm?.opt?.label || "")) return tm;
  const label=(tm?.opt?.label||"ZONE 2").replace(/\s*·\s*65[–-]75% OF PEAK/gi, "");
  return {...tm,opt:{...tm.opt,label:label.includes("CONVERSATIONAL")?label:label+" · CONVERSATIONAL"}};
}
export function effortValue(raw) {
  const value=String(raw??"").trim();
  if (!value) return "";
  if (!/^\d{1,2}(?:\.\d)?$/.test(value) || Number(value)<0 || Number(value)>10) return null;
  return value;
}
export function previousEffort(log, key, suffix, day) {
  const matches=Object.entries(log||{}).filter(([k,e])=>k!==key && k.endsWith("-"+suffix) && e?.d && day && e.d<day && e.effort!=="" && e.effort!=null && effortValue(e.effort)!==null);
  matches.sort(([,a],[,b])=>b.d.localeCompare(a.d));
  return matches[0]?.[1]?.effort ?? null;
}
