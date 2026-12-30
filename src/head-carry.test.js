import {describe,it,expect} from 'vitest';
import {openHeads,carryHeads,HEAD_CARRY_KEY} from './head-carry.js';
import {openHeadHold} from './adaptive-head-hold.jsx';
import {headOpenOn} from './builder.js';
import {createNativeStorage} from './native-storage.js';
import {createNativeBackupDevice} from './native-backup-device.js';
import {YOUTH_KEY,emptyYouth,holdHead,headHold,readYouth} from './youth-pathway/youth-store.js';
/* Made-up records. */
const T='2027-01-10',yes={a:'yes',at:'2027-01-03'},none={rows:[]};
describe('an open head check outlives the records around it',()=>{
 it('finds what’s open, and nothing that’s settled',()=>{expect(openHeads({head:{'2027-01-02':yes,'2026-05-01':{a:'yes',cleared:'2026-06-01'},'2026-06-01':{a:'no'}}},T)).toEqual({'2027-01-02':yes});
  expect(openHeads({season:{booked:true,fight:'2027-01-05',more:[{fight:'2027-03-01'}]}},T)).toEqual({'2027-01-05':{a:'ask'}});expect(openHeads({season:{booked:true,fight:'2027-01-05'},head:{'2027-01-05':{a:'no'}}},T)).toEqual({});expect(openHeads(null,T,{fight:'2027-01-06',state:'ask'})).toEqual({'2027-01-06':{a:'ask'}});});
 it('an older backup can’t settle it, and still holds it after',()=>{const head=carryHeads({'2027-01-02':yes},{'2027-01-02':{a:'no'},'2026-01-01':{a:'no'}});expect(head).toEqual({'2027-01-02':yes,'2026-01-01':{a:'no'}});expect(openHeadHold(none,head,T)).toEqual({fight:'2027-01-02',state:'yes'});expect(openHeadHold(none,{'2027-01-05':{a:'ask'}},T)).toEqual({fight:'2027-01-05',state:'ask'});expect(carryHeads({},undefined)).toBe(undefined);
  expect(headOpenOn({rows:[{mon:'2027-01-04',program:'camp',camp:{fight:'2027-02-20'}},{mon:'2026-12-28',program:'camp',id:'FW',camp:{fight:'2027-01-02'}}]},{'2027-01-02':{a:'ask'}},'2027-01-06')).toEqual({fight:'2027-01-02',state:'ask'});});
 const phone=(disk)=>{const storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);return {storage,device:createNativeBackupDevice(storage)};};
 it('erasing the phone’s records leaves the hold and nothing else; with none open, nothing at all',async()=>{const today=new Date().toISOString().slice(0,10),disk={'o8s-settings':JSON.stringify({head:{'2026-01-02':yes},athleteProfile:{age:30}}),'o8s-log':'{"a":{}}',[YOUTH_KEY]:JSON.stringify(holdHead({...emptyYouth(),practices:{lunge:[{date:'2026-01-01',good:true,adult:false}]}},today))};
  await phone(disk).device.eraseLocal();expect(Object.keys(disk).sort()).toEqual([HEAD_CARRY_KEY,YOUTH_KEY].sort());expect(JSON.parse(disk[HEAD_CARRY_KEY])).toEqual({'2026-01-02':yes});const y=readYouth(disk[YOUTH_KEY]);expect(headHold(y,today)).not.toBe(null);expect(y.practices).toEqual({});
  const clean={'o8s-settings':JSON.stringify({head:{'2026-01-02':{a:'no'}}}),'o8s-log':'{}'};await phone(clean).device.eraseLocal();expect(clean).toEqual({});});
 it('an account backup loaded over it keeps it',async()=>{const today=new Date().toISOString().slice(0,10),disk={'o8s-settings':JSON.stringify({head:{'2026-01-02':yes}}),[YOUTH_KEY]:JSON.stringify(holdHead(emptyYouth(),today))};await phone(disk).device.restoreAtomically({st:{head:{'2026-01-02':{a:'no'}}},done:{},log:{}},{revision:2},null);expect(JSON.parse(disk['o8s-settings']).head['2026-01-02']).toEqual(yes);expect(headHold(readYouth(disk[YOUTH_KEY]),today)).not.toBe(null);});
});
