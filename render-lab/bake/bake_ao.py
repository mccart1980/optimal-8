"""STUDIO RENDER LAB — bakes the athlete's ambient occlusion (the soft shade in every crease between muscles) into
a picture on his own texture layout, once, for the live 3D versions (tools/make_glb.py packs it in).

blender -b --factory-startup -P render-lab/bake/bake_ao.py -- <athlete.glb> <out.png> [size] [samples]

Baked on the skin as made (his bind pose), in Cycles, rays reaching 10 cm at his filmed size.
"""
import sys

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
src, out = args[0], args[1]
size = int(args[2]) if len(args) > 2 else 2048
samples = int(args[3]) if len(args) > 3 else 256
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
for o in list(bpy.data.objects):
    if o is not body:
        bpy.data.objects.remove(o, do_unlink=True)
body.parent = None
for m in list(body.modifiers):
    body.modifiers.remove(m)                  # the skin exactly as bound, not posed
body.matrix_world.identity()
# the skin is split along its texture seams; join them so the shade runs smoothly across
weld = body.modifiers.new("join seams", "WELD"); weld.merge_threshold = 1e-5
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.world = bpy.data.worlds.new("w")
scene.world.light_settings.distance = 0.10 / 1.7            # 10 cm at his filmed size (he's filmed 1.7 times the file's size)
img = bpy.data.images.new("ao", size, size, alpha=False, float_buffer=False)
img.colorspace_settings.name = "Non-Color"
mat = bpy.data.materials.new("bake"); mat.use_nodes = True
nt = mat.node_tree
tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img
nt.nodes.active = tex
body.data.materials.clear(); body.data.materials.append(mat)
bpy.context.view_layer.objects.active = body
body.select_set(True)
scene.render.bake.margin = 16
scene.render.bake.margin_type = "EXTEND"
bpy.ops.object.bake(type="AO", margin=16, use_clear=True)
img.filepath_raw = out
img.file_format = "PNG"
img.save()
print(f"[bake] ambient occlusion {size}x{size}, {samples} samples -> {out}")
