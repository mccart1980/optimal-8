import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,fireEvent,cleanup,waitFor} from "@testing-library/react";
import {PhysiqueVisionPanel} from "./physique-vision-ui.jsx";
import {createPhysiqueVisionFlow} from "./physique-vision.js";
const photo="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";
const policy={approved:true,version:"test-v1",processor:"Synthetic processor",retention:"Synthetic test; no external data transfer.",privacyURL:"https://example.invalid/privacy"};
afterEach(cleanup);
describe("reference suggestion review",()=>{
 it("offers no AI fiction in offline mode and waits for each explicit sending consent and review",async()=>{
  const req=vi.fn(async()=>({status:"suggestion",primary:"upper",secondary:"chest",direction:"muscle",visibility:"clear"})),accept=vi.fn();
  const flow=createPhysiqueVisionFlow({policy,request:req});
  const r=render(<PhysiqueVisionPanel photo={photo} flow={null} onAccept={accept}/>);
  expect(screen.queryByTestId("physique-vision-panel")).toBeNull();
  r.rerender(<PhysiqueVisionPanel photo={photo} flow={flow} onAccept={accept}/>);
  const send=screen.getByRole("button",{name:"SUGGEST TRAINING FOCUS"});
  expect(send.disabled).toBe(true);expect(req).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/I agree to send/));fireEvent.click(send);
  await screen.findByTestId("physique-vision-result");
  expect(req).toHaveBeenCalledWith({photo,consent:true,policyVersion:"test-v1"});
  expect(accept).not.toHaveBeenCalled();expect(screen.getByText(/Shoulders, traps and upper back/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"USE SUGGESTED FOCUS"}));
  expect(accept).toHaveBeenCalledWith({focus:["upper","chest"],direction:"muscle"});
  expect(send.disabled).toBe(true);
 });
 it("never applies a late result after the reference has changed",async()=>{
  let resolveRequest;const accept=vi.fn(),request=vi.fn(()=>new Promise(resolve=>{resolveRequest=resolve}));
  const flow=createPhysiqueVisionFlow({policy,request});
  const r=render(<PhysiqueVisionPanel photo={photo} flow={flow} onAccept={accept}/>);
  fireEvent.click(screen.getByLabelText(/I agree to send/));fireEvent.click(screen.getByRole("button",{name:"SUGGEST TRAINING FOCUS"}));
  await waitFor(()=>expect(request).toHaveBeenCalledTimes(1));
  r.rerender(<PhysiqueVisionPanel photo="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQACAAH/2Q==" flow={flow} onAccept={accept}/>);
  resolveRequest({status:"suggestion",primary:"upper",secondary:"none",direction:"muscle",visibility:"clear"});
  await waitFor(()=>expect(screen.queryByTestId("physique-vision-result")).toBeNull());
  expect(accept).not.toHaveBeenCalled();
 });
});
