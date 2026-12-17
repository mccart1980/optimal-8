const NM = "/opt/npm-tools/node_modules", { chromium } = require(NM + "/playwright"), fs = require("fs"), path = require("path"), http = require("http");
const ids = JSON.parse(fs.readFileSync("/tmp/ids.json", "utf8")), T = ids.timing, list = process.argv.slice(2), PORT = Number(process.env.PORT);
const root = "/tmp/s3p";
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".html") ? "text/html" : "application/octet-stream" }); r.end(d); }); }).listen(PORT, async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 256, height: 352 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("pageerror", String(e).slice(0, 200)));
  await p.goto(`http://localhost:${PORT}/index.html?embed=1&ex=${list[0]}`);
  await p.addStyleTag({ content: ".hint,.badge,#loading{display:none!important}" });
  for (const id of list) {
    await p.evaluate((id) => { window.__frozen = false; window.__show(id); }, id);
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 300000, polling: 500 });
    const t = (T[id].stillAt != null ? T[id].stillAt : 0.5) * (T[id].dur || 1);
    await p.evaluate((t) => { window.__seek(t); window.__frozen = true; }, t);
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => window.__fit(0.84));
    await p.waitForTimeout(2500);
    await p.locator("#stage canvas").screenshot({ path: `/tmp/thumbs/raw/${id}.png` });
    console.log(id, t.toFixed(2), JSON.stringify(r));
  }
  await b.close(); srv.close();
});
