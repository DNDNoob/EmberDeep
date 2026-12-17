# Builds Ember Deep's shared NPC body (adult male) as a skinned GLB with shape and face morphs, using MPFB 2 (MakeHuman's CC0 body)
# in Blender's Python module. See docs/npc-base.md for the setup and the compression step.
# Run (from any folder but MPFB's own):  python -I tools/npc-base/build_base.py OUT_DIR/base-male.glb
# Writes OUT.glb (uncompressed), skin.png, eye.png and base-male.blend next to it.
import bpy, bmesh, sys, os, math, importlib
import numpy as np
from mathutils.kdtree import KDTree

OUT = os.path.abspath(sys.argv[-1] if sys.argv[-1].endswith('.glb') else 'out/base-male.glb')
OUTDIR = os.path.dirname(OUT)
TEX = 2048
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
def M(n): return importlib.import_module('bl_ext.user_default.mpfb.' + n)
HS = M('services.humanservice').HumanService
TS = M('services.targetservice').TargetService
HOP = M('entities.objectproperties').HumanObjectProperties
MPFB_DATA = os.path.join(os.path.dirname(M('services.humanservice').__file__), '..', 'data')

for o in list(bpy.data.objects): bpy.data.objects.remove(o)

BASE = dict(gender=1.0, age=0.6, muscle=0.55, weight=0.55, proportions=0.6, height=0.5, african=0.4, asian=0.2, caucasian=0.4)
h = HS.create_human(mask_helpers=False)
def set_macros(vals):
    for k, v in vals.items(): HOP.set_value(k, v, entity_reference=h)
    TS.reapply_macro_details(h)
set_macros(BASE)
rig = HS.add_builtin_rig(h, 'game_engine')
for m in list(h.modifiers):   # capture shape-key coords without the armature
    m.show_viewport = False
me = h.data
NV = len(me.vertices)

def mixed_coords():
    kb = me.shape_keys.key_blocks
    basis = np.empty(NV * 3); kb[0].data.foreach_get('co', basis); out = basis.copy()
    for k in kb[1:]:
        if k.value == 0 or k.mute: continue
        a = np.empty(NV * 3); k.data.foreach_get('co', a)
        r = np.empty(NV * 3); k.relative_key.data.foreach_get('co', r)
        out += k.value * (a - r)
    return out.reshape(-1, 3)

UNITS = os.path.join(MPFB_DATA, 'targets/expression/units/caucasian')
def tpath(name):
    p = TS.target_full_path(name)
    assert p, name
    return p
STATES = {
    'heavy':    {'macro': {'weight': 1.0}},
    'thin':     {'macro': {'weight': 0.1}},
    'muscular': {'macro': {'muscle': 1.0}},
    'old':      {'macro': {'age': 0.95}},
    'african':  {'macro': {'african': 1.0, 'asian': 0.0, 'caucasian': 0.0}},
    'asian':    {'macro': {'african': 0.0, 'asian': 1.0, 'caucasian': 0.0}},
    'caucasian': {'macro': {'african': 0.0, 'asian': 0.0, 'caucasian': 1.0}},
    'noseBroad': {'targets': [('nose-flaring-incr', 0.8), ('nose-scale-horiz-incr', 0.6), ('nose-hump-incr', 0.4)]},
    'noseLong': {'targets': [('nose-scale-vert-incr', 0.7), ('nose-point-down', 0.5), ('nose-hump-incr', 0.6)]},
    'jawStrong': {'targets': [('chin-width-incr', 0.8), ('chin-prominent-incr', 0.6)]},
    'cheeksFull': {'targets': [('l-cheek-volume-incr', 0.9), ('r-cheek-volume-incr', 0.9)]},
    'mouthOpen': {'files': [(os.path.join(UNITS, 'mouth-open.target.gz'), 0.7)]},
    'smile':    {'files': [(os.path.join(UNITS, 'mouth-corner-puller.target.gz'), 0.8)]},
    'blink':    {'files': [(os.path.join(UNITS, 'eye-left-closure.target.gz'), 1.0), (os.path.join(UNITS, 'eye-right-closure.target.gz'), 1.0)]},
    'browsUp':  {'files': [(os.path.join(UNITS, 'eyebrows-left-up.target.gz'), 0.8), (os.path.join(UNITS, 'eyebrows-right-up.target.gz'), 0.8)]},
}
base_co = mixed_coords()
state_co = {}
for name, st in STATES.items():
    added = []
    if 'macro' in st:
        set_macros({**BASE, **st['macro']})
    for t, w in st.get('targets', []):
        added.append(TS.load_target(h, tpath(t), weight=w, name='tmp_' + t))
    for f, w in st.get('files', []):
        added.append(TS.load_target(h, f, weight=w, name='tmp_' + os.path.basename(f)))
    state_co[name] = mixed_coords()
    for k in added: h.shape_key_remove(k)
    if 'macro' in st: set_macros(BASE)
    d = np.abs(state_co[name] - base_co).max()
    print('state', name, 'max delta', round(float(d), 4))
