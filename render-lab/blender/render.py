"""STUDIO RENDER LAB — films one exercise (or a run of its frames) in Blender.

blender -b --factory-startup -P render-lab/blender/render.py -- \
    --motion build/motion/bench.json --out build/frames/bench --first 0 --last 131 --quality final

What it builds, every time the same way, so every exercise matches:
- the athlete (assets/athlete.glb), at the app's proportions for his legs, his working muscles red and the
  ones helping pink, from the app's own list for the exercise (src/movework.js) and the muscle each point of
  his skin lies over (assets/athlete_muscles.bin);
- the athlete in silver-grey with black shorts; the working muscles deep red, the helping ones rose;
- the equipment, from the app's own shapes for the exercise: black powder-coated steel, a knurled bar with
  polished sleeves, turned rubber plates with steel hubs, upholstered black leather pads;
- the gym (assets/gym.json, the same for every exercise and for the live 3D): rubber tiles with a soft sheen, dark
  oak slat walls with light lines, gym equipment round the walls out of focus; a soft key light, two cool rim
  lights, a top light that pools on the floor, real shadows; the camera drifting gently once a repetition;
- a camera from the exercise's direction (exercises.json, else the app's), framed on the athlete's actual skin
  for the whole repetition.

Every frame is its own render of its own pose (Cycles, no motion blur, nothing mixed between frames).
It also writes a check of every frame: how far the hands are from what they hold, and how deep anything
sinks into the floor or the equipment.
"""
import bpy
import json
import math
import os
import sys
import time

import numpy as np
from mathutils import Matrix, Vector, Quaternion, kdtree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import retarget as RT  # noqa: E402

LAB = os.path.dirname(HERE)
ASSETS = os.path.join(LAB, "assets")


def args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    o = {"quality": "preview", "first": "0", "last": "-1", "device": "CPU", "look": "studio", "sheet": "", "frame": "0"}
    for i in range(0, len(a) - 1, 2):
        o[a[i].lstrip("-")] = a[i + 1]
    return o


OPT = args()
ORIGINAL = OPT["look"] == "original"        # the Tripo model exactly as delivered (for before-and-after pictures)
SHEET = OPT["sheet"]                         # a still of the athlete alone: front, side, rear (as made) or joints (bent, from a frame)
MOTION = json.load(open(OPT["motion"]))
ATH = json.load(open(os.path.join(ASSETS, "athlete.json")))
CFG = json.load(open(os.path.join(LAB, "exercises.json"))).get(MOTION["id"], {})
QUALITY = {
    "probe": {"res": 1080, "samples": 48, "noise": 0.03},
    "preview": {"res": 540, "samples": 32, "noise": 0.04},
    "final": {"res": 1080, "samples": 96, "noise": 0.02},
}[OPT["quality"]]
OUT = OPT["out"]
os.makedirs(OUT, exist_ok=True)
N = MOTION["frames"]
FIRST = int(OPT["first"])
LAST = N - 1 if int(OPT["last"]) < 0 else min(N - 1, int(OPT["last"]))
A2B = RT.A2B


def B(v):
    """a point or direction in the app's axes, in Blender's"""
    return A2B @ np.array(v, dtype=float)


def log(*a):
    print("[lab]", *a, flush=True)


# ------------------------------------------------------------------ the scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ the athlete
bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, ATH["file"]))
for o in bpy.data.objects:
    extra = ""
    if o.type == "MESH":
        extra = f"{len(o.data.vertices)} points, {len(o.data.polygons)} faces, {len(o.data.materials)} materials, {len(o.vertex_groups)} groups, modifiers {[m.type for m in o.modifiers]}"
    if o.type == "ARMATURE":
        extra = f"{len(o.data.bones)} bones"
    log(f"imported {o.type} {o.name!r} parent {o.parent.name if o.parent else None!r} {extra}")
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
S = float(ATH["scale"])
worlds = {o.name: o.matrix_world.copy() for o in bpy.data.objects}
for o in list(bpy.data.objects):
    if o.type in ("ARMATURE", "MESH"):
        o.parent = None
        o.matrix_world = Matrix.Scale(S, 4) @ worlds[o.name]
for o in list(bpy.data.objects):
    if o.type not in ("ARMATURE", "MESH") or (o.type == "MESH" and o is not body):     # the importer's bone shapes and empties
        bpy.data.objects.remove(o, do_unlink=True)
for m in body.modifiers:
    if m.type == "ARMATURE":
        m.object = arm
bpy.context.view_layer.update()
# the importer stands the skeleton as the file's nodes have it, a quarter turn from the pose the skin is bound in;
# turn the athlete (skeleton and skin together) so every joint sits where the file's bind pose puts it
REF = RT.from_glb(os.path.join(ASSETS, ATH["file"]), S, MOTION["rest"])
_bn = [b for b in arm.data.bones if b.name.split(":")[-1] in REF.h]
_P = np.array([np.array(arm.matrix_world @ b.head_local) for b in _bn])
_Q = np.array([REF.h[b.name.split(":")[-1]] for b in _bn])
_cp, _cq = _P.mean(0), _Q.mean(0)
_U, _, _Vt = np.linalg.svd((_P - _cp).T @ (_Q - _cq))
_Rk = _Vt.T @ np.diag([1, 1, np.sign(np.linalg.det(_Vt.T @ _U.T))]) @ _U.T
_C = Matrix(np.vstack([np.hstack([_Rk, (_cq - _Rk @ _cp).reshape(3, 1)]), [0, 0, 0, 1]]).tolist())
arm.matrix_world = _C @ arm.matrix_world
body.matrix_world = _C @ body.matrix_world
bpy.context.view_layer.update()
_left = max(float(np.linalg.norm(np.array(arm.matrix_world @ b.head_local) - REF.h[b.name.split(":")[-1]])) for b in _bn)
log(f"skeleton lined up with the file's bind pose: turned {math.degrees(math.acos(max(-1, min(1, (np.trace(_Rk) - 1) / 2)))):.0f} degrees, every joint within {_left * 1000:.1f} mm")
if _left > 0.002:
    raise SystemExit("the athlete's skeleton doesn't match the file's bind pose")
# smoother skin when filmed (one level of subdivision at render time only; the checks use the skin as made).
# The model's skin is split along its texture seams (the same point twice, once for each side's texture), so
# the seams are joined first: smoothed apart, they'd open into small dark cracks
if not ORIGINAL:
    weld = body.modifiers.new("join texture seams", "WELD")
    weld.merge_threshold = 1e-5
    weld.show_viewport = False
    sub = body.modifiers.new("smooth skin", "SUBSURF")
    sub.levels = 0
    sub.render_levels = 1

W = arm.matrix_world.copy()
Winv = W.inverted()
Wr = np.array(W.to_3x3().normalized())


def short(n):
    return n.split(":")[-1]


bones = {short(b.name): b for b in arm.data.bones}
heads = {n: np.array(W @ b.head_local) for n, b in bones.items()}
parent = {n: (short(b.parent.name) if b.parent else None) for n, b in bones.items()}
order = []


def visit(n):
    order.append(n)
    for c in [m for m in bones if parent[m] == n]:
        visit(c)


for r in [n for n in bones if parent[n] is None]:
    visit(r)
ATHLETE = RT.Athlete(heads, parent, order, MOTION["rest"])
pbones = {short(p.name): p for p in arm.pose.bones}
for p in pbones.values():
    p.rotation_mode = "QUATERNION"
ML = {n: b.matrix_local.copy() for n, b in bones.items()}


