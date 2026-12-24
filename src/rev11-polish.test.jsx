import React from "react";
import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {SetButtons} from "./now.jsx";
import {twoPointComparison} from "./performance-centre.jsx";
import {workoutSummary} from "./summary.js";
import storage from "./storage.js";
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe("Revision 11 compact training rows",()=>{
 it("tapping the numbers edits, rather than logging; the separate circle logs once",()=>{
  const tap=vi.fn(),edit=vi.fn(()=> <div>Set editor</div>);
  render(<SetButtons n={3} sets={[{}, {}, {}]} label={()=>"125 kg × 3"} prev={()=>"105 kg × 5"} onTap={tap} branded editRow={edit} next={0} nextPending={0}/>);
  fireEvent.click(screen.getByTestId("quick-adjust"));expect(edit).toHaveBeenCalledWith(0);expect(tap).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Log set 1, 125 kg × 3",exact:true}));expect(tap).toHaveBeenCalledTimes(1);expect(tap).toHaveBeenCalledWith(0);
  expect(screen.queryByText("Set editor")).toBeNull();
 });
 it("a logged row still requires the named correction action",()=>{
  const tap=vi.fn(),edit=vi.fn(()=> <div>Correction editor</div>);
  render(<SetButtons n={2} sets={[{ok:true},{}]} label={()=>"125 kg × 3"} onTap={tap} branded editRow={edit} next={1} nextPending={1}/>);
  fireEvent.click(screen.getByRole("button",{name:"Correct logged set 1"}));expect(edit).toHaveBeenCalledWith(0);expect(tap).not.toHaveBeenCalled();
 });
});
describe("Revision 11 number credibility",()=>{
 it("shows two recorded values and exact change rather than a trend",()=>{expect(twoPointComparison([130,140])).toBe("130 → 140 kg (+7.7%)");expect(twoPointComparison([140,130])).toBe("140 → 130 kg (−7.1%)");expect(twoPointComparison([100,110,120])).toBeNull();});
 it("compares workload only for matching weighted lifts on the same weekday",()=>{
  const s=(w,r)=>({sets:[{w,r,ok:true}]});
  const log={"mSw6-mon-squat":{d:"2026-12-07",...s(105,5)},"mSw7-mon-squat":{d:"2026-12-14",...s(125,5)}};
  const plan=[{id:"squat",planned:1,done:1}];
  const args={log,day:"2026-12-14",modeOf:()=>"kg",bw:80,plan,priorEvidence:{plan,allExercises:true}};
  expect(workoutSummary(args).loadComparison).toEqual({d:"2026-12-07",previous:525,delta:100});
  expect(workoutSummary({...args,log:{...log,"mSw7-mon-rdl":{d:"2026-12-14",...s(80,5)}}}).loadComparison).toBeNull();
 });
});
describe("Revision 11 storage failure honesty",()=>{
 it("persists a set immediately and reads it without a network request",async()=>{
  await storage.set("o8s-rev11-persistence",JSON.stringify({sets:[{ok:true,w:125,r:3}]}));
  expect(JSON.parse(localStorage.getItem("o8s-rev11-persistence")).sets[0].ok).toBe(true);
  expect(await storage.get("o8s-rev11-persistence")).not.toBeNull();
  await storage.delete("o8s-rev11-persistence");
 });
 it("does not silently report success when local writes fail; retains the value only for in-session recovery",async()=>{
  const key="o8s-rev11-volatile";const spy=vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw Error("blocked")});
  await expect(storage.set(key,"unsaved-set")).rejects.toThrow("blocked");
  expect(localStorage.getItem(key)).toBeNull();
  expect((await storage.get(key)).value).toBe("unsaved-set");
  spy.mockRestore();await storage.set(key,"saved-set");expect(localStorage.getItem(key)).toBe("saved-set");await storage.delete(key);
 });
});
