import {describe,it,expect} from 'vitest';
import {diagnosticComparison,manualTrial,knownDistance,locationTrialActive} from './native-distance-trial.js';
describe('distance remains diagnostic only',()=>{
 const good={qualified:true,straightLineM:120,pathM:123,elapsedSeconds:20,coverage:.95,accepted:20,rejected:1,gaps:0,endpointRadiusSumM:6};
 it('compares a long continuous trial only to a measured reference',()=>{
  expect(diagnosticComparison(good,'125')).toEqual({straightLineM:120,pathM:123,referenceM:125,differenceM:-5});
 });
 it('withholds short throws, short sprints, poor coverage, rejected and interrupted trials',()=>{
  for(const patch of [{straightLineM:20},{straightLineM:5},{coverage:.3},{gaps:1},{qualified:false},{accepted:2},{elapsedSeconds:Infinity},{endpointRadiusSumM:40},{pathM:500}])
   expect(diagnosticComparison({...good,...patch},'20')).toBeNull();
 });
 it('manual marked and taped distance stays explicitly manual',()=>{
  expect(manualTrial('5.5')).toEqual({source:'manually confirmed marked distance',metres:5.5,elapsedSeconds:null});
  expect(manualTrial('20',4500).elapsedSeconds).toBe(4.5);
  for(const bad of ['0','-5','unknown','Infinity','3e2','10001',''])expect(knownDistance(bad)).toBeNull();
  expect(manualTrial('20',-1)).toBeNull();
 });
 it('recognises unfinished location stages only',()=>{
  expect(['arming','ready','recording'].every(locationTrialActive)).toBe(true);
  expect(['idle','finished','interrupted'].some(locationTrialActive)).toBe(false);
 });
});