def apply_pose(fr):
    """set every bone for one frame: the turn and the joint from retarget.py, turned into Blender's pose values"""
    P = ATHLETE.pose(fr)
    M = {}
    for n in order:
        R, h = P[n]
        Dw = Matrix(np.vstack([np.hstack([R, (h - R @ heads[n]).reshape(3, 1)]), [0, 0, 0, 1]]).tolist())
        M[n] = Winv @ Dw @ W @ ML[n]
        pb = pbones[n]
        if parent[n] is None:
            basis = ML[n].inverted() @ M[n]
        else:
            rel = ML[parent[n]].inverted() @ ML[n]
            basis = rel.inverted() @ M[parent[n]].inverted() @ M[n]
        loc, rot, _ = basis.decompose()
        pb.rotation_quaternion = rot
        pb.location = loc if parent[n] is None else Vector((0, 0, 0))
    return P


if SHEET in ("front", "side", "rear"):
    def apply_pose(fr):
        """the athlete as made (his bind pose), for turnaround pictures"""
        for pb in pbones.values():
            pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        return {n: (np.eye(3), heads[n]) for n in order}


# ------------------------------------------------------------------ the working muscles on the skin
def glb_positions(path):
    import struct
    raw = open(path, "rb").read()
    o, ch = 12, []
    while o < len(raw):
        cl, ct = struct.unpack("<I4s", raw[o:o + 8]); ch.append(raw[o + 8:o + 8 + cl]); o += 8 + cl
    G, Bn = json.loads(ch[0]), ch[1]
    a = G["accessors"][G["meshes"][0]["primitives"][0]["attributes"]["POSITION"]]
    bv = G["bufferViews"][a["bufferView"]]
    return np.frombuffer(Bn, dtype=np.float32, count=a["count"] * 3, offset=bv.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, 3)


labels = np.fromfile(os.path.join(ASSETS, "athlete_muscles.bin"), dtype=np.uint8)
gp = glb_positions(os.path.join(ASSETS, ATH["file"]))
kd = kdtree.KDTree(len(gp))
for i, p in enumerate(gp):
    kd.insert((p[0], -p[2], p[1]), i)          # the importer turns y-up into z-up
