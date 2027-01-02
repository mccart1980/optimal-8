import React from "react";
import { describe,it,expect,vi,afterEach } from "vitest";
import { render,screen,within,fireEvent,cleanup } from "@testing-library/react";
import { SetButtons } from "./now.jsx";
import { TimerDock,TimerFull } from "./timers.jsx";
afterEach(cleanup);
describe("fixed workout glanceable rows",()=>{
 it("keeps previous and today separate, and logs/edits/undoes only the selected set",()=>{
   const tap=vi.fn(),edit=vi.fn(()=> <span>Editor</span>);
   const opts={branded:true,n:2,sets:[{},{}],label:i=>i?"80 kg × 6":"87.5 kg × 5",prev:i=>i?null:"85 kg × 5",editRow:edit,next:0,nextPending:0,onTap:tap};
   const {rerender}=render(<SetButtons {...opts}/>);
   let row=document.querySelector('[data-set-btn="1"]');
   expect(within(row).getByText("Previous")).toBeInTheDocument();
   expect(within(row).getByText("85 kg × 5")).toBeInTheDocument();
   expect(within(row).getByText("Today")).toBeInTheDocument();
   expect(within(row).getByText("87.5 kg × 5")).toBeInTheDocument();
   expect(within(row).queryByText("★ NEW BEST")).toBeNull();
   fireEvent.click(within(row).getByRole("button",{name:"Adjust next set"}));
   expect(tap).not.toHaveBeenCalled();
   expect(edit).toHaveBeenCalledWith(0);
   fireEvent.click(within(row).getByRole("button",{name:/Log set 1/}));
   expect(tap).toHaveBeenCalledWith(0);
   rerender(<SetButtons {...opts} sets={[{ok:true},{}]} bests={[0]} next={1} nextPending={1}/>);
   row=document.querySelector('[data-set-btn="1"]');
   expect(within(row).getByText("Recorded")).toBeInTheDocument();
   expect(within(row).getByText("★ NEW BEST")).toBeInTheDocument();
   expect(within(document.querySelector('[data-set-btn="2"]')).getByText("—")).toBeInTheDocument();
   fireEvent.click(within(row).getByRole("button",{name:/Undo set 1/}));
   expect(tap).toHaveBeenCalledTimes(2);
   expect(tap).toHaveBeenLastCalledWith(0);
 });
});
describe("rest state words and unchanged control callbacks",()=>{
 const base={steps:[{s:60,t:"r",l:"REST"}],kind:"rest",title:"Rest",next:"Next: Set 2 · 80 kg × 6",i:0,left:45,run:true,done:false};
 const T=patch=>({t:{...base,...patch},open:false,toggle:vi.fn(),skip:vi.fn(),close:vi.fn(),setOpen:vi.fn(),extendRest:vi.fn(),reset:vi.fn()});
 it.each([[{left:15},"recover","REST"],[{left:10},"warning","LAST 10 SECONDS"],[{left:3},"final","GET READY"],[{left:2,run:false},"paused","PAUSED"],[{left:0,run:false,done:true},"done","COMPLETE"],[{left:0,run:false,done:true,missed:true},"done","REST OVER"]])("dock/full states agree %j",(patch,state,label)=>{
   const t=T(patch);
   const {rerender}=render(<TimerDock T={t} rounds={()=>false} fighter bottom={0}/>);
   expect(screen.getByTestId("timer-dock")).toHaveAttribute("data-rest-state",state);
   expect(screen.getByTestId("timer-part")).toHaveTextContent(label);
   rerender(<TimerFull T={{...t,open:true}} rounds={()=>false} fighter/>);
   expect(screen.getByTestId("timer-full")).toHaveAttribute("data-rest-state",state);
   expect(screen.getByTestId("timer-part")).toHaveTextContent(label);
 });
 it("retains direct +15, pause, skip, open and close",()=>{
   const t=T({});
   render(<TimerDock T={t} rounds={()=>false} fighter bottom={0}/>);
   const dock=screen.getByTestId("timer-dock");
   for(const [name,fn] of [["Add 15 seconds",t.extendRest],["PAUSE",t.toggle],["SKIP",t.skip],["Close timer",t.close],["Open the timer",t.setOpen]]){
     fireEvent.click(within(dock).getByRole("button",{name,exact:true}));expect(fn).toHaveBeenCalledTimes(1);
   }
   expect(t.setOpen).toHaveBeenCalledWith(true);
 });
});