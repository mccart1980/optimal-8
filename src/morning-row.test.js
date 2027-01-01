import { describe, it, expect } from "vitest";
import { morningRowState, morningRowValues } from "./morning-row.js";
import { applyMorningPair, clearMorningSensorFields, hasSensorMorningField } from "./native-morning-observation.js";
import { MORNING_REFERENCE_PROTOCOL } from "./performance-lab/guided-strap-capture.js";

/* Invented readings. */
const F = [{ id: "rhr", n: "Resting heart rate" }, { id: "hrv", n: "HRV" }];
const DAY = "2027-01-05", NOW = new Date(2027, 0, 5, 7, 0, 0).getTime();
const meta = (source, metric, unit, extra = {}) => ({ source, metric, unit, measuredAt: NOW - 60000, quality: "unvalidated-display-only", ...extra });
const strap = () => applyMorningPair({}, { rhr: 58, hrv: 61.2, metadata: { rhr: meta("chest-strap", "resting-heart-rate", "bpm", { protocol: MORNING_REFERENCE_PROTOCOL }), hrv: meta("chest-strap", "uncorrected-RR-RMSSD", "ms", { protocol: MORNING_REFERENCE_PROTOCOL }) } }, DAY, NOW);
const health = () => applyMorningPair({}, { rhr: 57, hrv: 48, metadata: { rhr: meta("apple-health", "resting-heart-rate", "bpm"), hrv: meta("apple-health", "SDNN", "ms") } }, DAY, NOW);

describe("the morning heart-rate row says where the numbers came from", () => {
  it("nothing saved and not ticked: it says nothing", () => {
    for (const rec of [undefined, null, {}, { rhr: "", hrv: "  " }, { kg: "78.2" }]) expect(morningRowState(rec, F, false, DAY)).toEqual({ kind: "none", saved: false, line: "" });
  });
  it("ticked with nothing saved is Skipped, and is never a saved reading", () => {
    expect(morningRowState({}, F, true, DAY)).toEqual({ kind: "skipped", saved: false, line: "Skipped · no reading saved" });
    expect(morningRowState({ rhr: " " }, F, true, DAY).kind).toBe("skipped");
    expect(morningRowValues({}, F, DAY)).toBe("");
  });
  it("a typed number is Manual, ticked or not", () => {
    expect(morningRowState({ rhr: "62" }, F, false, DAY)).toEqual({ kind: "manual", saved: true, line: "Manual" });
    expect(morningRowState({ rhr: "62", hrv: "49" }, F, true, DAY).kind).toBe("manual");
    expect(morningRowValues({ rhr: "62", hrv: "49" }, F, DAY)).toBe("Resting heart rate 62 · HRV 49");
    expect(morningRowValues({ hrv: "49" }, F, DAY)).toBe("HRV 49");
  });
  it("a reviewed sensor reading is Recorded, with its source", () => {
    const s = strap(); expect(hasSensorMorningField(s, "rhr")).toBe(true);
    expect(morningRowState(s, F, false, DAY)).toEqual({ kind: "recorded", saved: true, line: "Recorded · Chest strap" }); expect(morningRowValues(s, F, DAY)).toBe("Resting heart rate 58 · HRV 61.2");
    const h = health(); expect(morningRowState(h, F, false, DAY)).toEqual({ kind: "recorded", saved: true, line: "Recorded · Apple Health" });
    expect(morningRowValues(h, F, DAY)).toBe("Resting heart rate 57 · HRV 48");
    /* a hand-built sensor record reads the same way */
    const made = { rhr: "58", hrv: "61.2", nativeMorning: { rhr: meta("chest-strap", "resting-heart-rate", "bpm"), hrv: meta("chest-strap", "uncorrected-RR-RMSSD", "ms") } };
    expect(morningRowState(made, F, true, DAY)).toEqual({ kind: "recorded", saved: true, line: "Recorded · Chest strap" });
  });
  it("a blank or broken sensor field is not a reading: nothing is shown for it and it is not Recorded", () => {
    const blank = { rhr: "", hrv: "", nativeMorning: { rhr: meta("chest-strap", "resting-heart-rate", "bpm"), hrv: meta("chest-strap", "uncorrected-RR-RMSSD", "ms") } };
    expect(morningRowState(blank, F, false, DAY)).toEqual({ kind: "none", saved: false, line: "" });
    expect(morningRowState(blank, F, true, DAY).kind).toBe("skipped");
    expect(morningRowValues(blank, F, DAY)).toBe("");
    const broken = { rhr: "abc", hrv: "", nativeMorning: { rhr: meta("chest-strap", "resting-heart-rate", "bpm") } };
    expect(morningRowState(broken, F, false, DAY).kind).toBe("none"); expect(morningRowValues(broken, F, DAY)).toBe("");
    /* a sensor field is never read as a typed one */
    expect(morningRowState({ rhr: "58", nativeMorning: { rhr: meta("apple-health", "resting-heart-rate", "bpm") } }, F, false, DAY).kind).toBe("recorded");
  });
  it("clearing the sensor reading takes the row back to nothing", () => {
    const cleared = clearMorningSensorFields(health());
    expect(morningRowState(cleared, F, false, DAY).kind).toBe("none"); expect(morningRowValues(cleared, F, DAY)).toBe("");
  });
  it("with no wearable there is one field, and it is Manual or Skipped", () => {
    const one = [F[0]];
    expect(morningRowState({ rhr: "60" }, one, false, DAY).line).toBe("Manual");
    expect(morningRowState({ hrv: "50" }, one, true, DAY).kind).toBe("skipped");
  });
});