kd.balance()
me = body.data
nv = len(me.vertices)
co = np.zeros(nv * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
conv = np.stack([gp[:, 0], -gp[:, 2], gp[:, 1]], 1)
log(f"skin: {nv} points in Blender, {len(gp)} in the file; Blender's span {co.min(0).round(3)} to {co.max(0).round(3)}, the file's {conv.min(0).round(3)} to {conv.max(0).round(3)}")
if nv == len(gp) and np.abs(co - conv).max() < 1e-4:
    lab = labels.astype(np.int32)
    log("muscle map: by the file's own order")
else:
    lab = np.empty(nv, dtype=np.int32)
    far = 0.0
    for v in me.vertices:
        p_, i_, d_ = kd.find(v.co)
        lab[v.index] = labels[i_]; far = max(far, d_)
    log(f"muscle map: by nearest point, furthest {far:.5f}")
# the heels belong to the feet (the model has them on the shins, so they'd lift whenever a shin leans): the same
# weights the settling used (blender/skinning.py), given to Blender's armature
import skinning  # noqa: E402
SKIN = skinning.Skin(os.path.join(ASSETS, ATH["file"]), S, MOTION["rest"])
ATHLETE.skin = SKIN                 # a worn strap is set on the skin (retarget.py worn_shift), as the settling and the 3D do
if nv == len(SKIN.bind) and not ORIGINAL:
    # the heels on the feet, and the weights eased round every joint (skinning.py): exactly what the settling used
    groups = {g.name.split(":")[-1]: g for g in body.vertex_groups}
    for vi in np.where(SKIN.changed)[0]:
        for g in body.data.vertices[int(vi)].groups:
            name = body.vertex_groups[g.group].name.split(":")[-1]
            if name in SKIN.names and SKIN.dense[vi, SKIN.names.index(name)] <= 0:
                body.vertex_groups[g.group].remove([int(vi)])
        for j in np.where(SKIN.dense[vi] > 0)[0]:
            groups[SKIN.names[j]].add([int(vi)], float(SKIN.dense[vi, j]), "REPLACE")
    log(f"weights: {int(SKIN.changed.sum())} points of skin re-weighted (heels to the feet, joints eased)")
crease, crown = skinning.cavity(SKIN.bind, SKIN.tri) if nv == len(SKIN.bind) else (np.zeros(nv), np.zeros(nv))
work = np.array(MOTION["work"], dtype=float) * (0.0 if SHEET else 1.0)      # turnaround pictures show the athlete plain
w = np.where(lab < len(work), work[np.minimum(lab, len(work) - 1)], 0.0)
red, pink = (w >= 1.5).astype(float), ((w >= 0.5) & (w < 1.5)).astype(float)
ev = np.zeros(len(me.edges) * 2, dtype=np.int32)
me.edges.foreach_get("vertices", ev)
ev = ev.reshape(-1, 2)
deg = np.bincount(ev.ravel(), minlength=nv).astype(float)
for _ in range(3):                               # a soft edge, sharpened again in the shader
    for arr in (red, pink):
        acc = np.zeros(nv)
        np.add.at(acc, ev[:, 0], arr[ev[:, 1]]); np.add.at(acc, ev[:, 1], arr[ev[:, 0]])
        arr[:] = 0.5 * arr + 0.5 * acc / np.maximum(deg, 1)
col = me.color_attributes.new(name="work", type="FLOAT_COLOR", domain="POINT")
cols = np.zeros((nv, 4)); cols[:, 0] = red; cols[:, 1] = pink; cols[:, 2] = crease; cols[:, 3] = crown
col.data.foreach_set("color", cols.ravel())
log(f"muscles: {int((w >= 1.5).sum())} points working, {int(((w >= 0.5) & (w < 1.5)).sum())} helping")


# ------------------------------------------------------------------ materials
def nodes_of(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        n.inputs[k].default_value = v
    return n


def principled(name, base, rough, metal=0.0, coat=0.0, spec=0.5, bump=None):
    """a plain material; bump = (scale, strength) for a fine surface grain (knurling, leather, powder coat)"""
    m = bpy.data.materials.new(name)
    nt = nodes_of(m)
    b = node(nt, "ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.25
    b.inputs["Specular IOR Level"].default_value = spec
    if bump:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nz = node(nt, "ShaderNodeTexNoise", Scale=bump[0], Detail=6.0)
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        bp = node(nt, "ShaderNodeBump", Strength=bump[1], Distance=0.002)
        nt.links.new(nz.outputs[0], bp.inputs["Height"])
        nt.links.new(bp.outputs[0], b.inputs["Normal"])
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(b.outputs[0], o.inputs[0])
    return m


def glb_images(path):
    """the athlete's three pictures, taken straight out of the .glb by the material's own slots"""
    import struct, tempfile
    raw = open(path, "rb").read()
    o, ch = 12, []
    while o < len(raw):
        cl, ct = struct.unpack("<I4s", raw[o:o + 8]); ch.append(raw[o + 8:o + 8 + cl]); o += 8 + cl
    G, Bn = json.loads(ch[0]), ch[1]
    m = G["materials"][0]
    slots = {"base": m["pbrMetallicRoughness"]["baseColorTexture"]["index"], "rm": m["pbrMetallicRoughness"].get("metallicRoughnessTexture", {}).get("index"),
             "normal": m.get("normalTexture", {}).get("index")}
    out = {}
    tmp = tempfile.mkdtemp()
    for key, ti in slots.items():
        if ti is None:
            continue
        im = G["images"][G["textures"][ti]["source"]]
        bv = G["bufferViews"][im["bufferView"]]
        ext = ".png" if "png" in im.get("mimeType", "") else ".jpg"
        f = os.path.join(tmp, key + ext)
        open(f, "wb").write(Bn[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]])
        out[key] = bpy.data.images.load(f)
    # fill the black gaps between the texture islands with the nearby skin (blender/texfill.py), so no face
    # that reaches past its island picks up black; each picture is saved filled and filmed from that file
    import texfill
    t0_ = time.time()
    px = {}
    for key, img in out.items():
        w_, h_ = img.size
        a = np.empty(w_ * h_ * 4, dtype=np.float32)
        img.pixels.foreach_get(a)
        px[key] = a.reshape(h_, w_, 4)
    mask = texfill.islands(px["base"][..., :3])
    for key, img in out.items():
        a = px[key]
        m = texfill.resize_mask(mask, a.shape[:2])
        a[..., :3] = texfill.push_pull(a[..., :3], m)
        img.pixels.foreach_set(a.ravel())
        img.filepath_raw = os.path.join(tmp, key + "_filled.png")
        img.file_format = "PNG"
        img.save()
    log(f"pictures: " + ", ".join(f"{k} {v.size[0]}x{v.size[1]}" for k, v in out.items()) +
        f"; gaps between islands filled ({100 * (1 - mask.mean()):.0f}% of the picture) in {time.time() - t0_:.0f} s")
    return out


SILVER = (0.66, 0.675, 0.70)    # times the texture's own grey (about 0.26): a cool satin silver-grey, about 0.18
RED = (2.45, 0.36, 0.24)        # times the same grey: the working muscles, a deep anatomical red
PINK = (1.55, 0.72, 0.66)       # the helping muscles, a muted rose


def athlete_material():
    imgs = glb_images(os.path.join(ASSETS, ATH["file"]))
    m = bpy.data.materials.new("athlete")
    nt = nodes_of(m)
    L = nt.links
    bsdf = node(nt, "ShaderNodeBsdfPrincipled")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    L.new(bsdf.outputs[0], out.inputs[0])
    tb = nt.nodes.new("ShaderNodeTexImage"); tb.image = imgs["base"]
    tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = imgs["normal"]; tn.image.colorspace_settings.name = "Non-Color"
    nm = node(nt, "ShaderNodeNormalMap", Strength=1.6)
    L.new(tn.outputs["Color"], nm.inputs["Color"])
    # skin's own fine grain (pores) over the muscle detail
    tcp = nt.nodes.new("ShaderNodeTexCoord")
    pores = node(nt, "ShaderNodeTexNoise", Scale=900.0, Detail=4.0, Roughness=0.6)
    L.new(tcp.outputs["Object"], pores.inputs["Vector"])
    pb = node(nt, "ShaderNodeBump", Strength=0.06, Distance=0.0006)
    L.new(pores.outputs[0], pb.inputs["Height"]); L.new(nm.outputs[0], pb.inputs["Normal"]); L.new(pb.outputs[0], bsdf.inputs["Normal"])
    grey = node(nt, "ShaderNodeHueSaturation", Saturation=0.0, Value=1.0)
    L.new(tb.outputs["Color"], grey.inputs["Color"])
    bw = nt.nodes.new("ShaderNodeRGBToBW"); L.new(tb.outputs["Color"], bw.inputs[0])
    skin = node(nt, "ShaderNodeMapRange"); skin.inputs[1].default_value = 0.03; skin.inputs[2].default_value = 0.09   # skin, not the black shorts
    L.new(bw.outputs[0], skin.inputs[0])
    attr = nt.nodes.new("ShaderNodeVertexColor"); attr.layer_name = "work"
    sep = nt.nodes.new("ShaderNodeSeparateColor"); L.new(attr.outputs["Color"], sep.inputs[0])

    def sharpen(x, lo, hi):
        r_ = nt.nodes.new("ShaderNodeMapRange"); r_.interpolation_type = "SMOOTHSTEP"
        r_.inputs[1].default_value = lo; r_.inputs[2].default_value = hi
        L.new(x, r_.inputs[0])
        return r_.outputs[0]

    def mulf(a, b):
        n_ = nt.nodes.new("ShaderNodeMath"); n_.operation = "MULTIPLY"
        L.new(a, n_.inputs[0])
        if isinstance(b, float):
            n_.inputs[1].default_value = b
        else:
            L.new(b, n_.inputs[1])
        return n_.outputs[0]

    def tint(c):
        n_ = nt.nodes.new("ShaderNodeMix"); n_.data_type = "RGBA"; n_.blend_type = "MULTIPLY"
        n_.inputs["Factor"].default_value = 1.0
        L.new(grey.outputs[0], n_.inputs[6]); n_.inputs[7].default_value = (*c, 1)
        return n_.outputs[2]

    red_f = mulf(sharpen(sep.outputs[0], 0.30, 0.62), skin.outputs[0])
    pink_f = mulf(mulf(sharpen(sep.outputs[1], 0.30, 0.62), skin.outputs[0]), 0.85)
    m1 = nt.nodes.new("ShaderNodeMix"); m1.data_type = "RGBA"
    L.new(pink_f, m1.inputs["Factor"]); L.new(tint(SILVER), m1.inputs[6]); L.new(tint(PINK), m1.inputs[7])
    m2 = nt.nodes.new("ShaderNodeMix"); m2.data_type = "RGBA"
    L.new(red_f, m2.inputs["Factor"]); L.new(m1.outputs[2], m2.inputs[6]); L.new(tint(RED), m2.inputs[7])
    # the shorts: the texture's own near-black, a touch of fabric sheen
    m3 = nt.nodes.new("ShaderNodeMix"); m3.data_type = "RGBA"
    L.new(skin.outputs[0], m3.inputs["Factor"]); L.new(grey.outputs[0], m3.inputs[6]); L.new(m2.outputs[2], m3.inputs[7])   # the shorts keep their fabric folds
    # muscle definition: the creases between muscles a shade deeper, the crowns a touch lighter (skinning.cavity)
    crease_f = mulf(sharpen(sep.outputs[2], 0.05, 0.9), 0.30)
    crown_f = mulf(attr.outputs["Alpha"], 0.07)
    dk = nt.nodes.new("ShaderNodeMath"); dk.operation = "SUBTRACT"; dk.inputs[0].default_value = 1.0; L.new(crease_f, dk.inputs[1])
    lt = nt.nodes.new("ShaderNodeMath"); lt.operation = "ADD"; lt.inputs[0].default_value = 1.0; L.new(crown_f, lt.inputs[1])
    shade = nt.nodes.new("ShaderNodeMath"); shade.operation = "MULTIPLY"; L.new(dk.outputs[0], shade.inputs[0]); L.new(lt.outputs[0], shade.inputs[1])
    shaded = nt.nodes.new("ShaderNodeMix"); shaded.data_type = "RGBA"; shaded.blend_type = "MULTIPLY"; shaded.inputs["Factor"].default_value = 1.0
    L.new(m3.outputs[2], shaded.inputs[6])
    cg = nt.nodes.new("ShaderNodeCombineColor"); L.new(shade.outputs[0], cg.inputs[0]); L.new(shade.outputs[0], cg.inputs[1]); L.new(shade.outputs[0], cg.inputs[2])
    L.new(cg.outputs[0], shaded.inputs[7])
    L.new(shaded.outputs[2], bsdf.inputs["Base Color"])
    # satin, not metal: no metal at all; light passes a little way into the skin (soft, like real skin), a satin sheen
    bsdf.inputs["Metallic"].default_value = 0.0
    try:
        bsdf.inputs["Subsurface Weight"].default_value = 0.12
        bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.55, 0.4)
        bsdf.inputs["Subsurface Scale"].default_value = 0.006
        L.new(shaded.outputs[2], bsdf.inputs["Subsurface Color"]) if "Subsurface Color" in bsdf.inputs else None
    except KeyError:
        pass
    if "rm" in imgs:
        tr = nt.nodes.new("ShaderNodeTexImage"); tr.image = imgs["rm"]; tr.image.colorspace_settings.name = "Non-Color"
        sp = nt.nodes.new("ShaderNodeSeparateColor"); L.new(tr.outputs["Color"], sp.inputs[0])
        rr = node(nt, "ShaderNodeMapRange"); rr.inputs[3].default_value = 0.30; rr.inputs[4].default_value = 0.52
        L.new(sp.outputs[1], rr.inputs[0])
        fabric = nt.nodes.new("ShaderNodeMix"); fabric.data_type = "FLOAT"          # the shorts matte fabric, the skin satin
        L.new(skin.outputs[0], fabric.inputs["Factor"]); fabric.inputs[2].default_value = 0.8; L.new(rr.outputs[0], fabric.inputs[3])
        L.new(fabric.outputs[0], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = 0.42
    bsdf.inputs["Specular IOR Level"].default_value = 0.5
    L.new(mulf(skin.outputs[0], 0.14), bsdf.inputs["Coat Weight"])
    bsdf.inputs["Coat Roughness"].default_value = 0.32
    L.new(mulf(skin.outputs[0], 0.45), bsdf.inputs["Sheen Weight"])
    bsdf.inputs["Sheen Roughness"].default_value = 0.45
    bsdf.inputs["Sheen Tint"].default_value = (0.85, 0.87, 0.9, 1)
    return m


if not ORIGINAL:
    body.data.materials.clear()
    body.data.materials.append(athlete_material())
for poly in body.data.polygons:
    poly.use_smooth = True

MAT = {
    "frame": principled("black powder-coated steel", (0.018, 0.018, 0.020), 0.42, metal=0.55, coat=0.15, bump=(900.0, 0.08)),
    "bar": principled("knurled bar", (0.62, 0.62, 0.64), 0.30, metal=1.0, bump=(1400.0, 0.35)),
    "chrome": principled("chrome", (0.80, 0.80, 0.82), 0.12, metal=1.0),
    "rubber": principled("plate rubber", (0.016, 0.016, 0.017), 0.58, bump=(700.0, 0.12)),
    "hub": principled("plate hub steel", (0.55, 0.55, 0.57), 0.22, metal=1.0),
    "leather": principled("black leather", (0.014, 0.014, 0.015), 0.40, coat=0.35, bump=(320.0, 0.18)),
    "wood": principled("wood", (0.22, 0.13, 0.07), 0.6),
    "towel": principled("towel", (0.65, 0.63, 0.58), 0.9),
}


def material_for(pr):
    ink = pr.get("ink", "prop")
    if ink == "plate":
        return MAT["rubber"]
    if ink == "soft":
        return MAT["leather"]
    if ink in ("wood", "towel"):
        return MAT[ink]
    if ink == "steel" and (pr.get("tube") or pr.get("cone")):
        t = pr.get("tube") or pr.get("cone")
        d = np.array(t[3:6]) - np.array(t[:3])
        if pr.get("r", 0.05) <= 0.03 and abs(d[1]) < 0.35 * np.linalg.norm(d):
            return MAT["bar"] if pr.get("r", 0.05) <= 0.016 else MAT["chrome"]   # a bar's grip, or its polished sleeves
    return MAT["frame"]


# ------------------------------------------------------------------ the equipment
def unit_mesh(kind):
    """the shape at unit size: a cube of side 1 about its middle; a tube or cone of radius 1 from z 0 to 1; a ball of radius 1"""
    if kind == "box":
        bpy.ops.mesh.primitive_cube_add(size=1.0)
    elif kind == "ball":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=48, ring_count=24)
    elif kind == "tube":
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.0, depth=1.0, location=(0, 0, 0.5))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=1.0, radius2=0.0, depth=1.0, location=(0, 0, 0.5))
    o = bpy.context.active_object
    if kind in ("tube", "cone"):
        bpy.ops.object.transform_apply(location=True)
    me = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    for p in me.polygons:                       # round sides smooth, flat ends flat
        p.use_smooth = kind == "ball" or (kind in ("tube", "cone") and abs(p.normal.z) < 0.99)
    return me


