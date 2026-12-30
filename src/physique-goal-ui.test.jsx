import {answerAge} from './test-age.js';
import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,cleanup,fireEvent,within,waitFor,act} from "@testing-library/react";
import App from "./App.jsx";
import {createNativeStorage} from "./native-storage.js";
import {createNativeBackupDevice} from "./native-backup-device.js";
import {PhysiqueGoalEditor} from "./physique-goal-ui.jsx";
import {PHYSIQUE_REFERENCE_KEY} from "./physique-goal.js";
import {createPhysiqueVisionFlow} from "./physique-vision.js";
const runtime=vi.hoisted(()=>({current:null}));
vi.mock("./native-account-runtime.js",async original=>({...await original(),getNativeAccountRuntime:()=>runtime.current}));
const photo="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";
const policy={approved:true,version:"test-v1",processor:"Synthetic processor",retention:"Synthetic test; no external data transfer.",privacyURL:"https://example.invalid/privacy"};
function fakeVision(direction){
 const request=vi.fn(async()=>({status:"suggestion",primary:"upper",secondary:"chest",direction,visibility:"clear"}));
 runtime.current={vision:createPhysiqueVisionFlow({policy,request})};return request;
}
async function suggest(){
 await screen.findByTestId("physique-vision-panel");
 await act(async()=>{}); // Flush photo/service initialisation before the consent interaction.
 fireEvent.click(screen.getByLabelText(/I agree to send/));
 // Consent and the real asynchronous hash/vision flow must be ready before the click.
 // Under shared CI load the real crypto promise can outlast the old five-second wait.
 // Wait for the same result (no retries or mocked consent); keep the full assertions.
 const button=screen.getByRole("button",{name:"SUGGEST TRAINING FOCUS"});
 await waitFor(()=>expect(button).toBeEnabled(),{timeout:10000});
 fireEvent.click(button);
 await screen.findByTestId("physique-vision-result",{}, {timeout:15000});
}
function mockDisk(st){
 const disk={...(st?{"o8s-settings":JSON.stringify(st),"o8s-migrated":"true"}:{}),[PHYSIQUE_REFERENCE_KEY]:photo};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
 return disk;
}

