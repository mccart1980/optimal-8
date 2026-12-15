"""STUDIO RENDER LAB — the gym every exercise is filmed in, locked for the whole library.

python3 render-lab/tools/gym.py

Writes the one description of the set that both the films (blender/render.py) and the live 3D
(viewer/index.html) build from, so the two always match:

- assets/gym.json: the room (floor, slatted walls, ceiling), its architectural lights (cool vertical light lines
  on the walls, a warm wash along the foot of each wall, three linear lights in the ceiling) and the gym
  equipment standing round the walls (a dumbbell rack, a power rack with a loaded bar, a plate tree, a bench,
  kettlebells, a cable tower pair, a rig with plyo boxes and medicine balls), as plain boxes, cylinders and
  spheres with named materials;
- assets/gym_floor_*.jpg: rubber gym tiles (1 m, flecked, with seams), colour, surface relief and
  sheen, tileable;
- assets/gym_wall_*.jpg: dark smoked-oak slats with black gaps, colour and relief, tileable.

Everything is in the app's axes (x forward, y up, z to the athlete's right), metres, the room centred on the
exercise. The room is 15 m square so the films' camera (up to about 5 m out) is always well inside it, and the
equipment stands 6.3 to 7.4 m out, far enough back to fall softly out of focus. Nothing here is random at
run time: the same file gives the same gym every time (seeded).
"""
import json
import math
import os

import cv2
import numpy as np
from PIL import Image

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(LAB, "assets")
HALF, HEIGHT = 7.5, 4.2

# the materials, shared by Blender (Principled BSDF / Emission) and three.js (MeshStandardMaterial): linear colours
MATERIALS = {
    "floor": {"color": [1, 1, 1], "rough": 0.42, "metal": 0.0, "tex": "gym_floor", "tile_m": 1.0, "spec": 0.5},
    "wall": {"color": [1, 1, 1], "rough": 0.72, "metal": 0.0, "tex": "gym_wall", "tile_m": 1.0, "spec": 0.4},
    "ceiling": {"color": [0.008, 0.008, 0.009], "rough": 0.9, "metal": 0.0},
    "powder": {"color": [0.030, 0.031, 0.034], "rough": 0.48, "metal": 0.0},          # black powder-coated steel
    "iron": {"color": [0.045, 0.045, 0.048], "rough": 0.55, "metal": 0.35},             # cast heads, kettlebells
    "chrome": {"color": [0.62, 0.63, 0.65], "rough": 0.22, "metal": 1.0},               # handles, bar sleeves
    "rubber": {"color": [0.020, 0.020, 0.022], "rough": 0.78, "metal": 0.0},            # plates, boxes, balls
    "leather": {"color": [0.016, 0.016, 0.018], "rough": 0.55, "metal": 0.0},
    "led_cool": {"color": [0, 0, 0], "rough": 1.0, "metal": 0.0, "emit": [0.80, 0.88, 1.00], "strength": 9.0},
    "led_warm": {"color": [0, 0, 0], "rough": 1.0, "metal": 0.0, "emit": [1.00, 0.70, 0.42], "strength": 4.0},
    "led_ceiling": {"color": [0, 0, 0], "rough": 1.0, "metal": 0.0, "emit": [0.92, 0.95, 1.00], "strength": 7.0},
}

pieces = []


def box(at, size, mat, yaw=0.0):
    pieces.append({"shape": "box", "at": [round(float(v), 4) for v in at], "size": [round(float(v), 4) for v in size], "yaw": round(float(yaw), 4), "mat": mat})


def cyl(at, axis, r, length, mat, seg=32):
    pieces.append({"shape": "cyl", "at": [round(float(v), 4) for v in at], "axis": axis, "r": round(float(r), 4), "len": round(float(length), 4), "mat": mat, "seg": seg})


def ball(at, r, mat):
    pieces.append({"shape": "sphere", "at": [round(float(v), 4) for v in at], "r": round(float(r), 4), "mat": mat})