# a weight plate turned on a lathe: raised hub with the bar hole, a recessed face, a thick rounded rim
PLATE = [(0.105, 0.0), (0.235, 0.0), (0.265, 0.16), (0.83, 0.16), (0.87, 0.02), (0.90, 0.0), (0.975, 0.0), (1.0, 0.07), (1.0, 0.93), (0.975, 1.0),
         (0.90, 1.0), (0.87, 0.98), (0.83, 0.84), (0.265, 0.84), (0.235, 1.0), (0.105, 1.0)]


def lathe(profile, seg=96):
    import bmesh
    n = len(profile)
    verts = [(r_ * math.cos(2 * math.pi * j / seg), r_ * math.sin(2 * math.pi * j / seg), z_) for j in range(seg) for (r_, z_) in profile]
    faces = [(j * n + i, ((j + 1) % seg) * n + i, ((j + 1) % seg) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(seg) for i in range(n)]
    me = bpy.data.meshes.new("plate")
    me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    me.update()
    for p in me.polygons:
        c = sum((me.vertices[v].co for v in p.vertices), Vector()) / len(p.vertices)
        p.material_index = 1 if c.xy.length < 0.25 else 0
        p.use_smooth = abs(p.normal.z) < 0.5
    return me


UNIT = {}


def prop_matrix(pr):
    """a piece of equipment as (shape, where it is and how it's turned, its size along its own three axes)"""
    if "box" in pr:
        b = pr["box"]
        rot = Matrix.Rotation(pr.get("yaw", 0.0), 4, "Z")      # the app turns boxes about its up axis, Blender's z
        return "box", Matrix.Translation(Vector(B(b[:3]))) @ rot, (b[3], b[5], b[4])
    if "ball" in pr:
        return "ball", Matrix.Translation(Vector(B(pr["ball"]))), (pr["r"],) * 3
    t = pr.get("tube") or pr.get("cone")
    a, z = B(t[:3]), B(t[3:6])
    d = z - a
    L_ = float(np.linalg.norm(d))
    q = Vector((0, 0, 1)).rotation_difference(Vector(d / max(L_, 1e-9)))
    kind = "tube" if "tube" in pr else "cone"
    if kind == "tube" and pr.get("ink") == "plate" and pr["r"] > 2.5 * L_ and pr["r"] > 0.06:
        kind = "plate"
    return kind, Matrix.Translation(Vector(a)) @ q.to_matrix().to_4x4(), (pr["r"], pr["r"], L_)


frames = MOTION["data"]
if SHEET:
    # one still of the athlete alone: no equipment
    frames = [dict(frames[int(OPT["frame"])], props=[])]
    N, FIRST, LAST = 1, 0, 0
nprops = len(frames[0]["props"])
props_ok = all(len(f["props"]) == nprops for f in frames)
moving = [props_ok and any(json.dumps(f["props"][i]) != json.dumps(pr) for f in frames) for i, pr in enumerate(frames[0]["props"])]
prop_objs = [None] * nprops
fixed = set()            # pieces drawn as something better than the app's shape, which never move

# a pad the app draws as a row of soft rolls (a row bench, a preacher pad) becomes one upholstered pad
rolls = [i for i, pr in enumerate(frames[0]["props"]) if pr.get("ink") == "soft" and "tube" in pr and not moving[i]]
groups = []
for i in rolls:
    t = np.array(frames[0]["props"][i]["tube"], float)
    for g in groups:
        tg = np.array(frames[0]["props"][g[0]]["tube"], float)
        if np.allclose(t[3:6] - t[:3], tg[3:6] - tg[:3], atol=1e-3) and abs(frames[0]["props"][i]["r"] - frames[0]["props"][g[0]]["r"]) < 1e-3:
            g.append(i); break
    else:
        groups.append([i])
for g in groups:
    if len(g) < 2:
        continue
    prs = [frames[0]["props"][i] for i in g]
    r_ = prs[0]["r"]
    a0 = [B(p["tube"][:3]) for p in prs]; z0 = [B(p["tube"][3:6]) for p in prs]
    u = RT.nrm(z0[0] - a0[0]); Lp = float(np.linalg.norm(z0[0] - a0[0]))
    mids = np.array([(a + z) / 2 for a, z in zip(a0, z0)])
    v = RT.nrm(mids[-1] - mids[0]); v = RT.nrm(v - u * np.dot(v, u))
    w = np.cross(u, v)
    if w[2] < 0:
        w, v = -w, -v
    span = float((mids @ v).max() - (mids @ v).min()) + 2 * r_
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    o = bpy.context.active_object; o.name = f"pad{g[0]}"
    o.data.transform(Matrix.Diagonal((Lp + 0.02, span, 2 * r_, 1.0)))
    o.matrix_world = Matrix(np.vstack([np.hstack([np.stack([u, v, w], 1), mids.mean(0).reshape(3, 1)]), [0, 0, 0, 1]]).tolist())
    o.data.materials.append(MAT["leather"])
    bev = o.modifiers.new("upholstery", "BEVEL"); bev.width = 0.9 * r_; bev.segments = 8; bev.limit_method = "ANGLE"
    for p in o.data.polygons:
        p.use_smooth = True
    prop_objs[g[0]] = o
    fixed.add(g[0])
    for i in g[1:]:
        fixed.add(i)

for i, pr in enumerate(frames[0]["props"]):
    if i in fixed or pr.get("ink") == "hot" or "ring" in pr:
        continue
    kind, M, size = prop_matrix(pr)
    if kind not in UNIT:
        UNIT[kind] = lathe(PLATE) if kind == "plate" else unit_mesh(kind)
    me = UNIT[kind].copy()
    me.transform(Matrix.Diagonal((*size, 1.0)))
    o = bpy.data.objects.new(f"prop{i}", me)
    me.materials.append(material_for(pr))
    if kind == "plate":
        me.materials.append(MAT["hub"])
    scene.collection.objects.link(o)
    o.matrix_world = M
    if kind == "box":
        soft = pr.get("ink") == "soft"
        bev = o.modifiers.new("soft edges", "BEVEL")
        bev.width = min(0.03 if soft else 0.005, 0.3 * min(size)); bev.segments = 8 if soft else 3; bev.limit_method = "ANGLE"
        if soft:
            for p in me.polygons:
                p.use_smooth = True
    elif kind in ("tube", "cone"):
        bev = o.modifiers.new("soft edges", "BEVEL")
        bev.width = min(0.003, 0.2 * min(size)); bev.segments = 3; bev.limit_method = "ANGLE"
    prop_objs[i] = o
HOLD = CFG.get("hold", "both")
log(f"equipment: {sum(o is not None for o in prop_objs)} pieces ({len([g for g in groups if len(g) > 1])} upholstered pads), {sum(moving)} moving with the hands")


def held_shift(fr, P, k, pos):
    """how far a moving piece goes to stay in the athlete's hands this frame: the bar lying across the base of his
    fingers (blender/retarget.py held_shift, the same rule the settling and the 3D use)"""
    return ATHLETE.held_shift(P, fr, np.asarray(pos, float), HOLD)


def place_props(fr, P):
    for k, o in enumerate(prop_objs):
        if o is None or k in fixed:
            continue
        kind, M, _ = prop_matrix(fr["props"][k])
        if moving[k]:
            M = Matrix.Translation(Vector(held_shift(fr, P, k, np.array(M.translation)))) @ M
        o.matrix_world = M


def evaluated_world_verts():
    dg = bpy.context.evaluated_depsgraph_get()
    ob = body.evaluated_get(dg)
    m = ob.to_mesh()
    co = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get("co", co)
    ob.to_mesh_clear()
    co = co.reshape(-1, 3)
    Mw = np.array(body.matrix_world)
    return co @ Mw[:3, :3].T + Mw[:3, 3]


# ------------------------------------------------------------------ the camera, framed to the athlete's actual skin over the whole repetition
view = dict(MOTION.get("view", {}))
view.update(CFG.get("camera", {}))
az, el = view.get("az", 0.7), view.get("el", 0.12)
if SHEET in ("front", "side", "rear"):
    az, el = {"front": math.pi / 2, "side": 0.0, "rear": -math.pi / 2}[SHEET], 0.06
dirn = B([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)])   # from the athlete towards the camera
pts = []
for fr in frames[:: max(1, N // 12)]:
    P = apply_pose(fr)
    place_props(fr, P)
    bpy.context.view_layer.update()
    pts.append(evaluated_world_verts()[::7])
    for k, o in enumerate(prop_objs):
        if o is not None and moving[k]:
            pr = fr["props"][k]
            if "tube" in pr and pr["r"] > 0.05:          # a plate: its rim
                c = np.array(o.matrix_world.translation); ax = np.array(o.matrix_world.to_3x3() @ Vector((0, 0, 1)))
                for ang in np.linspace(0, 2 * math.pi, 12, endpoint=False):
                    e1 = RT.nrm(np.cross(ax, [0, 0, 1.0] if abs(ax[2]) < 0.9 else [1.0, 0, 0])); e2 = np.cross(ax, e1)
                    pts.append((c + pr["r"] * (math.cos(ang) * e1 + math.sin(ang) * e2)).reshape(1, 3))
pts = np.vstack(pts)
centre = (pts.min(0) + pts.max(0)) / 2
cam_data = bpy.data.cameras.new("camera")
cam_data.lens = 60.0
cam_data.sensor_fit = "VERTICAL"; cam_data.sensor_height = 30.0
cam = bpy.data.objects.new("camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
half = math.atan(cam_data.sensor_height / 2 / cam_data.lens)
fwd = -RT.nrm(dirn)
right = RT.nrm(np.cross(fwd, np.array([0, 0, 1.0])))
upv = np.cross(right, fwd)
FILL = 0.80                      # the athlete and what he holds fill 80% of the picture at most
for _ in range(3):              # aim at the middle of what the camera sees, then fit it
    need = 0.0
    for p in pts:
        v = p - centre
        x, y, z = np.dot(v, right), np.dot(v, upv), np.dot(v, fwd)
        need = max(need, abs(x) / (math.tan(half) * FILL) - z, abs(y) / (math.tan(half) * FILL) - z)
    dist = max(need, 1.5)
    eye = centre - fwd * dist
    rel = pts - eye
    xs, ys = (rel @ right) / (rel @ fwd), (rel @ upv) / (rel @ fwd)
    centre = centre + right * dist * (xs.max() + xs.min()) / 2 + upv * dist * (ys.max() + ys.min()) / 2
cam.location = Vector(eye)
cam.rotation_euler = Vector(fwd).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = float(np.dot(pts.mean(0) - eye, fwd))
cam_data.dof.aperture_fstop = 4.0
log(f"camera: {dist:.2f} m from the athlete, from az {az:.2f}, el {el:.2f}, {len(pts)} points framed")
# a slow, controlled drift: the camera swings 2.5 degrees either way round the athlete and rises and falls half a degree,
# once a repetition, so the film still loops without a jump (turntable pictures stay still)
CAM_SWING, CAM_RISE = math.radians(2.5), math.radians(0.5)
EYE0, AIM = np.array(eye), centre.copy()


def camera_at(i):
    if SHEET:
        return
    ph = 2 * math.pi * i / max(N, 1)
    v = EYE0 - AIM
    a = CAM_SWING * math.sin(ph)
    c_, s_ = math.cos(a), math.sin(a)
    v = np.array([v[0] * c_ - v[1] * s_, v[0] * s_ + v[1] * c_, v[2]])
    side = RT.nrm(np.cross(v, [0, 0, 1.0]))
    v = RT.axis_angle(side, CAM_RISE * math.cos(ph)) @ v
    cam.location = Vector(AIM + v)
    cam.rotation_euler = Vector(-v).to_track_quat("-Z", "Y").to_euler()

# ------------------------------------------------------------------ the gym (assets/gym.json, tools/gym.py): the same set for every exercise
# and for the live 3D: a rubber-tiled floor with a soft sheen, dark oak slat walls, cool light lines on the walls, a warm wash
# at their feet, linear lights in the ceiling, and gym equipment round the walls, far enough back to fall out of focus
GYM = json.load(open(os.path.join(ASSETS, "gym.json")))
_gym_mats = {}


def gym_image(name):
    img = bpy.data.images.load(os.path.join(ASSETS, name + ".jpg"))
    return img


def gym_material(name, w=1.0, h=1.0):
    """one of the gym's materials; a textured one repeats every tile_m metres over a w x h surface"""
    key = (name, round(w, 3), round(h, 3)) if "tex" in GYM["materials"][name] else (name,)
    if key in _gym_mats:
        return _gym_mats[key]
    spec = GYM["materials"][name]
    m = bpy.data.materials.new("gym " + name)
    nt = nodes_of(m)
    out_ = nt.nodes.new("ShaderNodeOutputMaterial")
    if "emit" in spec:
        em = node(nt, "ShaderNodeEmission", Strength=spec["strength"])
        em.inputs["Color"].default_value = (*spec["emit"], 1)
        nt.links.new(em.outputs[0], out_.inputs[0])
    else:
        bs = node(nt, "ShaderNodeBsdfPrincipled", Roughness=spec["rough"], Metallic=spec["metal"])
        bs.inputs["Base Color"].default_value = (*spec["color"], 1)
        bs.inputs["Specular IOR Level"].default_value = spec.get("spec", 0.5)
        if "tex" in spec:
            uv = nt.nodes.new("ShaderNodeTexCoord")
            mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (w / spec["tile_m"], h / spec["tile_m"], 1.0)
            nt.links.new(uv.outputs["UV"], mp.inputs["Vector"])
            col = nt.nodes.new("ShaderNodeTexImage"); col.image = gym_image(spec["tex"] + "_color")
            nt.links.new(mp.outputs[0], col.inputs["Vector"]); nt.links.new(col.outputs["Color"], bs.inputs["Base Color"])
            nm = nt.nodes.new("ShaderNodeTexImage"); nm.image = gym_image(spec["tex"] + "_normal"); nm.image.colorspace_settings.name = "Non-Color"
            nt.links.new(mp.outputs[0], nm.inputs["Vector"])
            nmap = node(nt, "ShaderNodeNormalMap", Strength=1.0)
            nt.links.new(nm.outputs["Color"], nmap.inputs["Color"]); nt.links.new(nmap.outputs[0], bs.inputs["Normal"])
            if os.path.exists(os.path.join(ASSETS, spec["tex"] + "_rough.jpg")):
                rg = nt.nodes.new("ShaderNodeTexImage"); rg.image = gym_image(spec["tex"] + "_rough"); rg.image.colorspace_settings.name = "Non-Color"
                nt.links.new(mp.outputs[0], rg.inputs["Vector"]); nt.links.new(rg.outputs["Color"], bs.inputs["Roughness"])
        nt.links.new(bs.outputs[0], out_.inputs[0])
    _gym_mats[key] = m
    return m


def gym_plane(name, centre_app, normal_app, w, h, mat):
    """a flat surface of the room: w x h metres, facing along normal_app"""
    bpy.ops.mesh.primitive_plane_add(size=1, location=tuple(B(centre_app)))
    o = bpy.context.active_object; o.name = name
    o.scale = (w, h, 1)
    nb = B(normal_app)
    up = np.array([0, 0, 1.0]) if abs(nb[2]) < 0.9 else np.array([1.0, 0, 0])
    o.rotation_euler = Vector(nb).to_track_quat("Z", "Y" if abs(nb[2]) < 0.9 else "X").to_euler()
    o.data.materials.append(gym_material(mat, w, h))
    return o


HALF_G, HEIGHT_G = GYM["room"]["half"], GYM["room"]["height"]
floor = gym_plane("floor", (0, 0, 0), (0, 1, 0), 2 * HALF_G, 2 * HALF_G, "floor")
gym_plane("ceiling", (0, HEIGHT_G, 0), (0, -1, 0), 2 * HALF_G, 2 * HALF_G, "ceiling")
for c_, n_ in (((-HALF_G, HEIGHT_G / 2, 0), (1, 0, 0)), ((HALF_G, HEIGHT_G / 2, 0), (-1, 0, 0)),
               ((0, HEIGHT_G / 2, -HALF_G), (0, 0, 1)), ((0, HEIGHT_G / 2, HALF_G), (0, 0, -1))):
    gym_plane("wall", c_, n_, 2 * HALF_G, HEIGHT_G, "wall")
def gym_shape(pc):
    """one piece as points and faces in Blender's axes, and which faces are smooth (round sides)"""
    at = B(pc["at"])
    if pc["shape"] == "box":
        sx, sy, sz = pc["size"]
        h = np.array([sx, sz, sy]) / 2                       # app (x, y up, z) -> Blender (x, -z, y up)
        yaw = -math.radians(pc.get("yaw", 0.0))
        Rz = np.array([[math.cos(yaw), -math.sin(yaw), 0], [math.sin(yaw), math.cos(yaw), 0], [0, 0, 1.0]])
        v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * h
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        return v @ Rz.T + at, f, [False] * 6
    if pc["shape"] == "cyl":
        n, r, L = pc.get("seg", 32), pc["r"], pc["len"]
        ang = np.linspace(0, 2 * math.pi, n, endpoint=False)
        ring = np.stack([r * np.cos(ang), r * np.sin(ang)], 1)
        v = np.vstack([np.column_stack([ring, np.full(n, -L / 2)]), np.column_stack([ring, np.full(n, L / 2)])])
        f = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        # turns laying the cylinder (made along Blender's z) along the app's x (Blender x), y (Blender z) or z (Blender y)
        axis = {"x": np.array([[0, 0, 1.0], [0, 1, 0], [-1, 0, 0]]), "y": np.eye(3), "z": np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]])}[pc["axis"]]
        return v @ axis.T + at, f, [n >= 16] * n + [False, False]
    r = pc["r"]
    rows, cols = 12, 24
    v = [(0, 0, r)]
    for i in range(1, rows):
        th = math.pi * i / rows
        for j in range(cols):
            ph = 2 * math.pi * j / cols
            v.append((r * math.sin(th) * math.cos(ph), r * math.sin(th) * math.sin(ph), r * math.cos(th)))
    v.append((0, 0, -r))
    f = [(0, 1 + (j + 1) % cols, 1 + j) for j in range(cols)]
    for i in range(rows - 2):
        for j in range(cols):
            a_, b_ = 1 + i * cols + j, 1 + i * cols + (j + 1) % cols
            f.append((a_, b_, b_ + cols, a_ + cols))
    last = len(v) - 1
    f += [(last, 1 + (rows - 2) * cols + j, 1 + (rows - 2) * cols + (j + 1) % cols) for j in range(cols)]
    return np.array(v) + at, f, [True] * len(f)


