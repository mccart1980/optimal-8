"""STUDIO RENDER LAB — films one exercise (or a run of its frames) in Blender.

blender -b --factory-startup -P render-lab/blender/render.py -- \
    --motion build/motion/bench.json --out build/frames/bench --first 0 --last 131 --quality final

What it builds, every time the same way, so every exercise matches:
- the athlete (assets/athlete.glb), at the app's proportions for his legs, his working muscles red and the
  ones helping pink, from the app's own list for the exercise (src/movework.js) and the muscle each point of
  his skin lies over (assets/athlete_muscles.bin);
- the equipment, from the app's own shapes for the exercise, in black steel, chrome, rubber and leather;
- a dark gym studio: a seamless dark floor and backdrop, a large soft key light, two cool rim lights, an
  overhead light that pools on the floor, real shadows;
- a camera from the exercise's own direction in the app, framed to the athlete for the whole repetition.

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
    o = {"quality": "preview", "first": "0", "last": "-1"}
    for i in range(0, len(a) - 1, 2):
        o[a[i].lstrip("-")] = a[i + 1]
    return o


OPT = args()
MOTION = json.load(open(OPT["motion"]))
ATH = json.load(open(os.path.join(ASSETS, "athlete.json")))
CFG = json.load(open(os.path.join(LAB, "exercises.json"))).get(MOTION["id"], {})
QUALITY = {
    "probe": {"res": 540, "samples": 16, "noise": 0.1},
    "preview": {"res": 540, "samples": 32, "noise": 0.04},
    "final": {"res": 1080, "samples": 160, "noise": 0.012},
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
work = np.array(MOTION["work"], dtype=float)
w = np.where(lab < len(work), work[np.minimum(lab, len(work) - 1)], 0.0)
red, pink = (w >= 1.5).astype(float), ((w >= 0.5) & (w < 1.5)).astype(float)
ev = np.zeros(len(me.edges) * 2, dtype=np.int32)
me.edges.foreach_get("vertices", ev)
ev = ev.reshape(-1, 2)
deg = np.bincount(ev.ravel(), minlength=nv).astype(float)
for _ in range(5):                               # soft edges to the red, a couple of centimetres
    for arr in (red, pink):
        acc = np.zeros(nv)
        np.add.at(acc, ev[:, 0], arr[ev[:, 1]]); np.add.at(acc, ev[:, 1], arr[ev[:, 0]])
        arr[:] = 0.5 * arr + 0.5 * acc / np.maximum(deg, 1)
col = me.color_attributes.new(name="work", type="FLOAT_COLOR", domain="POINT")
cols = np.zeros((nv, 4)); cols[:, 0] = red; cols[:, 1] = pink; cols[:, 3] = 1
col.data.foreach_set("color", cols.ravel())
log(f"muscles: {int((w >= 1.5).sum())} points working, {int(((w >= 0.5) & (w < 1.5)).sum())} helping")


# ------------------------------------------------------------------ materials
def nodes_of(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


def principled(name, base, rough, metal=0.0, coat=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    nt = nodes_of(m)
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Specular IOR Level"].default_value = spec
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
        out[key].pack()
    log("pictures: " + ", ".join(f"{k} {v.size[0]}x{v.size[1]}" for k, v in out.items()))
    return out


def athlete_material():
    imgs = glb_images(os.path.join(ASSETS, ATH["file"]))
    m = bpy.data.materials.new("athlete")
    nt = nodes_of(m)
    L = nt.links
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    L.new(bsdf.outputs[0], out.inputs[0])
    tb = nt.nodes.new("ShaderNodeTexImage"); tb.image = imgs["base"]
    tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = imgs["normal"]; tn.image.colorspace_settings.name = "Non-Color"
    nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.15
    L.new(tn.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs[0], bsdf.inputs["Normal"])
    # skin: everything brighter than the black shorts
    bw = nt.nodes.new("ShaderNodeRGBToBW"); L.new(tb.outputs["Color"], bw.inputs[0])
    skin = nt.nodes.new("ShaderNodeMapRange"); skin.inputs[1].default_value = 0.03; skin.inputs[2].default_value = 0.09
    L.new(bw.outputs[0], skin.inputs[0])
    attr = nt.nodes.new("ShaderNodeVertexColor"); attr.layer_name = "work"
    sep = nt.nodes.new("ShaderNodeSeparateColor"); L.new(attr.outputs["Color"], sep.inputs[0])

    def mul(a, b):
        n = nt.nodes.new("ShaderNodeMath"); n.operation = "MULTIPLY"; L.new(a, n.inputs[0])
        if isinstance(b, float):
            n.inputs[1].default_value = b
        else:
            L.new(b, n.inputs[1])
        return n.outputs[0]

    red_f = mul(mul(sep.outputs[0], skin.outputs[0]), 0.9)
    pink_f = mul(mul(sep.outputs[1], skin.outputs[0]), 0.5)
    # the silver-grey skin, a touch brighter and cooler than the texture
    grade = nt.nodes.new("ShaderNodeHueSaturation"); grade.inputs["Saturation"].default_value = 0.35; grade.inputs["Value"].default_value = 1.12
    L.new(tb.outputs["Color"], grade.inputs["Color"])
    redc = nt.nodes.new("ShaderNodeMix"); redc.data_type = "RGBA"; redc.blend_type = "MULTIPLY"
    redc.inputs["Factor"].default_value = 1.0
    L.new(grade.outputs[0], redc.inputs[6]); redc.inputs[7].default_value = (1.0, 0.16, 0.12, 1)
    m1 = nt.nodes.new("ShaderNodeMix"); m1.data_type = "RGBA"
    L.new(pink_f, m1.inputs["Factor"]); L.new(grade.outputs[0], m1.inputs[6]); m1.inputs[7].default_value = (0.78, 0.36, 0.33, 1)
    m2 = nt.nodes.new("ShaderNodeMix"); m2.data_type = "RGBA"
    L.new(red_f, m2.inputs["Factor"]); L.new(m1.outputs[2], m2.inputs[6]); L.new(redc.outputs[2], m2.inputs[7])
    L.new(m2.outputs[2], bsdf.inputs["Base Color"])
    if "rm" in imgs:
        tr = nt.nodes.new("ShaderNodeTexImage"); tr.image = imgs["rm"]; tr.image.colorspace_settings.name = "Non-Color"
        sp = nt.nodes.new("ShaderNodeSeparateColor"); L.new(tr.outputs["Color"], sp.inputs[0])
        rr = nt.nodes.new("ShaderNodeMapRange"); rr.inputs[3].default_value = 0.32; rr.inputs[4].default_value = 0.62
        L.new(sp.outputs[1], rr.inputs[0]); L.new(rr.outputs[0], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = 0.45
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.6
    bsdf.inputs["Coat Weight"].default_value = 0.18
    bsdf.inputs["Coat Roughness"].default_value = 0.35
    # a faint glow in the working muscles
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.12, 0.08, 1)
    L.new(mul(red_f, 0.16), bsdf.inputs["Emission Strength"])
    return m


body.data.materials.clear()
body.data.materials.append(athlete_material())
for poly in body.data.polygons:
    poly.use_smooth = True

MAT = {
    "frame": principled("black steel", (0.012, 0.012, 0.014), 0.36, metal=0.35, coat=0.1),
    "chrome": principled("chrome", (0.80, 0.80, 0.82), 0.14, metal=1.0),
    "rubber": principled("rubber", (0.010, 0.010, 0.011), 0.62),
    "leather": principled("leather", (0.012, 0.012, 0.013), 0.42, coat=0.25),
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
            return MAT["chrome"]                 # a bar, a handle, a pin: bright steel
    return MAT["frame"]


# ------------------------------------------------------------------ the equipment
def unit_mesh(kind):
    """the shape at unit size: a cube of side 1 about its middle; a tube or cone of radius 1 from z 0 to 1; a ball of radius 1"""
    if kind == "box":
        bpy.ops.mesh.primitive_cube_add(size=1.0)
    elif kind == "ball":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=48, ring_count=24)
    elif kind == "tube":
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.0, depth=1.0, location=(0, 0, 0.5))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=1.0, radius2=0.0, depth=1.0, location=(0, 0, 0.5))
    o = bpy.context.active_object
    if kind in ("tube", "cone"):
        bpy.ops.object.transform_apply(location=True)
    me = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    for p in me.polygons:                       # round sides smooth, flat ends flat
        p.use_smooth = kind == "ball" or (kind in ("tube", "cone") and abs(p.normal.z) < 0.99)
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
    return ("tube" if "tube" in pr else "cone"), Matrix.Translation(Vector(a)) @ q.to_matrix().to_4x4(), (pr["r"], pr["r"], L_)


frames = MOTION["data"]
nprops = len(frames[0]["props"])
props_ok = all(len(f["props"]) == nprops for f in frames)
moving = []
prop_objs = []
for i, pr in enumerate(frames[0]["props"]):
    if pr.get("ink") == "hot" or "ring" in pr:
        prop_objs.append(None); moving.append(False); continue
    kind, M, size = prop_matrix(pr)
    if kind not in UNIT:
        UNIT[kind] = unit_mesh(kind)
    me = UNIT[kind].copy()
    me.transform(Matrix.Diagonal((*size, 1.0)))
    o = bpy.data.objects.new(f"prop{i}", me)
    me.materials.append(material_for(pr))
    scene.collection.objects.link(o)
    o.matrix_world = M
    if kind in ("tube", "cone", "box"):
        bev = o.modifiers.new("soft edges", "BEVEL")
        bev.width = min(0.006 if kind == "box" else 0.003, 0.2 * min(size)); bev.segments = 3; bev.limit_method = "ANGLE"
    prop_objs.append(o)
    moving.append(props_ok and any(json.dumps(f["props"][i]) != json.dumps(pr) for f in frames))
HOLD = CFG.get("hold", "both")
log(f"equipment: {sum(o is not None for o in prop_objs)} pieces, {sum(moving)} moving with the hands")


# ------------------------------------------------------------------ the studio
def add_plane(name, size, loc, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    return o


floor_mat = bpy.data.materials.new("gym floor")
nt = nodes_of(floor_mat)
fb = nt.nodes.new("ShaderNodeBsdfPrincipled"); fo = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(fb.outputs[0], fo.inputs[0])
noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 60.0; noise.inputs["Detail"].default_value = 8.0
ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (0.010, 0.010, 0.011, 1); ramp.color_ramp.elements[1].color = (0.020, 0.020, 0.022, 1)
nt.links.new(noise.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], fb.inputs["Base Color"])
rr = nt.nodes.new("ShaderNodeMapRange"); rr.inputs[3].default_value = 0.42; rr.inputs[4].default_value = 0.62
nt.links.new(noise.outputs[0], rr.inputs[0]); nt.links.new(rr.outputs[0], fb.inputs["Roughness"])
floor = add_plane("floor", 40.0, (0, 0, 0))
floor.data.materials.append(floor_mat)

wall_mat = principled("backdrop", (0.008, 0.008, 0.009), 0.85)
world = bpy.data.worlds.new("dark")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.0015, 0.0016, 0.0019, 1)

# ------------------------------------------------------------------ the camera, framed to the whole repetition
view = dict(MOTION.get("view", {}))
view.update(CFG.get("camera", {}))
az, el = view.get("az", 0.7), view.get("el", 0.18)
dirn = B([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)])   # from the athlete towards the camera
pts = []
for fr in frames[:: max(1, N // 24)]:
    P = ATHLETE.pose(fr)
    pts += [P[n][1] for n in ("Head", "RightHand", "LeftHand", "RightFoot", "LeftFoot", "Hips", "RightToeBase", "LeftToeBase", "RightForeArm", "LeftForeArm", "RightLeg", "LeftLeg", "RightArm", "LeftArm")]
    for k, mv in enumerate(moving):
        pr = fr["props"][k]
        if mv and ("tube" in pr or "cone" in pr):
            t = pr.get("tube") or pr.get("cone")
            for e in (t[:3], t[3:6]):
                c = B(e); pts += [c + np.array([0, 0, pr["r"]]), c - np.array([0, 0, pr["r"]])]
pts = np.array(pts)
pts = np.vstack([pts, pts[pts[:, 2].argmax()] + np.array([0, 0, 0.14])])     # the top of the head
centre = (pts.min(0) + pts.max(0)) / 2
cam_data = bpy.data.cameras.new("camera")
cam_data.lens = 55.0
cam_data.sensor_fit = "VERTICAL"; cam_data.sensor_height = 30.0
cam = bpy.data.objects.new("camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
half = math.atan(cam_data.sensor_height / 2 / cam_data.lens)
fwd = -RT.nrm(dirn)
right = RT.nrm(np.cross(fwd, np.array([0, 0, 1.0])))
upv = np.cross(right, fwd)
need = 0.0
for p in pts:
    v = p - centre
    x, y, z = np.dot(v, right), np.dot(v, upv), np.dot(v, fwd)
    need = max(need, abs(x) / (math.tan(half) * 0.84) - z, abs(y) / (math.tan(half) * 0.84) - z)
dist = max(need, 1.5)
eye = centre - fwd * dist
cam.location = Vector(eye)
cam.rotation_euler = Vector(fwd).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = float(dist)
cam_data.dof.aperture_fstop = 5.6
log(f"camera: {dist:.2f} m from the athlete, from az {az:.2f}, el {el:.2f}")

# the backdrop: a dark curved sweep behind the athlete, opposite the camera
back = centre + fwd * 3.2
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
sweep = bpy.context.active_object; sweep.name = "backdrop"
sweep.scale = (16, 8, 1)
sweep.location = Vector((back[0], back[1], 4.0))
sweep.rotation_euler = Vector(-RT.nrm(fwd * np.array([1, 1, 0]))).to_track_quat("Z", "Y").to_euler()
sweep.data.materials.append(wall_mat)


# ------------------------------------------------------------------ the lights, placed round the camera so every exercise is lit alike
def light(name, kind, power, color, loc, size=1.0, size_y=None, aim=None, spot=None):
    d = bpy.data.lights.new(name, kind)
    d.energy = power
    d.color = color
    if kind == "AREA":
        d.shape = "RECTANGLE"; d.size = size; d.size_y = size_y or size
    if kind == "SPOT":
        d.spot_size = spot or math.radians(60); d.spot_blend = 0.85; d.shadow_soft_size = 0.35
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = Vector(loc)
    tgt = Vector(aim if aim is not None else centre)
    o.rotation_euler = (tgt - o.location).to_track_quat("-Z", "Y").to_euler()
    return o


def around(turn, rise, reach):
    h = np.array([fwd[0], fwd[1], 0.0]); h = RT.nrm(h)
    c, s = math.cos(turn), math.sin(turn)
    d = np.array([-(h[0] * c - h[1] * s), -(h[0] * s + h[1] * c), 0.0])
    return centre + d * reach + np.array([0, 0, rise])


light("key", "AREA", 900, (1.0, 0.95, 0.88), around(math.radians(40), 2.4, 3.2), size=2.2, size_y=1.4)
light("fill", "AREA", 160, (0.85, 0.9, 1.0), around(math.radians(-70), 0.9, 3.6), size=3.0)
light("rim left", "AREA", 650, (0.78, 0.86, 1.0), around(math.radians(150), 1.6, 2.6), size=0.5, size_y=3.0)
light("rim right", "AREA", 650, (0.78, 0.86, 1.0), around(math.radians(-150), 1.6, 2.6), size=0.5, size_y=3.0)
light("overhead", "SPOT", 1400, (1.0, 0.97, 0.92), centre + np.array([0, 0, 4.0]), aim=centre * np.array([1, 1, 0]), spot=math.radians(70))
light("backdrop glow", "AREA", 220, (0.7, 0.75, 0.85), back - fwd * 1.2 + np.array([0, 0, 1.0]), size=4.0, aim=back + np.array([0, 0, 1.2]))

# ------------------------------------------------------------------ render settings
r = scene.render
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = QUALITY["samples"]
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = QUALITY["noise"]
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.cycles.transmission_bounces = 0
scene.cycles.volume_bounces = 0
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.cycles.sample_clamp_indirect = 4.0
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
scene.view_settings.exposure = 0.0


# ------------------------------------------------------------------ one frame: pose, equipment, check, render
def evaluated_world_verts():
    dg = bpy.context.evaluated_depsgraph_get()
    ob = body.evaluated_get(dg)
    m = ob.to_mesh()
    co = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get("co", co)
    ob.to_mesh_clear()
    co = co.reshape(-1, 3)
    Mw = np.array(body.matrix_world)
    return co @ Mw[:3, :3].T + Mw[:3, 3]


def hand_grip(P, side):
    """the middle of the closed hand: between the wrist and the middle knuckle, a little towards the palm"""
    return (P[side + "Hand"][1] + P[side + "HandMiddle1"][1]) / 2


def probe_dump(fr, P, V):
    """the numbers behind a frame, for finding what's wrong without filming"""
    ref = RT.from_glb(os.path.join(ASSETS, ATH["file"]), S, MOTION["rest"])
    d = {"arm_world": [list(r_) for r_ in W], "body_world": [list(r_) for r_ in body.matrix_world],
         "heads_blender": {n: heads[n].round(4).tolist() for n in order}, "heads_file": {n: ref.h[n].round(4).tolist() for n in ref.h},
         "pose": {n: {"R": P[n][0].round(4).tolist(), "head": P[n][1].round(4).tolist()} for n in order},
         "props": [None if o is None else [list(r_) for r_ in o.matrix_world] for o in prop_objs],
         "lowest": V[V[:, 2].argmin()].round(4).tolist(), "lowest_index": int(V[:, 2].argmin())}
    json.dump(d, open(os.path.join(OUT, f"probe_{MOTION['id']}.json"), "w"))
    np.save(os.path.join(OUT, f"probe_{MOTION['id']}_skin.npy"), V.astype(np.float32))
    mx = max(float(np.linalg.norm(heads[n] - ref.h[n])) for n in order if n in ref.h)
    log(f"probe: joints differ from the file's by up to {mx * 100:.1f} cm; lowest skin point {d['lowest']} (index {d['lowest_index']})")