# ---------------------------------------------------------------- the room's architectural light
for k in range(-2, 3):                                     # vertical cool light lines, five on each wall
    s = k * 2.7
    box((-HALF + 0.03, 2.0, s), (0.02, 3.4, 0.035), "led_cool")
    box((HALF - 0.03, 2.0, s), (0.02, 3.4, 0.035), "led_cool")
    box((s, 2.0, -HALF + 0.03), (0.035, 3.4, 0.02), "led_cool")
    box((s, 2.0, HALF - 0.03), (0.035, 3.4, 0.02), "led_cool")
for sgn in (-1, 1):                                        # a warm wash along the foot of every wall
    box((sgn * (HALF - 0.05), 0.06, 0), (0.03, 0.025, 2 * HALF - 0.2), "led_warm")
    box((0, 0.06, sgn * (HALF - 0.05)), (2 * HALF - 0.2, 0.025, 0.03), "led_warm")
for z in (-2.6, 0.0, 2.6):                                 # three linear lights in the ceiling
    box((0, HEIGHT - 0.03, z), (10.0, 0.03, 0.07), "led_ceiling")

# ---------------------------------------------------------------- behind (x = -): a two-tier dumbbell rack
X0 = -HALF + 0.75
for y in (0.5, 0.9):
    for dx in (-0.22, 0.22):
        box((X0 + dx, y, 0), (0.05, 0.04, 5.0), "powder")
for z in (-2.5, 0.0, 2.5):
    box((X0, 0.48, z), (0.6, 0.96, 0.06), "powder")
zs = np.linspace(-2.25, 2.25, 10)
for tier, y in enumerate((0.5, 0.9)):
    for j, z in enumerate(zs):
        r = 0.062 + 0.006 * j - 0.012 * tier
        cyl((X0, y + r + 0.02, z - 0.085), "x", 0.017, 0.36, "chrome", seg=16)
        for dx in (-0.16, 0.16):
            cyl((X0 + dx, y + r + 0.02, z - 0.085), "x", r, 0.09, "iron", seg=6)
        cyl((X0, y + r + 0.02, z + 0.085), "x", 0.017, 0.36, "chrome", seg=16)
        for dx in (-0.16, 0.16):
            cyl((X0 + dx, y + r + 0.02, z + 0.085), "x", r, 0.09, "iron", seg=6)

# ---------------------------------------------------------------- to the right (z = +): power rack with a loaded bar, plate tree, bench
Z1 = HALF - 1.05
for x in (-2.2, -1.0):
    for z in (Z1 - 0.5, Z1 + 0.5):
        box((x, 1.15, z), (0.075, 2.3, 0.075), "powder")
    box((x, 2.27, Z1), (0.075, 0.075, 1.08), "powder")
for z in (Z1 - 0.5, Z1 + 0.5):
    box((-1.6, 2.27, z), (1.28, 0.075, 0.075), "powder")
    box((-1.6, 0.05, z), (1.28, 0.06, 0.09), "powder")
cyl((-1.6, 1.38, Z1 - 0.62), "x", 0.014, 2.2, "chrome")
for sx in (-1, 1):
    cyl((-1.6 + sx * 0.92, 1.38, Z1 - 0.62), "x", 0.025, 0.36, "chrome")
    for k, rr in enumerate((0.225, 0.225, 0.17)):
        cyl((-1.6 + sx * (0.8 + 0.05 * k), 1.38, Z1 - 0.62), "x", rr, 0.045, "rubber", seg=48)
box((1.4, 0.03, Z1), (0.5, 0.06, 0.5), "powder")                     # plate tree
box((1.4, 0.65, Z1), (0.06, 1.3, 0.06), "powder")
for k, (y, rr) in enumerate(((0.35, 0.225), (0.75, 0.225), (1.12, 0.17))):
    for sx in (-1, 1):
        cyl((1.4 + sx * 0.11, y, Z1), "x", 0.02, 0.14, "chrome", seg=12)
        cyl((1.4 + sx * 0.17, y, Z1), "x", rr, 0.05, "rubber", seg=48)