def outward(v, f):
    """every face turned to face out of its (convex) piece"""
    c = v.mean(0)
    out = []
    for fc in f:
        p_ = v[list(fc)]
        nrm_ = np.cross(p_[1] - p_[0], p_[2] - p_[0])
        out.append(fc if np.dot(nrm_, p_.mean(0) - c) >= 0 else tuple(reversed(fc)))
    return out


# every piece of one material as one mesh: built straight from the points (no editing operators), so quick
by_mat = {}
for pc in GYM["pieces"]:
    v_, f_, s_ = gym_shape(pc)
    by_mat.setdefault(pc["mat"], []).append((v_, outward(np.asarray(v_, float), f_), s_))
for mat, parts in by_mat.items():
    verts, faces, smooth = [], [], []
    for v_, f_, s_ in parts:
        base = len(verts)
        verts += [tuple(map(float, p_)) for p_ in v_]
        faces += [tuple(base + k for k in fc) for fc in f_]
        smooth += s_
    me = bpy.data.meshes.new("gym " + mat)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("use_smooth", smooth)
    me.update()
    o = bpy.data.objects.new("gym " + mat, me)
    scene.collection.objects.link(o)
    me.materials.append(gym_material(mat))
    if mat.startswith("led"):
        o.visible_shadow = False
