import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const platform=vi.hoisted(()=>({isNativePlatform:vi.fn(()=>true),getPlatform:vi.fn(()=>'ios')}));
const strap=vi.hoisted(()=>({prepare:vi.fn(async()=>{}),clear:vi.fn(async()=>{}),stop:vi.fn(async()=>{})}));
const watch=vi.hoisted(()=>({prepare:vi.fn(async()=>{}),clear:vi.fn(async()=>{}),stop:vi.fn(async()=>{})}));
vi.mock('@capacitor/core',()=>({Capacitor:platform,registerPlugin:()=>({})}));
vi.mock('./performance-lab/strap-heart-rate-panel.jsx',()=>({StrapHeartRatePanel:()=>null,SensorDiaryHistory:()=>null,prepareStrapProfileReplacement:strap.prepare,clearStrapCapture:strap.clear,stopStrapWorkoutForRecord:strap.stop}));
vi.mock('./native-watch-ui.jsx',()=>({WatchHeartRatePanel:()=>null,WatchWristMotionPanel:()=>null,prepareWatchProfileReplacement:watch.prepare,clearWatchCapture:watch.clear,stopWatchWorkoutForRecord:watch.stop}));
import {nativeSensorsAvailable,replaceNativeProfileSensorRecords,stopNativeSensorsForWorkout} from './native-sensor-runtime.jsx';
import {SENSOR_DIARY_KEY} from './performance-lab/sensor-diary.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
describe('native sensor host runtime',()=>{
 beforeEach(()=>{vi.stubEnv('MODE','native');platform.isNativePlatform.mockReturnValue(true);platform.getPlatform.mockReturnValue('ios');for(const x of [strap,watch]){x.prepare.mockReset().mockResolvedValue(undefined);x.clear.mockReset().mockResolvedValue(undefined);x.stop.mockReset().mockResolvedValue(undefined);}});
 afterEach(()=>vi.unstubAllEnvs());
 it('does not probe native devices on web',async()=>{platform.isNativePlatform.mockReturnValue(false);expect(nativeSensorsAvailable()).toBe(false);const commit=vi.fn(async()=>{});await replaceNativeProfileSensorRecords({log:'legacy'},commit);expect(commit).toHaveBeenCalledWith({log:'legacy'});expect(strap.prepare).not.toHaveBeenCalled();expect(watch.prepare).not.toHaveBeenCalled();});
 it('rotates source and diary identity in one native restore and clears only afterwards',async()=>{const commit=vi.fn(async values=>{expect(strap.clear).not.toHaveBeenCalled();expect(watch.clear).not.toHaveBeenCalled();expect(JSON.parse(values[SENSOR_DIARY_KEY]).generation).toBe(JSON.parse(values[SENSOR_SOURCE_PREFERENCE_KEY]).generation);expect(values.log).toBe('legacy');});expect(await replaceNativeProfileSensorRecords({log:'legacy'},commit)).toEqual({committed:true,cleanupFailed:false});expect(strap.clear).toHaveBeenCalled();expect(watch.clear).toHaveBeenCalled();});
 it('native replacement refuses pending capture without committing or clearing',async()=>{watch.prepare.mockRejectedValueOnce(Error('Finish and save your capture'));const commit=vi.fn();await expect(replaceNativeProfileSensorRecords({log:'legacy'},commit)).rejects.toThrow('Finish and save');expect(commit).not.toHaveBeenCalled();expect(strap.clear).not.toHaveBeenCalled();});
 it('stops only actual linked workout ID using both independent adapters',async()=>{await stopNativeSensorsForWorkout('workout-fixture');expect(strap.stop).toHaveBeenCalledWith('workout-fixture');expect(watch.stop).toHaveBeenCalledWith('workout-fixture');});
});