report = []
t0 = time.time()
for i in range(FIRST, LAST + 1):
    fr = frames[i]
    P = apply_pose(fr)
    # what the hands hold follows the athlete's hands exactly
    wr = {"Right": B(fr["joints"]["wrR"]), "Left": B(fr["joints"]["wrL"])}
    delta = {s: P[s + "Hand"][1] - wr[s] for s in ("Right", "Left")}
    both = (delta["Right"] + delta["Left"]) / 2
    for k, (o, mv) in enumerate(zip(prop_objs, moving)):
        if o is None:
            continue
        kind, M, _ = prop_matrix(fr["props"][k])
        if mv:
            if HOLD == "each":
                c = np.array(M.translation)
                near = min(("Right", "Left"), key=lambda s: np.linalg.norm(c - P[s + "Hand"][1]))
                d = delta[near]
            else:
                d = both
            M = Matrix.Translation(Vector(d)) @ M
        o.matrix_world = M
    bpy.context.view_layer.update()
    # the check
    V = evaluated_world_verts()
    floor_sink = float(max(0.0, -V[:, 2].min()))
    gaps = {}
    for s in ("Right", "Left"):
        g = hand_grip(P, s)
        best = None
        for k, (o, mv) in enumerate(zip(prop_objs, moving)):
            if o is None or not mv:
                continue
            pr = fr["props"][k]
            if "tube" not in pr:
                continue
            Mo = o.matrix_world
            a = np.array(Mo @ Vector((0, 0, 0))); z = np.array(Mo @ Vector((0, 0, np.linalg.norm(np.array(pr["tube"][3:6]) - np.array(pr["tube"][:3])))))
            d = z - a; tt = np.clip(np.dot(g - a, d) / max(np.dot(d, d), 1e-9), 0, 1)
            dist = float(np.linalg.norm(a + d * tt - g)) - pr["r"]
            best = dist if best is None else min(best, dist)
        gaps[s] = best
    sink = 0.0
    for k, (o, mv) in enumerate(zip(prop_objs, moving)):
        if o is None:
            continue
        pr = fr["props"][k]
        Mo = np.array(o.matrix_world)
        inv = np.linalg.inv(Mo)
        local = V @ inv[:3, :3].T + inv[:3, 3]
        if "box" in pr:
            half = np.array([pr["box"][3], pr["box"][5], pr["box"][4]]) / 2
            room = half - np.abs(local)
            inside = np.all(room > 0, axis=1)
            if inside.any():
                sink = max(sink, float(room[inside].min(1).max()))
        elif "tube" in pr:
            rr = np.hypot(local[:, 0], local[:, 1]) / pr["r"]; Lt = np.linalg.norm(np.array(pr["tube"][3:6]) - np.array(pr["tube"][:3]))
            inside = (rr < 1) & (local[:, 2] > 0) & (local[:, 2] < Lt)
            hands = np.zeros(len(V), bool)
            if inside.any():
                for s in ("Right", "Left"):
                    hands |= np.linalg.norm(V - hand_grip(P, s), axis=1) < 0.09
                inside &= ~hands
                if inside.any():
                    sink = max(sink, float(((1 - rr[inside]) * pr["r"]).max()))
    report.append({"frame": i, "floor_sink_cm": round(floor_sink * 100, 2), "hand_gap_cm": {s: (None if g is None else round(g * 100, 2)) for s, g in gaps.items()},
                   "into_equipment_cm": round(sink * 100, 2)})
    if OPT["quality"] == "probe":
        if i == FIRST:
            probe_dump(fr, P, V)
        if i not in (0, N // 2):
            continue
    scene.frame_set(i + 1)
    r.filepath = os.path.join(OUT, f"{MOTION['id']}_{i:04d}.png")
    bpy.ops.render.render(write_still=True)
    log(f"frame {i + 1}/{N} done, {time.time() - t0:.0f} s so far")

json.dump(report, open(os.path.join(OUT, f"check_{MOTION['id']}_{FIRST:04d}.json"), "w"))
log("finished")
