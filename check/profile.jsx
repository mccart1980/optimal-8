/* the profile tool on its own, with the app's own styles, for checking how it looks (not part of the app) */
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { ProfileTool } from "../src/season-ui.jsx";
import { profileLifts } from "../src/velocity.js";
import { FONTS } from "../src/ui.jsx";
import { ACT_CSS } from "../src/home.jsx";
const q = new URLSearchParams(location.search);
document.documentElement.setAttribute("data-theme", "dark");
const CARDS = {
  bench: [{ id: "s_prof_bp", n: "Bench at five loads", s: "50 · 60 · 70 · 80 · 85% — two reps each" }],
  throw: [{ id: "s_prof_bt", n: "Bench throw at four loads", s: "20 · 30 · 40 · 50% of the bench — two reps each" }],
  trap: [{ id: "s_prof_tb", n: "Trap bar at five loads", s: "50 · 60 · 70 · 80 · 85% — two reps each" }, { id: "s_prof_tj", n: "Trap bar jump at four loads", s: "10 · 20 · 30 · 40% of the trap bar — two reps each" }],
};
const OLD_THROW = { bthrow: { drawn: "2026-11-23", points: [20, 30, 40, 50].map((load, i) => ({ load, speed: String([1.6, 1.45, 1.1, 0.8][i]) })) } };
const OLD = { bench: { drawn: "2026-11-23", points: [50, 60, 70, 80, 85].map((load, i) => ({ load, speed: String([1.02, 0.9, 0.76, 0.6, 0.52][i]) })) } };
function Harness() {
  const [pr, setPr] = useState(q.get("old") === "1" ? OLD : q.get("old") === "throw" ? OLD_THROW : {});
  window.__profiles = pr;
  const draw = q.get("draw") !== "0";
  const lifts = draw ? profileLifts(CARDS[q.get("card") || "bench"]) : [{ id: q.get("lift") || "squat" }];
  return <div><style>{FONTS + ACT_CSS}</style>
    <ProfileTool lifts={lifts} draw={draw} sound={true} profiles={pr} setProfiles={setPr} maxes={{ bench: 85, tbdl: 160, squat: 120 }} dayIso="2026-12-16" onClose={() => {}} /></div>;
}
createRoot(document.getElementById("root")).render(<Harness />);
