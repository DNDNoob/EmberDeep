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
hem_z = C[skirtV, 2].min()
def near_wrist(f):
    q = C[list(f)].mean(0)
    return min(np.linalg.norm(q - handL), np.linalg.norm(q - handR)) < 0.12
trim = set(i for i in robe_skirt if C[list(faces[i]), 2].mean() < hem_z + 0.07) | set(i for i in robe_top if near_wrist(faces[i]))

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
tint(load_mask('mpfb_lips.jpg'), (0.84, 0.66, 0.64))
tint(load_mask('mpfb_eyelids.jpg'), (0.5, 0.42, 0.4), 1.0)
tint(load_mask('mpfb_ears.jpg'), (1.0, 0.88, 0.86), 0.6)
tint(load_mask('mpfb_fingernails.jpg'), (1.08, 1.0, 0.98))
tint(load_mask('mpfb_toenails.jpg'), (1.08, 1.0, 0.98))
tint(load_mask('mpfb_inside-mouth.jpg'), (0.45, 0.2, 0.2))
face = load_mask('mpfb_face.jpg')
tint(face * np.clip(smooth_noise(TEX, 40) * 0.5 + 0.5, 0, 1), (1.0, 0.9, 0.88), 0.35)   # a little warmth on the cheeks and nose

# color zones that a real face has and a doll's doesn't: warm nose tip, cheeks and ears, darker skin under and around the eyes
def zone(fn, blur):
    im = Image.new('L', (TEX, TEX), 0); dr = ImageDraw.Draw(im)
    for i in body_faces:
        w = fn(C[list(faces[i])].mean(0) - eyeMid)
        if w > 0: dr.polygon([(u * TEX, (1 - v) * TEX) for u, v in face_uv[i]], fill=int(255 * min(1, w)))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32)[::-1] / 255.0
from PIL import Image, ImageDraw, ImageFilter
def nose_w(r): return max(0.0, 1 - np.hypot(r[0] / 0.016, (r[2] + 0.045) / 0.014)) if r[1] < -0.0 else 0.0
def cheek_w(r):
    d = min(np.hypot((r[0] - 0.04) / 0.022, (r[2] + 0.035) / 0.02), np.hypot((r[0] + 0.04) / 0.022, (r[2] + 0.035) / 0.02))
    return max(0.0, 1 - d) if r[1] < 0.03 else 0.0
def undereye_w(r):
    d = min(np.hypot((r[0] - (eyeL - eyeMid)[0]) / 0.02, (r[2] + 0.012) / 0.009), np.hypot((r[0] - (eyeR - eyeMid)[0]) / 0.02, (r[2] + 0.012) / 0.009))
    return max(0.0, 1 - d) if r[1] < 0.03 else 0.0
def socket_w(r):
    d = min(np.hypot((r[0] - (eyeL - eyeMid)[0]) / 0.024, (r[2] - 0.004) / 0.018), np.hypot((r[0] - (eyeR - eyeMid)[0]) / 0.024, (r[2] - 0.004) / 0.018))
    return max(0.0, 1 - d) ** 0.7 if r[1] < 0.03 else 0.0
tint(zone(nose_w, 14), (1.0, 0.8, 0.78), 0.5)
tint(zone(cheek_w, 22), (1.0, 0.84, 0.8), 0.45)
tint(zone(undereye_w, 10), (0.78, 0.7, 0.72), 0.55)
tint(zone(socket_w, 12), (0.86, 0.8, 0.8), 0.5)

# eyebrows: rasterize brow-region faces of the body into a mask in UV space, weighted by a brow shape, then streak it
from PIL import Image, ImageDraw, ImageFilter
browimg = Image.new('L', (TEX, TEX), 0); bd = ImageDraw.Draw(browimg)
def brow_w(p, eye, side):
    lx = (p[0] - eye[0]) * side           # + toward the temple
    dz = p[2] - (eye[2] + 0.022 - 0.004 * max(0, lx) / 0.03)
    if p[1] > eye[1] + 0.012: return 0
    if not (-0.022 < lx < 0.03): return 0
    thick = 0.0078 * (1.0 - 0.4 * max(0, lx) / 0.03)
    return float(np.clip(1.0 - abs(dz) / thick, 0, 1))
brow_faces = []          # the faces that also get brow hairs (shells), where the brow is thick enough
for i in body_faces:
    f = faces[i]; p = C[list(f)].mean(0)
    w = max(brow_w(p, eyeL, 1 if eyeL[0] > 0 else -1), brow_w(p, eyeR, 1 if eyeR[0] > 0 else -1))
    if w <= 0: continue
    if w > 0.04: brow_faces.append(i)
    bd.polygon([(u * TEX, (1 - v) * TEX) for u, v in face_uv[i]], fill=int(255 * w))