log(f"gym: {len(GYM['pieces'])} pieces in a {2 * HALF_G:.0f} m room")

world = bpy.data.worlds.new("dark")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.0008, 0.0009, 0.0011, 1)


# ------------------------------------------------------------------ the lights, placed round the camera so every exercise is lit alike
def light(name, kind, power, color, loc, size=1.0, size_y=None, aim=None, spread=None, shape="RECTANGLE"):
    d = bpy.data.lights.new(name, kind)
    d.energy = power
    d.color = color
    if kind == "AREA":
        d.shape = shape; d.size = size; d.size_y = size_y or size
        if spread:
            d.spread = math.radians(spread)
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    try:
        o.visible_camera = False          # the studio lights light the athlete; the camera never sees the fittings
    except AttributeError:
        pass
    o.location = Vector(loc)
    tgt = Vector(aim if aim is not None else centre)
    o.rotation_euler = (tgt - o.location).to_track_quat("-Z", "Y").to_euler()
    return o


def around(turn, rise, reach):
    """a point round the athlete: turn in degrees from the camera's side (0 = beside the camera, 180 = behind him)"""
    h = RT.nrm(np.array([-fwd[0], -fwd[1], 0.0]))
    c, s_ = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    d = np.array([h[0] * c - h[1] * s_, h[0] * s_ + h[1] * c, 0.0])
    return np.array([centre[0], centre[1], 0.0]) + d * reach + np.array([0, 0, rise])


