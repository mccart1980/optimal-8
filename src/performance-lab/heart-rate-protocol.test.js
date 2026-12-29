import {describe,it,expect} from 'vitest';
import {decodeHeartRateMeasurement,rrTicksToMilliseconds} from './heart-rate-protocol.js';
import {calculateValidatedRmssd,comparableHrv,HRV_PROTOCOL} from './hrv-proof.js';
describe('Bluetooth HRS and HRV measurement proof',()=>{
 it('decodes standard 8-bit HR without inventing RR or contact data',()=>{
  expect(decodeHeartRateMeasurement([0,72])).toEqual({bpm:72,contact:'not-reported',energyExpended:null,rrTicks:[],rrAvailable:false});
 });
 it('decodes uint16 HR, contact, energy and multiple oldest-first little-endian RR values',()=>{
  const x=decodeHeartRateMeasurement([31,44,1,10,0,0,4,51,4]);
  expect(x).toEqual({bpm:300,contact:'detected',energyExpended:10,rrTicks:[1024,1075],rrAvailable:true});
  expect(rrTicksToMilliseconds(x.rrTicks)).toEqual([1000,1075*1000/1024]);
 });
 it('rejects truncated, unexpected, zero and reserved-field packets',()=>{
  for(const packet of [[0],[1,60],[8,60,2],[16,60],[16,60,0],[16,60,0,0],[0,60,2],[32,60],[2,60],[0,256]])expect(()=>decodeHeartRateMeasurement(packet)).toThrow();
 });
 it('does not surface an HR or RR sample when contact is lost or the sensor reports zero',()=>{
  for(const packet of [[20,73,0,4],[16,0,0,4]])expect(decodeHeartRateMeasurement(packet)).toMatchObject({bpm:null,rrTicks:[],rrAvailable:false});
 });
 const records=Array.from({length:300},(_,i)=>i%2===0?980:1020);
 const base={intervalsMs:records,validatedNormalBeats:true,protocol:HRV_PROTOCOL,sourceId:'synthetic-strap',elapsedMs:300000,hadGap:false,contactLost:false};
 it('computes an exact 40 ms difference RMS for validated synthetic intervals',()=>{
  expect(calculateValidatedRmssd(base)).toMatchObject({status:'measured',method:'RMSSD',observedMs:300000,ms:40,intervalCount:300,durationClass:'five-minute'});
 });
 it('withholds result if NN validation, continuous quality or complete duration is missing',()=>{
  for(const patch of [{validatedNormalBeats:false},{hadGap:true},{contactLost:true},{elapsedMs:120000},{intervalsMs:records.slice(20)},{intervalsMs:[0,NaN]},{sourceId:''}])expect(calculateValidatedRmssd({...base,...patch}).status).toBe('unavailable');
 });
 it('never compares different HRV method, source or protocol',()=>{
  const a=calculateValidatedRmssd(base);
  expect(comparableHrv(a,{...a,ms:42})).toBe(true);
  for(const patch of [{method:'SDNN'},{sourceKind:'apple-health'},{sourceId:'another'},{durationClass:'one-minute'},{protocol:'other'}])expect(comparableHrv(a,{...a,...patch})).toBe(false);
 });
});
