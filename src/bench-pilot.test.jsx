import React from "react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {ShowMe} from "./showme.jsx";
const h=vi.hoisted(()=>({stop:vi.fn(),play:vi.fn(),slow:vi.fn(),view:vi.fn(()=>"side"),fail:false}));
vi.mock("./bench-studio.js",()=>({BENCH_ASSETS:"/optimal-8/bench-studio/",mountBenchStudio:(canvas,o)=>{if(h.fail)o.onError(new Error("unavailable"));else o.onReady();return {stop:h.stop,play:h.play,slow:h.slow,view:h.view};}}));
vi.mock("./figure-gl.js",()=>({mountFigure:()=>({kind:"none",stop:()=>{},play:()=>{},slow:()=>{},turn:()=>{},view:()=>"side"})}));
afterEach(()=>{cleanup();vi.restoreAllMocks();h.fail=false;h.stop.mockClear();h.play.mockClear();h.slow.mockClear();h.view.mockClear();});
describe("bench press pilot",()=>{
 it("starts with the studio clip, retains the coaching note and original viewer",()=>{
  const onClose=vi.fn();render(<ShowMe fig={{id:"bench",flip:false}} onClose={onClose}/>);
  expect(screen.getByTestId("showme-picture").tagName).toBe("VIDEO");expect(screen.getByTestId("showme-note").textContent).toMatch(/Lower to your upper chest/);
  fireEvent.click(screen.getByTestId("bench-mode-original"));expect(screen.getByTestId("showme-picture").tagName).toBe("CANVAS");
  fireEvent.click(screen.getByTestId("showme-close"));expect(onClose).toHaveBeenCalledOnce();
 });
 it("can open the new 3D renderer and stop it when switching back",()=>{
  render(<ShowMe fig={{id:"bench",flip:false}} onClose={()=>{}}/>);
  fireEvent.click(screen.getByTestId("bench-mode-athlete"));expect(screen.getByTestId("showme-picture").tagName).toBe("CANVAS");
  fireEvent.click(screen.getByTestId("showme-play"));expect(h.play).toHaveBeenCalledWith(false);fireEvent.click(screen.getByTestId("showme-slow"));expect(h.slow).toHaveBeenCalledWith(true);fireEvent.click(screen.getByTestId("showme-angle"));expect(h.view).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByTestId("bench-mode-studio"));expect(h.stop).toHaveBeenCalledOnce();
 });
 it("offers the original if the new renderer cannot start",()=>{
  h.fail=true;render(<ShowMe fig={{id:"bench",flip:false}} onClose={()=>{}}/>);fireEvent.click(screen.getByTestId("bench-mode-athlete"));fireEvent.click(screen.getByRole("button",{name:"DEMO UNAVAILABLE · OPEN ORIGINAL"}));expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("none");
 });
 it("leaves squat and all other figures on the existing renderer",()=>{
  render(<ShowMe fig={{id:"squat",flip:false}} onClose={()=>{}}/>);expect(screen.queryByTestId("bench-mode-studio")).toBeNull();expect(screen.getByTestId("showme-picture").tagName).toBe("CANVAS");
 });
});
