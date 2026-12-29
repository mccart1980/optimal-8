import {describe,it,expect,vi} from 'vitest';
import {selectNativeSensorSource,readSensorPreference,SENSOR_SOURCE_PREFERENCE_KEY,emptySensorPreferenceJSON} from './native-sensor-source-preference.js';
import {createNativeStorage} from './native-storage.js';
function make(initial){const disk=initial?{[SENSOR_SOURCE_PREFERENCE_KEY]:initial}:{};const write=vi.fn(async({values})=>Object.assign(disk,values));return {disk,write,storage:createNativeStorage({write},disk)};}
const run=(storage,kind,source,prepare=async()=>{},profilePending=()=>false)=>selectNativeSensorSource({storage,kind,source,prepare,profilePending});
describe('explicit native sensor selection',()=>{
 it('defaults to none, not device substitution',()=>expect(readSensorPreference(null)).toEqual({workout:'none',morning:'none'}));
 it('keeps independent morning and workout preferences',async()=>{const f=make();await run(f.storage,'morning','chest-strap');await run(f.storage,'workout','apple-watch');expect(readSensorPreference(f.disk[SENSOR_SOURCE_PREFERENCE_KEY])).toEqual({workout:'apple-watch',morning:'chest-strap'});});
 it('retains old choice when pending capture refuses a switch',async()=>{const f=make(JSON.stringify({workout:'chest-strap',morning:'none'}));await expect(run(f.storage,'workout','apple-watch',async()=>{throw Error('Save capture first');})).rejects.toThrow('Save capture first');expect(f.write).not.toHaveBeenCalled();});
 it('cannot apply stale choice across profile replacement',async()=>{const f=make(emptySensorPreferenceJSON('old'));let release;const hold=new Promise(r=>release=r);let waiting=false;const intent=run(f.storage,'workout','apple-watch',()=>{waiting=true;return hold;});while(!waiting)await Promise.resolve();await f.storage.set(SENSOR_SOURCE_PREFERENCE_KEY,emptySensorPreferenceJSON('new'));release();await expect(intent).rejects.toThrow('changed');expect(f.disk[SENSOR_SOURCE_PREFERENCE_KEY]).toContain('new');});
 it('blocks while replacement in progress',async()=>{const f=make();await expect(run(f.storage,'workout','apple-watch',async()=>{},()=>true)).rejects.toThrow('Wait');});
});
