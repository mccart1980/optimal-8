"""STUDIO RENDER LAB — packs the live 3D viewer for the whole library: every exercise's .glb, with the parts they share
(the athlete, his skin pictures, the plates) kept once.

python3 render-lab/tools/pack_library.py <out dir> <id>.glb [<id>.glb ...]

Writes <out dir>/index.html (viewer/index.html, the gym inside it, the exercises in a list to pick from),
<out dir>/shared.js (every piece of a .glb that more than one exercise uses, once) and one ex-<id>.js per exercise
(the rest of its .glb). The page rebuilds each .glb byte for byte before opening it, so what's drawn is exactly the
checked file. Each exercise is opened only when it's picked.
"""
import base64
import hashlib
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack_viewer import small_picture, ASSETS, LAB  # noqa: E402


def split(path):
    raw = open(path, "rb").read()
    magic, ver, total = struct.unpack("<4sII", raw[:12])
    assert magic == b"glTF" and ver == 2 and total == len(raw), path
    n, kind = struct.unpack("<I4s", raw[12:20])
    assert kind == b"JSON"
    js = raw[20:20 + n]
    m, kind2 = struct.unpack("<I4s", raw[20 + n:28 + n])
    assert kind2 == b"BIN\x00"
    bin_ = raw[28 + n:28 + n + m]
    return raw, js, bin_


def glb(js, bin_):
    return (struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack("<I4s", len(js), b"JSON") + js +
            struct.pack("<I4s", len(bin_), b"BIN\x00") + bin_)


