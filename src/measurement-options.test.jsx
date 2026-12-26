import React from "react";
import {describe,it,expect,vi,beforeEach,afterEach} from "vitest";
import {render,screen,cleanup,within,waitFor,fireEvent} from "@testing-library/react";
import App from "./App.jsx";
import {measurementMode,measurementQuestions,measurementTimer,effortValue,isHeartOutput,appleMeasurements,noWearable,toggleEquipment} from "./measurement-options.js";
import {peakHeartRate,CHECK_ILL_Q} from "./metrics.js";
import {openExerciseRow,openWholeDay,visibleTabs,openSettingsSection} from "./revised-test-navigation.jsx";

const plans=[{from:"2026-10-12",made:"2026-10-08",inputs:{booked:true,fight:"2026-11-28",rounds:3,mins:2,rest:60,weighIn:"before",fitness:"low",emphasis:"durability"}}];
const saved=(k="settings")=>JSON.parse(localStorage.getItem("o8s-"+k)||"{}");
async function at(day,mode,extra={}) {
  vi.setSystemTime(new Date(day+"T06:00:00"));
  localStorage.setItem("o8s-settings",JSON.stringify({start:"2026-09-28",v12:true,v16:true,welcome:false,sound:false,plans,season:plans[0].inputs,measurementMode:mode,...extra}));
  render(<App/>);
  await waitFor(()=>expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
function pick(name){
  openWholeDay();
  for(let k=0;k<8;k++){const b=document.querySelector("[data-chapter] [aria-expanded=false]");if(!b)break;fireEvent.click(b)}
  const rows=[...document.querySelectorAll("[data-flow-name]")];
  const row=rows.find(r=>r.getAttribute("data-flow-name")===name);
  expect(row,rows.map(r=>r.getAttribute("data-flow-name")).join(" | ")).toBeDefined();
  openExerciseRow(row);
  return screen.getByTestId("now-card");
}
beforeEach(()=>{vi.useFakeTimers({toFake:["Date"]});localStorage.clear();localStorage.setItem("o8s-migrated","true")});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllEnvs();localStorage.clear()});
describe("equipment-aware measurements in the actual training app",()=>{
  it("uses subjective readiness without inventing heart-rate readings, and illness still holds training",async()=>{
    await at("2026-10-12","none");
    fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
    fireEvent.click(screen.getByTestId("hero-go"));
    const check=screen.getByTestId("gym-inline-check");
    expect(within(check).getByText("Does ordinary movement feel unusually taxing today?")).toBeInTheDocument();
    expect(within(check).queryByText(/resting heart rate up/i)).toBeNull();
    fireEvent.click(within(check).getByTestId("readiness-individual"));
    expect(within(check).getByText(CHECK_ILL_Q)).toBeInTheDocument();
    fireEvent.click(within(check).getAllByRole("button",{name:"YES",exact:true})[4]);
    expect(Object.values(saved("ready"))).toContain("R");
    expect(saved("morning")["2026-10-12"]?.rhr).toBeUndefined();
    expect(saved("morning")["2026-10-12"]?.hrv).toBeUndefined();
  });
  it("offers conversational pacing, stores effort separately from real heart rate, preserves the old reading",async()=>{
    localStorage.setItem("o8s-log",JSON.stringify({"historic":{hr:"165",w:"90"}}));
    await at("2026-10-12","none",{easyPeak:"180"});
    const card=pick("Easy, nose only");
    expect(within(card).getByTestId("easy-zone-no-wearable")).toBeInTheDocument();
    expect(within(card).queryByTestId("easy-zone-range")).toBeNull();
    const field=within(card).getByLabelText("SESSION EFFORT (0–10) · OPTIONAL");
    fireEvent.change(field,{target:{value:"4"}});
    await waitFor(()=>expect(Object.values(saved("log")).some(e=>e.effort==="4")).toBe(true));
    const effort=Object.values(saved("log")).find(e=>e.effort==="4");
    expect(effort.hr).toBeUndefined();
    expect(effort.w).toBeUndefined();
    expect(saved("log").historic).toEqual({hr:"165",w:"90"});
    fireEvent.click(within(card).getByRole("button",{name:"START"}));
    expect(screen.getByTestId("timer-part").textContent).toContain("CONVERSATIONAL");
    expect(screen.getByTestId("timer-part").textContent).not.toMatch(/BPM|65–75/);
  });
  it("switches equipment in Settings, shows the real heart rate panel again, preserves records",async()=>{
    await at("2026-10-12","none",{easyPeak:"180"});
    fireEvent.click(within(visibleTabs()).getByRole("button",{name:"More"}));
    fireEvent.click(screen.getByRole("button",{name:"Settings",exact:true}));
    openSettingsSection("measure");
    const choices=screen.getByTestId("measurement-choices");
    expect(within(choices).getByRole("button",{name:"No wearable"})).toHaveAttribute("aria-pressed","true");
    fireEvent.click(within(choices).getByRole("button",{name:"Heart-rate monitor"}));
    await waitFor(()=>expect(saved().measurementMode).toBe("monitor"));
    const watch=within(choices).getByRole("button",{name:"Apple Watch / Apple Health"});
    fireEvent.click(watch);
    await waitFor(()=>expect(saved().measurementMode).toBe("both"));
    expect(watch).toHaveAttribute("aria-pressed","true");
    expect(within(choices).getByRole("button",{name:"Heart-rate monitor"})).toHaveAttribute("aria-pressed","true");
    expect(within(choices).getByRole("button",{name:"No wearable"})).toHaveAttribute("aria-pressed","false");
    fireEvent.click(watch);
    await waitFor(()=>expect(saved().measurementMode).toBe("monitor"));
    expect(saved().easyPeak).toBe("180");
    fireEvent.click(within(visibleTabs()).getByRole("button",{name:"Today"}));
    const card=pick("Easy, nose only");
    expect(within(card).getByTestId("easy-zone-range")).toHaveTextContent("117–135 BPM");
    expect(within(card).queryByTestId("session-effort")).toBeNull();
  });
  it("helper logic preserves measured heart rate and old settings, rejects invented/different-unit values",()=>{
    const qs=["HR up?","Sore?","Flat?","Poor sleep?",CHECK_ILL_Q];
    expect(measurementQuestions(qs,{},null)).toBe(qs);
    expect(measurementQuestions(qs,{measurementMode:"apple"},{a:"y"})).toBe(qs);
    expect(measurementQuestions(qs,{measurementMode:"monitor"},null).slice(1)).toEqual(qs.slice(1));
    expect(measurementMode({measurementMode:"unknown"})).toBeNull();
    expect(appleMeasurements({measurementMode:"both"})).toBe(true);
    expect(noWearable({measurementMode:"both"})).toBe(false);
    expect(toggleEquipment("apple","monitor")).toBe("both");
    expect(toggleEquipment("both","none")).toBe("none");
    expect(toggleEquipment("both","monitor")).toBe("apple");
    expect(effortValue("12")).toBeNull();expect(effortValue("5.5")).toBe("5.5");
    expect(peakHeartRate({"mCw1-mon-c_bike20hr":{effort:"9"}},null)).toBeNull();
    expect(isHeartOutput({n:"Output at that heart rate",u:"output"})).toBe(false);
    const tm={kind:"z2",title:"20-MIN TEST",opt:{label:"20-MIN TEST",min:20}};
    expect(measurementTimer(tm,{measurementMode:"none"})).toBe(tm);
  });
});
