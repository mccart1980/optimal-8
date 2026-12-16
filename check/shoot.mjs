/* screenshots of the routine runner at the moments that matter */
import { chromium } from "playwright";
const base = "http://127.0.0.1:4180/runner.html";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 1100 }, deviceScaleFactor: 2 });
const errors = [];
async function open(qs) {
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await p.clock.install(); await p.goto(base + "?" + qs); await p.waitForSelector("[data-testid=routine-runner]"); return p; }
const shot = (p, n) => p.screenshot({ path: "check/shots/" + n + ".png", fullPage: true });
let p = await open("set=practice&at=0&sound=0"); await shot(p, "1-first-card-sound-off"); await p.close();
p = await open("set=practice&at=2&sound=1&mode=loud"); await shot(p, "2-long-line-ready");
await p.getByRole("button", { name: "START" }).click(); await p.clock.runFor(2000); await shot(p, "3-get-into-position");
await p.getByRole("button", { name: "I'm ready, start the clock" }).click(); await p.clock.runFor(36000); await shot(p, "4-keep-moving-10-left"); await p.close();
p = await open("set=range&at=0&sound=1&mode=loud"); await p.getByRole("button", { name: "START" }).click();
await p.clock.runFor(16000); await p.clock.runFor(46000); await shot(p, "5-hold-halfway");
await p.clock.runFor(46000); await shot(p, "6-other-side-10s"); await p.close();
console.log("errors:", JSON.stringify(errors));
await b.close();
