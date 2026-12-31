/** Offline implementation replay; no real sensor, account, or user data. */
import {readFileSync} from 'node:fs';
import {startStrapCapture,acceptStrapCapturePacket,MORNING_QUICK_PROTOCOL} from '../src/performance-lab/guided-strap-capture.js';
import {newMorningValidation,appendMorningValidation,morningValidationFile} from '../src/performance-lab/hrv-validation-export.js';
const windows=JSON.parse(readFileSync(process.argv[2],'utf8'));
const packet=(seq,ticks)=>({
 deviceId:'reference-replay',connectionId:'replay-only',sequence:seq,
 receiptMonotonicMs:(seq-1)*1000,
 bytes:[ticks.length?22:6,70,...ticks.flatMap(t=>[t&255,t>>8])]
});
const result=windows.map(w=>{
 let s=startStrapCapture(packet(1,[1024]),{protocol:MORNING_QUICK_PROTOCOL,startedAt:0});
 let trace=newMorningValidation(true);
 for(let i=0;i<w.packets.length;i++){
   const prev=s,p=packet(i+2,w.packets[i]);
   s=acceptStrapCapturePacket(s,p);
   trace=appendMorningValidation(trace,prev,s,w.packets[i]);
   if(s.phase==='retake'||s.phase==='captured')break;
 }
 return {id:w.id,phase:s.phase,reason:s.reason??null,file:morningValidationFile(trace,s)};
});
process.stdout.write(JSON.stringify(result));
