import {describe,it,expect} from "vitest";
import {makeEndAlertQueue} from "./native-timekeeper.js";
describe("native end alert ordering",()=>{
  it("serialises timer extension, pause and restart so the final deadline wins",async()=>{
    let release,waiting=new Promise(r=>release=r),calls=[];
    const bridge={async scheduleEnd(v){calls.push(v);if(v.endAt===100)await waiting;},async cancelEnd(){calls.push("cancel");}};
    const q=makeEndAlertQueue(bridge),a=q(100,true),b=q(115,true),c=q(null),d=q(200,false);
    await Promise.resolve();expect(calls).toEqual([{endAt:100,rest:true}]);release();
    await Promise.all([a,b,c,d]);expect(calls).toEqual([{endAt:100,rest:true},{endAt:115,rest:true},"cancel",{endAt:200,rest:false}]);
  });
  it("recovers from a rejected schedule instead of stranding an old alert",async()=>{
    let cancels=0;
    const q=makeEndAlertQueue({scheduleEnd:async()=>{throw Error("not available")},cancelEnd:async()=>{cancels++}});
    await expect(q(123)).rejects.toThrow("not available");
    await q(null);expect(cancels).toBe(1);
  });
});
