/* THE MORNING HEART-RATE ROW: what it says about one date.

   It reads the values saved for that exact date and says where they came from:
     Recorded  a reviewed sensor reading (strap or Apple Health) is saved for this date
     Manual    the athlete typed the number
     Skipped   the row was ticked with nothing saved
   Nothing is said when the row is untouched.

   This is a label on a to-do row and nothing more. It never feeds readiness: a sensor reading stays
   display-only until it is validated, and a blank is a blank, not an answer. The readiness check has
   its own first question for a morning with no number. */
import { hasSensorMorningField, morningSourceLabel } from "./native-morning-observation.js";

const filled = (rec, id) => String(rec?.[id] ?? "").trim() !== "";
/* a sensor value counts only when it is a real number saved with its source */
const sensorValue = (rec, id) => hasSensorMorningField(rec, id) && filled(rec, id) && Number.isFinite(Number(String(rec[id]).trim()));

export function morningRowState(rec, fields, ticked) {
  const ids = (fields || []).map((f) => f.id);
  const recorded = ids.filter((id) => sensorValue(rec, id));
  /* a typed value: filled, and not one the sensor put there */
  const manual = ids.filter((id) => filled(rec, id) && !hasSensorMorningField(rec, id));
  if (recorded.length) return { kind: "recorded", saved: true, line: "Recorded · " + morningSourceLabel(rec.nativeMorning[recorded[0]]) };
  if (manual.length) return { kind: "manual", saved: true, line: "Manual" };
  if (ticked) return { kind: "skipped", saved: false, line: "Skipped · no reading saved" };
  return { kind: "none", saved: false, line: "" };
}
/* the values the row shows: only ones that count. A blank or broken sensor field shows nothing. */
export const morningRowValues = (rec, fields) => (fields || [])
  .filter((f) => (hasSensorMorningField(rec, f.id) ? sensorValue(rec, f.id) : filled(rec, f.id)))
  .map((f) => f.n + " " + String(rec[f.id]).trim()).join(" · ");
