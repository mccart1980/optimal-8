// Only register exercises with their own clips.
// insets: a view whose approved clip carries its picture centred inside a wider dark frame, with the frame's
// and the picture's size in pixels. The viewer enlarges that clip on screen so its picture fills the stage
// like the others; the file itself is used exactly as supplied.
export const STUDIO_LIBRARY = Object.freeze({
  dip_bw: Object.freeze({folder: "studio/dip_bw-approved", defaultView: "quarter", views: ["quarter"], muscles: "CHEST / TRICEPS / FRONT DELTS"}),
  dip: Object.freeze({folder: "studio/dip", defaultView: "quarter", views: ["quarter"], muscles: "CHEST / TRICEPS / FRONT DELTS",
    insets: Object.freeze({ quarter: Object.freeze({ frame: [540, 680], picture: [276, 346] }) })}),
});
