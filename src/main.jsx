import React from "react";
import { createRoot } from "react-dom/client";
import "./storage.js";
import App from "./App.jsx";
import { keepUpToDate } from "./update.js";

// The native bridge may be slow on a cold launch. Do not present a blank
// screen, and do not mount training or replace records before it replies.
const opening=(slow=false)=><main className="o8-splash" role="status" aria-live="polite">
  <img src={import.meta.env.BASE_URL+"icons/icon-512.png"} width="132" height="132" alt="" />
  <p>{slow?"Still opening your training records…":"Opening your training records…"}</p>
  {slow?<p className="o8-splash-note">Close and reopen the app if this continues. Your existing records have not been replaced.</p>:null}
</main>;

async function boot() {
  const root = createRoot(document.getElementById("root"));
  if (import.meta.env.MODE === "native") {
    root.render(opening());
    const slowTimer=setTimeout(()=>root.render(opening(true)),12000);
    try {
      const { installNativeStorage } = await import("./native-storage.js");
      const store=await installNativeStorage();
      try{const {initNativeAccountRuntime}=await import("./native-account-runtime.js");initNativeAccountRuntime(store);}catch{/* Account service is optional; offline training remains available. */}
    } catch {
      // Never initialise empty records over a damaged/unavailable native store.
      root.render(<main style={{padding:24,color:"white",fontFamily:"system-ui"}}><h1>Training records unavailable</h1><p>Your records have not been replaced. Close and reopen the app to retry.</p></main>);
      return;
    } finally {
      clearTimeout(slowTimer);
    }
  }
  root.render(<React.StrictMode><App /></React.StrictMode>);
  if (import.meta.env.MODE !== "native") keepUpToDate();
}
boot();
