import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,within,fireEvent,cleanup} from "@testing-library/react";
import {AthleteIdentityEditor} from "./athlete-identity-ui.jsx";
import {PhysiqueGoalEditor} from "./physique-goal-ui.jsx";
afterEach(cleanup);
const set=(label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
describe("editable athlete profile measurements",()=>{
 it("enters imperial values, saves canonical numbers, and reopens with the same units",()=>{
  const save=vi.fn();
  const first=render(<AthleteIdentityEditor setup onSave={save}/>);
  set("Gender (optional)","male");set("Age (years)","45");
  set("Height units","ft-in");set("Height (Feet)","5");set("Height (Inches)","7");
  set("Bodyweight units","st-lb");set("Current bodyweight (Stone)","12");set("Current bodyweight (Pounds)","8");
  fireEvent.click(screen.getByLabelText("I compete in a weight category"));
  set("Official weight limit (Stone)","12");set("Official weight limit (Pounds)","0");
  fireEvent.click(screen.getByRole("button",{name:"CONTINUE"}));
  const p=save.mock.calls[0][0];
  expect(p).toMatchObject({gender:"male",heightUnit:"ft-in",weightUnit:"st-lb",height:170.18,age:45});
  expect(p.weight).toBeCloseTo(79.832257,5);expect(p.limit).toBeCloseTo(76.203518,5);
  first.unmount();
  render(<AthleteIdentityEditor value={p} onSave={save}/>);
  expect(screen.getByLabelText("Gender (optional)").value).toBe("male");
  expect(screen.getByLabelText("Height (Inches)").value).toBe("7");
  expect(screen.getByLabelText("Current bodyweight (Pounds)").value).toBe("8");
  set("Height units","m");expect(screen.getByLabelText("Height (m)").value).toBe("1.7018");
  set("Bodyweight units","lb");expect(screen.getByLabelText("Current bodyweight (lb)").value).toBe("176");
  fireEvent.click(screen.getByRole("button",{name:"SAVE PROFILE"}));
  expect(save.mock.calls[1][0]).toEqual({...p,heightUnit:"m",weightUnit:"lb"});
 });
 it("converts legacy profile display without changing measurements or competition limits",()=>{
  const save=vi.fn();
  render(<AthleteIdentityEditor value={{age:32,height:182.4,weight:81.75,compete:true,limit:76}} onSave={save}/>);
  set("Height units","ft-in");set("Bodyweight units","st-lb");set("Bodyweight units","kg");set("Height units","cm");
  expect(screen.getByLabelText("Height (cm)").value).toBe("182.4");
  expect(screen.getByLabelText("Current bodyweight (kg)").value).toBe("81.75");
  fireEvent.click(screen.getByRole("button",{name:"SAVE PROFILE"}));
  expect(save.mock.calls[0][0]).toMatchObject({height:182.4,weight:81.75,limit:76,gender:null,heightUnit:"cm",weightUnit:"kg"});
 });
 it("rejects invalid split values instead of saving or silently clipping",()=>{
  const save=vi.fn();
  render(<AthleteIdentityEditor setup onSave={save}/>);
  set("Height units","ft-in");set("Height (Feet)","5");set("Height (Inches)","12");
  fireEvent.click(screen.getByRole("button",{name:"CONTINUE"}));
  expect(save).not.toHaveBeenCalled();expect(screen.getByText(/Height \(cm\) must/)).toBeTruthy();
  set("Height (Inches)","7");
  fireEvent.click(screen.getByRole("button",{name:"CONTINUE"}));
  expect(save.mock.calls[0][0].height).toBe(170.18);
 });
 it("uses the selected bodyweight unit in the physique editor but keeps calories based on kilograms",()=>{
  const save=vi.fn();
  render(<PhysiqueGoalEditor athlete={{age:31,height:180,weight:80,weightUnit:"lb",gender:"female"}} value={{goal:"muscle",kg:80,maintenance:3000,adult:true,useTargets:true}} onSave={save}/>);
  fireEvent.click(screen.getByRole("button",{name:"I KNOW MY CALORIE INTAKE"}));
  expect(screen.getByLabelText("Your current weight (lb)").value).toBe("176.37");
  fireEvent.click(screen.getByRole("button",{name:"SAVE MY GOAL"}));
  expect(save.mock.calls[0][0].kg).toBe(80);
 });
});