const saved=window.storage;
afterEach(()=>{cleanup();runtime.current=null;vi.unstubAllEnvs();vi.useRealTimers();window.storage=saved;localStorage.clear()});
describe("native physique journey through the real app",()=>{
 it("starts with the athlete's goal, applies personal targets, and reopens the editor",async()=>{
  vi.stubEnv("MODE","native");vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date(2026,11,21,6));
  const disk={};window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
  render(<App/>);const w=()=>within(screen.getByTestId("welcome"));
  await answerAge();await screen.findByTestId("welcome");
  expect(w().getByText("Your physique, your goal")).toBeTruthy();
  fireEvent.click(w().getByRole("button",{name:"GET STARTED"}));
  fireEvent.change(w().getByLabelText("Age (years)"),{target:{value:"34"}});
  fireEvent.change(w().getByLabelText("Height (cm)"),{target:{value:"180"}});
  fireEvent.change(w().getByLabelText("Current bodyweight (kg)"),{target:{value:"80"}});
  fireEvent.click(w().getByRole("button",{name:"CONTINUE"}));
  let editor=within(w().getByTestId("physique-goal-editor"));
  fireEvent.click(editor.getByRole("button",{name:/Build athletic muscle/}));
  fireEvent.click(editor.getByRole("button",{name:"Shoulders, traps and upper back"}));
  expect(editor.queryByLabelText("Known gym-day maintenance (kcal)")).toBeNull();
  fireEvent.change(editor.getByLabelText("Calorie estimate"),{target:{value:"male"}});
  fireEvent.change(editor.getByLabelText("Usual gym-day activity"),{target:{value:"1.7"}});
  expect(editor.getByText("Suggested gym-day target")).toBeTruthy();
  fireEvent.click(editor.getByRole("button",{name:"USE THESE TARGETS"}));
  expect(editor.getByText("Your current gym-day target")).toBeTruthy();
  fireEvent.click(w().getByRole("button",{name:"CONTINUE"}));
  await waitFor(()=>expect(JSON.parse(disk["o8s-settings"]).physiqueGoal?.goal).toBe("muscle"));
  fireEvent.click(w().getByRole("button",{name:"CONTINUE"}));
  fireEvent.click(w().getByRole("button",{name:"CONTINUE"}));
  fireEvent.click(w().getByRole("button",{name:"OPEN TODAY"}));
  await waitFor(()=>expect(JSON.parse(disk["o8s-settings"]).welcome).toBe(false));
  const goal=JSON.parse(disk["o8s-settings"]).physiqueGoal;
  expect(goal.focus).toEqual(["upper"]);expect(goal.maintenance).toBe(3000);expect(goal.maintenanceSource).toBe("estimate");expect(goal.useTargets).toBe(true);
  expect(screen.getByTestId("physique-goal-link")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Food"}));
  expect(screen.getByTestId("day-type").textContent).toMatch(/3,200 kcal/);
  expect(screen.getByText(/Your personal budget uses/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Today"}));
  fireEvent.click(screen.getByTestId("physique-goal-link"));
  const edit=within(screen.getByTestId("physique-goal-editor"));
  expect(edit.getByText("Your current gym-day target")).toBeTruthy();
  fireEvent.click(edit.getByRole("button",{name:"I KNOW MY CALORIE INTAKE"}));
  expect(edit.getByLabelText("Known gym-day maintenance (kcal)").value).toBe("3000");
  fireEvent.click(edit.getByRole("button",{name:"CLEAR GOAL AND PERSONAL TARGETS"}));
  await waitFor(()=>expect(JSON.parse(disk["o8s-settings"]).physiqueGoal).toBeNull());
 });
 it("keeps Performance first unchanged until the athlete explicitly selects an appearance goal, then saves real gym focus",async()=>{
  vi.stubEnv("MODE","native");vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date(2026,11,27,6));
  const inputs={booked:false,spp:true,fitness:"moderate"};
  const disk=mockDisk({start:"2026-12-21",welcome:false,v12:true,v16:true,sound:false,colours:"fighter",plans:[{from:"2026-12-21",made:"2026-12-21",inputs}],season:inputs,athleteProfile:{age:34,height:180,weight:80},physiqueGoal:{goal:"performance",focus:[],kg:80,maintenance:3000,adult:true,useTargets:false}});
  const req=fakeVision("muscle");
  render(<App/>);await screen.findByTestId("physique-goal-link");
  fireEvent.click(screen.getByTestId("physique-goal-link"));
  await suggest();const copy=screen.getByRole("button",{name:"USE SUGGESTED FOCUS"});
  expect(copy.disabled).toBe(true);
  expect(screen.getByText(/Performance first does not use appearance-based focus/)).toBeTruthy();
  expect(screen.getByRole("button",{name:/Performance first/})).toHaveAttribute("aria-pressed","true");
  expect(req).toHaveBeenCalledWith({photo,consent:true,policyVersion:"test-v1"});
  fireEvent.click(screen.getByRole("button",{name:"KEEP MY OWN CHOICES"}));
  fireEvent.click(screen.getByRole("button",{name:"SAVE MY GOAL"}));
  await waitFor(()=>expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.focus).toEqual([]));
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.goal).toBe("performance");
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.maintenance).toBe(3000);
  await suggest();
  fireEvent.click(screen.getByRole("button",{name:/Build athletic muscle/}));
  expect(screen.getByRole("button",{name:"USE SUGGESTED FOCUS"}).disabled).toBe(false);
  fireEvent.click(screen.getByRole("button",{name:"USE SUGGESTED FOCUS"}));
  expect(screen.getByRole("button",{name:"Shoulders, traps and upper back"})).toHaveAttribute("aria-pressed","true");
  expect(screen.getByRole("button",{name:"Chest and arms"})).toHaveAttribute("aria-pressed","true");
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.goal).toBe("performance");
  fireEvent.click(screen.getByRole("button",{name:"SAVE MY GOAL"}));
  await waitFor(()=>expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.goal).toBe("muscle"));
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.focus).toEqual(["upper","chest"]);
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.maintenance).toBe(3000);
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.useTargets).toBe(false);
  expect(JSON.parse(disk["o8s-settings"]).season.spp).toBe(true);
  fireEvent.click(screen.getByRole("button",{name:"Today"}));
  fireEvent.click(screen.getByRole("button",{name:"Open Gym",exact:true}));
  expect(screen.getByText("YOUR PHYSIQUE FOCUS TODAY")).toBeTruthy();
  expect(screen.getByText("Chest-supported shrug · Preacher curl · Overhead cable triceps extension")).toBeTruthy();
 });
 it.each(["skip","choose"])("handles an uncertain direction with visible focus when the athlete starts without a goal: %s",async action=>{
  vi.stubEnv("MODE","native");vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date(2026,11,21,6));
  const disk=mockDisk(null);fakeVision("uncertain");
  render(<App/>);const w=()=>within(screen.getByTestId("welcome"));
  await answerAge();await screen.findByTestId("welcome");
  fireEvent.click(w().getByRole("button",{name:"GET STARTED"}));
  fireEvent.change(w().getByLabelText("Age (years)"),{target:{value:"34"}});
  fireEvent.change(w().getByLabelText("Height (cm)"),{target:{value:"180"}});
  fireEvent.change(w().getByLabelText("Current bodyweight (kg)"),{target:{value:"80"}});
  fireEvent.click(w().getByRole("button",{name:"CONTINUE"}));
  await suggest();expect(screen.getByRole("button",{name:"USE SUGGESTED FOCUS"}).disabled).toBe(true);
  expect(screen.getByText(/Continuing without choosing a goal skips this suggestion/)).toBeTruthy();
  if(action==="choose"){
   fireEvent.click(screen.getByRole("button",{name:/Leaner and stronger/}));
   fireEvent.click(screen.getByRole("button",{name:"USE SUGGESTED FOCUS"}));
   expect(screen.getByRole("button",{name:"Shoulders, traps and upper back"})).toHaveAttribute("aria-pressed","true");
  }
  fireEvent.click(w().getByRole("button",{name:"CONTINUE"}));
  await w().findByText("Set up your week");
  const goal=JSON.parse(disk["o8s-settings"]||"{}").physiqueGoal;
  if(action==="skip")expect(goal??null).toBeNull();
  else {expect(goal.goal).toBe("lean");expect(goal.focus).toEqual(["upper","chest"]);expect(goal.useTargets).toBe(false);}
 });
 it("allows an experienced adult to opt into private manual macros, without putting them in the default path",()=>{
  const save=vi.fn();render(<PhysiqueGoalEditor athlete={{age:34,height:180,weight:80,experience:"experienced"}} onSave={save}/>);
  fireEvent.click(screen.getByRole("button",{name:/Build athletic muscle/}));
  expect(screen.queryByLabelText("Protein (g)")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"ADVANCED — SET MY OWN MACROS"}));
  fireEvent.change(screen.getByLabelText("Protein (g)"),{target:{value:"170"}});
  fireEvent.change(screen.getByLabelText("Carbohydrates (g)"),{target:{value:"350"}});
  fireEvent.change(screen.getByLabelText("Fat (g)"),{target:{value:"85"}});
  const activate=screen.getByRole("button",{name:"USE MY MACROS"});
  expect(activate.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I'm an adult and these targets/));
  expect(activate.disabled).toBe(false);
  fireEvent.click(activate);fireEvent.click(screen.getByRole("button",{name:"SAVE MY GOAL"}));
  expect(save).toHaveBeenCalledWith(expect.objectContaining({maintenanceSource:"custom",customMacros:{p:170,c:350,f:85},useTargets:true}));
 });
 it("reopens saved custom macro targets and displays them in Food",async()=>{
  vi.stubEnv("MODE","native");vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date(2026,11,21,6));
  const inputs={booked:false,spp:true},constGoal={goal:"muscle",focus:[],kg:80,maintenanceSource:"custom",customMacros:{p:170,c:350,f:85},adult:true,useTargets:true};
  const disk=mockDisk({start:"2026-12-21",welcome:false,v12:true,v16:true,plans:[{from:"2026-12-21",made:"2026-12-21",inputs}],season:inputs,athleteProfile:{age:34,height:180,weight:80},physiqueGoal:constGoal});
  render(<App/>);await screen.findByTestId("physique-goal-link");
  fireEvent.click(screen.getByRole("button",{name:"Food"}));
  expect(screen.getByTestId("day-type").textContent).toMatch(/2,845 kcal/);
  expect(screen.getByText(/Your personal budget uses your own entered macro targets/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Today"}));
  fireEvent.click(screen.getByTestId("physique-goal-link"));fireEvent.click(screen.getByRole("button",{name:"ADVANCED — SET MY OWN MACROS"}));
  expect(screen.getByLabelText("Protein (g)").value).toBe("170");
  expect(JSON.parse(disk["o8s-settings"]).physiqueGoal.customMacros).toEqual({p:170,c:350,f:85});
 });
 it("never includes the private reference in backup or restore",async()=>{
  const disk={"o8s-settings":JSON.stringify({start:"2026-12-21",physiqueGoal:{goal:"muscle"}}),[PHYSIQUE_REFERENCE_KEY]:"private photo"};
  const store=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
  const device=createNativeBackupDevice(store);
  const snap=await device.snapshot();
  expect(JSON.stringify(snap)).not.toContain("private photo");
  expect(device.isTrainingChange([PHYSIQUE_REFERENCE_KEY])).toBe(false);
  await device.restoreAtomically(snap,{},snap);
  expect(disk[PHYSIQUE_REFERENCE_KEY]).toBeUndefined();
 });
});