assert np.abs(mixed_coords() - base_co).max() < 1e-6
# the race morphs change stature too, which bones can't follow: keep only the head and face, minus the head's own shift
def vg_mask(name):
    i = h.vertex_groups[name].index
    return np.array([any(g.group == i and g.weight > 0 for g in v.groups) for v in me.vertices])
eyeJ = vg_mask('joint-l-eye') | vg_mask('joint-r-eye')
neckZ = base_co[vg_mask('joint-neck'), 2].mean()
hm = np.clip((base_co[:, 2] - (neckZ - 0.02)) / 0.08, 0, 1); hm = (hm * hm * (3 - 2 * hm))[:, None]
for name in ('african', 'asian', 'caucasian'):
    d = state_co[name] - base_co
    shift = d[eyeJ].mean(0)
    state_co[name] = base_co + hm * (d - shift)
    print('race', name, 'head-only max delta', round(float(np.abs(state_co[name] - base_co).max()), 4))

# ---------------- index sets, decided once on the base shape ----------------
gi = {vg.name: vg.index for vg in h.vertex_groups}
memb = {n: np.zeros(NV, bool) for n in gi}
for v in me.vertices:
    for g in v.groups:
        memb[h.vertex_groups[g.group].name][v.index] = True
faces = [tuple(p.vertices) for p in me.polygons]
uvs = me.uv_layers[0].data
face_uv = [[tuple(uvs[li].uv) for li in p.loop_indices] for p in me.polygons]
C = base_co
SC = C[:, 2].max() / 1.667          # the thresholds below were measured on MPFB's 1.667 m default figure
def fz(f): return C[list(f), 2] / SC

body_v = memb['body']
eyeV = memb['helper-l-eye'] | memb['helper-r-eye']
lashV = np.zeros(NV, bool)
for n in gi:
    if 'eyelashes' in n: lashV |= memb[n]
teethV = memb['helper-upper-teeth'] | memb['helper-lower-teeth']
tongueV = memb['helper-tongue']
tightsV, skirtV, hairV = memb['helper-tights'], memb['helper-skirt'], memb['helper-hair']
print('tights x extent', C[tightsV, 0].min(), C[tightsV, 0].max(), 'z', C[tightsV, 2].min(), C[tightsV, 2].max())

def faces_in(mask, extra=lambda f: True):
    return [i for i, f in enumerate(faces) if all(mask[list(f)]) and extra(f)]

# joints for anchors
def center(name): return C[memb[name]].mean(0)
eyeL, eyeR = center('joint-l-eye'), center('joint-r-eye')
headC = center('joint-head-2') if 'joint-head-2' in memb else center('joint-head')
print('eyes', eyeL, eyeR, 'head', headC)
# where the wrists are, so sleeves end above the hands
handL, handR = center('joint-l-hand'), center('joint-r-hand')

robe_top = faces_in(tightsV, lambda f: fz(f).min() > 0.90 and fz(f).max() < 1.45 and not (np.abs(C[list(f), 0]).max() > abs(handL[0]) - 0.04 and fz(f).max() * SC < handL[2] + 0.06))
robe_skirt = faces_in(skirtV)
front_y = -0.04
apron = [i for i in robe_skirt if C[list(faces[i]), 1].mean() < front_y and 0.32 < fz(faces[i]).mean() < 0.97 and np.abs(C[list(faces[i]), 0]).max() < 0.17]
sash = set(i for i in robe_top + robe_skirt if 0.93 < fz(faces[i]).mean() < 1.03)