box((-1.6, 0.43, Z1 - 2.0), (1.2, 0.07, 0.3), "leather")             # a flat bench in front of the rack
for x in (-2.1, -1.1):
    box((x, 0.2, Z1 - 2.0), (0.06, 0.4, 0.34), "powder")
box((-1.6, 0.03, Z1 - 2.0), (1.1, 0.05, 0.08), "powder")

# ---------------------------------------------------------------- to the left (z = -): kettlebells on a low shelf, a pair of cable towers
Z2 = -HALF + 0.7
box((0, 0.36, Z2), (4.4, 0.04, 0.5), "powder")
for x in (-2.15, 0, 2.15):
    box((x, 0.18, Z2), (0.05, 0.36, 0.5), "powder")
for j, x in enumerate(np.linspace(-1.9, 1.9, 9)):
    r = 0.085 + 0.006 * j
    ball((x, 0.38 + r, Z2), r, "iron")
    box((x, 0.38 + 2 * r + 0.045, Z2), (0.13, 0.025, 0.028), "iron")
    for sx in (-1, 1):
        box((x + sx * 0.06, 0.38 + 2 * r + 0.015, Z2), (0.022, 0.07, 0.028), "iron")
for x in (3.3, 5.2):
    box((x, 1.15, Z2), (0.42, 2.3, 0.42), "powder")
    box((x, 1.15, Z2 + 0.215), (0.06, 1.9, 0.01), "chrome")
box((4.25, 2.33, Z2), (2.32, 0.08, 0.12), "powder")
box((-4.3, 0.8, Z2 + 0.1), (0.08, 1.6, 0.08), "powder")              # a landmine post and a stack of mats
for k in range(4):
    box((-5.2, 0.025 + 0.05 * k, Z2 + 0.2), (1.0, 0.045, 0.6), "rubber")

# ---------------------------------------------------------------- ahead (x = +): a wall rig with a pull-up bar, plyo boxes, medicine balls
X3 = HALF - 0.6
for z in (-1.5, 0.0, 1.5):
    box((X3, 1.25, z), (0.08, 2.5, 0.08), "powder")
    box((X3 + 0.25, 2.5, z), (0.5, 0.08, 0.08), "powder")
cyl((X3 - 0.35, 2.42, 0), "z", 0.016, 3.2, "chrome")
for k, (z, h) in enumerate(((-3.0, 0.75), (-3.0, 0.6), (-2.2, 0.5))):
    y0 = 0.0 if k != 1 else 0.75
    box((X3 - 0.3, y0 + h / 2, z if k != 2 else z), (0.6, h, 0.75), "rubber", yaw=0.0)
box((X3 - 0.15, 0.62, 2.6), (0.3, 0.04, 1.6), "powder")
for j, z in enumerate(np.linspace(1.95, 3.25, 5)):
    r = 0.13 + 0.008 * j
    ball((X3 - 0.15, 0.64 + r, z), r, "rubber")
    ball((X3 - 0.15, 0.04 + r, z + 0.1), r, "rubber")


# ---------------------------------------------------------------- the surface pictures
def tileable_noise(n, scale, seed):
    rng = np.random.default_rng(seed)
    k = max(2, int(n / scale))
    g = rng.standard_normal((k, k)).astype(np.float32)
    big = cv2.resize(np.tile(g, (3, 3)), (3 * n, 3 * n), interpolation=cv2.INTER_CUBIC)
    return big[n:2 * n, n:2 * n]


