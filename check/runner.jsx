/* the routine runner on its own, for checking how its cards look (not part of the app) */
import React from "react";
import { createRoot } from "react-dom/client";
import { RoutineRunner } from "../src/now.jsx";
import { primalCards } from "../src/routines.js";
const q = new URLSearchParams(location.search);
const cards = primalCards(q.get("set") || "practice", 3, {});
createRoot(document.getElementById("root")).render(
  <RoutineRunner cards={cards} sound={q.get("sound") === "1"} soundMode={q.get("mode") || "mix"} onSound={() => {}} at={Number(q.get("at") || 0)} colour="#8B7CF6" />);
