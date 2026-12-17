// node shoot.cjs <out dir> <name> [<name> ...]: each glb/<name>.glb drawn front and back on a clear background, 280 x 630
const NM = "/opt/npm-tools/node_modules", { chromium } = require(NM + "/playwright"), fs = require("fs"), path = require("path"), http = require("http");
const [out, ...names] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const root = "/tmp/bm", types = { ".html": "text/html", ".js": "text/javascript", ".glb": "model/gltf-binary", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(Number(process.env.PORT || 8797), async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const n of names) for (const [side, az] of [["front", Math.PI / 2], ["back", -Math.PI / 2]]) {
    const p = await b.newPage({ viewport: { width: 140, height: 411 }, deviceScaleFactor: 2 });
    const errs = []; p.on("pageerror", (e) => errs.push(String(e).slice(0, 150)));
    await p.goto(`http://localhost:${process.env.PORT || 8797}/page.html?embed=1&ex=glb/${n}&az=${az}&el=0.04${process.env.MASK ? "&mask=1" : ""}`);
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 500 });
    await p.evaluate(() => { window.__plain(); window.__frozen = true; window.__seek(0); });
    await p.waitForTimeout(1500);
    const url = await p.evaluate(() => document.querySelector("#stage canvas").toDataURL("image/png"));
    fs.writeFileSync(path.join(out, `${n}-${side}.png`), Buffer.from(url.split(",")[1], "base64"));
    console.log(n, side, errs.length ? errs.join(" | ") : "ok");
    await p.close();
  }
  await b.close(); srv.close();
});
