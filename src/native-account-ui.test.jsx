import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,cleanup,fireEvent,waitFor} from "@testing-library/react";
import {NativeAccountPanel} from "./native-account-ui.jsx";
afterEach(cleanup);
describe("native account controls",()=>{
 it("never shows a fake connected service or login when unconfigured",()=>{
  render(<NativeAccountPanel runtime={null}/>);
  expect(screen.getByTestId("account-unavailable").textContent).toMatch(/not connected/);
  expect(screen.queryByRole("button",{name:"SIGN IN"})).toBeNull();
 });
 it("requires consent and a distinct explicit conflict restore action",async()=>{
  const status=vi.fn(async()=>({account:{email:"synthetic@example.invalid"},enabled:false,conflict:1}));
  const controller={status,enableBackup:vi.fn(async()=>({status:"conflict",revision:1})),checkRemote:vi.fn(async()=>({hasBackup:true,revision:1,updatedAt:1})),restoreRemote:vi.fn(async()=>({status:"restored"}))};
  const reload=vi.fn();
  render(<NativeAccountPanel runtime={{controller,device:{}}} onReload={reload}/>);
  await screen.findByText("synthetic@example.invalid");
  const enable=screen.getByRole("button",{name:"ENABLE AUTOMATIC BACKUP"});
  expect(enable.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(enable);
  await waitFor(()=>expect(controller.enableBackup).toHaveBeenCalledWith(true));
  await waitFor(()=>expect(screen.queryByText("Working on your records…")).toBeNull());
  fireEvent.click(screen.getByRole("button",{name:"CHECK ACCOUNT BACKUP"}));
  const restore=await screen.findByRole("button",{name:"RESTORE THIS ACCOUNT COPY…"});
  await waitFor(()=>expect(screen.queryByText("Working on your records…")).toBeNull());
  fireEvent.click(restore);expect(controller.restoreRemote).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"REPLACE WITH ACCOUNT COPY"}));
  await waitFor(()=>expect(controller.restoreRemote).toHaveBeenCalledWith({revision:1,confirmed:true}));await waitFor(()=>expect(reload).toHaveBeenCalled());
 });
});
