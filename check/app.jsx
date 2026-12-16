/* the whole app, for clicking through a day in a browser (not part of the app) */
import React from "react";
import { createRoot } from "react-dom/client";
import "../src/storage.js";
import App from "../src/App.jsx";
createRoot(document.getElementById("root")).render(<App />);
