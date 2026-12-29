import {it,expect} from 'vitest';
import {performanceSourceSelection,acceptChosenHeartRate,acceptChosenMotion} from './sensor-source-choice.js';
const strap={status:'connected',sourceKind:'chest-strap',deviceId:'strap-fixture',connectionId:'1'},watch={status:'connected',sourceKind:'apple-watch',deviceId:'watch-fixture',connectionId:'2'};
it('chooses independent sources, with strap heart rate plus Apple Watch motion simultaneously',()=>{
 const pick=performanceSourceSelection({heartRate:'chest-strap',motion:'apple-watch'});
 expect(acceptChosenHeartRate(pick,strap,{...strap,bpm:77})).toMatchObject({bpm:77,sourceKind:'chest-strap'});
 expect(acceptChosenMotion(pick,watch,{...watch,timestampMs:1000,acceleration:[0,0,.1]})).toMatchObject({sourceKind:'apple-watch',compareOnly:true});
 expect(acceptChosenHeartRate(pick,watch,{...watch,bpm:78})).toBeNull();
});
it('uses the explicitly selected Watch/strap, does not blend or switch when selected source is disconnected',()=>{
 const pick=performanceSourceSelection({heartRate:'apple-watch',motion:'none'});
 expect(acceptChosenHeartRate(pick,watch,{...watch,bpm:68})).toMatchObject({bpm:68,sourceKind:'apple-watch'});
 expect(acceptChosenHeartRate(pick,{...watch,status:'disconnected'},{...watch,bpm:68})).toBeNull();
 expect(acceptChosenHeartRate(pick,strap,{...strap,bpm:71})).toBeNull();
 expect(acceptChosenHeartRate(pick,watch,{...watch,connectionId:'old',bpm:68})).toBeNull();
 expect(acceptChosenMotion(pick,watch,{...watch,timestampMs:1000,acceleration:[0,0,0]})).toBeNull();
 expect(()=>performanceSourceSelection({heartRate:'chest-strap',motion:'camera'})).toThrow();
});