eyeMid = (eyeL + eyeR) / 2
def scalp_thr(p):
    back = np.clip((p[:, 1] - (eyeMid[1] + 0.12)) / 0.07, 0, 1)
    return eyeMid[2] + 0.03 - 0.10 * back
def wrap_ok(f):
    p = C[list(f)]
    return (p[:, 2] > scalp_thr(p)).all()
wrap = faces_in(body_v, wrap_ok)
print('robe faces', len(robe_top), len(robe_skirt), 'apron', len(apron), 'sash', len(sash), 'wrap', len(wrap))

# body faces the robe covers: every vertex within reach of the garment and not a hand, head, neck or foot
garm_idx = np.where(tightsV | skirtV)[0]
kd = KDTree(len(garm_idx))
for j, vi in enumerate(garm_idx): kd.insert(C[vi], j)
kd.balance()
covered = np.zeros(NV, bool)
for vi in np.where(body_v)[0]:
    p = C[vi]
    if p[2] > 1.40 * SC or p[2] < 0.16 * SC: continue
    if abs(p[0]) > abs(handL[0]) - 0.05 and p[2] < handL[2] + 0.07: continue
    _, _, d = kd.find(p)
    if d < 0.03: covered[vi] = True
# inside the skirt anything below the hip goes
for vi in np.where(body_v)[0]:
    if 0.16 * SC < C[vi, 2] < 0.92 * SC: covered[vi] = True
body_faces = [i for i, f in enumerate(faces) if all(body_v[list(f)]) and not all(covered[list(f)])]
eye_faces, lash_faces = faces_in(eyeV), faces_in(lashV)
eye_face_set = set(eye_faces)
teeth_faces, tongue_faces = faces_in(teethV), faces_in(tongueV)
print('body faces', len(body_faces), 'of', len(faces_in(body_v)))

# ---------------- skin texture ----------------
def load_mask(name):
    im = bpy.data.images.load(os.path.join(MPFB_DATA, 'textures', name))
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[:, :, 0]
    bpy.data.images.remove(im)
    return a
rng = np.random.default_rng(7)
def smooth_noise(n, cells):
    g = rng.standard_normal((cells + 1, cells + 1)).astype(np.float32)
    x = np.linspace(0, cells, n, endpoint=False)
    i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t)
    a = g[np.ix_(i, i)]; b = g[np.ix_(i, i + 1)]; c = g[np.ix_(i + 1, i)]; d = g[np.ix_(i + 1, i + 1)]
    tx = t[None, :]; ty = t[:, None]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
lum = 0.86 + 0.035 * smooth_noise(TEX, 24) + 0.02 * smooth_noise(TEX, 90) + 0.018 * rng.standard_normal((TEX, TEX)).astype(np.float32)
alb = np.stack([lum, lum * 0.97, lum * 0.955], -1)
def tint(mask, rgb, k=1.0):
    global alb
    m = (mask * k)[:, :, None]
    alb = alb * (1 - m) + alb * np.array(rgb, np.float32) * m
tint(load_mask('mpfb_lips.jpg'), (0.86, 0.62, 0.62))
tint(load_mask('mpfb_eyelids.jpg'), (0.9, 0.8, 0.8), 0.8)
tint(load_mask('mpfb_ears.jpg'), (1.0, 0.88, 0.86), 0.6)
tint(load_mask('mpfb_fingernails.jpg'), (1.08, 1.0, 0.98))
tint(load_mask('mpfb_toenails.jpg'), (1.08, 1.0, 0.98))
tint(load_mask('mpfb_inside-mouth.jpg'), (0.45, 0.2, 0.2))
face = load_mask('mpfb_face.jpg')
tint(face * np.clip(smooth_noise(TEX, 40) * 0.5 + 0.5, 0, 1), (1.0, 0.9, 0.88), 0.35)   # a little warmth on the cheeks and nose