it.each([{}, {age:17}, {age:null}])("keeps restored or cleared ineligible profiles logging-only despite stale personal targets (%j)",async profile=>{
 vi.stubEnv("MODE","native");vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date(2026,11,21,6));
 const input={booked:false,spp:true},goal={goal:"lean",kg:80,maintenance:3000,maintenanceSource:"known",adult:true,useTargets:true};
 const disk=mockDisk({start:"2026-12-21",welcome:false,v12:true,v16:true,plans:[{from:"2026-12-21",made:"2026-12-21",inputs:input}],season:input,athleteProfile:{height:180,weight:80,...profile},physiqueGoal:goal});
 const history={from:"2026-12-21",days:{"2026-12-21":[{id:"historic",at:270,text:"historic meal",kcal:400,p:25,c:50,f:10,items:[]}]}};
 disk["o8s-eat"]=JSON.stringify(history);
 // Reopen the restored disk, preserving old records and the stale goal itself.
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
 render(<App/>);
 /* under 18, Today holds no adult programme and no way into a physique goal */
 if(profile.age===17){await screen.findByRole("region",{name:"Under 18"});expect(screen.queryByTestId("physique-goal-link")).toBeNull();expect(screen.queryByRole("button",{name:"Food"})).toBeNull();expect(JSON.parse(disk["o8s-eat"])).toEqual(history);return;} await screen.findByTestId("physique-goal-link");
 fireEvent.click(screen.getByRole("button",{name:"Food"}));
 await screen.findByTestId("food-today");
 expect(screen.queryByTestId("food-left")).toBeNull();expect(screen.queryByTestId("kcal-left")).toBeNull();expect(screen.queryByTestId("next-meal")).toBeNull();
 expect(screen.getByText(/No target is set/)).toBeTruthy();
 expect(screen.queryByRole("button",{name:"MEALS"})).toBeNull();
 expect(within(screen.getByTestId("food-log")).getByText(/historic meal/)).toBeTruthy();
 fireEvent.change(screen.getByTestId("food-text"),{target:{value:"banana"}});fireEvent.click(await screen.findByRole("button",{name:/ADD · .* KCAL/}));
 await waitFor(()=>expect(screen.getByTestId("food-log")).toHaveTextContent(/banana/i));
 expect(screen.queryByText(/kcal remaining|kcal over/)).toBeNull();
 expect(JSON.parse(disk["o8s-eat"]).days["2026-12-21"].some(x=>x.id==="historic")).toBe(true);
});
