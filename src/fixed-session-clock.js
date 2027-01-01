// The manually corrected display clock is not a sensor capture start.
// Preserve an already-observed, exact dated epoch only from an actual record.
const localDay=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
export function observedFixedStart(record,day){
 if(!record||typeof record!=='object'||Array.isArray(record)||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||record.d!==day)return null;
 const ts=record.manual===true?record.observedTs:(record.manual===false||record.manual==null?record.ts:null);
 return Number.isSafeInteger(ts)&&ts>0&&ts<=8_640_000_000_000_000&&localDay(ts)===day?ts:null;
}
export function correctFixedDisplayStart(previous,value,day){
 const observedTs=observedFixedStart(previous,day);
 return {at:value,manual:true,d:day,...(observedTs!=null?{observedTs}:{})};
}