# eyebrows: rasterize brow-region faces of the body into a mask in UV space, weighted by a brow shape, then streak it
from PIL import Image, ImageDraw, ImageFilter
browimg = Image.new('L', (TEX, TEX), 0); bd = ImageDraw.Draw(browimg)
def brow_w(p, eye, side):
    lx = (p[0] - eye[0]) * side           # + toward the temple
    dz = p[2] - (eye[2] + 0.022 - 0.004 * max(0, lx) / 0.03)
    if p[1] > eye[1] + 0.012: return 0
    if not (-0.022 < lx < 0.03): return 0
    thick = 0.0065 * (1.0 - 0.45 * max(0, lx) / 0.03)
    return float(np.clip(1.0 - abs(dz) / thick, 0, 1))
for i in body_faces:
    f = faces[i]; p = C[list(f)].mean(0)
    w = max(brow_w(p, eyeL, 1 if eyeL[0] > 0 else -1), brow_w(p, eyeR, 1 if eyeR[0] > 0 else -1))
    if w <= 0: continue
    bd.polygon([(u * TEX, (1 - v) * TEX) for u, v in face_uv[i]], fill=int(255 * w))
browimg = browimg.filter(ImageFilter.GaussianBlur(3))
brow = np.asarray(browimg, np.float32)[::-1] / 255.0   # blender images are bottom-up
streak = np.clip(rng.standard_normal((TEX, TEX)).astype(np.float32) * 0.5 + 0.6, 0, 1)
streak = np.asarray(Image.fromarray((streak * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(2)), np.float32) / 255
brow = np.clip(brow * (0.6 + 0.7 * streak), 0, 1)
alb = alb * (1 - brow[:, :, None] * 0.82)
print('brow texels', int((brow > 0.2).sum()))

def save_image(name, arr, path):
    hgt, wid = arr.shape[:2]
    im = bpy.data.images.new(name, wid, hgt, alpha=True)
    rgba = np.ones((hgt, wid, 4), np.float32); rgba[:, :, :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(rgba.ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
    return im
os.makedirs(OUTDIR, exist_ok=True)
skin_img = save_image('skin', alb, os.path.join(OUTDIR, 'skin.png'))

# eye texture: sclera with a brown iris at the front of each eyeball (UV of the most forward vertex)
eimg = np.ones((512, 512, 3), np.float32) * np.array([0.93, 0.91, 0.88], np.float32)
yy, xx = np.mgrid[0:512, 0:512] / 512.0
cu, cv, ruv = 0.5, 0.5, 0.0062 / 0.03   # iris radius ~6 mm in the front projection
r = np.hypot(xx - cu, yy - cv) / ruv     # 1 at ~6 mm from the cornea's center
ang = np.arctan2(yy - cv, xx - cu)
iris = np.clip((1.0 - r) * 6, 0, 1)
irisc = np.stack([0.32 + 0.08 * np.sin(ang * 23), 0.2 + 0.05 * np.sin(ang * 23), 0.1 + 0.02 * np.sin(ang * 17)], -1) * (0.7 + 0.5 * r[:, :, None])
eimg = eimg * (1 - iris[:, :, None]) + irisc * iris[:, :, None]
pupil = np.clip((0.38 - r) * 12, 0, 1)
eimg = eimg * (1 - pupil[:, :, None]) + 0.02 * pupil[:, :, None]
print('eye uv center', cu, cv, 'r', ruv)
eye_img = save_image('eye', eimg, os.path.join(OUTDIR, 'eye.png'))

# ---------------- build the parts for one shape ----------------
def make_obj(name, face_ids, co, mats):
    """A mesh with the listed faces of the base mesh, its UVs and vertex groups, at the coordinates co."""
    used = sorted(set(v for i in face_ids for v in faces[i]))
    remap = {v: j for j, v in enumerate(used)}
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(co[v]) for v in used], [], [tuple(remap[v] for v in faces[i]) for i in face_ids])
    uvl = m.uv_layers.new(name='UVMap')
    k = 0
    for i in face_ids:
        if i in eye_face_set:    # eyes: a front projection, so the iris texture sits on the cornea
            for v in faces[i]:
                c = eyeL if C[v, 0] > 0 else eyeR
                uvl.data[k].uv = (0.5 + (C[v, 0] - c[0]) / 0.03, 0.5 + (C[v, 2] - c[2]) / 0.03); k += 1
            continue
        for uv in face_uv[i]:
            uvl.data[k].uv = uv; k += 1
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    for vg in h.vertex_groups:
        if vg.name in bone_names: o.vertex_groups.new(name=vg.name)
    for v in used:
        for g in me.vertices[v].groups:
            gn = h.vertex_groups[g.group].name
            if gn in bone_names and g.weight > 0: o.vertex_groups[gn].add([remap[v]], g.weight, 'REPLACE')
    for mat in mats: m.materials.append(mat)
    return o, used

bone_names = set(b.name for b in rig.data.bones)
def mat(name, color, rough=0.8, tex=None, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if tex is not None:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = tex
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
MSKIN = mat('skin', (1, 1, 1), 0.55, skin_img); MEYE = mat('eye', (1, 1, 1), 0.15, eye_img)
MTEETH = mat('teeth', (0.85, 0.82, 0.74), 0.35); MMOUTH = mat('mouth', (0.45, 0.18, 0.18), 0.5); MLASH = mat('lashes', (0.04, 0.03, 0.025), 0.7)
MROBE = mat('robe', (0.7, 0.7, 0.7), 0.9); MSASH = mat('sash', (0.6, 0.6, 0.6), 0.85); MAPRON = mat('apron', (0.9, 0.9, 0.85), 0.9); MWRAP = mat('wrap', (0.9, 0.9, 0.9), 0.9)

def normals_of(obj):
    obj.data.update()
    n = np.empty(len(obj.data.vertices) * 3); obj.data.vertices.foreach_get('normal', n)
    return n.reshape(-1, 3)
def setco(obj, co):
    obj.data.vertices.foreach_set('co', co.ravel()); obj.data.update()
def getco(obj):
    a = np.empty(len(obj.data.vertices) * 3); obj.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def subdivide(obj, levels=1):
    md = obj.modifiers.new('sub', 'SUBSURF'); md.levels = levels; md.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects: o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier='sub')

def smooth_boundary(obj, iters=12):
    """Ease the stair-step edge left by picking faces with a threshold."""
    p = getco(obj); nb = {}
    ek = {}
    for poly in obj.data.polygons:
        vs = list(poly.vertices)
        for a, b in zip(vs, vs[1:] + vs[:1]):
            k = (min(a, b), max(a, b)); ek[k] = ek.get(k, 0) + 1
    for (a, b), c in ek.items():
        if c == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    ids = [v for v, l in nb.items() if len(l) == 2]
    if not ids: return
    A = np.array(ids); N = np.array([nb[v] for v in ids])
    for _ in range(iters):
        p[A] = p[A] * 0.5 + (p[N[:, 0]] + p[N[:, 1]]) * 0.25
    setco(obj, p)

def build_parts(co):
    parts = {}
    # body: skin, eyes, teeth, tongue, lashes in one mesh with material slots
    ids = body_faces + eye_faces + teeth_faces + tongue_faces
    o, _ = make_obj('Body', ids, co, [MSKIN, MEYE, MTEETH, MMOUTH])
    slot = [0] * len(body_faces) + [1] * len(eye_faces) + [2] * len(teeth_faces) + [3] * len(tongue_faces)
    o.data.polygons.foreach_set('material_index', slot); o.data.shade_smooth()
    parts['Body'] = o
    # robe: upper (tights) and skirt, pushed off the body, the skirt flared toward the hem
    ids = robe_top + robe_skirt
    o, used = make_obj('Robe', ids, co, [MROBE, MSASH])
    o.data.polygons.foreach_set('material_index', [1 if i in sash else 0 for i in ids])
    p = getco(o); n = normals_of(o)
    isk = skirtV[used]
    off = np.where(isk, 0.016, 0.011)[:, None]
    p = p + n * off
    hemk = np.clip((0.98 * SC - p[:, 2]) / (0.88 * SC), 0, 1) ** 1.3
    rad = p[:, :2] - np.array([0.0, -0.02]); rl = np.linalg.norm(rad, axis=1, keepdims=True) + 1e-6
    p[:, :2] += np.where(isk[:, None], rad / rl * (0.09 * hemk[:, None]), 0)
    setco(o, p); smooth_boundary(o, 6); o.data.shade_smooth(); subdivide(o)
    parts['Robe'] = o
    # apron: the skirt's front panel a little proud of the robe
    o, used = make_obj('Apron', apron, co, [MAPRON])
    p = getco(o); n = normals_of(o)
    p = p + n * 0.024
    hemk = np.clip((0.98 * SC - p[:, 2]) / (0.88 * SC), 0, 1) ** 1.3
    rad = p[:, :2] - np.array([0.0, -0.02]); rl = np.linalg.norm(rad, axis=1, keepdims=True) + 1e-6
    p[:, :2] += rad / rl * (0.09 * hemk[:, None] + 0.004)
    setco(o, p); smooth_boundary(o, 14); o.data.shade_smooth(); subdivide(o)
    parts['Apron'] = o
    # head wrap: the scalp lifted off the head, domed on top, tucked in at the edge
    o, used = make_obj('Wrap', wrap, co, [MWRAP])
    p = getco(o); n = normals_of(o)
    me2 = o.data; deg = np.zeros(len(p), int)
    ek = {}
    for poly in me2.polygons:
        vs = list(poly.vertices)
        for a, b in zip(vs, vs[1:] + vs[:1]):
            k = (min(a, b), max(a, b)); ek[k] = ek.get(k, 0) + 1
    bnd = np.zeros(len(p), bool)
    for (a, b), c in ek.items():
        if c == 1: bnd[a] = bnd[b] = True
    em = (co[memb['joint-l-eye']].mean(0) + co[memb['joint-r-eye']].mean(0)) / 2
    up = np.clip((p[:, 2] - (em[2] + 0.03)) / 0.12, 0, 1)
    off = 0.013 + 0.028 * up ** 1.5
    # a rolled band just above the edge
    bz = p[:, 2] - scalp_thr(p) + (em[2] - eyeMid[2])
    off = off + 0.006 * np.exp(-((bz - 0.018) / 0.008) ** 2)
    # wound-cloth folds running diagonally round the head
    az = np.arctan2(p[:, 0] - em[0], p[:, 1] - (em[1] + 0.07))
    off = off + 0.0045 * np.sin(7 * az + 55 * (p[:, 2] - em[2])) * np.clip(up * 3, 0, 1)
    off = np.where(bnd, 0.004, off)
    p = p + n * off[:, None]
    setco(o, p); smooth_boundary(o, 14); o.data.shade_smooth(); subdivide(o, 1)
    parts['Wrap'] = o
    return parts

final = build_parts(base_co)
shapes = {}
for name, sco in state_co.items():
    ps = build_parts(sco)
    shapes[name] = {k: getco(v) for k, v in ps.items()}
    for v in ps.values():
        mm = v.data; bpy.data.objects.remove(v); bpy.data.meshes.remove(mm)

for pname, o in final.items():
    o.shape_key_add(name='Basis')
    for sname in STATES:
        k = o.shape_key_add(name=sname); k.data.foreach_set('co', shapes[sname][pname].ravel()); k.value = 0
    o.parent = rig
    md = o.modifiers.new('Armature', 'ARMATURE'); md.object = rig
    print(pname, 'verts', len(o.data.vertices), 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))
for m in list(h.modifiers): h.modifiers.remove(m)
bpy.data.objects.remove(h)

# the rig's rest pose is MPFB's A-pose; it stays that way, the game poses the bones
rig.name = 'Rig'
bpy.ops.object.select_all(action='DESELECT')
for o in [rig] + list(final.values()): o.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_skins=True, export_morph=True,
                          export_morph_normal=True, export_animations=False, export_apply=False, export_yup=True,
                          export_image_format='AUTO', export_materials='EXPORT')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUTDIR, 'base-male.blend'))
print('wrote', OUT, os.path.getsize(OUT))
