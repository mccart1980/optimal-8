// Independent numerical proof, no video and no claim of bar velocity.
// Core Motion gives gravity + user acceleration, in g, in device coordinates.
// A reference-verified rep segment is required; no automatic segmentation here.
const finite3=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const magnitude=x=>Math.hypot(...x);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unavailable=reason=>({status:'unavailable',compareOnly:true,reason});
const G=9.80665;
// Integrate vertical acceleration for a single segment whose start/end
// velocities are independently known to be zero. Reject drift rather than
// fabricating a rep with a forced, unverified displacement. Limits are
// synthetic engineering gates, not empirically validated device tolerances.
export function estimateInertialRep({samples,placement,calibrated=false,stationaryBoundsVerified=false}={}){
 if(!['watch-wrist','secured-motion-device'].includes(placement)||!calibrated||!stationaryBoundsVerified)return unavailable('unverified-placement-or-boundaries');
 if(!Array.isArray(samples)||samples.length<20||samples.some(s=>!Number.isFinite(s?.timestampMs)||!finite3(s.userAccelerationG)||!finite3(s.gravityG)))return unavailable('invalid-sample');
 const first=samples[0],last=samples.at(-1),durationMs=last.timestampMs-first.timestampMs;
 if(durationMs<150||durationMs>5000)return unavailable('invalid-segment-duration');
 const deltas=samples.slice(1).map((s,i)=>s.timestampMs-samples[i].timestampMs);
 if(deltas.some(d=>d<=0||d>25))return unavailable('missing-or-duplicate-samples');
 if(samples.some(s=>magnitude(s.gravityG)<.85||magnitude(s.gravityG)>1.15))return unavailable('gravity-reference-invalid');
 const a=samples.map(s=>-G*dot(s.userAccelerationG,s.gravityG)/magnitude(s.gravityG));
 if(Math.abs(a[0])>.2||Math.abs(a.at(-1))>.2)return unavailable('boundaries-not-stationary');
 let v=0,displacement=0,peak=0;
 for(let i=1;i<a.length;i++){
  const dt=deltas[i-1]/1000,next=v+(a[i-1]+a[i])*.5*dt;
  if(!Number.isFinite(next)||next<-.05)return unavailable('direction-or-motion-inconsistent');
  displacement+=(v+next)*.5*dt;peak=Math.max(peak,next);v=next;
 }
 if(Math.abs(v)>.08||displacement<=0)return unavailable('integration-drift-or-no-positive-motion');
 const meanMps=displacement/(durationMs/1000);
 if(!Number.isFinite(meanMps)||meanMps<=0||meanMps>=2.5)return unavailable('estimate-outside-proof-range');
 return {status:'candidate-estimate',compareOnly:true,placement,durationMs,sampleCount:samples.length,meanMps,peakMps:peak,displacementM:displacement,terminalVelocityMps:v};
}
