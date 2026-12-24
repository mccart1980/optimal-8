import React from "react";
import { createRoot } from "react-dom/client";
import "./storage.js";
import App from "./App.jsx";
import { keepUpToDate } from "./update.js";

async function boot() {
  const root = createRoot(document.getElementById("root"));
  if (import.meta.env.MODE === "native") {
    try {
      const { installNativeStorage } = await import("./native-storage.js");
      const store=await installNativeStorage();
      try{const {initNativeAccountRuntime}=await import("./native-account-runtime.js");initNativeAccountRuntime(store);}catch{/* Account service is optional; offline training remains available. */}
    } catch {
      // Never initialise empty records over a damaged/unavailable native store.
      root.render(<main style={{padding:24,color:"white",fontFamily:"system-ui"}}><h1>Training records unavailable</h1><p>Your records have not been replaced. Close and reopen the app to retry.</p></main>);
      return;
    }
  }
  root.render(<React.StrictMode><App /></React.StrictMode>);
  if (import.meta.env.MODE !== "native") keepUpToDate();
}
boot();
