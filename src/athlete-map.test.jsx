import React from "react";
import fs from "fs";
import path from "path";
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MAP_GROUPS, ATHLETE_MAP_DIR, ATHLETE_INK, ATHLETE_PX, canAthleteMap } from "./athlete-map.js";
import { THUMB_IDS, THUMBS_DIR, hasThumb, thumbUrl } from "./thumbs.js";
import { MUSCLE_WORDS } from "./gymday.js";
import { MOVES } from "./moves.js";
import { STUDIO_GOOGLE } from "./studio-google.js";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { STUDIO_3D } from "./studio-3d.js";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
import { Still, hasStill } from "./gym.jsx";

/* (brief 79) the 3D athlete's body map and the new figures' small pictures */
const pub = (...p) => path.join(process.cwd(), "public", ...p);
afterEach(cleanup);

describe("the body map as the 3D athlete", () => {
  it("has a picture of every group the map can name", () => {
    expect([...MAP_GROUPS].sort()).toEqual(Object.keys(MUSCLE_WORDS).sort());
  });
  it("its pictures are all there, and nothing else: three shades and six group pictures for each side", () => {
    const want = [];
    ["front", "back"].forEach((s) => { ["grey", "red", "rose"].forEach((k) => want.push(s + "-" + k + ".webp")); for (let k = 0; k < Math.ceil(MAP_GROUPS.length / 3); k++) want.push(s + "-groups-" + k + ".png"); });
    expect(fs.readdirSync(pub(ATHLETE_MAP_DIR)).sort()).toEqual(want.sort());
    want.forEach((f) => expect(fs.statSync(pub(ATHLETE_MAP_DIR, f)).size, f).toBeGreaterThan(1000));
  });
  it("is the old map's size, and its key is red and a darker rose", () => {
    expect(ATHLETE_PX).toEqual([280, 630]);
    expect(ATHLETE_INK.main).toMatch(/^#[0-9a-f]{6}$/);
    expect(ATHLETE_INK.also).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("is not tried where the pictures can't be put together (here), so the page keeps the map it had", () => {
    expect(canAthleteMap()).toBe(false);
  });
});

describe("the new figures' small pictures", () => {
  it("every move Show me opens on a new figure has one, and only those", () => {
    const want = new Set([...Object.keys(STUDIO_UNIFORM), ...Object.keys(STUDIO_REPAIR_V1), "bench", ...Object.keys(STUDIO_LIBRARY), ...Object.keys(STUDIO_GOOGLE), ...STUDIO_3D]);
    expect([...THUMB_IDS].sort()).toEqual([...want].sort());
    THUMB_IDS.forEach((id) => expect(MOVES[id], id).toBeTruthy());
  });
  it("every picture is there, and nothing else", () => {
    expect(fs.readdirSync(pub(THUMBS_DIR)).sort()).toEqual(THUMB_IDS.map((id) => id + ".jpg").sort());
    THUMB_IDS.forEach((id) => expect(fs.statSync(pub(THUMBS_DIR, id + ".jpg")).size, id).toBeGreaterThan(2000));
  });
  it("a card shows the new figure's picture, turned round for the left side; a move without one keeps its drawing", () => {
    const { container, rerender } = render(<Still fig={{ id: "bear_walk" }} size={84} />);
    const im = container.querySelector("img[data-still='bear_walk']");
    expect(im).not.toBeNull();
    expect(im.getAttribute("src")).toBe(thumbUrl("bear_walk"));
    expect(im.getAttribute("width")).toBe("84");
    expect(im.style.transform).toBe("none");
    rerender(<Still fig={{ id: "bear_walk", flip: true }} size={84} />);
    expect(container.querySelector("img[data-still]").style.transform).toBe("scaleX(-1)");
    const drawn = Object.keys(MOVES).find((id) => !hasThumb(id) && MOVES[id] && typeof MOVES[id].at === "function");
    rerender(<Still fig={{ id: drawn }} size={84} />);
    expect(container.querySelector("svg[data-still]")).not.toBeNull();
    expect(hasStill({ id: "bear_walk" })).toBe(true);
  });
});
