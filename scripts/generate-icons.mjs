// Makes Fighter's icon at every size a phone asks for, from one picture:
// scripts/icon-minotaur.png, the minotaur bust (silver-grey on black, red eyes),
// 512 × 512. Nothing but Node's own tools: the picture is read, shrunk and
// written here.
//
//   node scripts/generate-icons.mjs        (or: npm run icons)
//
// To change the icon: replace scripts/icon-minotaur.png (512 × 512, on the plain
// black #0B0B0C), run this, and raise the ?v= on the icon links in index.html.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "public", "icons");
export const ART = path.join(HERE, "icon-minotaur.png");
export const GROUND = [11, 11, 12];                              // the picture's own black, #0B0B0C

/* the picture: a PNG of 8-bit colour, red green blue or with see-through, not interlaced */
export function readArt(file = ART) {
  const b = readFileSync(file);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], type = b[25], lace = b[28];
  if (depth !== 8 || (type !== 2 && type !== 6) || lace !== 0) throw new Error("icon picture must be an 8-bit, non-interlaced RGB or RGBA PNG");
  const ch = type === 6 ? 4 : 3, parts = [];
  for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i), t = b.toString("ascii", i + 4, i + 8); if (t === "IDAT") parts.push(b.subarray(i + 8, i + 8 + n)); i += 12 + n; }
  const raw = inflateSync(Buffer.concat(parts)), row = w * ch, px = Buffer.alloc(w * h * ch);
  for (let y = 0; y < h; y++) {                                  // undo each line's filter
    const f = raw[y * (row + 1)], src = y * (row + 1) + 1, dst = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= ch ? px[dst + x - ch] : 0, up = y ? px[dst - row + x] : 0, c = x >= ch && y ? px[dst - row + x - ch] : 0, v = raw[src + x];
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = up; else if (f === 3) p = (a + up) >> 1;
      else if (f === 4) { const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[dst + x] = (v + p) & 255;
    }
  }
  const rgb = new Float32Array(w * h * 3);                       // see-through parts sit on the black
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) {
    const al = ch === 4 ? px[i * 4 + 3] / 255 : 1;
    rgb[i * 3 + k] = px[i * ch + k] * al + GROUND[k] * (1 - al);
  }
  return { w, h, rgb };
}

/* shrink one way (a Lanczos filter, three lobes wide): n points along each line become m */
const lanczos = (x) => (x === 0 ? 1 : Math.abs(x) >= 3 ? 0 : (3 * Math.sin(Math.PI * x) * Math.sin((Math.PI * x) / 3)) / (Math.PI * Math.PI * x * x));
function shrink(src, w, h, m, across) {
  const n = across ? w : h, lines = across ? h : w, out = new Float32Array((across ? m * h : w * m) * 3), s = Math.max(1, n / m);
  for (let i = 0; i < m; i++) {
    const c = (i + 0.5) * (n / m) - 0.5, lo = Math.ceil(c - 3 * s), hi = Math.floor(c + 3 * s), wt = [];
    let sum = 0;
    for (let j = lo; j <= hi; j++) { const v = lanczos((j - c) / s); wt.push(v); sum += v; }
    for (let l = 0; l < lines; l++) {
      let r = 0, g = 0, b = 0;
      for (let j = lo, k = 0; j <= hi; j++, k++) {
        const jj = Math.min(n - 1, Math.max(0, j)), o = (across ? l * w + jj : jj * w + l) * 3, v = wt[k] / sum;
        r += src[o] * v; g += src[o + 1] * v; b += src[o + 2] * v;
      }
      const o = (across ? l * m + i : i * w + l) * 3;
      out[o] = r; out[o + 1] = g; out[o + 2] = b;
    }
  }
  return out;
}

/* one icon, `size` pixels square, every pixel solid. `scale` below 1 makes the
   minotaur smaller and stands him on the bottom edge, on the black, so his chest
   still runs off the bottom (the maskable icon) */
export function draw(size, scale = 1, art = readArt()) {
  const m = Math.round(size * scale);
  let a = art.rgb, w = art.w, h = art.h;
  if (m !== w || m !== h) { a = shrink(a, w, h, m, true); w = m; a = shrink(a, w, h, m, false); h = m; }
  const px = Buffer.alloc(size * size * 4), x0 = Math.round((size - m) / 2), y0 = size - m;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4, ax = x - x0, ay = y - y0, on = ax >= 0 && ax < m && ay >= 0 && ay < m;
    for (let k = 0; k < 3; k++) px[o + k] = on ? Math.min(255, Math.max(0, Math.round(a[(ay * m + ax) * 3 + k]))) : GROUND[k];
    px[o + 3] = 255;
  }
  return px;
}

/* a PNG file from raw pixels */
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, "ascii");
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}
export function png(size, px) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const row = size * 4 + 1, raw = Buffer.alloc(row * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * row + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/* The sizes. The phone rounds the corners itself, so every icon is a full
   square. The maskable one keeps the minotaur inside the middle four-fifths,
   which is all some Android launchers show. */
export const ICONS = [["apple-touch-icon.png", 180, 1], ["favicon-32.png", 32, 1], ["icon-192.png", 192, 1], ["icon-512.png", 512, 1], ["icon-maskable-512.png", 512, 0.8]];
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  const art = readArt();
  for (const [name, size, scale] of ICONS) {
    const file = png(size, draw(size, scale, art));
    writeFileSync(path.join(OUT, name), file);
    console.log("wrote public/icons/" + name + " (" + file.length + " bytes)");
  }
}