# watts, set so the key gives the silver skin about 7 W/m2 (bright mid-tones, strong highlights), the floor under the athlete about 2 W/m2
LIGHTS = {"key": 250.0, "top": 75.0, "rim": 200.0, "fill": 20.0, "kick": 60.0}
LIGHTS.update(CFG.get("lights", {}))
light("key", "AREA", LIGHTS["key"], (1.0, 0.96, 0.92), around(48, 2.5, 2.7), size=1.6, size_y=1.1)
light("top", "AREA", LIGHTS["top"], (1.0, 0.98, 0.95), np.array([centre[0], centre[1], 3.2]), size=1.3, shape="DISK", aim=np.array([centre[0], centre[1], 0.0]))
light("rim left", "AREA", LIGHTS["rim"], (0.82, 0.88, 1.0), around(140, 1.7, 2.3), size=0.35, size_y=2.0)
light("rim right", "AREA", LIGHTS["rim"], (0.82, 0.88, 1.0), around(-140, 1.7, 2.3), size=0.35, size_y=2.0)
light("fill", "AREA", LIGHTS["fill"], (0.86, 0.9, 1.0), around(-35, 0.9, 3.6), size=2.4)
light("kicker", "AREA", LIGHTS["kick"], (0.9, 0.93, 1.0), around(-95, 0.5, 2.4), size=0.6, size_y=1.2)
# the gym's own light: a narrow wash down each wall from the ceiling, so the equipment round the walls reads softly behind
# him (a tight 40-degree spread: none of it reaches the athlete, whose light above is unchanged)
for c_, a_ in (((-HALF_G + 0.9, 3.9, 0.0), (-HALF_G + 0.6, 0.5, 0.0)), ((HALF_G - 0.9, 3.9, 0.0), (HALF_G - 0.6, 0.5, 0.0)),
               ((0.0, 3.9, -HALF_G + 0.9), (0.0, 0.5, -HALF_G + 0.6)), ((0.0, 3.9, HALF_G - 0.9), (0.0, 0.5, HALF_G - 0.6))):
    light("wall wash", "AREA", 300.0, (1.0, 0.95, 0.88), B(c_), size=2 * HALF_G - 3.0, size_y=0.25, aim=B(a_), spread=40)

# ------------------------------------------------------------------ render settings
r = scene.render
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
if OPT["device"].upper() in ("OPTIX", "CUDA", "GPU"):
    # an NVIDIA card (the GPU machines, render-lab/gpu): OptiX, the card's ray-tracing cores, or CUDA if OptiX isn't there
    prefs = bpy.context.preferences.addons["cycles"].preferences
    used = None
    for kind in (["OPTIX", "CUDA"] if OPT["device"].upper() != "CUDA" else ["CUDA"]):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            cards = [d for d in prefs.devices if d.type == kind]
        except Exception:
            cards = []
        if cards:
            for d in prefs.devices:
                d.use = d.type == kind
            used = kind
            break
    if used is None:
        raise SystemExit("asked to render on the graphics card, but Blender found no NVIDIA card")
    scene.cycles.device = "GPU"
    log(f"rendering on the graphics card with {used}: " + ", ".join(d.name for d in prefs.devices if d.use))
scene.cycles.samples = QUALITY["samples"]
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = QUALITY["noise"]
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
except Exception:
    pass
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.transmission_bounces = 0
scene.cycles.volume_bounces = 0
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.cycles.sample_clamp_indirect = 3.0
r.use_motion_blur = False
r.resolution_x = r.resolution_y = QUALITY["res"]
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
r.image_settings.color_depth = "8"
r.use_persistent_data = True
r.film_transparent = False
scene.view_settings.view_transform = "AgX"
for look in ("AgX - Medium High Contrast", "AgX - Base Contrast", "None"):
    try:
        scene.view_settings.look = look
        break
    except Exception:
        continue
scene.view_settings.exposure = float(CFG.get("exposure", 0.0))


# ------------------------------------------------------------------ one frame: pose, equipment, check, render
def hand_grip(P, side):
    """the middle of the closed hand: between the wrist and the middle knuckle"""
    return (P[side + "Hand"][1] + P[side + "HandMiddle1"][1]) / 2


HAND_PTS = np.zeros(len(body.data.vertices), bool)
HEAD_PTS = np.zeros(len(body.data.vertices), bool)
FINGER_PTS = np.zeros(len(body.data.vertices), bool)
try:
    _groups = {g.index: g.name.split(":")[-1] for g in body.vertex_groups}
    _main = np.empty(len(body.data.vertices), dtype=object)
    for v in body.data.vertices:
        if v.groups:
            gbest = max(v.groups, key=lambda g: g.weight)
            _main[v.index] = _groups.get(gbest.group, "")
        else:
            _main[v.index] = ""
    HAND_PTS = np.array(["Hand" in str(n) for n in _main])
    HEAD_PTS = np.array([str(n) == "Head" for n in _main])
    # the fingers proper (middle and end joints, the thumb's tip) and the base of the hand (palm, first joints, thumb base)
    import re as _re
    _fp = [_re.search(r"Hand(Index|Middle|Ring|Pinky|Thumb)(\d)", str(n)) for n in _main]
    FINGER_PTS = np.array([bool(m) and ((m.group(1) != "Thumb" and int(m.group(2)) >= 2) or (m.group(1) == "Thumb" and m.group(2) == "3")) for m in _fp])
except Exception as e:
    log(f"hand points not found: {e}")


def piece_geometry(pr, shift):
    """the app's shape for a piece, where it is this frame (the shape the checks use, whatever it's drawn as)"""
    if "box" in pr:
        b = pr["box"]; yaw = pr.get("yaw", 0.0)
        Rz = np.array([[math.cos(yaw), -math.sin(yaw), 0], [math.sin(yaw), math.cos(yaw), 0], [0, 0, 1.0]])
        return ("box", B(b[:3]) + shift, Rz, np.array([b[3], b[5], b[4]]) / 2)
    t = pr.get("tube") or pr.get("cone")
    if t is None:
        return None
    return ("tube", B(t[:3]) + shift, B(t[3:6]) + shift, pr["r"])


report = []
t0 = time.time()


