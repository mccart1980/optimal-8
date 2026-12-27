import {it,expect} from 'vitest';
import {createExternalGuidance,externalGuidanceForDay,NUTRITION_GUIDANCE_KEY,validateExternalGuidance} from './nutrition-guidance.js';
import {createNativeStorage} from './native-storage.js';
import {createNativeBackupDevice} from './native-backup-device.js';
const day={kcal:2400,p:170,c:250,f:80},raw={age:35,today:'2027-01-04',reviewedOn:'2027-01-02',confirmed:true,standardContext:true,days:{gym:day}};
it('keeps exact self-reported external reference values with no bodyweight formula, no budget effect or automatic fallback',()=>{
 const p=createExternalGuidance(raw);
 expect(externalGuidanceForDay(p,{age:35,today:raw.today,type:'gym'})).toEqual({...day,reviewedOn:raw.reviewedOn,source:'athlete-reported-dietitian',referenceOnly:true});
 for(const type of ['hard','rest',null])expect(externalGuidanceForDay(p,{age:35,today:raw.today,type})).toBeNull();
 for(const over of [{age:17},{age:undefined},{blocked:true},{activeBudget:true},{today:'2027-02-01'},{today:'2027-01-01'}])expect(externalGuidanceForDay(p,{age:35,today:raw.today,type:'gym',...over})).toBeNull();
 expect(externalGuidanceForDay({...p,source:'verified-dietitian'},{age:35,today:raw.today,type:'gym'})).toBeNull();
});
it('requires explicit current suitable adult guidance, rejects inconsistent or pathological values and unknown fields',()=>{
 for(const over of [{age:17},{blocked:true},{confirmed:false},{standardContext:false},{reviewedOn:'2027-01-05'},{reviewedOn:'2026-12-01'},{reviewedOn:'2027-02-30'},{days:{gym:{...day,kcal:303}}},{days:{gym:{...day,kcal:2401,p:1}}},{days:{gym:{...day,p:-1}}},{days:{gym:{...day,physician:'private'}}},{days:{unknown:day}},{days:{}}])expect(()=>createExternalGuidance({...raw,...over})).toThrow();
 expect(validateExternalGuidance({...createExternalGuidance(raw),name:'private'})).toBeNull();
});
it('private guide stays out of backup, is cleared by atomic restore, and does not trigger account training sync',async()=>{
 const guide=JSON.stringify(createExternalGuidance(raw));let disk={'o8s-settings':'{}','o8s-done':'{}','o8s-log':'{}',[NUTRITION_GUIDANCE_KEY]:guide},fail=false;
 const storage=createNativeStorage({async write({values={},remove=[]}){if(fail)throw Error('failed write');disk={...disk,...values};for(const k of remove)delete disk[k];}},disk),device=createNativeBackupDevice(storage);
 const snap=await device.snapshot();
 expect(JSON.stringify(snap)).not.toContain('athlete-reported-dietitian');expect(device.isTrainingChange([NUTRITION_GUIDANCE_KEY])).toBe(false);
 fail=true;await expect(device.restoreAtomically(snap,{revision:1},snap)).rejects.toThrow('failed write');expect((await storage.get(NUTRITION_GUIDANCE_KEY)).value).toBe(guide);
 fail=false;await device.restoreAtomically(snap,{revision:1},snap);expect(await storage.get(NUTRITION_GUIDANCE_KEY)).toBeNull();
});
