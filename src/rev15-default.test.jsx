import React from "react";
import {describe,it,expect,afterEach,vi} from "vitest";
import {render,screen,cleanup,fireEvent,within,waitFor} from "@testing-library/react";
import App from "./App.jsx";
import {coloursNow} from "./ui.jsx";

const defaults = {booked:false,classic:false,spp:false,fitness:"moderate",rounds:6,mins:3,rest:60,weighIn:"before",emphasis:"none"};
const camp = {...defaults,booked:true,fight:"2027-03-13"};
const fixtures = [
  ["Strength & Power", "2026-12-14", "2026-11-02", {...defaults,spp:true}, {}],
  ["Prep", "2026-12-12", "2026-11-30", defaults, {}],
  ["Camp", "2027-02-13", "2027-01-04", camp, {}],
  ["Transition", "2027-03-15", "2027-01-04", camp, {head:{"2027-03-13":{a:"no",at:"2027-03-14"}}}],
];
const saved = (name="settings")=>JSON.parse(localStorage.getItem("o8s-"+name)||"{}");
const tabs=()=>within(screen.getByRole("navigation",{name:"Tabs"}));
const goTab=name=>fireEvent.click(tabs().getByRole("button",{name,exact:true}));
async function boot(day,from,inputs,extra){
  vi.useFakeTimers({toFake:["Date"]});
  vi.setSystemTime(new Date(day+"T06:00:00"));
  localStorage.clear();localStorage.setItem("o8s-migrated","true");
  localStorage.setItem("o8s-settings",JSON.stringify({v12:true,v16:true,welcome:false,start:from,macroBase:1,autoRest:false,sound:false,season:inputs,plans:[{from,made:from,inputs}],...extra}));
  localStorage.setItem("o8s-maxes",JSON.stringify({squat:140,bench:100,tbdl:180,pp:70,cw_squat:120,cw_tbdl:160,cw_bench:90,cw_pp:60}));
  localStorage.setItem("o8s-log",JSON.stringify({"historical-record":{w:"100",r:"5"}}));
  render(<App/>);await waitFor(()=>expect(screen.queryByText("LOADING…")).not.toBeInTheDocument());
}
afterEach(()=>{cleanup();vi.useRealTimers();localStorage.clear()});
describe("Revision 15: one app interface, independent of palette and programme",()=>{
  it("defaults to Fighter but preserves explicit alternate palette preferences",()=>{
    expect([undefined,null,"", "unexpected"].map(coloursNow)).toEqual(["fighter","fighter","fighter","fighter"]);
    expect(["silver","blue","fighter"].map(coloursNow)).toEqual(["silver","blue","fighter"]);
  });
  it.each(fixtures.slice(0,3))("the real training flow logs and undoes a set in %s with Silver selected", async (label,day,from,inputs,other)=>{
    await boot(day,from,inputs,{...other,colours:"silver"});
    expect(document.documentElement.dataset.colours).toBe("silver");
    goTab("Train");
    const gym=document.querySelector('[data-page="GYM"]');
    const namedRows=[...gym.querySelectorAll('[data-flow-name]')];
    const lift=label==="Camp" ? namedRows.find(r=>/one-arm landmine push press/i.test(r.dataset.flowName)) : namedRows.find(r=>/back squat|trap bar deadlift|bench press|romanian deadlift|weighted chin-up/i.test(r.dataset.flowName));
    expect(lift, namedRows.map(r=>r.dataset.flowName).join(" | ")).toBeDefined();
    fireEvent.click(lift.querySelectorAll("button")[1]);
    const readiness=within(gym).getByTestId("gym-inline-check");
    fireEvent.click(within(readiness).getByTestId("readiness-all-no"));
    fireEvent.click(within(gym).getByRole("button",{name:"CONTINUE TO WORKOUT",exact:true}));
    const card=screen.getByTestId("now-card");
    expect(card).toBeVisible();
    expect(within(card).getByTestId("workout-context")).toBeVisible();
    const logButton=card.querySelector('[data-set-log="1"]');
    expect(logButton).not.toBeNull();
    fireEvent.click(logButton);
    await waitFor(()=>expect(Object.values(saved("log")).some(v=>v.sets?.some(r=>r?.ok&&Number.isFinite(r.loggedAt)))).toBe(true));
    expect(card.querySelector('[data-set-btn="1"]')).toHaveAttribute("data-set-logged","1");
    fireEvent.click(card.querySelector('[data-set-log="1"]'));
    await waitFor(()=>expect(card.querySelector('[data-set-btn="1"]')).not.toHaveAttribute("data-set-logged","1"));
    expect(Object.values(saved("log")).some(v=>v.at==="06:00"&&typeof v.ts==="number")).toBe(true);
    expect(saved("log")["historical-record"]).toEqual({w:"100",r:"5"});
  },30000);
  it.each(fixtures)("the redesigned interface and colour selection work in %s", async (label,day,from,inputs,other)=>{
    await boot(day,from,inputs,other);
    const title=screen.getByTestId("app-title").textContent;
    expect(title.toLowerCase()).toContain(label.toLowerCase().split(" ")[0]);
    expect(document.documentElement.dataset.colours).toBe("fighter");
    const originalPlans=saved().plans;
    expect(screen.getByTestId("fighter-day-shortcuts")).toBeVisible();
    expect(tabs().getByRole("button",{name:"Train",exact:true})).toBeVisible();
    goTab("Progress");expect(screen.getByTestId("performance-centre")).toBeVisible();
    goTab("Food");expect(screen.getByTestId("food-add")).toBeInTheDocument();
    goTab("More");fireEvent.click(screen.getByRole("button",{name:"Settings",exact:true}));
    expect(screen.getByTestId("fighter-settings-menu")).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"Appearance",exact:true}));
    for(const [choice,value] of [["SILVER","silver"],["BLUE","blue"],["FIGHTER","fighter"]]){
      fireEvent.click(within(screen.getByTestId("colours-pick")).getByRole("button",{name:choice}));
      expect(document.documentElement.dataset.colours).toBe(value);
      expect(screen.getByTestId("all-settings")).toBeVisible();
      expect(tabs().getByRole("button",{name:"Train",exact:true})).toBeVisible();
      await waitFor(()=>expect(saved().colours).toBe(value));
      goTab("Progress");expect(screen.getByTestId("performance-centre")).toBeVisible();
      goTab("Train");expect(document.querySelector('[data-page="GYM"]')).toBeVisible();
      goTab("Today");expect(screen.getByTestId("fighter-day-shortcuts")).toBeVisible();
      goTab("More");fireEvent.click(screen.getByRole("button",{name:"Settings",exact:true}));
      fireEvent.click(screen.getByRole("button",{name:"Appearance",exact:true}));
    }
    expect(saved().plans).toEqual(originalPlans);
    expect(saved("log")["historical-record"]).toEqual({w:"100",r:"5"});
  },30000);
});