def main():
    out, paths = sys.argv[1], sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    parts, uses = {}, {}
    for p in paths:
        raw, js, bin_ = split(p)
        views = json.loads(js)["bufferViews"]
        cuts = sorted({0, len(bin_)} | {v.get("byteOffset", 0) for v in views} | {v.get("byteOffset", 0) + v["byteLength"] for v in views})
        pieces = []
        for a, b in zip(cuts, cuts[1:]):
            h = hashlib.sha1(bin_[a:b]).hexdigest()[:16]
            parts[h] = bin_[a:b]
            uses.setdefault(h, set()).add(p)
            pieces.append(h)
        parts_of = {"js": js, "pieces": pieces, "raw": raw}
        uses.setdefault("__ex", {})[p] = parts_of
    exes = uses.pop("__ex")
    # shared.js is fetched whichever exercise is opened, so it holds only what at least half of them use (the athlete,
    # his skin). A piece two or three exercises have in common (a move's two levels colour the same muscles) stays in
    # each one's own file: a phone opening one exercise never downloads the others' pieces
    shared = {h for h, ps in uses.items() if len(ps) >= max(2, (len(paths) + 1) // 2)}
    # every .glb rebuilds byte for byte from its pieces
    for p, e in exes.items():
        assert glb(e["js"], b"".join(parts[h] for h in e["pieces"])) == e["raw"], p
    open(os.path.join(out, "shared.js"), "w").write("window.__BLOB = window.__BLOB || {};\n" + "".join(
        f'window.__BLOB["{h}"] = "{base64.b64encode(parts[h]).decode()}";\n' for h in sorted(shared)))
    exercises = []
    for p, e in exes.items():
        eid = os.path.splitext(os.path.basename(p))[0]
        meta = json.loads(e["js"]).get("extras", {})
        exercises.append({"id": eid, "label": meta.get("name", eid)})
        own = {h: base64.b64encode(parts[h]).decode() for h in dict.fromkeys(e["pieces"]) if h not in shared}
        pk = {"json": base64.b64encode(e["js"]).decode(), "pieces": e["pieces"], "own": own}
        open(os.path.join(out, f"ex-{eid}.js"), "w").write(f'window.__PK = window.__PK || {{}}; window.__PK["{eid}"] = {json.dumps(pk, separators=(",", ":"))};\n')
    exercises.sort(key=lambda x: x["label"].lower())
    gym = json.load(open(os.path.join(ASSETS, "gym.json")))
    gym["textures"] = {n: small_picture(n) for n in ("gym_floor_color", "gym_floor_normal", "gym_floor_rough", "gym_wall_color", "gym_wall_normal")}
    page = open(os.path.join(LAB, "viewer", "index.html")).read()
    data = (f'<script type="application/json" id="exercises">{json.dumps(exercises)}</script>\n'
            f'<script type="application/json" id="gym">{json.dumps(gym, separators=(",", ":"))}</script>\n')
    page = page.replace('<script type="module">', data + '<script type="module">', 1)
    # every pack asks for its own files by a stamp of what is in them, so a phone or a browser never puts a file kept
    # from an older pack beside a new one (the app passes its own version in the address, which is used instead)
    stamp = hashlib.sha1(("|".join(sorted(shared)) + "|" + "|".join(sorted(h for e in exes.values() for h in e["pieces"]))).encode()).hexdigest()[:10]
    oldv = 'const VQ = Q.get("v") ? "?v=" + encodeURIComponent(Q.get("v")) : "";'
    assert page.count(oldv) == 1, "version query"
    page = page.replace(oldv, f'const VQ = "?v=" + encodeURIComponent(Q.get("v") || "{stamp}");')
    # the file: rebuilt from the shared pieces and the exercise's own
    old = '      const have = () => { const b = window.__GLB && window.__GLB[id]; if (!b) return false; ok(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer); return true; };'
    new = ('      const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));\n'
           '      const have = () => { const k = window.__PK && window.__PK[id], B = window.__BLOB; if (!k || !B) return false;\n'
           '        const js = bytes(k.json), ps = k.pieces.map((h) => bytes(k.own[h] || B[h]));\n'
           '        const bn = ps.reduce((a, p) => a + p.length, 0), out = new Uint8Array(28 + js.length + bn), dv = new DataView(out.buffer);\n'
           '        dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);\n'
           '        dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);\n'
           '        dv.setUint32(20 + js.length, bn, true); dv.setUint32(24 + js.length, 0x004E4942, true);\n'
           '        let at = 28 + js.length; for (const p of ps) { out.set(p, at); at += p.length; }\n'
           '        ok(out.buffer); return true; };')
    assert page.count(old) == 1
    page = page.replace(old, new)
    old2 = '      const sc = document.createElement("script"); sc.src = "ex-" + id + ".js"; sc.onload = () => { if (!have()) no(new Error("no file for " + id)); }; sc.onerror = no; document.head.append(sc);'
    new2 = ('      const load = (src) => new Promise((y, n) => { const sc = document.createElement("script"); sc.src = src; sc.onload = y; sc.onerror = n; document.head.append(sc); });\n'
            '      (window.__BLOB ? Promise.resolve() : load("shared.js" + VQ)).then(() => load("ex-" + id + ".js" + VQ)).then(() => { if (!have()) no(new Error("no file for " + id)); }, no);')
    assert page.count(old2) == 1
    page = page.replace(old2, new2)
    # a list to pick from: too many exercises for a row of buttons
    old3 = ('const pick = document.getElementById("pick");\n'
            'if (EXERCISES.length > 1) {\n'
            '  pick.style.setProperty("--n", EXERCISES.length);\n'
            '  for (const ex of EXERCISES) {\n'
            '    const b = document.createElement("button"); b.textContent = ex.label; b.dataset.id = ex.id; b.onclick = () => show(ex.id); pick.append(b);\n'
            '  }\n'
            '}\n')
    new3 = ('const pick = document.getElementById("pick");\n'
            'const sel = document.createElement("select"); sel.id = "list"; sel.setAttribute("aria-label", "Exercise");\n'
            'for (const ex of EXERCISES) { const o = document.createElement("option"); o.value = ex.id; o.textContent = ex.label; sel.append(o); }\n'
            'const step = (d) => { const i = EXERCISES.findIndex((e) => e.id === current); const n = EXERCISES[(i + d + EXERCISES.length) % EXERCISES.length]; if (n) show(n.id); };\n'
            'const prev = document.createElement("button"); prev.textContent = "◀"; prev.setAttribute("aria-label", "Previous exercise"); prev.onclick = () => step(-1);\n'
            'const next = document.createElement("button"); next.textContent = "▶"; next.setAttribute("aria-label", "Next exercise"); next.onclick = () => step(1);\n'
            'sel.onchange = () => show(sel.value);\n'
            'pick.classList.add("listed"); pick.append(prev, sel, next);\n'
            'setInterval(() => { if (!loading && current && sel.value !== current) sel.value = current; }, 300);\n'
            'document.getElementById("count").textContent = EXERCISES.length + " exercises";\n')
    assert page.count(old3) == 1, "pick block"
    page = page.replace(old3, new3)
    old4 = 'GYM = g; buildGym(); show(EXERCISES[0].id);'
    assert page.count(old4) == 1, "first show"
    page = page.replace(old4, 'GYM = g; buildGym(); const want = Q.get("ex"); show((EXERCISES.find((e) => e.id === want) || EXERCISES[0]).id);')
    old5 = '  .pick:empty { display: none; }'
    assert page.count(old5) == 1
    page = page.replace(old5, old5 + '\n  .pick.listed { grid-template-columns: 56px 1fr 56px; }\n'
                        '  .pick select { appearance: none; -webkit-appearance: none; min-height: 48px; border-radius: 14px; border: 1px solid var(--line); background: var(--panel); color: var(--text); font: inherit; font-size: 17px; font-weight: 800; padding: 0 14px; width: 100%; }\n'
                        '  .count { color: var(--dim); font-size: 15px; font-weight: 700; margin: -4px 0 10px; }')
    old6 = '  <div class="pick" id="pick"></div>'
    assert page.count(old6) == 1
    page = page.replace(old6, '  <div class="count" id="count"></div>\n' + old6)
    open(os.path.join(out, "index.html"), "w").write(page)
    sizes = {f: os.path.getsize(os.path.join(out, f)) for f in sorted(os.listdir(out))}
    print(json.dumps({"exercises": len(exercises), "shared_bytes": sizes.get("shared.js"), "total_bytes": sum(sizes.values()),
                      "largest_exercise_file": max(v for k, v in sizes.items() if k.startswith("ex-"))}, indent=1))


if __name__ == "__main__":
    main()
