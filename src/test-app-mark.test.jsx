import React from "react";
import {afterEach,expect,it,vi} from "vitest";
import {cleanup,render,screen} from "@testing-library/react";
import {isTestApp} from "./beta-report.js";
import {TestAppMark,testAppAgeLabel} from "./test-app-mark.jsx";
vi.mock("./beta-report.js",()=>({isTestApp:vi.fn()}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it("labels only a confirmed valid age as an invited adult or fictitious youth route",()=>{
 for(const age of [undefined,null,"30",7,101,17.5,NaN,Infinity])expect(testAppAgeLabel(age)).toBe("TEST APP");
 for(const age of [8,15,16,17])expect(testAppAgeLabel(age)).toBe("TEST APP · made-up records only");
 for(const age of [18,30,100])expect(testAppAgeLabel(age)).toBe("TEST APP · invited adults only");
 isTestApp.mockReturnValue(true);
 const view=render(<TestAppMark/>);expect(screen.getByTestId("test-app").textContent).toBe("TEST APP");
 view.rerender(<TestAppMark age={30}/>);expect(screen.getByTestId("test-app").textContent).toBe("TEST APP · invited adults only");
 view.rerender(<TestAppMark age={16}/>);expect(screen.getByTestId("test-app").textContent).toBe("TEST APP · made-up records only");
 view.rerender(<TestAppMark age={null}/>);expect(screen.getByTestId("test-app").textContent).toBe("TEST APP");
});
it("never adds the test-app mark to a personal or web rendering",()=>{
 isTestApp.mockReturnValue(false);
 const view=render(<TestAppMark age={30}/>);expect(screen.queryByTestId("test-app")).toBeNull();
 view.rerender(<TestAppMark age={16}/>);expect(screen.queryByTestId("test-app")).toBeNull();
 view.rerender(<TestAppMark/>);expect(screen.queryByTestId("test-app")).toBeNull();
});
