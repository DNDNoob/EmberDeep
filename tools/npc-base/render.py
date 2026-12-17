# Preview renders of the built body in Ossi's colors (Cycles, CPU).
# Run: python -I tools/npc-base/render.py -- OUT_DIR face|body   (reads OUT_DIR/base-male.blend, writes OUT_DIR/render_<which>.png)
import bpy, sys, math, os
OUTDIR = os.path.abspath(sys.argv[-2])
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUTDIR, 'base-male.blend'))
sc = bpy.context.scene
OSSI = dict(skin=(0.62, 0.42, 0.30), robe=(0.46, 0.09, 0.05), sash=(0.76, 0.52, 0.06), apron=(0.86, 0.82, 0.72), wrap=(0.76, 0.52, 0.06))
for m in bpy.data.materials:
    b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
    if not b: continue
    if m.name == 'skin':
        t = [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'][0]
        import numpy as np
        im = t.image; px = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(px); px = px.reshape(-1, 4)
        px[:, :3] *= np.array(OSSI['skin'], np.float32)
        im2 = bpy.data.images.new('skin_t', im.size[0], im.size[1]); im2.pixels.foreach_set(px.ravel()); im2.pack(); t.image = im2
        b.inputs['Subsurface Weight'].default_value = 0.15
    elif m.name in OSSI:
        b.inputs['Base Color'].default_value = (*OSSI[m.name], 1)
        b.inputs['Sheen Weight'].default_value = 0.4
morphs = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:] if '=' in a) if '--' in sys.argv else {}
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.shape_keys:
        for k in o.data.shape_keys.key_blocks:
            if k.name in morphs: k.value = float(morphs[k.name])
rig = bpy.data.objects['Rig']
# hang the arms (the rest pose is an A-pose)
rig.pose.bones['upperarm_l'].rotation_mode = 'XYZ'; rig.pose.bones['upperarm_r'].rotation_mode = 'XYZ'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.25, 0.22, 0.2, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
def light(name, loc, power, size=2):
    L = bpy.data.lights.new(name, 'AREA'); L.energy = power; L.size = size
    o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light('key', (-1.5, -2.5, 2.6), 900); light('fill', (2, -2, 1.5), 300); light('rim', (0.5, 2.5, 2.5), 500)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = True
which = sys.argv[-1]
if which == 'face':
    cam.location = (0.12, -0.75, 1.64); cam.data.lens = 85; sc.render.resolution_x = 640; sc.render.resolution_y = 640
    cam.rotation_euler = (Vector((0, -0.08, 1.64)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
else:
    cam.location = (0.9, -3.6, 1.1); cam.data.lens = 50; sc.render.resolution_x = 560; sc.render.resolution_y = 800
    cam.rotation_euler = (Vector((0, 0, 0.9)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = os.path.join(OUTDIR, 'render_' + which + '.png')
bpy.ops.render.render(write_still=True)
