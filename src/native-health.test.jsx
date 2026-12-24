import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,cleanup,fireEvent,waitFor} from "@testing-library/react";
import {NativeHealthPanel} from "./native-health.jsx";
afterEach(cleanup);
describe("read-only native Health panel",()=>{
 it("never reads automatically and only asks for permission after connect",async()=>{
  const health={requestRead:vi.fn(async()=>({available:true,requestCompleted:true})),latest:vi.fn(async()=>({available:true,readings:{restingHeartRate:{value:58,measuredAt:1700000000000},bodyMass:{value:80.5,measuredAt:1700000000000}}}))};
  render(<NativeHealthPanel health={health}/>);
  expect(health.requestRead).not.toHaveBeenCalled();expect(health.latest).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"CONNECT APPLE HEALTH"}));
  await screen.findByText(/Resting heart rate: 58 bpm/);expect(screen.getByText(/Body weight: 80.5 kg/)).toBeTruthy();expect(screen.getByText(/Heart rate variability.*No accessible reading/)).toBeTruthy();
  expect(health.requestRead).toHaveBeenCalledTimes(1);expect(health.latest).toHaveBeenCalledTimes(1);
 });
 it("does not claim a missing reading means permission denied",async()=>{
  const health={requestRead:vi.fn(),latest:vi.fn(async()=>({available:true,readings:{}}))};
  render(<NativeHealthPanel health={health}/>);
  fireEvent.click(screen.getByRole("button",{name:"REFRESH READINGS"}));
  await waitFor(()=>expect(screen.getByRole("status").textContent).toMatch(/No accessible readings/));
  expect(health.requestRead).not.toHaveBeenCalled();
 });
});