def floor_pictures(n=1024):
    rng = np.random.default_rng(7)
    base = 0.034 + 0.006 * tileable_noise(n, 180, 1) + 0.003 * tileable_noise(n, 30, 2)
    # EPDM flecks: small lighter and darker grains in the rubber
    fleck = np.zeros((n, n), np.float32)
    for _ in range(9000):
        x, y = rng.integers(0, n, 2)
        cv2.circle(fleck, (int(x), int(y)), int(rng.integers(1, 3)), float(rng.choice([1.0, 0.6, -0.4])), -1)
    fleck = cv2.GaussianBlur(fleck, (0, 0), 0.6)
    albedo = np.clip(base + 0.030 * fleck, 0.008, 0.2)
    # the seams at the tile's edges: 3 mm grooves
    seam = np.zeros((n, n), np.float32)
    w = max(2, int(0.003 * n))
    seam[:w, :] = 1; seam[-w:, :] = 1; seam[:, :w] = 1; seam[:, -w:] = 1
    seam = cv2.GaussianBlur(seam, (0, 0), 1.2)
    albedo = albedo * (1 - 0.65 * seam)
    height = 0.6 * tileable_noise(n, 3, 3) * 0.02 + 0.5 * fleck * 0.02 - seam * 0.6
    rough = np.clip(0.40 + 0.05 * tileable_noise(n, 120, 4) + 0.08 * np.abs(fleck) + 0.4 * seam, 0.25, 0.95)
    return albedo, height, rough


def wall_pictures(n=1024):
    x = np.arange(n) / n
    pitch = 1.0 / 16                                       # 16 slats a metre: about 5 cm slats, 1.2 cm gaps
    ph = (x % pitch) / pitch
    gap = 0.24
    slat = np.clip((ph - gap / 2) / 0.04, 0, 1) * np.clip((1 - gap / 2 - ph) / 0.04, 0, 1)
    slat2 = np.tile(slat, (n, 1)).astype(np.float32)
    idx = np.tile((x // pitch).astype(int), (n, 1))
    grain = tileable_noise(n, 6, 5)
    grain = cv2.resize(cv2.resize(grain, (n, n // 16)), (n, n))      # long streaks up the slats
    tone = np.random.default_rng(9).uniform(0.85, 1.15, 17)[idx]
    wood = np.stack([0.032, 0.025, 0.019]) * (tone * (1 + 0.25 * grain))[..., None]
    albedo = wood * slat2[..., None] + np.array([0.003, 0.003, 0.003]) * (1 - slat2[..., None])
    height = slat2 * 1.0 + 0.02 * grain
    return albedo, height, None


def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nrm = np.stack([-gx, gy, np.ones_like(h)], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    return ((nrm * 0.5 + 0.5) * 255).round().astype(np.uint8)


def srgb(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)


def write():
    os.makedirs(ASSETS, exist_ok=True)
    a, h, r = floor_pictures()
    Image.fromarray((srgb(a) * 255).round().astype(np.uint8)).convert("RGB").save(os.path.join(ASSETS, "gym_floor_color.jpg"), quality=92)
    Image.fromarray(normal_from_height(h, 6.0)).save(os.path.join(ASSETS, "gym_floor_normal.jpg"), quality=90)
    Image.fromarray((r * 255).round().astype(np.uint8)).save(os.path.join(ASSETS, "gym_floor_rough.jpg"), quality=92)
    a, h, _ = wall_pictures()
    Image.fromarray((srgb(a) * 255).round().astype(np.uint8)).save(os.path.join(ASSETS, "gym_wall_color.jpg"), quality=92)
    Image.fromarray(normal_from_height(cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.0), 3.0)).save(os.path.join(ASSETS, "gym_wall_normal.jpg"), quality=90)
    spec = {"_about": "The gym every exercise is filmed in (tools/gym.py writes this; don't edit by hand). App axes: x forward, y up, "
                      "z right, metres, centred on the exercise. Used by blender/render.py and viewer/index.html alike.",
            "room": {"half": HALF, "height": HEIGHT}, "materials": MATERIALS, "pieces": pieces}
    json.dump(spec, open(os.path.join(ASSETS, "gym.json"), "w"), indent=0)
    print(f"gym: {len(pieces)} pieces, room {2 * HALF:.0f} m square, {HEIGHT} m high")


if __name__ == "__main__":
    write()
