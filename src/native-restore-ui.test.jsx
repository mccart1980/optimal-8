import React from "react";
import {describe,it,expect,afterEach,vi} from "vitest";
import {render,screen,cleanup,fireEvent,waitFor,within,act} from "@testing-library/react";
import App from "./App.jsx";
import {createNativeStorage} from "./native-storage.js";
import {emptyAdaptiveLedger,appendAdaptivePlan} from "./adaptive-ledger.js";
import {ADAPTIVE_ATHLETE_KEY} from "./adaptive-backup-schema.js";
import {visibleTabs,openSettingsSection} from "./revised-test-navigation.jsx";
const savedStorage=window.storage;
const settings={start:"2026-12-21",v12:true,v16:true,welcome:false,colours:"fighter",sound:false,
  plans:[{from:"2026-12-21",made:"2026-12-20",inputs:{booked:false,spp:true}}],season:{booked:false,spp:true}};
const backup={st:{...settings,colours:"silver"},done:{"mSw1-mon":["squat"]},log:{"mSw1-mon-squat":{sets:[{w:"100",r:"5",ok:true,loggedAt:1797890000000}]}},
  notes:{synthetic:"memo"},readyMap:{synthetic:"G"},maxHist:[{d:"2026-12-21",k:"squat",w:120}],photos:{},maxes:{squat:120}};
let disk,fail,bridge;
function init() {
  disk={"o8s-settings":JSON.stringify(settings),"o8s-migrated":"true","o8s-log":"{}"};
  fail=false;
  bridge={async write({values={},remove=[]}) {
    const next={...disk,...values};for(const key of remove)delete next[key];
    if(fail && Object.keys(values).length>5){fail=false;throw Error("force transaction failure");}
    disk=next;
  }};
}
async function open() {
  window.storage=createNativeStorage(bridge,disk);
  render(<App/>);
  await waitFor(()=>expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
  fireEvent.click(within(visibleTabs()).getByRole("button",{name:"More"}));
  fireEvent.click(within(screen.getByTestId("more-menu")).getByRole("button",{name:"Settings"}));
  openSettingsSection("backup");
}
function restore(data){
  fireEvent.click(screen.getByRole("button",{name:"IMPORT"}));
  fireEvent.change(screen.getByPlaceholderText("Paste a backup here, then tap load"),{target:{value:JSON.stringify(data)}});
  fireEvent.click(screen.getByRole("button",{name:"LOAD THIS BACKUP"}));
}
async function exported(){
  await act(async()=>{fireEvent.click(screen.getByRole("button",{name:"EXPORT"}));});
  const box=await screen.findByPlaceholderText("Paste a backup here, then tap load");
  await waitFor(()=>expect(box.value.length).toBeGreaterThan(50));
  return JSON.parse(box.value);
}
afterEach(()=>{cleanup();window.storage=savedStorage;localStorage.clear();vi.useRealTimers();});
describe("actual app restore with native atomic store adapter",()=>{
  it("restores a dated adaptive ledger with other history and reads it on cold reopen",async()=>{
    const start="2026-12-28",ledger=appendAdaptivePlan(emptyAdaptiveLedger(),{id:"athlete-fixture",version:1,start,age:30,days:["mon","thu"],minutes:30,priority:"balanced",experience:"new",equipment:["dumbbells","bench-adjustable","space"],combat:{}},{today:start,confirmed:true});
    const adaptiveLedger={schema:1,revision:1,ledger};
    init();await open();restore({...backup,adaptiveLedger});
    await waitFor(()=>expect(screen.getByTestId("toast").textContent).toMatch(/Backup loaded/));
    expect(JSON.parse(disk[ADAPTIVE_ATHLETE_KEY])).toEqual(adaptiveLedger);
    cleanup();await open();expect((await exported()).adaptiveLedger).toEqual(adaptiveLedger);
    cleanup();await open();fail=true;restore(backup);
    await waitFor(()=>expect(screen.getByTestId("toast").textContent).toMatch(/Restore failed.*unchanged/));
    expect(JSON.parse(disk[ADAPTIVE_ATHLETE_KEY])).toEqual(adaptiveLedger);
  },30000);
  it("imports synthetic history and reads it back after a cold reopen",async()=>{
    init();await open();restore(backup);
    await waitFor(()=>expect(screen.getByTestId("toast").textContent).toMatch(/Backup loaded/));
    expect(JSON.parse(disk["o8s-log"])).toEqual(backup.log);
    cleanup();await open();const out=await exported();
    for(const k of ["done","log","notes","readyMap","maxHist","photos","maxes"])expect(out[k]).toEqual(backup[k]);
    expect(out.st.colours).toBe("silver");
  },30000);
  it("a failed transaction leaves both visible history and stored records intact",async()=>{
    init();disk["o8s-log"]=JSON.stringify(backup.log);await open();
    fail=true;restore({...backup,log:{},notes:{}});
    await waitFor(()=>expect(screen.getByTestId("toast").textContent).toMatch(/Restore failed.*unchanged/));
    expect(JSON.parse(disk["o8s-log"])).toEqual(backup.log);
    const out=await exported();expect(out.log).toEqual(backup.log);
  },30000);
});