browimg = browimg.filter(ImageFilter.GaussianBlur(3))
brow = np.asarray(browimg, np.float32)[::-1] / 255.0   # blender images are bottom-up
streak = np.clip(rng.standard_normal((TEX, TEX)).astype(np.float32) * 0.5 + 0.6, 0, 1)
streak = np.asarray(Image.fromarray((streak * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(2)), np.float32) / 255
brow = np.clip(brow * (0.6 + 0.7 * streak), 0, 1)
alb = alb * (1 - brow[:, :, None] * 0.75)          # a shadow of the brow under its hairs
print('brow texels', int((brow > 0.2).sum()), 'brow faces', len(brow_faces))

# ---------------- hair and beard regions (decided on the base shape) ----------------
def mask_at(mask, uv):
    hgt, wid = mask.shape
    u = min(wid - 1, max(0, int(uv[0] * wid))); v = min(hgt - 1, max(0, int(uv[1] * hgt)))
    return mask[v, u]          # blender images are bottom-up, like UV v
ears_m, lips_m = load_mask('mpfb_ears.jpg'), load_mask('mpfb_lips.jpg')
mouthC = C[teethV].mean(0)
em0 = eyeMid
def beard_w(p):
    rx, ry, rz = p - em0      # x across, y back (+), z up
    if ry > 0.085 or rz > -0.045 or rz < -0.16: return 0.0
    if rz < -0.115 and ry > 0.06: return 0.0                       # not down the neck at the back
    ax = abs(rx)
    if ax < 0.024: top = -0.058                                    # mustache under the nose
    elif ax < 0.036: top = -0.058 - (ax - 0.024) / 0.012 * 0.012   # and down round the corners of the mouth into the beard
    elif ax < 0.045: top = -0.070 - (ax - 0.036) / 0.009 * 0.008   # bare cheek beside the nose and mouth
    else: top = -0.078 + (min(ax, 0.072) - 0.045) / 0.027 * 0.033  # the cheek line rises toward the ear
    if rz > top: return 0.0
    if abs(rx) > 0.075 and ry > 0.06: return 0.0
    return 1.0
def hair_w(p):
    rx, ry, rz = p - em0
    edge = scalp_thr(p[None])[0] - em0[2]
    if rz > edge + 0.012 or rz < -0.105: return 0.0
    if ry < 0.055: return 0.0                                      # nothing in front of the sideburns
    if ry < 0.1 and rz < -0.045: return 0.0                        # sideburns stop at mid-ear
    return 1.0
beard_faces, hair_faces = [], []
for i in body_faces:
    f = faces[i]; q = C[list(f)].mean(0); uc = np.mean(face_uv[i], 0)
    if mask_at(ears_m, uc) > 0.3 or mask_at(lips_m, uc) > 0.35: continue
    if beard_w(q): beard_faces.append(i)
    elif hair_w(q): hair_faces.append(i)
print('beard faces', len(beard_faces), 'hair faces', len(hair_faces), 'trim faces', len(trim))

# a faint shadow of stubble where the beard grows, and a few freckles and blemishes
from PIL import Image as _I
def raster(face_ids, blur):
    im = _I.new('L', (TEX, TEX), 0); dr = ImageDraw.Draw(im)
    for i in face_ids: dr.polygon([(u * TEX, (1 - v) * TEX) for u, v in face_uv[i]], fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32)[::-1] / 255.0
stub = raster(beard_faces, 10)
dots = (rng.random((TEX, TEX)) > 0.92).astype(np.float32)
dots = np.asarray(_I.fromarray((dots * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255
alb = alb * (1 - (stub * (0.12 + 0.18 * dots))[:, :, None])
spots = (rng.random((TEX, TEX)) > 0.9994).astype(np.float32)
spots = np.asarray(_I.fromarray((spots * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255 * 6
alb = alb * (1 - np.clip(spots, 0, 1)[:, :, None] * np.array([0.12, 0.18, 0.2], np.float32))

# skin normal map: pores, stronger on the face, and fine lines on the forehead
def periodic_noise(n, blur_px, seed):
    g = np.random.default_rng(seed).standard_normal((n, n)).astype(np.float32)
    k = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None, :] ** 2
    out = np.real(np.fft.ifft2(np.fft.fft2(g) * np.exp(-k * (np.pi * blur_px) ** 2 * 2)))
    return (out / (out.std() + 1e-6)).astype(np.float32)
pores = -np.clip(periodic_noise(TEX, 0.9, 11) - 1.0, 0, None)      # small pits
fine = periodic_noise(TEX, 2.5, 12)
fore = raster([i for i in body_faces if 0.03 < C[list(faces[i]), 2].mean() - em0[2] < 0.09 and C[list(faces[i]), 1].mean() - em0[1] < 0.04], 12)
lines = np.sin(np.arange(TEX)[:, None] / TEX * 2 * np.pi * 160 + 3 * periodic_noise(TEX, 30, 13)) * 0.5 + 0.5
facek = 0.5 + 0.8 * np.clip(face, 0, 1)
height = facek * (0.5 * pores + 0.12 * fine) - fore * lines ** 6 * 0.8
gy, gx = np.gradient(height)
NS = 0.45
nrm = np.stack([-gx * NS, -gy * NS, np.ones_like(gx)], -1)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
skin_n = nrm * 0.5 + 0.5

def save_image(name, arr, path):
    hgt, wid = arr.shape[:2]
    im = bpy.data.images.new(name, wid, hgt, alpha=True)
    rgba = np.ones((hgt, wid, 4), np.float32); rgba[:, :, :3] = np.clip(arr, 0, 1)
    im.pixels.foreach_set(rgba.ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
    return im
# living skin isn't one color: faint red and blue blotches where blood shows through, and pores a touch darker than the skin
mot = periodic_noise(TEX, 14, 41); mot2 = periodic_noise(TEX, 5, 42)
fk = (0.35 + 0.65 * np.clip(face, 0, 1))[:, :, None]
alb = alb * (1 + fk * (0.045 * np.clip(mot, 0, None)[:, :, None] * np.array([0.6, -0.7, -0.8], np.float32)
                       + 0.03 * np.clip(-mot, 0, None)[:, :, None] * np.array([-0.5, -0.1, 0.4], np.float32)
                       + 0.02 * mot2[:, :, None]))
alb = alb * (1 - 0.07 * (np.clip(face, 0, 1) * 0.7 + 0.3) * np.clip(-pores, 0, 1.5) / 1.5)[:, :, None]
os.makedirs(OUTDIR, exist_ok=True)
skin_img = save_image('skin', alb, os.path.join(OUTDIR, 'skin.png'))
skin_nimg = save_image('skin_n', skin_n, os.path.join(OUTDIR, 'skin_n.png')); skin_nimg.colorspace_settings.name = 'Non-Color'

# ---------------- cloth: a plain weave, tiled ----------------
CT = 512; CN = 32
yy2, xx2 = np.mgrid[0:CT, 0:CT] / CT * CN
ci, cj = np.floor(xx2).astype(int), np.floor(yy2).astype(int)
fx, fy = xx2 - ci, yy2 - cj
over = ((ci + cj) % 2 == 0)
warp = np.cos((fx - 0.5) * np.pi) ** 0.7 * (0.75 + 0.25 * np.cos((fy - 0.5) * np.pi)) + np.where(over, 0.3, 0)
weft = np.cos((fy - 0.5) * np.pi) ** 0.7 * (0.75 + 0.25 * np.cos((fx - 0.5) * np.pi)) + np.where(over, 0, 0.3)
slub = periodic_noise(CT, 6, 21)
ch = np.maximum(warp, weft) + 0.08 * slub
gy, gx = np.gradient(ch)
cn = np.stack([-gx * 1.6, -gy * 1.6, np.ones_like(gx)], -1); cn /= np.linalg.norm(cn, axis=-1, keepdims=True)
cloth_n = save_image('cloth_n', cn * 0.5 + 0.5, os.path.join(OUTDIR, 'cloth_n.png')); cloth_n.colorspace_settings.name = 'Non-Color'
cl = 0.8 + 0.12 * (ch - ch.min()) / (np.ptp(ch) + 1e-6) + 0.04 * periodic_noise(CT, 20, 22)
cloth_c = save_image('cloth', np.repeat(cl[:, :, None], 3, -1), os.path.join(OUTDIR, 'cloth.png'))

# ---------------- hair strands: height in alpha, for shells ----------------
# thin hairs lying down the skin (v runs down the face in the shells' UVs), each rising from its root to its tip, so every shell
# cuts a scatter of fine strokes rather than round dots; color varies a little from hair to hair and the tips are lighter
HT = 512
hh = np.zeros((HT, HT), np.float32); hcol = np.ones((HT, HT), np.float32)
hr = np.random.default_rng(31)
# hairs grow in clumps that lie the same way and end at about the same length, which is what the eye reads as hair at a distance
for _ in range(680):
    cx, cy = hr.random(2) * HT; cang = np.pi / 2 + hr.normal(0, 0.3); ctop = 0.5 + 0.5 * hr.random(); cc = 0.88 + 0.22 * hr.random()
    for _ in range(int(hr.integers(4, 9))):
        x0, y0 = cx + hr.normal(0, 5), cy + hr.normal(0, 5)
        ln = 30 + 45 * hr.random(); ang = cang + hr.normal(0, 0.08); top = ctop * (0.85 + 0.15 * hr.random())
        c = cc * (0.9 + 0.2 * hr.random()); curl = hr.normal(0, 0.004)
        n = int(ln * 1.5)
        t = np.linspace(0, 1, n)
        a_ = ang + curl * t * ln
        xs = (x0 + np.cumsum(np.cos(a_)) * ln / n) % HT; ys = (y0 + np.cumsum(np.sin(a_)) * ln / n) % HT
        hgt = top * (0.25 + 0.75 * t)          # rises from the root to the tip
        for dx in (0, 1):                      # about two texels wide
            xi = (xs.astype(int) + dx) % HT; yi = ys.astype(int) % HT
            upd = hgt > hh[yi, xi]
            hh[yi[upd], xi[upd]] = hgt[upd]; hcol[yi[upd], xi[upd]] = (c * (0.85 + 0.3 * t))[upd]
hh = np.asarray(Image.fromarray((hh * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)), np.float32) / 255
im = bpy.data.images.new('strands', HT, HT, alpha=True)
rgba = np.stack([hcol, hcol * 0.96, hcol * 0.92, hh], -1)
im.pixels.foreach_set(np.clip(rgba, 0, 1).astype(np.float32).ravel()); im.filepath_raw = os.path.join(OUTDIR, "strands.png"); im.file_format = 'PNG'; im.save()
strand_img = im

# eye texture: sclera with a brown iris at the front of each eyeball (UV of the most forward vertex)
eimg = np.ones((512, 512, 3), np.float32) * np.array([0.76, 0.71, 0.66], np.float32)
yy, xx = np.mgrid[0:512, 0:512] / 512.0
cu, cv, ruv = 0.5, 0.5, 0.0062 / 0.03   # iris radius ~6 mm in the front projection
r = np.hypot(xx - cu, yy - cv) / ruv     # 1 at ~6 mm from the cornea's center
# the white of the eye: shaded and a little pink toward the corners, as the lids and the socket shade it
edge = np.clip((r - 1.2) / 1.6, 0, 1)
eimg = eimg * (1 - 0.5 * edge[:, :, None]) * (1 - edge[:, :, None] * np.array([0.0, 0.1, 0.12], np.float32))
ang = np.arctan2(yy - cv, xx - cu)
iris = np.clip((1.0 - r) * 6, 0, 1)
# iris: fine radial fibers, a lighter ring of flecks round the pupil (the collarette) and a darker rim
fib = 0.5 + 0.5 * periodic_noise(512, 1.2, 51)
fib = fib * 0.6 + 0.4 * (0.5 + 0.5 * np.sin(ang * 61 + 4 * periodic_noise(512, 8, 52)))
coll = np.exp(-((r - 0.5) / 0.08) ** 2)
irisc = np.stack([0.30 + 0.1 * fib + 0.12 * coll, 0.19 + 0.06 * fib + 0.07 * coll, 0.09 + 0.02 * fib + 0.02 * coll], -1) * (0.45 + 0.3 * r[:, :, None])
irisc = irisc * (1 - 0.6 * np.clip((r - 0.82) / 0.18, 0, 1))[:, :, None]          # a dark ring at the iris's edge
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
def mat(name, color, rough=0.8, tex=None, metal=0.0, normal=None, nstrength=1.0, clip=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if tex is not None:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = tex
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if clip is not None:    # alpha clip: the exporter writes alphaMode MASK with this cutoff
            va = m.node_tree.nodes.new('ShaderNodeAttribute'); va.attribute_name = 'hair_density'
            mul = m.node_tree.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
            m.node_tree.links.new(t.outputs['Alpha'], mul.inputs[0]); m.node_tree.links.new(va.outputs['Alpha'], mul.inputs[1])
            mm = m.node_tree.nodes.new('ShaderNodeMath'); mm.operation = 'GREATER_THAN'; mm.inputs[1].default_value = clip
            m.node_tree.links.new(mul.outputs[0], mm.inputs[0]); m.node_tree.links.new(mm.outputs[0], b.inputs['Alpha'])
    if normal is not None:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = normal
        nm = m.node_tree.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nstrength
        m.node_tree.links.new(t.outputs['Color'], nm.inputs['Color']); m.node_tree.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m
MSKIN = mat('skin', (1, 1, 1), 0.62, skin_img, normal=skin_nimg, nstrength=0.8)
MSKIN.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.36   # skin reflects less than the default
skin_rimg = bpy.data.images.new('skin_r', 8, 8, alpha=False); skin_rimg.colorspace_settings.name = 'Non-Color'
def _rough_slot(m, img):
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    sp = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(t.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], b.inputs['Roughness'])
_rough_slot(MSKIN, skin_rimg)
MEYE = mat('eye', (1, 1, 1), 0.15, eye_img)
MTEETH = mat('teeth', (0.85, 0.82, 0.74), 0.35); MMOUTH = mat('mouth', (0.45, 0.18, 0.18), 0.5); MLASH = mat('lashes', (0.04, 0.03, 0.025), 0.7)
MROBE = mat('robe', (0.7, 0.7, 0.7), 0.9, cloth_c, normal=cloth_n); MSASH = mat('sash', (0.6, 0.6, 0.6), 0.85, cloth_c, normal=cloth_n)
MAPRON = mat('apron', (0.9, 0.9, 0.85), 0.92, cloth_c, normal=cloth_n); MWRAP = mat('wrap', (0.9, 0.9, 0.9), 0.88, cloth_c, normal=cloth_n)
MTRIM = mat('trim', (0.5, 0.4, 0.3), 0.8, cloth_c, normal=cloth_n)
NSHELL = 8    # every material keeps distinct settings: the compressor merges identical ones, and the game colors them by name
MHAIR = [mat('hair%d' % k, (0.16, 0.11, 0.08), 0.66, strand_img, clip=0.1 + 0.75 * k / NSHELL) for k in range(NSHELL)]
MBEARD = [mat('beard%d' % k, (0.16, 0.11, 0.08), 0.68, strand_img, clip=0.1 + 0.75 * k / NSHELL) for k in range(NSHELL)]
MBROW = [mat('brow%d' % k, (0.16, 0.11, 0.08), 0.64, strand_img, clip=0.12 + 0.7 * k / NSHELL) for k in range(NSHELL)]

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

def boundary_of(obj):
    ek = {}
    for poly in obj.data.polygons:
        vs = list(poly.vertices)
        for a, b in zip(vs, vs[1:] + vs[:1]):
            k = (min(a, b), max(a, b)); ek[k] = ek.get(k, 0) + 1
    bnd = np.zeros(len(obj.data.vertices), bool)
    for (a, b), c in ek.items():
        if c == 1: bnd[a] = bnd[b] = True
    return bnd

def cloth_uv(obj, tile=0.06):
    """UVs in meters around the body's axis, so the weave is the same size everywhere."""
    p = getco(obj); uvl = obj.data.uv_layers[0].data; j = 0
    for pl in obj.data.polygons:
        for v in pl.vertices:
            x, y, z = p[v]
            uvl[j].uv = (np.arctan2(x, y + 0.02) * 0.16 / tile, z / tile); j += 1
def scale_uv(obj, k):
    uv = obj.data.uv_layers[0].data
    a = np.empty(len(uv) * 2); uv.foreach_get('uv', a); uv.foreach_set('uv', a * k)

def loose_skirt(obj, isk):
    """A skirt hangs from the hips: mostly the pelvis, a little of the thigh on its own side, nothing below the knee."""
    vg = {g.name: g for g in obj.vertex_groups}
    for name in ('pelvis', 'thigh_l', 'thigh_r'):
        if name not in vg: vg[name] = obj.vertex_groups.new(name=name)
    p = getco(obj); hip = 0.95 * SC
    for i, v in enumerate(obj.data.vertices):
        if not isk[i] or p[i, 2] > hip: continue
        below = min(1.0, (hip - p[i, 2]) / (0.35 * SC))
        side = np.clip(abs(p[i, 0]) / 0.1, 0, 1)
        k = 0.16 * side * below
        for g in list(v.groups): obj.vertex_groups[g.group].remove([i])
        vg['pelvis'].add([i], 1 - k, 'REPLACE')
        if k > 0: vg['thigh_l' if p[i, 0] > 0 else 'thigh_r'].add([i], k, 'REPLACE')

def ring_dist(obj, bnd, rings=3):
    """Edge steps from the patch's edge, capped at rings."""
    nb = [[] for _ in obj.data.vertices]
    for e in obj.data.edges:
        a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    d = np.where(bnd, 0, rings).astype(float); front = list(np.where(bnd)[0])
    for r in range(1, rings):
        nxt = []
        for v in front:
            for w in nb[v]:
                if d[w] > r: d[w] = r; nxt.append(w)
        front = nxt
    return d / rings

def shells(name, face_ids, co, mats, length, droop, em, across=False, smooth=10):
    """Stacked copies of a patch of skin, each a little further out, alpha-clipped higher: short hair, seen from any side."""
    base, used = make_obj(name + '_base', face_ids, co, [])
    smooth_boundary(base, smooth)
    p = getco(base); n = normals_of(base); bnd = boundary_of(base)
    t = ring_dist(base, bnd, 3) ** 0.7
    dens = 0.4 + 0.6 * ring_dist(base, bnd, 4) ** 0.6          # the hair thins out toward the patch's edge
    rx, rz = p[:, 0] - em[0], p[:, 2] - em[2]
    must = ((np.abs(rx) < 0.03) & (rz > -0.078) & (rz < -0.03)).astype(float)    # the mustache: shorter, and it hangs over the lip
    lenk = 1 - 0.4 * must; dro = droop * (1 + 1.5 * must)
    polys = [list(pl.vertices) for pl in base.data.polygons]
    nv = len(p); verts, fs, mi = [], [], []
    for k in range(NSHELL):
        h = (k + 1) / NSHELL
        q = p + n * (length * lenk * h * (0.35 + 0.65 * t))[:, None]
        q[:, 2] -= dro * h * h * t
        verts.append(q)
        fs += [[v + k * nv for v in pl] for pl in polys]; mi += [k] * len(polys)
    V = np.concatenate(verts)
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in V], [], fs)
    uvl = m.uv_layers.new(name='UVMap'); j = 0
    cx, cy = em[0], em[1] + 0.07
    for f in fs:
        for v in f:
            x, y, z = V[v]
            u_, v_ = np.arctan2(x - cx, cy - y) * 0.09 / 0.016, (z - em[2]) / 0.016   # the wrap's seam at the back, under the turban
            uvl.data[j].uv = (v_ * 1.6, u_ * 1.6) if across else (u_, v_); j += 1          # brows: hairs lie across, finer
    # density in the vertex color's alpha, named hair_density because Cycles keeps 'density' for smoke (the game multiplies the hair texture's alpha by it before the cutoff)
    ca = m.color_attributes.new('hair_density', 'FLOAT_COLOR', 'POINT')
    col = np.ones((len(V), 4), np.float32); col[:, 3] = np.tile(dens, NSHELL)
    ca.data.foreach_set('color', col.ravel())
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    for mt in mats: m.materials.append(mt)
    m.polygons.foreach_set('material_index', mi)
    for g in base.vertex_groups: o.vertex_groups.new(name=g.name)
    for i, v in enumerate(base.data.vertices):
        for g in v.groups:
            gn = base.vertex_groups[g.group].name
            for k in range(NSHELL): o.vertex_groups[gn].add([i + k * nv], g.weight, 'REPLACE')
    mm = base.data; bpy.data.objects.remove(base); bpy.data.meshes.remove(mm)
    m.shade_smooth()
    return o

from mathutils.bvhtree import BVHTree
from mathutils import Vector, Matrix
# the wound bands: (tilt forward-back, tilt side to side, height above the wrap's center, width, layer)
BANDS = [(-0.28, 0.0, 0.035, 0.04, 0), (-0.1, 0.30, 0.055, 0.036, 1), (-0.14, -0.32, 0.07, 0.036, 2),
         (0.08, 0.18, 0.09, 0.032, 3), (0.16, -0.2, 0.105, 0.028, 4)]
def turban(dome, em):
    """Ribbons of cloth wrapped round the dome: each a loop in a tilted plane, laid onto the dome and puffed like a rolled band."""
    dv = getco(dome); dpoly = [tuple(pl.vertices) for pl in dome.data.polygons]
    bvh = BVHTree.FromPolygons([Vector(v) for v in dv], dpoly)
    hc = Vector(em) + Vector((0, 0.065, 0.02))
    NT, NW = 72, 7
    V, F, UV = [], [], []
    for bi, (tx, ty, zoff, wid, layer) in enumerate(BANDS):
        rot = Matrix.Rotation(tx, 3, 'X') @ Matrix.Rotation(ty, 3, 'Y')
        nrm = rot @ Vector((0, 0, 1)); e1 = rot @ Vector((1, 0, 0)); e2 = rot @ Vector((0, 1, 0))
        c = hc + Vector((0, 0, zoff))
        base_i = len(V)
        for it in range(NT):
            th = 2 * np.pi * it / NT
            d = (e1 * np.cos(th) + e2 * np.sin(th)).normalized()
            for iw in range(NW):
                sw = -1 + 2 * iw / (NW - 1)
                org = c + nrm * (sw * wid / 2)
                hit = bvh.ray_cast(org, d, 0.4)
                if hit[0] is None:
                    near = bvh.find_nearest(org + d * 0.09)
                    pt, pn = near[0], near[1]
                    if pn.dot(d) < 0: pn = -pn
                else:
                    pt, pn = hit[0], hit[1]
                    if pn.dot(d) < 0: pn = -pn
                bulge = 0.004 + 0.0025 * layer + 0.006 * (1 - sw * sw) ** 0.6
                V.append(tuple(pt + pn * bulge)); UV.append((it / NT * 14, (sw + 1) / 2 * 1.6 + bi))
        for it in range(NT):
            for iw in range(NW - 1):
                a = base_i + it * NW + iw; b = base_i + ((it + 1) % NT) * NW + iw
                F.append((a, b, b + 1, a + 1))
    m = bpy.data.meshes.new('Turban'); m.from_pydata(V, [], F)
    uvl = m.uv_layers.new(name='UVMap'); j = 0
    for f_i, f in enumerate(F):
        it = (f[0] - 0) // NW  # not used; set per-loop from the vertex
        for v in f:
            u, w = UV[v]
            if f[1] < f[0] and v in (f[1], f[2]): u += 14       # the loop's closing seam
            uvl.data[j].uv = (u, w); j += 1
    o = bpy.data.objects.new('Turban', m); bpy.context.scene.collection.objects.link(o)
    m.materials.append(MWRAP)
    g = o.vertex_groups.new(name='head'); g.add(list(range(len(V))), 1.0, 'REPLACE')
    m.shade_smooth()
    return o

def build_parts(co):
    parts = {}
    # body: skin, eyes, teeth, tongue, lashes in one mesh with material slots
    ids = body_faces + eye_faces + teeth_faces + tongue_faces
    o, _ = make_obj('Body', ids, co, [MSKIN, MEYE, MTEETH, MMOUTH])
    slot = [0] * len(body_faces) + [1] * len(eye_faces) + [2] * len(teeth_faces) + [3] * len(tongue_faces)
    o.data.polygons.foreach_set('material_index', slot); o.data.shade_smooth()
    parts['Body'] = o
    # robe: upper (tights) and skirt, pushed off the body, the skirt flared toward the hem and hanging in folds
    ids = robe_top + robe_skirt
    o, used = make_obj('Robe', ids, co, [MROBE, MSASH, MTRIM])
    o.data.polygons.foreach_set('material_index', [1 if i in sash else 2 if i in trim else 0 for i in ids])
    p = getco(o); n = normals_of(o)
    isk = skirtV[used]
    off = np.where(isk, 0.016, 0.011)[:, None]
    p = p + n * off
    hemk = np.clip((0.98 * SC - p[:, 2]) / (0.88 * SC), 0, 1) ** 1.3
    rad = p[:, :2] - np.array([0.0, -0.02]); rl = np.linalg.norm(rad, axis=1, keepdims=True) + 1e-6
    ang = np.arctan2(rad[:, 0], rad[:, 1])
    fold = (np.sin(9 * ang + 0.6) + 0.55 * np.sin(17 * ang + 2.1) + 0.3 * np.sin(29 * ang + 0.3)) * hemk ** 0.8
    p[:, :2] += np.where(isk[:, None], rad / rl * (0.09 * hemk[:, None] + 0.011 * fold[:, None]), 0)
    setco(o, p); smooth_boundary(o, 6)
    loose_skirt(o, isk)
    cloth_uv(o); o.data.shade_smooth(); subdivide(o)
    parts['Robe'] = o
    # apron: the skirt's front panel a little proud of the robe, with softer folds
    o, used = make_obj('Apron', apron, co, [MAPRON])
    p = getco(o); n = normals_of(o)
    p = p + n * 0.024
    hemk = np.clip((0.98 * SC - p[:, 2]) / (0.88 * SC), 0, 1) ** 1.3
    rad = p[:, :2] - np.array([0.0, -0.02]); rl = np.linalg.norm(rad, axis=1, keepdims=True) + 1e-6
    ang = np.arctan2(rad[:, 0], rad[:, 1])
    # gathered at the waist: tight pleats under the sash that open into soft folds toward the hem
    waist = np.clip((p[:, 2] - 0.78 * SC) / (0.2 * SC), 0, 1)
    fold = (np.sin(9 * ang + 0.6) + 0.55 * np.sin(17 * ang + 2.1)) * hemk ** 0.8 + waist * np.sin(40 * ang) * 0.8
    p[:, :2] += rad / rl * (0.09 * hemk[:, None] + 0.004 + 0.016 * fold[:, None])
    setco(o, p); smooth_boundary(o, 4)
    loose_skirt(o, np.ones(len(p), bool))
    cloth_uv(o); o.data.shade_smooth(); subdivide(o)
    parts['Apron'] = o
    # head wrap: the scalp lifted off the head and domed, then cloth bands wound round it
    o, used = make_obj('Wrap', wrap, co, [MWRAP])
    p = getco(o); n = normals_of(o)
    bnd = boundary_of(o)
    em = (co[memb['joint-l-eye']].mean(0) + co[memb['joint-r-eye']].mean(0)) / 2
    up = np.clip((p[:, 2] - (em[2] + 0.03)) / 0.12, 0, 1)
    off = 0.013 + 0.03 * up ** 1.5
    off = np.where(bnd, 0.004, off)
    p = p + n * off[:, None]
    setco(o, p); smooth_boundary(o, 14); o.data.shade_smooth(); subdivide(o, 1)
    cloth_uv(o, 0.04)
    parts['Wrap'] = o
    parts['Turban'] = turban(o, em)
    # short hair below the wrap and a trimmed beard: shells of strands over the skin
    parts['Hair'] = shells('Hair', hair_faces, co, MHAIR, 0.007, 0.0, em)
    parts['Beard'] = shells('Beard', beard_faces, co, MBEARD, 0.010, 0.003, em)
    parts['Brows'] = shells('Brows', brow_faces, co, MBROW, 0.004, 0.0006, em, across=True, smooth=3)
    return parts

# Google's GNM head: the face, skull and ears take the shape of a GNM head (tools/npc-base/gnm-head-identity.json), the neck
# blends back into MPFB's body. Every morph keeps its own change on top. Skipped when the model file isn't given.
GNM_NPZ = os.environ.get('GNM_HEAD_NPZ')
if GNM_NPZ:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import gnm_head, json
    ident = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gnm-head-identity.json')))['identity']
    disp, _ = gnm_head.fit(base_co, faces, memb, body_v, eyeV, teethV | tongueV, gnm_head.gnm_mesh(GNM_NPZ, ident))
    # under the wrap the skull keeps MPFB's shape, so the wrap and the turban sit as before
    under = np.clip((base_co[:, 2] - scalp_thr(base_co) + 0.01) / 0.03, 0, 1)
    disp = disp * (1 - under * under * (3 - 2 * under))[:, None] * (~eyeV)[:, None] + disp * eyeV[:, None]
    base_co = base_co + disp
    for name in state_co: state_co[name] = state_co[name] + disp
    print('gnm head applied, max move', round(float(np.abs(disp).max()), 4))
else:
    print('GNM_HEAD_NPZ not set: building with MPFB\'s own head')
final = build_parts(base_co)

# ambient occlusion baked into the skin: the creases around the eyes, nose, mouth and ears, and the shade under the turban,
# the beard and the collar. This, more than anything, is what keeps a face from looking like a doll's.
def bake_ao(body, size=1024):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
    ao_img = bpy.data.images.new('ao', size, size, alpha=False)
    dummy = bpy.data.images.new('ao_dummy', 8, 8, alpha=False)
    added = []
    for m in body.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = ao_img if m.name == 'skin' else dummy
        m.node_tree.nodes.active = n; added.append((m, n))
    keep = set(v for k, v in final.items() if k not in ('Hair', 'Beard', 'Brows')); hidden = []   # the hair is see-through: it mustn't black out the skin
    for o in sc.objects:      # only the finished parts may shade the skin (MPFB's own figure sits exactly on top of it)
        if o.type == 'MESH' and o not in keep and not o.hide_render: o.hide_render = True; hidden.append(o)
    print('ao bake occluders', sorted(o.name for o in keep), 'hidden', [o.name for o in hidden])
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
    bpy.ops.object.bake(type='AO', margin=8, use_clear=True)
    for m, n in added: m.node_tree.nodes.remove(n)
    for o in hidden: o.hide_render = False
    a = np.empty(size * size * 4, np.float32); ao_img.pixels.foreach_get(a)
    ao = a.reshape(size, size, 4)[:, :, 0]
    ao = np.asarray(Image.fromarray((np.clip(ao, 0, 1) * 255).astype(np.uint8)).resize((TEX, TEX), Image.BILINEAR), np.float32) / 255
    return ao
ao = bake_ao(final['Body'])
k = (0.45 + 0.35 * np.clip(face, 0, 1))[:, :, None]          # stronger on the face
alb2 = alb * (1 - k + k * (0.25 + 0.75 * ao[:, :, None]))
rgba = np.ones((TEX, TEX, 4), np.float32); rgba[:, :, :3] = np.clip(alb2, 0, 1)
skin_img.pixels.foreach_set(rgba.ravel()); skin_img.save()
print('ao baked, mean', float(ao.mean()))

# where every texel of the skin sits on the finished head, baked from the mesh: the wrinkles and the oily and dry patches below
# are placed by where they are on the face, not by the UV layout
def bake_position(body, size=1024):
    sc = bpy.context.scene; sc.cycles.samples = 1
    img = bpy.data.images.new('pos', size, size, alpha=False, float_buffer=True)
    dummy = bpy.data.images.new('pos_dummy', 8, 8, alpha=False)
    undo = []
    for m in body.data.materials:
        nt = m.node_tree; out = nt.nodes['Material Output']
        old = [l.from_socket for l in nt.links if l.to_socket == out.inputs['Surface']]
        g = nt.nodes.new('ShaderNodeNewGeometry'); e = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(g.outputs['Position'], e.inputs['Color']); nt.links.new(e.outputs['Emission'], out.inputs['Surface'])
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img if m.name == 'skin' else dummy; nt.nodes.active = t
        undo.append((m, old, [g, e, t]))
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
    bpy.ops.object.bake(type='EMIT', margin=8, use_clear=True)
    for m, old, nodes in undo:
        nt = m.node_tree; out = nt.nodes['Material Output']
        for n in nodes: nt.nodes.remove(n)
        if old: nt.links.new(old[0], out.inputs['Surface'])
    a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a)
    pos = a.reshape(size, size, 4)[:, :, :3]
    up = lambda x: np.asarray(Image.fromarray(x.astype(np.float32), mode='F').resize((TEX, TEX), Image.BILINEAR), np.float32)
    return np.stack([up(pos[:, :, i]) for i in range(3)], -1)
pos = bake_position(final['Body'])
emF = (base_co[memb['joint-l-eye']].mean(0) + base_co[memb['joint-r-eye']].mean(0)) / 2
eLF, eRF = base_co[memb['joint-l-eye']].mean(0), base_co[memb['joint-r-eye']].mean(0)
R_ = pos - emF; rx, ry, rz = R_[:, :, 0], R_[:, :, 1], R_[:, :, 2]
front = np.clip((-ry + 0.02) / 0.03, 0, 1) * (np.abs(rz) < 0.2)
wr = np.zeros((TEX, TEX), np.float32)
for e in (eLF, eRF):
    sd = 1 if e[0] > 0 else -1
    cx, cz = e[0] - emF[0] + sd * 0.016, e[2] - emF[2]                      # the eye's outer corner
    dx, dz = (rx - cx) * sd, rz - cz; d = np.hypot(dx, dz); th = np.arctan2(dz, dx)
    # crow's feet: fine creases fanning out from the outer corner
    wr += np.where(dx > 0, np.sin(th * 11 + 0.5) ** 12, 0) * np.clip((d - 0.003) / 0.004, 0, 1) * np.clip((0.02 - d) / 0.008, 0, 1) * 0.9
    # the crease under the lower lid
    lz = rz - (e[2] - emF[2] - 0.011 - 0.006 * ((rx - (e[0] - emF[0])) / 0.016) ** 2)
    wr += np.exp(-(lz / 0.0011) ** 2) * np.clip(1 - np.abs(rx - (e[0] - emF[0])) / 0.017, 0, 1) * 0.7
    # the fold from the nose's wing to the corner of the mouth
    ax, az, bx, bz = sd * 0.019, -0.047, sd * 0.03, -0.083
    t = np.clip(((rx - ax) * (bx - ax) + (rz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
    dd = np.hypot(rx - (ax + t * (bx - ax)), rz - (az + t * (bz - az)))
    wr += np.exp(-(dd / 0.0022) ** 2) * (1 - 0.6 * t) * 1.4
wr *= front
hgt2 = height - 2.2 * wr
gy, gx = np.gradient(hgt2)
nrm = np.stack([-gx * NS, -gy * NS, np.ones_like(gx)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
rgba = np.ones((TEX, TEX, 4), np.float32); rgba[:, :, :3] = nrm * 0.5 + 0.5
skin_nimg.pixels.foreach_set(rgba.ravel()); skin_nimg.save()
# the creases are a shade darker too
alb3 = np.clip(alb2 * (1 - 0.1 * np.clip(wr, 0, 1))[:, :, None], 0, 1)
rgba = np.ones((TEX, TEX, 4), np.float32); rgba[:, :, :3] = alb3
skin_img.pixels.foreach_set(rgba.ravel()); skin_img.save()
# roughness: oily forehead and nose, glossier lips, drier cheeks and jaw, rougher in the pores (green channel, as glTF wants)
noseZ = np.exp(-((rx / 0.014) ** 2 + ((rz + 0.035) / 0.022) ** 2))
foreZ = np.clip((rz - 0.03) / 0.02, 0, 1) * np.clip((0.1 - rz) / 0.02, 0, 1) * np.clip(1 - np.abs(rx) / 0.06, 0, 1)
rough = 0.66 - 0.1 * front * (noseZ + 0.7 * foreZ) - 0.18 * load_mask('mpfb_lips.jpg') + 0.06 * stub \
        + 0.05 * np.clip(-pores, 0, 1.5) + 0.025 * periodic_noise(TEX, 8, 43)
rough = np.clip(rough, 0.3, 0.9)
skin_rimg.scale(TEX, TEX)
rgba = np.ones((TEX, TEX, 4), np.float32); rgba[:, :, 1] = rough; rgba[:, :, 2] = 0
skin_rimg.pixels.foreach_set(rgba.ravel()); skin_rimg.filepath_raw = os.path.join(OUTDIR, 'skin_r.png'); skin_rimg.file_format = 'PNG'; skin_rimg.save()
print('wrinkles', float(wr.max()), 'roughness', float(rough.min()), float(rough.max()))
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
                          export_image_format='AUTO', export_materials='EXPORT',
                          export_vertex_color='NAME', export_vertex_color_name='hair_density')
# the exporter writes a plain white COLOR_0 next to the density (COLOR_1); the game reads COLOR_0, so the density takes its place
import json, struct
def density_as_color0(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); rest = b[20 + n:]
    moved = 0
    for me in j['meshes']:
        for pr in me['primitives']:
            a = pr['attributes']
            if 'COLOR_1' in a: a['COLOR_0'] = a.pop('COLOR_1'); moved += 1
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    body = struct.pack('<I', len(js)) + b'JSON' + js + rest
    open(path, 'wb').write(b[:8] + struct.pack('<I', 12 + len(body)) + body)
    print('density moved to COLOR_0 on', moved, 'primitives')
density_as_color0(OUT)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUTDIR, 'base-male.blend'))
print('wrote', OUT, os.path.getsize(OUT))
