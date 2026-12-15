/* Show me · Studio 3D: the exercises shown by the athlete model (public/athlete/athlete.glb),
   moved by the app's own move for the exercise. A pilot: the lateral raise only. */
export const ATHLETE_MODEL = "athlete/athlete.glb";

export const ATHLETE_LIBRARY = Object.freeze({
  lat_raise: Object.freeze({ defaultView: "front", views: Object.freeze(["front", "quarter", "side"]), muscles: "SIDE DELTOIDS", props: "dumbbells" }),
});
