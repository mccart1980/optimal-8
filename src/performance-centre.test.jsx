import {describe,it,expect} from "vitest";
import {periodReport} from "./performance-centre.jsx";
describe("performance reports",()=>{
  const log={
    "mSw1-mon-squat":{d:"2026-11-30",n:"Squat",sets:[{w:100,r:5,ok:true}]},
    "mSw2-mon-squat":{d:"2026-12-07",n:"Squat",sets:[{w:105,r:5,ok:true}]},
    "mSw3-mon-squat":{d:"2026-12-14",n:"Squat",sets:[{w:110,r:5,ok:true},{w:110,r:5,ok:false}]},
    "mSw3-tue-squat":{d:"2026-12-15",n:"Squat",sets:[{w:200,r:5,ok:true}]}
  };
  it("uses completed sets only, matches the part of the previous week, and awards a real best",()=>{
    const r=periodReport({log,today:"2026-12-14",period:"week",modeOf:()=>"kg",bw:80});
    expect(r.now.sets).toBe(1);expect(r.now.kg).toBe(550);expect(r.was.kg).toBe(525);
    expect(r.bests.map(b=>b.w)).toEqual([110]);expect(r.previousEnd).toBe("2026-12-07");
  });
  it("uses a rolling 28-day window; an absent baseline is not a personal best",()=>{
    const r=periodReport({log,today:"2026-12-14",period:"month",modeOf:()=>"kg",bw:80});
    expect(r.now.sets).toBe(3);expect(r.was.sets).toBe(0);expect(r.bests.length).toBe(0);
  });
});
