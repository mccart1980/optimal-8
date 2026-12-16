/* the routine runner on its own, with the app's own styles, for checking how its cards look (not part of the app) */
import React from "react";
import { createRoot } from "react-dom/client";
import { RoutineRunner } from "../src/now.jsx";
import { primalCards } from "../src/routines.js";
import { FONTS } from "../src/ui.jsx";
import { ACT_CSS } from "../src/home.jsx";
const q = new URLSearchParams(location.search);
document.documentElement.setAttribute("data-theme", "dark");
const cards = primalCards(q.get("set") || "practice", 3, {});
createRoot(document.getElementById("root")).render(<div style={{ padding: "8px 16px 40px" }}>
  <style>{FONTS + ACT_CSS}</style>
  <RoutineRunner cards={cards} sound={q.get("sound") === "1"} soundMode={q.get("mode") || "mix"} onSound={() => {}} at={Number(q.get("at") || 0)} colour="#8B7CF6" />
</div>);
