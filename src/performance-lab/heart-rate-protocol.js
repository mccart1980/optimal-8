// Bluetooth SIG Heart Rate Service v1.0, Heart Rate Measurement characteristic.
// 0x2A37 payload only. No personal data is logged or stored by this module.
export const HEART_RATE_SERVICE='180D';
export const HEART_RATE_MEASUREMENT='2A37';
export const RR_TICKS_PER_SECOND=1024;
const little16=(bytes,i)=>bytes[i]+256*bytes[i+1];
export function decodeHeartRateMeasurement(input){
 if(!(input instanceof Uint8Array)&&(!Array.isArray(input)||input.some(v=>!Number.isInteger(v)||v<0||v>255)))throw Error('Heart-rate packet must contain bytes.');
 const bytes=Uint8Array.from(input);
 if(bytes.length<2)throw Error('Truncated heart-rate packet.');
 // Bits 5 to 7 are reserved. The Heart Rate Profile (4.4) says to ignore them and read the rest as normal.
 const flags=bytes[0],reserved=(flags&0xe0)!==0;
 const wide=!!(flags&1),contactSupported=!!(flags&4),contactDetected=!!(flags&2),hasEnergy=!!(flags&8),hasRR=!!(flags&16);
 // Only bit 2 says a strap can report skin contact. Without it the Heart Rate Service has the strap send bit 1 as 1, so
 // that pair means "does not report contact". It is an ordinary reading, not a broken one.
 let i=1;if(bytes.length<i+(wide?2:1))throw Error('Truncated heart-rate value.');
 const bpm=wide?little16(bytes,i):bytes[i];i+=wide?2:1;
 let energyExpended=null;if(hasEnergy){if(i+2>bytes.length)throw Error('Truncated energy field.');energyExpended=little16(bytes,i);i+=2;}
 const rrTicks=[];
 if(hasRR){if(bytes.length-i<2||(bytes.length-i)%2)throw Error('Missing or truncated RR interval.');for(;i<bytes.length;i+=2){const v=little16(bytes,i);if(v===0)throw Error('Zero RR interval is invalid.');rrTicks.push(v);}}
 else if(i!==bytes.length&&!reserved)throw Error('Unexpected bytes without RR flag.');
 const contact=contactSupported?(contactDetected?'detected':'lost'):'not-reported';
 const usable=bpm>0&&contact!=='lost';
 // Do not turn contact loss, a missing RR feature or sensor zero into a reading.
 return {bpm:usable?bpm:null,contact,energyExpended:usable?energyExpended:null,rrTicks:usable?rrTicks:[],rrAvailable:usable&&hasRR};
}
// Same capture rules as the native accumulator. Keep the wire decoder
// strict and separately classify why a reading could not be observed.
export const STRAP_REJECTION_LABELS=Object.freeze({
 'contact-not-detected':'Contact not detected',
 'invalid-bpm':'Unusable BPM value',
 'malformed-layout-rr':'Malformed packet or RR field',
 'timestamp-sequence':'Stale or out-of-order packet',
 'unknown':'Unknown reason'
});
export const STRAP_REJECTION_LIMIT=60000;
export function classifyStrapMeasurement(input){
 let reading;
 try{reading=decodeHeartRateMeasurement(input);}catch{return {reason:'malformed-layout-rr',reading:null};}
 if(reading.contact==='lost')return {reason:'contact-not-detected',reading:null};
 if(reading.bpm==null||reading.bpm>250)return {reason:'invalid-bpm',reading:null};
 return {reason:null,reading};
}
export function countStrapRejection(counts,reason){
 const key=Object.hasOwn(STRAP_REJECTION_LABELS,reason)?reason:'unknown';
 const n=Number.isSafeInteger(counts?.[key])&&counts[key]>=0?counts[key]:0;
 return {...counts,[key]:Math.min(STRAP_REJECTION_LIMIT,n+1)};
}
export const rrTicksToMilliseconds=ticks=>{
 if(!Array.isArray(ticks)||ticks.some(v=>!Number.isInteger(v)||v<1||v>65535))throw Error('Invalid RR tick sequence.');
 return ticks.map(v=>v*1000/RR_TICKS_PER_SECOND);
};