def probe_dump(fr, P, V):
    """the numbers behind a frame, for finding what's wrong without filming"""
    d = {"arm_world": [list(r_) for r_ in arm.matrix_world], "body_world": [list(r_) for r_ in body.matrix_world],
         "heads_blender": {n: heads[n].round(4).tolist() for n in order}, "heads_file": {n: REF.h[n].round(4).tolist() for n in REF.h},
         "pose": {n: {"R": P[n][0].round(4).tolist(), "head": P[n][1].round(4).tolist()} for n in order},
         "lowest": V[V[:, 2].argmin()].round(4).tolist(), "lowest_index": int(V[:, 2].argmin())}
    json.dump(d, open(os.path.join(OUT, f"probe_{MOTION['id']}.json"), "w"))
    mx = max(float(np.linalg.norm(heads[n] - REF.h[n])) for n in order if n in REF.h)
    log(f"probe: joints differ from the file's by up to {mx * 100:.1f} cm; lowest skin point {d['lowest']}")


# a move that travels (a bear walk, a carry): the camera travels beside him, so he stays in the middle of the picture and the
# floor goes back under him by as far as he has gone. The floor's tiles are laid by where they are in the room (not by the
# plane's own UVs), then shifted each frame: his way forward is the room's x, his right its -y
FLOOR_MAP = None
if MOTION.get("travels"):
    nt_ = floor.data.materials[0].node_tree
    FLOOR_MAP = next(n_ for n_ in nt_.nodes if n_.type == "MAPPING")
    geo_ = nt_.nodes.new("ShaderNodeNewGeometry")
    nt_.links.new(geo_.outputs["Position"], FLOOR_MAP.inputs["Vector"])
    tile_ = MOTION.get("floor_tile") or GYM["materials"]["floor"]["tile_m"]      # (sized so the film's whole travel is a whole number of tiles)
    FLOOR_MAP.inputs["Scale"].default_value = (1.0 / tile_, 1.0 / tile_, 1.0)

for i in range(FIRST, LAST + 1):
    fr = frames[i]
    if FLOOR_MAP is not None and fr.get("travel"):
        FLOOR_MAP.inputs["Location"].default_value = (fr["travel"][0] / tile_, -fr["travel"][2] / tile_, 0.0)
    P = apply_pose(fr)
    place_props(fr, P)
    camera_at(i)
    bpy.context.view_layer.update()
    # the check, on the skin as Blender bends it and the equipment's own shapes
    V = evaluated_world_verts()
    floor_sink = float(max(0.0, -V[:, 2].min()))
    gaps, sink, bar = {}, 0.0, 0.0
    # each hand on its bar: how far the bar's middle line is from its place across the base of the fingers
    # (blender/retarget.py grip_point), whether the bar moves with the hands or stands fixed (a pull-up bar)
    hs = ATHLETE.hand_shifts(P, fr)
    fingers_in, base_in, plates_low, head_in = 0.0, 0.0, None, 0.0
    for s in ("Right", "Left"):
        if s not in hs:
            gaps[s] = None
            continue
        v, mode, k = hs[s]
        sh = np.zeros(3) if mode == "fixed" else held_shift(fr, P, k, B(fr["props"][k]["tube"][:3]))
        gaps[s] = float(np.linalg.norm(v - sh))
        # the fingers round the bar, not through it; the base of the hand pressed on it (where the skin folds round the bar)
        _, a, z, rr_ = piece_geometry(fr["props"][k], sh)
        for sel, which in ((HAND_PTS & FINGER_PTS, "fingers"), (HAND_PTS & ~FINGER_PTS, "base")):
            Vh = V[sel]
            if not len(Vh):
                continue
            d = z - a; tt = np.clip((Vh - a) @ d / max(np.dot(d, d), 1e-9), 0, 1)
            dep_ = float(max(0.0, (rr_ - np.linalg.norm(a + np.outer(tt, d) - Vh, axis=1)).max()))
            if which == "fingers":
                fingers_in = max(fingers_in, dep_)
            else:
                base_in = max(base_in, dep_)
    for k, pr in enumerate(fr["props"]):
        if "tube" not in pr:
            continue
        shift = held_shift(fr, P, k, B(pr["tube"][:3])) if moving[k] else np.zeros(3)
        _, a, z, rr_ = piece_geometry(pr, shift)
        if moving[k] and pr.get("ink") == "plate":           # held plates: resting on the floor, never in it
            low = min(a[2], z[2]) - rr_
            plates_low = low if plates_low is None else min(plates_low, low)
        if rr_ <= 0.035 and pr.get("ink") != "plate" and HEAD_PTS.any():     # the head clear of a bar it passes
            Vh = V[HEAD_PTS]
            d = z - a; tt = np.clip((Vh - a) @ d / max(np.dot(d, d), 1e-9), 0, 1)
            head_in = max(head_in, float(max(0.0, (rr_ - np.linalg.norm(a + np.outer(tt, d) - Vh, axis=1)).max())))
    near_grip = np.zeros(len(V), bool)
    for s in ("Right", "Left"):
        near_grip |= np.linalg.norm(V - hand_grip(P, s), axis=1) < 0.06
    Vb = V[~HAND_PTS & ~near_grip]
    for k, pr in enumerate(fr["props"]):
        if pr.get("ink") == "hot" or "ring" in pr or "ball" in pr:
            continue
        shift = held_shift(fr, P, k, B((pr.get("tube") or pr.get("box"))[:3])) if moving[k] else np.zeros(3)
        geo = piece_geometry(pr, shift)
        if geo is None:
            continue
        if geo[0] == "box":
            _, c, Rz, halfs = geo
            bb = pr["box"]
            rr_ = min(0.03, 0.3 * min(bb[3], bb[4], bb[5])) if pr.get("ink") == "soft" else min(0.005, 0.3 * min(bb[3], bb[4], bb[5]))
            q = np.abs((Vb - c) @ Rz) - (halfs - rr_)
            dep = -(np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - rr_)      # inside the box as drawn, edges rounded
            if (dep > 0).any():
                # a rolled towel (between the elbow and the side) is soft cloth: it squashes 6 mm before the body is "in" it
                sink = max(sink, float(dep.max()) - (0.006 if pr.get("ink") == "towel" else 0.0))
        else:
            _, a, z, rr_ = geo
            u = z - a; Lt = float(np.linalg.norm(u)); u = u / Lt
            rel = Vb - a; s_ = rel @ u; rad = np.linalg.norm(rel - np.outer(s_, u), axis=1)
            inside = (s_ > 0) & (s_ < Lt) & (rad < rr_)
            if inside.any():
                dep = float((rr_ - rad[inside]).max())
                if moving[k]:
                    # a towel or strap round a limb is soft cloth: it squashes 6 mm against the skin before it is "in" it
                    bar = max(bar, dep - (0.006 if pr.get("ink") == "towel" else 0.0))
                else:
                    # a rolled towel stood on (under the balls of the feet) squashes the same 6 mm as one held
                    sink = max(sink, dep - (0.006 if pr.get("ink") == "towel" else 0.0))
    report.append({"frame": i, "floor_sink_cm": round(floor_sink * 100, 2), "hand_gap_cm": {s: (None if g is None else round(g * 100, 2)) for s, g in gaps.items()},
                   "into_equipment_cm": round(sink * 100, 2), "bar_into_body_cm": round(bar * 100, 2),
                   "fingers_into_bar_cm": round(fingers_in * 100, 2), "hand_base_into_bar_cm": round(base_in * 100, 2), "head_into_bar_cm": round(head_in * 100, 2),
                   "plates_low_cm": None if plates_low is None else round(plates_low * 100, 2)})
    if OPT["quality"] == "probe":
        if i == FIRST:
            probe_dump(fr, P, V)
        if i not in (0, N // 2):
            continue
    scene.frame_set(i + 1)
    r.filepath = os.path.join(OUT, f"sheet_{OPT['look']}_{SHEET}.png" if SHEET else f"{MOTION['id']}_{i:04d}.png")
    bpy.ops.render.render(write_still=True)
    log(f"frame {i + 1}/{N} done, {time.time() - t0:.0f} s so far")

json.dump(report, open(os.path.join(OUT, f"check_{MOTION['id']}_{FIRST:04d}.json"), "w"))
