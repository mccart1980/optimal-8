import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, waitFor, cleanup } from "@testing-library/react";

/* the body map drawn with the muscle body: the drawing itself needs a real phone's WebGL 2, so here
   the body and the drawing are stood in for, and what's checked is what the map asks for and shows */
const h = vi.hoisted(() => ({ fake: null, draws: [] }));
vi.mock("./body-load.js", () => ({ getBody: () => Promise.resolve({ standIn: true }) }));
vi.mock("./figure-gl.js", async (orig) => Object.assign({}, await orig(), { renderer: (canvas, clear) => (h.fake ? h.fake(canvas, clear) : null) }));

import { MAP_BODY, bodyNames, MAP_INK, canMuscleMap, muscleMap, muscleMapNow } from "./muscle-map.js";
import { MUSCLE_WORDS } from "./gymday.js";
import { body, restJ, workOf, workNames } from "./anatomy.js";
import { INK } from "./figure-gl.js";
import { BodyMap, MAP_BEAT } from "./gym.jsx";

const B = body(restJ());
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const pretend = () => {
  globalThis.WebGL2RenderingContext = function () {};
  h.draws = [];
  h.fake = (canvas, clear) => ({ gl: { getExtension: () => null }, draw: (s) => { h.draws.push(Object.assign({ clear }, s)); } });
  HTMLCanvasElement.prototype.toDataURL = function () { return "data:image/png;base64," + h.draws.length; };
};
afterEach(() => { cleanup(); delete globalThis.WebGL2RenderingContext; h.fake = null; });

describe("the body map's muscles on the muscle body", () => {
  it("every group the map can name has its muscles on the body, and no more", () => {
    expect(Object.keys(MAP_BODY).sort()).toEqual(Object.keys(MUSCLE_WORDS).sort());
  });
  it("every name it gives is one the muscle body knows", () => {
    const known = workNames(B);
    Object.keys(MAP_BODY).forEach((g) => bodyNames([g]).forEach((n) => expect(known[n], g + " → " + n).toBe(1)));
  });
  it("each group colours some of the body red, on both sides", () => {
    Object.keys(MAP_BODY).forEach((g) => {
      const c = workOf(B, bodyNames([g]), []), hit = B.muscles.filter((m, i) => c[i] === 2);
      expect(hit.length, g).toBeGreaterThan(0);
      expect(hit.some((m) => m.side === "R") && hit.some((m) => m.side === "L"), g + " both sides").toBe(true);
    });
  });
  it("the key under the pictures is in the pictures' own red and pink", () => {
    expect(MAP_INK.main).toBe(hex(INK.hot));
    expect(MAP_INK.also).toBe(hex(INK.also));
  });
});

describe("the body map on the page", () => {
  it("without WebGL 2 (or here) it's the flat map, as before", () => {
    expect(canMuscleMap()).toBe(false);
    const { container } = render(<BodyMap main={["quads"]} also={["hamstrings"]} title="What today works" />);
    expect(container.querySelector("[data-map-body]")).toBeNull();
    expect(container.querySelectorAll('[data-lit="main"]').length).toBeGreaterThan(0);
  });

  it("with it, an immediate highlighted human fallback, then the muscle body in front and back", async () => {
    pretend();
    const { container, getByRole, rerender } = render(<BodyMap main={["quads", "glutes"]} also={["hamstrings"]} title="What today works" />);
    expect(container.querySelectorAll('svg[role="img"]').length).toBe(2);
    expect(container.querySelectorAll('[data-muscle="quads"][data-lit="main"]').length).toBeGreaterThan(0);
    await waitFor(() => expect(container.querySelectorAll('[data-map-body="drawn"]').length).toBe(2));
    expect(container.querySelector('[data-lit]')).toBeNull();
    expect(getByRole("img", { name: "Front of the body: quads, glutes worked" })).toBeTruthy();
    expect(getByRole("img", { name: "Back of the body: quads, glutes worked" })).toBeTruthy();
    container.querySelectorAll('[data-map-body="drawn"]').forEach((side) => {
      const im = side.querySelectorAll("img");
      expect(im.length).toBe(2);
      expect(im[0].style.animation).toBe("");
      /* a browser writes the animation back in its own order: read its parts */
      expect([/\bmapBeat\b/, /\b1\.8s\b/, /\binfinite\b/].every((r) => r.test(im[1].style.animation)), MAP_BEAT).toBe(true);
      expect(im[0].getAttribute("src")).not.toBe(im[1].getAttribute("src"));
    });
    const sw = (k) => container.querySelector('[data-testid="map-' + k + '"] span').style.background;
    expect([sw("main"), sw("also")]).toEqual(["rgb(240, 68, 58)", "rgb(217, 119, 108)"]);
    // When the day changes, do not flash the previous day's studio figure.
    rerender(<BodyMap main={["glutes"]} also={[]} title="What today works" />);
    expect(container.querySelectorAll('svg[role="img"]').length).toBe(2);
    expect(container.querySelectorAll('[data-muscle="quads"][data-lit="main"]').length).toBe(0);
    expect(container.querySelectorAll('[data-muscle="glutes"][data-lit="main"]').length).toBeGreaterThan(0);
    await waitFor(()=>expect(container.querySelectorAll('[data-map-body="drawn"]').length).toBe(2));
  });

  it("it's drawn four times, bare: the front and the back, each with the main work red and at rest", async () => {
    pretend();
    const pics = await muscleMap(["chest"], ["triceps"]);
    expect(h.draws.length).toBe(4);
    h.draws.forEach((s) => { expect(s.bare).toBe(true); expect(s.clear).toBe(true); expect(s.body).toEqual({ standIn: true }); });
    const front = h.draws[0].eye[0] - h.draws[0].aim[0], back = h.draws[2].eye[0] - h.draws[2].aim[0];
    expect(front).toBeGreaterThan(3); expect(back).toBeLessThan(-3);
    const red = h.draws[0].work, rest = h.draws[1].work, nm = B.muscles.length;
    const chest = B.muscles.map((m, i) => (m.group === "chest" ? i : -1)).filter((i) => i >= 0), tri = B.muscles.map((m, i) => (m.group === "triceps" ? i : -1)).filter((i) => i >= 0);
    chest.forEach((i) => { expect(red[i]).toBe(2); expect(rest[i]).toBe(0); });
    tri.forEach((i) => { expect(red[i]).toBe(1); expect(rest[i]).toBe(1); });
    expect(Array.from(red.slice(0, nm)).filter((v) => v === 2).length).toBe(chest.length);
    expect(Object.keys(pics)).toEqual(["front", "back"]);
    expect(muscleMapNow(["chest"], ["triceps"])).toBe(pics);
  });

  it("a phone that can't draw it gets the flat map, and tries again the next time", async () => {
    globalThis.WebGL2RenderingContext = function () {};
    const { container } = render(<BodyMap main={["calves"]} also={[]} title="What today works" />);
    await waitFor(() => expect(container.querySelectorAll('[data-lit="main"]').length).toBeGreaterThan(0));
    expect(container.querySelector("[data-map-body]")).toBeNull();
    expect(muscleMapNow(["calves"], [])).toBeNull();
    pretend();
    await expect(muscleMap(["calves"], [])).resolves.toHaveProperty("front");
  });
});
