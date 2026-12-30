import {describe,it,expect} from 'vitest';
import {decodeHeartRateMeasurement,rrTicksToMilliseconds,classifyStrapMeasurement,countStrapRejection,STRAP_REJECTION_LIMIT} from './heart-rate-protocol.js';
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
 it('rejects truncated, unexpected and zero packets',()=>{
  for(const packet of [[0],[1,60],[8,60,2],[16,60],[16,60,0],[16,60,0,0],[0,60,2],[32,80,1],[0,256]])expect(()=>decodeHeartRateMeasurement(packet)).toThrow();
 });
 it('reads a strap that does not report skin contact, and ignores reserved bits, as the Bluetooth rules say',()=>{
  // Heart Rate Service: with contact support 0 the strap sends contact status 1. Every such packet used to be thrown away.
  expect(decodeHeartRateMeasurement([2,60])).toEqual({bpm:60,contact:'not-reported',energyExpended:null,rrTicks:[],rrAvailable:false});
  expect(classifyStrapMeasurement([18,61,0,4])).toMatchObject({reason:null,reading:{bpm:61,contact:'not-reported',rrTicks:[1024]}});
  // Heart Rate Profile 4.4: ignore reserved bits and carry on as normal
  for(const top of [32,64,128,224]){expect(classifyStrapMeasurement([top,60]).reading.bpm).toBe(60);expect(classifyStrapMeasurement([top+22,60,0,4]).reading).toMatchObject({bpm:60,contact:'detected',rrTicks:[1024]});}
  // and a reserved bit never hides a real loss of contact or a zero
  expect(classifyStrapMeasurement([32+20,73,0,4]).reason).toBe('contact-not-detected');expect(classifyStrapMeasurement([32,0]).reason).toBe('invalid-bpm');
 });
 it('does not surface an HR or RR sample when contact is lost or the sensor reports zero',()=>{
  for(const packet of [[20,73,0,4],[16,0,0,4]])expect(decodeHeartRateMeasurement(packet)).toMatchObject({bpm:null,rrTicks:[],rrAvailable:false});
 });
 it('classifies capture rejections without changing the wire decoder or inventing BPM',()=>{
  for(const [bytes,reason] of [[[20,73,0,4],'contact-not-detected'],[[0,0],'invalid-bpm'],[[1,44,1],'invalid-bpm'],[[16,60,0,0],'malformed-layout-rr'],[[8,60,2],'malformed-layout-rr']]){
   expect(classifyStrapMeasurement(bytes)).toEqual({reason,reading:null});
  }
  for(const bytes of [[0,72],[1,190,0],[22,80,0,4],[31,190,0,10,0,0,4,51,4]])expect(classifyStrapMeasurement(bytes).reading.bpm).toBeGreaterThan(0);
  expect(classifyStrapMeasurement([0,72]).reading.rrAvailable).toBe(false);
 });
 it('keeps fixed rejection buckets bounded and unknown reasons generic',()=>{
  expect(countStrapRejection({'contact-not-detected':STRAP_REJECTION_LIMIT},'contact-not-detected')).toEqual({'contact-not-detected':STRAP_REJECTION_LIMIT});
  expect(countStrapRejection({},'identifier-must-not-leak')).toEqual({unknown:1});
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
