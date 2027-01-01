// Display/receipt provenance, never a workout prescription or readiness input.
const localDay=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const epoch=ms=>Number.isSafeInteger(ms)&&ms>0&&ms<=8_640_000_000_000_000;
export const validAdaptiveClockPair=(a,b)=>epoch(a)&&epoch(b)&&b>a&&b-a<=14_400_000;
export function adaptiveClockStart(record){
 const c=record?.sensorClock;
 if(!c||typeof c!=='object'||Array.isArray(c)||c.version!==1||Object.keys(c).some(k=>!['version','startMs','endMs'].includes(k))||!epoch(c.startMs)||localDay(c.startMs)!==record.date)return null;
 if(Object.hasOwn(c,'endMs')&&(record.status==='started'||!validAdaptiveClockPair(c.startMs,c.endMs)))return null;
 return c.startMs;
}
export function adaptiveClockBounds(record){
 const a=adaptiveClockStart(record),b=record?.sensorClock?.endMs;
 return ['completed','stopped'].includes(record?.status)&&validAdaptiveClockPair(a,b)?{startMs:a,endMs:b}:null;
}
const withClock=(ledger,id,record,sensorClock)=>({...ledger,sessions:{...ledger.sessions,[id]:{...record,sensorClock}}});
export function stampAdaptiveClockStart(ledger,id,ms){
 const r=ledger?.sessions?.[id];
 if(!r||r.status!=='started'||Object.hasOwn(r,'sensorClock')||!epoch(ms)||localDay(ms)!==r.date)return ledger;
 return withClock(ledger,id,r,{version:1,startMs:ms});
}
export function stampAdaptiveClockEnd(ledger,id,ms){
 const r=ledger?.sessions?.[id],a=adaptiveClockStart(r);
 if(!['completed','stopped'].includes(r?.status)||Object.hasOwn(r.sensorClock||{},'endMs')||!validAdaptiveClockPair(a,ms))return ledger;
 return withClock(ledger,id,r,{version:1,startMs:a,endMs:ms});
}
