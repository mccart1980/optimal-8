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
 const flags=bytes[0];if(flags&0xe0)throw Error('Unsupported reserved heart-rate flags.');
 const wide=!!(flags&1),contactSupported=!!(flags&4),contactDetected=!!(flags&2),hasEnergy=!!(flags&8),hasRR=!!(flags&16);
 if(!contactSupported&&contactDetected)throw Error('Inconsistent contact flags.');
 let i=1;if(bytes.length<i+(wide?2:1))throw Error('Truncated heart-rate value.');
 const bpm=wide?little16(bytes,i):bytes[i];i+=wide?2:1;
 let energyExpended=null;if(hasEnergy){if(i+2>bytes.length)throw Error('Truncated energy field.');energyExpended=little16(bytes,i);i+=2;}
 const rrTicks=[];
 if(hasRR){if(bytes.length-i<2||(bytes.length-i)%2)throw Error('Missing or truncated RR interval.');for(;i<bytes.length;i+=2){const v=little16(bytes,i);if(v===0)throw Error('Zero RR interval is invalid.');rrTicks.push(v);}}
 else if(i!==bytes.length)throw Error('Unexpected bytes without RR flag.');
 const contact=contactSupported?(contactDetected?'detected':'lost'):'not-reported';
 const usable=bpm>0&&contact!=='lost';
 // Do not turn contact loss, a missing RR feature or sensor zero into a reading.
 return {bpm:usable?bpm:null,contact,energyExpended:usable?energyExpended:null,rrTicks:usable?rrTicks:[],rrAvailable:usable&&hasRR};
}
export const rrTicksToMilliseconds=ticks=>{
 if(!Array.isArray(ticks)||ticks.some(v=>!Number.isInteger(v)||v<1||v>65535))throw Error('Invalid RR tick sequence.');
 return ticks.map(v=>v*1000/RR_TICKS_PER_SECOND);
};
