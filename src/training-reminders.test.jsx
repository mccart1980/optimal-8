import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";
import {reminderAdult,reminderChoice,reminderController,reminderState,savedTrainingMilestones} from "./training-reminders.js";
import {TrainingReminderPanel} from "./training-reminders-ui.jsx";
afterEach(cleanup);
const off={permission:true,scheduled:false};
const saved={permission:true,scheduled:true,weekday:2,hour:7,minute:30,nextAt:1799000000000};
const setup=(overrides={})=>{
 const bridge={status:vi.fn(async()=>off),save:vi.fn(async()=>saved),cancel:vi.fn(async()=>off),...overrides};
 const storage={get:vi.fn(async()=>null)};
 render(<TrainingReminderPanel adult={true} today="2027-01-01" controller={bridge} storage={storage} available={true}/>);
 return {bridge,storage};
};
describe("Optional native weekly reminder",()=>{
 it("fails closed on unknown, minor or conflicting ages",()=>{
  expect(reminderAdult({})).toBe(false);expect(reminderAdult({ageGiven:17})).toBe(false);
  expect(reminderAdult({ageGiven:25,athleteProfile:{age:17}})).toBe(false);
  expect(reminderAdult({athleteProfile:{age:35},askAge:true})).toBe(false);
  expect(reminderAdult({athleteProfile:{age:35}})).toBe(true);
 });
 it("requires day/time and refuses false scheduled state",()=>{
  expect(reminderChoice("","")).toBeNull();expect(reminderChoice("1","24:10")).toBeNull();expect(reminderChoice("2","07:30")).toEqual({weekday:2,hour:7,minute:30});
  expect(()=>reminderState({permission:false,scheduled:true,weekday:2,hour:7,minute:30,nextAt:1799000000000})).toThrow();
  expect(()=>reminderState({permission:true,scheduled:true})).toThrow();
  expect(reminderState(off)).toEqual(off);
 });
 it("serializes scheduling, status and cancellation without altering timer methods",async()=>{
  const calls=[];let release;const bridge={
    setTrainingReminder:vi.fn(async()=>{calls.push("set");await new Promise(r=>release=r);return saved;}),
    cancelTrainingReminder:vi.fn(async()=>{calls.push("cancel");return off;}),
    trainingReminderStatus:vi.fn(async()=>{calls.push("status");return off;})
  };
  const ctl=reminderController(bridge),a=ctl.save("2","07:30"),b=ctl.cancel(),c=ctl.status();
  await Promise.resolve();expect(calls).toEqual(["set"]);release();await a;await b;await c;expect(calls).toEqual(["set","cancel","status"]);
 });
 it("starts off, blanks day and time, asks only on explicit save, allows change and cancel",async()=>{
  const {bridge,storage}=setup();
  await screen.findByText("Training reminder is off.");
  expect(screen.getByLabelText("Reminder day").value).toBe("");
  expect(screen.getByLabelText("Reminder time").value).toBe("");
  expect(screen.getByText("SET WEEKLY REMINDER").disabled).toBe(true);
  expect(bridge.save).not.toHaveBeenCalled();expect(storage.get).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Reminder day"),{target:{value:"2"}});
  fireEvent.change(screen.getByLabelText("Reminder time"),{target:{value:"07:30"}});
  fireEvent.click(screen.getByText("SET WEEKLY REMINDER"));
  await screen.findByText("Weekly reminder scheduled.");expect(bridge.save).toHaveBeenCalledWith("2","07:30");
  fireEvent.change(screen.getByLabelText("Reminder time"),{target:{value:"08:30"}});fireEvent.click(screen.getByText("CHANGE REMINDER"));
  await waitFor(()=>expect(bridge.save).toHaveBeenCalledWith("2","08:30"));
  await waitFor(()=>expect(screen.getByText("TURN REMINDER OFF").disabled).toBe(false));fireEvent.click(screen.getByText("TURN REMINDER OFF"));
  await screen.findByText("Training reminder is off.");expect(bridge.cancel).toHaveBeenCalledTimes(1);
 });
 it("does not call a denied notification enabled",async()=>{
  setup({status:vi.fn(async()=>({permission:false,scheduled:false})),save:vi.fn(async()=>({permission:false,scheduled:false}))});
  await screen.findByText("Training reminder is off.");fireEvent.change(screen.getByLabelText("Reminder day"),{target:{value:"2"}});
  fireEvent.change(screen.getByLabelText("Reminder time"),{target:{value:"07:30"}});fireEvent.click(screen.getByText("SET WEEKLY REMINDER"));
  await screen.findByText("Notifications are not allowed. You can change this in iPhone Settings.");
  expect(screen.queryByText("Weekly reminder scheduled.")).toBeNull();
 });
 it("never exposes or reads the feature for a minor",()=>{
  const controller={status:vi.fn()},storage={get:vi.fn()};
  render(<TrainingReminderPanel adult={false} today="2027-01-01" controller={controller} storage={storage} available={true}/>);
  expect(screen.queryByLabelText("Training reminders and milestones")).toBeNull();expect(controller.status).not.toHaveBeenCalled();expect(storage.get).not.toHaveBeenCalled();
 });
});
describe("Factual on-demand saved-record milestones",()=>{
 it("does not count future, malformed, open or stopped adaptive records, or absent fixed times",async()=>{
   const records={"o8s-log":{"a-wkend":{ts:1000},"b-wkend":{at:"10:00"},"c-wkend":{ts:3000},"d":{ts:1000}},"o8s-adaptive-ledger":{schema:1,ledger:{sessions:{one:{id:"one",date:"2026-12-31",status:"completed"},two:{id:"two",date:"2026-12-31",status:"stopped"},three:{id:"three",date:"2027-01-02",status:"completed"},four:{id:"four",date:"2026-02-31",status:"completed"},five:{id:"five",date:"2026-12-31",status:"started"}}}}};
   const storage={get:vi.fn(async k=>({value:JSON.stringify(records[k])}))};
   expect(await savedTrainingMilestones(storage,"2027-01-01",2000)).toEqual({fixedEnded:1,flexibleCompleted:1});
   expect(storage.get.mock.calls.flat()).toEqual(["o8s-log","o8s-adaptive-ledger"]);
 });
 it("reads records only on request, no estimates if unreadable",async()=>{
   const {storage}=setup();await screen.findByText("Training reminder is off.");expect(storage.get).not.toHaveBeenCalled();
   storage.get.mockResolvedValue({value:"bad json"});fireEvent.click(screen.getByText("VIEW SAVED-RECORD MILESTONES"));
   await screen.findByText("Saved records could not be read. No milestone was estimated.");expect(screen.queryByTestId("training-milestones")).toBeNull();
 });
});
