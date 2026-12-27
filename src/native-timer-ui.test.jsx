import React from "react";
import {describe,it,expect,afterEach,vi} from "vitest";
import {render,screen,cleanup,fireEvent,waitFor,within} from "@testing-library/react";
import App from "./App.jsx";
import {createNativeStorage} from "./native-storage.js";
import {queueTimerAlerts,queueLiveActivity,playNativeCue} from "./native-timekeeper.js";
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
describe("native foreground rest cues",()=>{
 it.each([true,false])("runs the actual 20-second native recorded-cue test with master sound=%s, preserving the preference",async(sound)=>{
   const now=Date.parse("2026-12-21T06:00:00Z");
   vi.clearAllMocks();
   const disk=await boot(null,now,{sound,soundMode:"mix"});
   await waitFor(()=>expect(JSON.parse(disk["o8s-settings"])).toMatchObject({sound,soundMode:"loud"}));
   fireEvent.click(within(screen.getByRole("navigation",{name:"Tabs"})).getByRole("button",{name:"More"}));
   fireEvent.click(screen.getByRole("button",{name:"Settings"}));
   fireEvent.click(screen.getByRole("button",{name:"Rest clock"}));
   fireEvent.click(within(document.getElementById("set-cycle")).getByRole("button",{name:"TEST 20s"}));
   await waitFor(()=>expect(playNativeCue).toHaveBeenNthCalledWith(1,"tick",true));
   for(const [second,index,cue] of [[10,2,"warn"],[17,3,"tick"],[18,4,"tick"],[19,5,"tick"],[20,6,"bell1"]]){
     vi.setSystemTime(now+second*1000);
     await waitFor(()=>expect(playNativeCue).toHaveBeenNthCalledWith(index,cue,true));
   }
   expect(playNativeCue).toHaveBeenCalledTimes(6);
   await waitFor(()=>expect(screen.getByTestId("timer-full")).toHaveTextContent("Sound test finished."));
   expect(JSON.parse(disk["o8s-settings"]).sound).toBe(sound);
 });
 it("keeps a completed rest test on screen if native audio reports zero media volume",async()=>{
   const now=Date.parse("2026-12-21T06:00:00Z");vi.clearAllMocks();
   playNativeCue.mockResolvedValue({started:true,outputVolume:0});
   try{
     await boot(null,now,{sound:true});
     fireEvent.click(within(screen.getByRole("navigation",{name:"Tabs"})).getByRole("button",{name:"More"}));
     fireEvent.click(screen.getByRole("button",{name:"Settings"}));
     fireEvent.click(screen.getByRole("button",{name:"Rest clock"}));
     fireEvent.click(within(document.getElementById("set-cycle")).getByRole("button",{name:"TEST 20s"}));
     await waitFor(()=>expect(playNativeCue).toHaveBeenCalledWith("tick",true));
     await waitFor(()=>expect(screen.getByTestId("timer-sound-off")).toBeInTheDocument(),{timeout:3500});
     expect(screen.getByTestId("timer-full")).toHaveTextContent("Check media volume");
     vi.setSystemTime(now+20000);
     await waitFor(()=>expect(screen.getByTestId("timer-part")).toHaveTextContent("REST OVER"));
     expect(screen.getByTestId("timer-sound-off")).toBeInTheDocument();
   }finally{playNativeCue.mockResolvedValue(undefined)}
 });
 it("preserves a deliberate new Stay silent choice and the master sound-off setting",async()=>{
   const now=Date.parse("2026-12-21T06:00:00Z");
   vi.clearAllMocks();
   const disk=await boot(null,now,{sound:false,soundMode:"mix",timerSoundChoice:true});
   await waitFor(()=>expect(JSON.parse(disk["o8s-settings"])).toMatchObject({sound:false,soundMode:"mix"}));
   expect(playNativeCue).not.toHaveBeenCalled();
 });
});
describe("native timer on real app relaunch",()=>{
 it("schedules a real rest deadline and optional private Live Activity after reopening",async()=>{
   const now=Date.parse("2026-12-21T06:00:00Z");
   vi.clearAllMocks();
   await boot({version:1,endAt:now+18000,timer:{steps:[{s:60,t:"r",l:"REST"}],i:0,left:50,run:true,title:"PRIVATE EXERCISE",kind:"rest",done:false}},now,{sound:true,nativeLiveClock:true});
   await waitFor(()=>expect(queueTimerAlerts).toHaveBeenCalledWith([{at:now+8000,kind:"clacker"},{at:now+15000,kind:"steel-tick"},{at:now+16000,kind:"steel-tick"},{at:now+17000,kind:"steel-tick"},{at:now+18000,kind:"rest-end"}]));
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
