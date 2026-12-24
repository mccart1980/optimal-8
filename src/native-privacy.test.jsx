import React from "react";
import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,cleanup,fireEvent,waitFor} from "@testing-library/react";
import {NativeCommercePanel,NativePrivacyPanel} from "./native-privacy.jsx";
afterEach(cleanup);
describe("native release preparation, no paid action",()=>{
 it("offline prototype does not show active purchases or a fake cloud service",()=>{
   render(<NativePrivacyPanel accountConfigured={false}/>);
   expect(screen.getByTestId("native-privacy-panel").textContent).toMatch(/No account service is connected/);
   expect(screen.getByTestId("commerce-unconfigured").textContent).toMatch(/No paid product is configured/);
   expect(screen.queryByRole("button",{name:"RESTORE PURCHASES"})).toBeNull();
 });
 it("existing verified product access is only requested by explicit restore, with no purchase button",async()=>{
   const id="com.optimalfighter.training.synthetic";
   const store={products:vi.fn(),entitlements:vi.fn(),restore:vi.fn(async()=>({ids:[id,"other.product"]}))};
   render(<NativeCommercePanel ids={[id]} store={store}/>);
   expect(store.restore).not.toHaveBeenCalled();expect(screen.queryByRole("button",{name:/BUY|SUBSCRIBE/})).toBeNull();
   fireEvent.click(screen.getByRole("button",{name:"RESTORE PURCHASES"}));
   await waitFor(()=>expect(screen.getByRole("status").textContent).toContain(id));
   expect(screen.getByRole("status").textContent).not.toContain("other.product");
   expect(store.restore).toHaveBeenCalledWith({ids:[id]});
 });
});
