import { STUDIO_BATCH_1B } from "./studio-batch-1b.js";
import { STUDIO_BATCH_1C } from "./studio-batch-1c.js";

// Only register exercises with their own clips.
// insets: a view whose approved clip carries its picture centred inside a wider dark frame, with the frame's
// and the picture's size in pixels. The viewer enlarges that clip on screen so its picture fills the stage
// like the others; the file itself is used exactly as supplied. posterFramed: the poster has the same frame
// as the clip (it is enlarged with it); otherwise the poster is the picture alone.

// Batch 1B's four clips and their posters each carry a 300×300 picture centred in a 540×540 frame.
const BATCH_1B_INSET = Object.freeze({ frame: [540, 540], picture: [300, 300], posterFramed: true });
const framed = (entry) => Object.freeze({ ...entry, views: Object.freeze([...entry.views]),
  insets: Object.freeze(Object.fromEntries(entry.views.map((view) => [view, BATCH_1B_INSET]))) });
// Batch 1C's RDL fills its own 310×310 frame: shown as it is.
const asIs = (entry) => Object.freeze({ ...entry, views: Object.freeze([...entry.views]) });

export const STUDIO_LIBRARY = Object.freeze({
  dip_bw: Object.freeze({folder: "studio/dip_bw-approved", defaultView: "quarter", views: ["quarter"], muscles: "CHEST / TRICEPS / FRONT DELTS"}),
  dip: Object.freeze({folder: "studio/dip", defaultView: "quarter", views: ["quarter"], muscles: "CHEST / TRICEPS / FRONT DELTS",
    insets: Object.freeze({ quarter: Object.freeze({ frame: [540, 680], picture: [276, 346] }) })}),
  ...Object.fromEntries(Object.entries(STUDIO_BATCH_1B).map(([id, entry]) => [id, framed(entry)])),
  ...Object.fromEntries(Object.entries(STUDIO_BATCH_1C).map(([id, entry]) => [id, asIs(entry)])),
});