describe("restored provenance never promotes absent or damaged tags",()=>{
 const valid=meta("apple-health","resting-heart-rate","bpm");
 it.each([null,{...valid,source:"unknown"},{...valid,metric:"SDNN"},{...valid,unit:"ms"},{...valid,quality:"unknown"},{...valid,measuredAt:NOW-86400000},{...valid,measuredAt:"wrong"}])("invalid labelled value stays unavailable: %j",tag=>{
  const r={rhr:"58",nativeMorning:{rhr:tag}};
  expect(morningRowState(r,F,false,DAY).kind).toBe("none");
  expect(morningRowState(r,F,true,DAY).kind).toBe("skipped");
  expect(morningRowValues(r,F,DAY)).toBe("");
 });
 it("rejects wrong-day tag, out-of-range or nonnumeric manual and missing date",()=>{
  expect(morningRowValues(health(),F,"2027-01-06")).toBe("");
  expect(morningRowValues(health(),F)).toBe("");
  for(const rec of [{rhr:"abc"},{rhr:"251"},{hrv:"-1"},{rhr:"1e2"},{hrv:"2501"}]){
   expect(morningRowState(rec,F,false,DAY).kind).toBe("none");expect(morningRowValues(rec,F,DAY)).toBe("");
  }
 });
 it("represents mixed sources without attributing manual or another source to the first sensor",()=>{
  const h=health(),mixed={rhr:h.rhr,hrv:"48",nativeMorning:{rhr:h.nativeMorning.rhr}};
  expect(morningRowState(mixed,F,false,DAY)).toEqual({kind:"mixed",saved:true,line:"Mixed readings"});
  expect(morningRowValues(mixed,F,DAY)).toBe("Resting heart rate 57 · HRV 48");
  const both={...h,nativeMorning:{rhr:h.nativeMorning.rhr,hrv:strap().nativeMorning.hrv}};
  expect(morningRowState(both,F,false,DAY).kind).toBe("mixed");
  const bad={rhr:"57",hrv:"48",nativeMorning:{hrv:null}};
  expect(morningRowState(bad,F,false,DAY).kind).toBe("manual");
  expect(morningRowValues(bad,F,DAY)).toBe("Resting heart rate 57");
 });
});
