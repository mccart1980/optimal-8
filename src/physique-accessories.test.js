import {describe,it,expect} from "vitest";
import {sppCards,sppRx} from "./spp.js";
import {scheduleAccessoryChoices,accessoryChoicesAt,nextAccessoryMonday,applyPhysiqueAccessories} from "./physique-accessories.js";
describe("prospective physique accessory variations",()=>{
 it("schedules only next Monday and never retroactively changes a workout",()=>{
  expect(nextAccessoryMonday("2026-12-24")).toBe("2026-12-28");
  expect(nextAccessoryMonday("2026-12-28")).toBe("2027-01-04");
  const first=scheduleAccessoryChoices([],["trapUpper","invalid"],"2026-12-24");
  expect(accessoryChoicesAt(first,"2026-12-21")).toEqual([]);
  expect(accessoryChoicesAt(first,"2026-12-28")).toEqual(["trapUpper"]);
  const reset=scheduleAccessoryChoices(first,[],"2026-12-30");
  expect(accessoryChoicesAt(reset,"2026-12-28")).toEqual(["trapUpper"]);
  expect(accessoryChoicesAt(reset,"2027-01-04")).toEqual([]);
 });
 it("substitutes only two canonical accessory slots, preserves prescriptions and partners, new exercise IDs",()=>{
  const rx={...sppRx(1),spp:1,mon:"2026-12-28",sw:true,lean:true,fit:true,au:true};
  const b=sppCards("sun",rx),history=scheduleAccessoryChoices([],["trapUpper","curlLong"],"2026-12-24");
  const before=b.map(x=>x.L),after=applyPhysiqueAccessories(b,{day:"sun",rx,history});
  expect(after.map(x=>x.L)).toEqual(before);
  for(const [slot,id,name] of [["DK","s_goal_dumbbell_shrug","Dumbbell shrug"],["EP","s_goal_incline_curl","Incline dumbbell curl"]]){
   const old=b.find(x=>x.L===slot),alt=after.find(x=>x.L===slot);
   expect(old).toBeTruthy();expect(alt).toBeTruthy();expect(alt).not.toBe(old);expect(alt.m).toBe(old.m);expect(alt.pair).toBe(old.pair);
   const a=alt.items(rx),o=old.items(rx);
   expect(a[0].name??a[0].n).toBe(name);expect(a[0].id).toBe(id);expect(a[0].sets).toBe(o[0].sets);expect(a[0].s).toBe(o[0].s);expect(a[0].rt).toBe(o[0].rt);expect(a[1]).toEqual(o[1]);
  }
  expect(applyPhysiqueAccessories(b,{day:"wed",rx,history})).toBe(b);
  expect(applyPhysiqueAccessories(b,{day:"sun",rx:{...rx,comeback:true},history})).toBe(b);
  expect(applyPhysiqueAccessories(b,{day:"sun",rx:{...rx,mon:"2026-12-21"},history})).toBe(b);
  expect(applyPhysiqueAccessories(b,{day:"sun",rx:{...rx,spp:false},history})).toBe(b);
 });
});
