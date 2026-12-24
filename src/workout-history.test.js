import {describe,it,expect} from "vitest";
import {workoutHistory,historySummary} from "./workout-history.js";
const record=(d,w,r=6)=>({d,sets:[{w,r,ok:true}]});
describe("dated workout comparison",()=>{
  it("uses same-day last week over a recent session and preserves set indices",()=>{
    const log={"mSw4-mon-squat":{d:"2026-12-07",sets:[{w:85,r:6,ok:true},{w:95,r:6,ok:false},{w:87.5,r:5,ok:true}]},"mSw5-tue-squat":record("2026-12-15",90),"mSw5-wed-squat":record("2026-12-16",120),"mSw4-mon-rdl":record("2026-12-07",200)};
    const h=workoutHistory(log,"squat","2026-12-14","kg");
    expect(h.comparison.d).toBe("2026-12-07");expect(h.comparison.sets[1]).toBeNull();expect(h.comparison.sets[2].w).toBe(87.5);expect(historySummary(h.comparison,"kg","").value).toBe("85–87.5 kg");
  });
  it("names an earlier session correctly and ignores today's and incomplete records",()=>{
    const log={"mSw2-mon-bench":record("2026-11-30",90),"mSw5-mon-bench":record("2026-12-14",100),"mSw4-mon-bench":{d:"2026-12-07",sets:[{w:95,r:6,ok:false}]}};
    const h=workoutHistory(log,"bench","2026-12-14","kg");expect(h.period).toBe("Last session");expect(h.comparison.d).toBe("2026-11-30");
    expect(workoutHistory(log,"rdl","2026-12-14","kg").comparison).toBeNull();
  });
  it("uses dated records supplied by the programme for old backups and doesn't invent weight for bodyweight",()=>{
    const h=workoutHistory({"mSw4-mon-pullup":{sets:[{r:"8",ok:true}]}},"pullup","2026-12-14","bw",()=>"2026-12-07");
    expect(h.period).toBe("Last week");expect(h.comparison.sets[0]).toEqual({w:null,r:8});
  });
});
