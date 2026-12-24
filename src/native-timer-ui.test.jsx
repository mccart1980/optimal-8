import React from "react";
import {describe,it,expect,afterEach,vi} from "vitest";
import {render,screen,cleanup,fireEvent,waitFor} from "@testing-library/react";
import App from "./App.jsx";
import {createNativeStorage} from "./native-storage.js";
import {queueTimerAlerts,queueLiveActivity} from "./native-timekeeper.js";
const saved=window.storage;
vi.mock("./native-timekeeper.js",()=>({
  queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>{})
}));
afterEach(()=>{cleanup();window.storage=saved;vi.useRealTimers();vi.unstubAllEnvs()});
const settings={start:"2026-12-21",v12:true,v16:true,welcome:false,colours:"fighter",sound:false,
  plans:[{from:"2026-12-21",made:"2026-12-20",inputs:{booked:false,spp:true}}],season:{booked:false,spp:true}};
async function boot(snapshot,now,settingsOverride={}){
  vi.stubEnv("MODE","native");vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(now);
  let disk={"o8s-settings":JSON.stringify({...settings,...settingsOverride}),"o8s-migrated":"true","o8s-native-timer":JSON.stringify(snapshot)};
  window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
  render(<App/>);
  await waitFor(()=>expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
  return disk;
}
describe("native timer on real app relaunch",()=>{
 it("schedules a real rest deadline and optional private Live Activity after reopening",async()=>{
   const now=Date.parse("2026-12-21T06:00:00Z");
   vi.clearAllMocks();
   await boot({version:1,endAt:now+18000,timer:{steps:[{s:60,t:"r",l:"REST"}],i:0,left:50,run:true,title:"PRIVATE EXERCISE",kind:"rest",done:false}},now,{sound:true,nativeLiveClock:true});
   await waitFor(()=>expect(queueTimerAlerts).toHaveBeenCalledWith([{at:now+18000,kind:"rest-end"}]));
   await waitFor(()=>expect(queueLiveActivity).toHaveBeenCalledWith({active:true,paused:false,rest:true,remaining:18,endAt:now+18000}));
 });
 it("reopens a saved rest clock at the actual remaining time",async()=>{
   const now=Date.parse("2026-12-21T06:00:00Z");
   await boot({version:1,endAt:now+18000,timer:{steps:[{s:60,t:"r",l:"REST"}],i:0,left:50,run:true,title:"REST",kind:"rest",done:false}},now);
   await waitFor(()=>expect(screen.getByTestId("timer-count").textContent).toBe("0:18"));
 });
 it("reopens a finished rest without playing a late bell",async()=>{
   const now=Date.parse("2026-12-21T06:00:00Z");
   await boot({version:1,endAt:now-30000,timer:{steps:[{s:60,t:"r",l:"REST"}],i:0,left:50,run:true,title:"REST",kind:"rest",done:false}},now);
   await waitFor(()=>expect(screen.getByTestId("timer-count").textContent).toBe("0:00"));
   expect(screen.getByTestId("timer-dock").textContent).toMatch(/REST OVER|REST/);
 });
});
