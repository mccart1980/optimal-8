import React, { useState } from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, within, cleanup, waitFor } from "@testing-library/react";
import { WeekAgainstCard, BestSetsCard, WeightCard } from "./progress.jsx";
import { Fld } from "./ui.jsx";
import { weightTrend } from "./weight.js";

/* BRIEF 67 · on the screen: the weight box, this week against last, the best sets, the week's average weight */

afterEach(() => cleanup());
const mode = (id) => (id === "chin" ? "add" : id === "dip_bw" ? "bw" : "kg");
const S = (w, r, ok) => ({ w: w == null ? undefined : String(w), r: String(r), ok: ok !== false });
let n = 0; const LOG = {};
const put = (d, id, sets, name) => { n++; LOG["mSw" + n + "-mon-" + id] = Object.assign({ sets, d }, name ? { n: name } : {}); };
put("2026-11-23", "bench", [S(80, 6)], "Bench press");
put("2026-12-01", "bench", [S(80, 6), S(82.5, 5)]);
put("2026-12-08", "bench", [S(82.5, 6)]);
put("2026-12-14", "bench", [S(85, 6), S(70, 10)]);
put("2026-12-09", "squat", [S(100, 5)], "Back squat");
put("2026-12-15", "squat", [S(100, 5)]);
put("2026-12-08", "chin", [S(10, 5)], "Weighted chin-up");
put("2026-12-16", "chin", [S(12.5, 5)]);
const TREND = weightTrend({ "2026-12-08": 78.2, "2026-12-07": 78.0, "2026-12-06": 78.1, "2026-12-16": 77.8, "2026-12-15": 77.6, "2026-12-14": 77.7 }, "2026-12-16");
const WEIGHTS = [["2026-12-06", 78.1], ["2026-12-07", 78.0], ["2026-12-08", 78.2], ["2026-12-14", 77.7], ["2026-12-15", 77.6], ["2026-12-16", 77.8]].map(([d, kg]) => ({ d, kg }));
const props = { log: LOG, isoOf: () => null, today: "2026-12-16", modeOf: mode, nameOf: (id) => id, bw: 80 };
const row = (id) => document.querySelector('[data-week-row="' + id + '"]');

describe("the weight box", () => {
  function Box() { const [v, setV] = useState("0"); return <Fld v={v} on={setV} ph="kg" />; }
  it("tapping it selects what's in it, so the number typed replaces it", async () => {
    render(<Box />); const box = screen.getByPlaceholderText("kg");
    box.focus(); fireEvent.focus(box);
    await waitFor(() => expect([box.selectionStart, box.selectionEnd]).toEqual([0, 1]));
  });
  it("06 is kept as 6", () => {
    render(<Box />); const box = screen.getByPlaceholderText("kg");
    fireEvent.change(box, { target: { value: "06" } }); expect(box.value).toBe("6");
    fireEvent.change(box, { target: { value: "0.5" } }); expect(box.value).toBe("0.5");
  });
  it("a box for words isn't touched", () => {
    function Words() { const [v, setV] = useState(""); return <Fld v={v} on={setV} ph="name" type="text" />; }
    render(<Words />); const box = screen.getByPlaceholderText("name");
    fireEvent.change(box, { target: { value: "007" } }); expect(box.value).toBe("007");
  });
});

describe("this week against last", () => {
  it("days, sets and kilos, each with last week up to the same day; the average weight; the new bests", () => {
    render(<WeekAgainstCard {...props} trend={TREND} />);
    const card = screen.getByTestId("week-vs-last");
    expect(card.textContent).toMatch(/This week against last/);
    expect(row("days").textContent).toMatch(/Days trained3last week 2/);
    expect(row("sets").textContent).toMatch(/Sets done4last week 3/);
    expect(row("kg").textContent).toMatch(/Weight lifted1,773 kglast week 1,045 kg/);
    expect(row("weight").textContent).toBe("Body weight, seven-morning average77.7 kgDown 0.4 kg in a week");
    const bests = within(screen.getByTestId("week-bests"));
    expect(bests.getByText("2 new best sets this week")).toBeTruthy();
    expect(document.querySelector('[data-week-best="bench"]').textContent).toBe("★ Bench press · 85 kg × 6 (was 82.5 kg × 6)");
    expect(document.querySelector('[data-week-best="chin"]').textContent).toBe("★ Weighted chin-up · +12.5 kg × 5 (was +10 kg × 5)");
  });
  it("nothing ticked this week or last: says so", () => {
    render(<WeekAgainstCard {...props} log={{}} trend={weightTrend({}, "2026-12-16")} />);
    expect(screen.getByTestId("week-none").textContent).toBe("No sets ticked this week or last yet.");
    expect(row("weight")).toBeNull(); expect(screen.queryByTestId("week-bests")).toBeNull();
  });
});

describe("the last four weeks' best sets", () => {
  it("four weeks across, each lift's best set in each, ★ where it beat every set before", () => {
    render(<BestSetsCard {...props} />);
    const card = screen.getByTestId("best-sets");
    expect([...card.querySelectorAll("[data-best-lift]")].map((e) => e.getAttribute("data-best-lift"))).toEqual(["bench", "squat", "chin"]);
    expect(card.textContent).toMatch(/23 Nov30 Nov7 DecThis week/);
    const cells = (id) => [...card.querySelector('[data-best-lift="' + id + '"]').querySelectorAll("[data-best-cell]")];
    expect(cells("bench").map((c) => c.getAttribute("data-best-cell"))).toEqual(["set", "star", "star", "star"]);
    expect(cells("bench").map((c) => c.textContent)).toEqual(["80× 6", "★82.5× 5", "★82.5× 6", "★85× 6"]);
    expect(cells("chin").map((c) => c.textContent)).toEqual(["—", "—", "+10× 5", "★+12.5× 5"]);
  });
  it("nothing logged: no card", () => {
    const { container } = render(<BestSetsCard {...props} log={{}} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("the weight card's week", () => {
  it("the seven-morning average under the chart, as TODAY works it out", () => {
    render(<WeightCard rows={WEIGHTS} goal={76} today="2026-12-16" onAdd={() => {}} trend={TREND} />);
    expect(screen.getByTestId("weight-week").textContent).toBe("Seven-morning average77.7 kgDown 0.4 kg in a week");
  });
  it("fewer than three mornings: how many more it needs", () => {
    render(<WeightCard rows={[{ d: "2026-12-16", kg: 77.8 }]} goal={76} today="2026-12-16" onAdd={() => {}} trend={weightTrend({ "2026-12-16": 77.8 }, "2026-12-16")} />);
    expect(screen.getByTestId("weight-week").textContent).toBe("Seven-morning average2 more mornings to go");
  });
  it("no mornings this week: nothing", () => {
    render(<WeightCard rows={[]} goal={76} today="2026-12-16" onAdd={() => {}} trend={weightTrend({}, "2026-12-16")} />);
    expect(screen.queryByTestId("weight-week")).toBeNull();
  });
});
