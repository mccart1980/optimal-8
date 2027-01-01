import {MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL,measurementMs} from './performance-lab/guided-strap-capture.js';
// A reviewed sensor observation is a labelled, display-only daily record.
// Never compare SDNN with RMSSD, or let unvalidated readings change the plan.
import {normalizeMorningReading} from './performance-lab/sensor-diary.js';
export const MORNING_SENSOR_FIELDS=['rhr','hrv'];
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const localDate=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fresh=(t,day,now)=>finite(t,1,now)&&localDate(t)===day&&day===localDate(now);
const meta=(source,metric,unit,measuredAt)=>({source,metric,unit,measuredAt,quality:'unvalidated-display-only'});
export const hasSensorMorningField=(record,field)=>!!record?.nativeMorning&&Object.hasOwn(record.nativeMorning,field);
// A labelled field must remain outside manual readiness even if its restored
// metadata is damaged. Validating the display is separate from that boundary.
export function morningNumericValue(value,field){
 const n=typeof value==='number'?value:typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value.trim())?Number(value.trim()):NaN;
 return field==='rhr'&&finite(n,1,250)||field==='hrv'&&finite(n,0,2500)?n:null;
}
export function validMorningSensorField(record,field,day=null){
 if(!MORNING_SENSOR_FIELDS.includes(field)||!hasSensorMorningField(record,field))return null;
 const tag=record.nativeMorning[field],value=morningNumericValue(record[field],field);
 if(value===null||!tag||typeof tag!=='object'||Array.isArray(tag)||!['apple-health','chest-strap'].includes(tag.source)||
    tag.quality!=='unvalidated-display-only'||!finite(tag.measuredAt,1,8_640_000_000_000_000)||day!==null&&localDate(tag.measuredAt)!==day)return null;
 if(field==='rhr'?(tag.metric!=='resting-heart-rate'||tag.unit!=='bpm'):(tag.unit!=='ms'||tag.metric!==(tag.source==='apple-health'?'SDNN':'uncorrected-RR-RMSSD')))return null;
 if(tag.source==='chest-strap'&&tag.protocol!=null&&![MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL].includes(tag.protocol))return null;
 return {tag,value};
}
export const manualMorningPresent=record=>MORNING_SENSOR_FIELDS.some(field=>!hasSensorMorningField(record,field)&&String(record?.[field]??'').trim()!=='');
export function healthMorningPair(readings,day,now=Date.now()){
 const r=readings?.restingHeartRate,h=readings?.hrv;
 if(!finite(r?.value,1,250)||!finite(h?.value,0,2500)||!fresh(r?.measuredAt,day,now)||!fresh(h?.measuredAt,day,now))throw Error('Both resting heart rate and HRV must be accessible and dated today. Check Apple Health or enter your own measurements; no older value was imported.');
 return {rhr:r.value,hrv:h.value,metadata:{rhr:meta('apple-health','resting-heart-rate','bpm',r.measuredAt),hrv:meta('apple-health','SDNN','ms',h.measuredAt)}};
}
export function strapMorningPair(raw,day,now=Date.now()){
 const r=normalizeMorningReading(raw),at=raw.measuredAt;
 if(!fresh(at,day,now)||!fresh(r.startedAt,day,now)||now-at>15*60*1000||at-r.startedAt<measurementMs(r.protocol)+50000||at-r.startedAt>measurementMs(r.protocol)+80000)throw Error('This chest-strap capture is not current for this morning. Retake the full measurement.');
 return {rhr:r.restingBpm,hrv:r.rrRmssdMs,metadata:{rhr:{...meta('chest-strap','resting-heart-rate','bpm',at),protocol:r.protocol},hrv:{...meta('chest-strap','uncorrected-RR-RMSSD','ms',at),protocol:r.protocol}}};
}
export function applyMorningPair(record,pair,day,now=Date.now()){
 if(manualMorningPresent(record))throw Error('Clear the existing manual heart-rate and HRV entries before replacing them with a reviewed sensor measurement.');
 const m=pair?.metadata,r=m?.rhr,h=m?.hrv;
 const valid=r&&h&&r.source===h.source&&['apple-health','chest-strap'].includes(r.source)&&r.metric==='resting-heart-rate'&&r.unit==='bpm'&&h.unit==='ms'&&h.metric===(r.source==='apple-health'?'SDNN':'uncorrected-RR-RMSSD')&&r.quality==='unvalidated-display-only'&&h.quality===r.quality&&fresh(r.measuredAt,day,now)&&fresh(h.measuredAt,day,now)&&finite(pair.rhr,1,250)&&finite(pair.hrv,0,2500);
 if(!valid||(r.source==='chest-strap'&&(r.measuredAt!==h.measuredAt||now-r.measuredAt>15*60*1000||r.protocol!==h.protocol||![MORNING_QUICK_PROTOCOL,MORNING_REFERENCE_PROTOCOL].includes(r.protocol))))throw Error('The measurement is no longer valid for this morning. Measure again.');
 // Construct only summary values, no device id, trace or raw RR in the record.
 const v=n=>String(Math.round(n*10)/10);
 return {...record,rhr:v(pair.rhr),hrv:v(pair.hrv),nativeMorning:{rhr:{...meta(r.source,r.metric,r.unit,r.measuredAt),...(r.source==='chest-strap'?{protocol:r.protocol}:{}),confirmedAt:now},hrv:{...meta(h.source,h.metric,h.unit,h.measuredAt),...(h.source==='chest-strap'?{protocol:h.protocol}:{}),confirmedAt:now}}};
}
export function manualMorningField(record,field,value){
 // Formatting or editing a diagnostic can never turn it into a manual
 // readiness input. The explicit clear-and-enter-manually action is separate.
 if(MORNING_SENSOR_FIELDS.includes(field)&&hasSensorMorningField(record,field))return record;
 return {...record,[field]:value};
}
export function clearMorningSensorFields(record){
 const next={...record};
 for(const field of MORNING_SENSOR_FIELDS)if(hasSensorMorningField(record,field))next[field]='';
 delete next.nativeMorning;
 return next;
}
// One line for each source and method. RMSSD from a strap and SDNN from Apple Health are different sums and never share one.
export function morningSensorSeries(morning){
 const out=new Map();
 for(const day of Object.keys(morning||{}).sort())for(const field of MORNING_SENSOR_FIELDS){
  const valid=validMorningSensorField(morning[day],field,day);
  if(!valid)continue;
  const {tag:m,value:v}=valid;
  const key=[m.source,m.metric,...(m.protocol===MORNING_QUICK_PROTOCOL?[m.protocol]:[])].join('|');
  if(!out.has(key))out.set(key,{key,field,source:m.source,metric:m.metric,unit:m.unit,protocol:m.protocol,rows:[]});
  out.get(key).rows.push({day,value:v,measuredAt:m.measuredAt});
 }
 return [...out.values()];
}
export const morningSourceLabel=m=>m?.source==='apple-health'?'Apple Health':m?.source==='chest-strap'?'Chest strap':'Sensor';
export const morningMetricLabel=m=>m?.metric==='uncorrected-RR-RMSSD'?'Uncorrected RR RMSSD':m?.metric||'Unknown method';
