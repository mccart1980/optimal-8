import {it,expect} from 'vitest';
import {estimateInertialRep} from './inertial-velocity-proof.js';
// Analytic vertical sinusoidal acceleration, 1 second, net velocity zero.
// A=pi m/s² produces mean velocity and displacement 0.5, peak 1.
const samples=Array.from({length:101},(_,i)=>({timestampMs:i*10,gravityG:[0,0,-1],userAccelerationG:[0,0,Math.PI*Math.sin(2*Math.PI*i/100)/9.80665]}));
const options={samples,placement:'watch-wrist',calibrated:true,stationaryBoundsVerified:true};
it('estimates a synthetic gravity-referenced rep without video capture or a loading recommendation',()=>{
 const r=estimateInertialRep(options);
 expect(r).toMatchObject({status:'candidate-estimate',compareOnly:true,placement:'watch-wrist',sampleCount:101,durationMs:1000});
 expect(r.meanMps).toBeCloseTo(.5,3);expect(r.peakMps).toBeCloseTo(1,3);expect(r.displacementM).toBeCloseTo(.5,3);
 expect(r).not.toHaveProperty('load');
});
it('withholds a result for missing data, unverified bounds, inverted direction, gravity errors or terminal drift',()=>{
 for(const patch of [{placement:'camera'},{calibrated:false},{stationaryBoundsVerified:false},{samples:samples.filter((_,i)=>i<45||i>48)},{samples:samples.map(s=>({...s,gravityG:[0,0,0]}))},{samples:samples.map(s=>({...s,userAccelerationG:s.userAccelerationG.map(x=>-x)}))},{samples:samples.map((s,i)=>({...s,userAccelerationG:[0,0,s.userAccelerationG[2]+(i>0&&i<100?.08:0)]}))}])expect(estimateInertialRep({...options,...patch}).status).toBe('unavailable');
});
