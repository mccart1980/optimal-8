// Reproduce limits of capture coverage checks. Synthetic RR only, no user data.
import assert from 'node:assert/strict';
import {startStrapCapture,acceptStrapCapturePacket,MORNING_QUICK_PROTOCOL} from '../src/performance-lab/guided-strap-capture.js';
const packet=(sequence,receipt,rrs=[1024])=>({deviceId:'synthetic',connectionId:'fixture',sequence,receiptMonotonicMs:receipt,bytes:[rrs.length?22:6,60,...rrs.flatMap(t=>[t&255,t>>8])]});
function scan({omitted=0,batch=false,skipBridge=false}={}){
 let seq=1,state=startStrapCapture(packet(seq,1000),{protocol:MORNING_QUICK_PROTOCOL});
 for(let sec=2;sec<=181;sec++){
  if(sec>=90&&sec<90+omitted)continue; // elapsed sensor time, missing before native assigns local sequence
  if(batch&&sec===90)continue;
  if(skipBridge&&sec===90)seq++;
  const rr=batch&&sec===91?[1024,1024]:[1024];
  state=acceptStrapCapturePacket(state,packet(++seq,sec*1000,rr));
 }
 return {phase:state.phase,intervals:state.intervalCount,elapsedMs:state.recordElapsedMs,observedMs:state.observedMs,rmssdMs:state.rrRmssdMs};
}
const intact=scan();assert.equal(intact.phase,'captured');assert.equal(intact.intervals,120);
const loss=[1,2,3].map(omitted=>({omitted,...scan({omitted})}));
for(const c of loss){assert.equal(c.phase,'captured');assert.equal(c.intervals,120-c.omitted);assert.equal(c.observedMs,120000-1000*c.omitted);}
const major=scan({omitted:4});assert.equal(major.phase,'retake');
const bridgeGap=scan({skipBridge:true});assert.equal(bridgeGap.phase,'retake');
const legitimateBatch=scan({batch:true});assert.equal(legitimateBatch.phase,'captured');assert.equal(legitimateBatch.intervals,120);
console.log(JSON.stringify({intact,upstreamLoss:loss,majorLoss:major,bridgeGap,legitimateBatch,conclusion:'Coverage and bridge counters do not establish complete upstream beat reception. Calculation only.'},null,2));
