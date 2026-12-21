# Fits a GNM head (Google's statistical head model, Apache 2.0) onto MPFB's head: a displacement for every MPFB vertex that
# moves the face, skull and ears to the GNM head's shape while the neck blends back into the body and everything below
# stays put. Eyes, teeth and tongue move with the face. Needs Blender's mathutils (for the nearest-surface search).
import numpy as np
from mathutils.bvhtree import BVHTree


def gnm_mesh(npz_path, identity):
    z = np.load(npz_path)
    names = list(z['vertex_group_names'])
    grp = lambda n: z['vertex_groups'][names.index(n)] > 0.5
    v = z['template_vertex_positions'] + np.einsum('i,ivk->vk', np.asarray(identity, np.float32), z['vertex_identity_basis'])
    j = z['template_joint_positions'] + np.einsum('i,ijk->jk', np.asarray(identity, np.float32), z['joint_identity_basis'])
    conv = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)       # GNM is y-up, z-forward; MPFB is z-up, -y forward
    return dict(v=conv(v).astype(np.float64), j=conv(j).astype(np.float64), quads=z['quads'], grp=grp,
                eye_names=list(z['joint_names']))


def _centerline(p, mask, tol):
    return mask & (np.abs(p[:, 0]) < tol)


def _landmarks(p, skin, eyeL, eyeR, lipsU, lipsL_or_all, earsL, earsR, tol):
    """Points that both heads have, found the same way on each: eyes, nasion, nose tip, mouth center and corners, chin,
    ears, top and back of the skull."""
    em = (eyeL + eyeR) / 2
    cl = _centerline(p, skin, tol)
    fwd = -p[:, 1]
    lips = lipsU | lipsL_or_all
    mouth = p[lips].mean(0)
    # nose tip: the most forward centerline point between the eyes and the mouth
    m = cl & (p[:, 2] < em[2] - 0.005) & (p[:, 2] > mouth[2] + 0.005)
    nose = p[m][np.argmax(fwd[m])]
    # nasion: the deepest centerline point near eye height
    m = cl & (p[:, 2] > em[2] - 0.012) & (p[:, 2] < em[2] + 0.025) & (fwd > em[1] * -1 - 0.0)
    m = cl & (p[:, 2] > em[2] - 0.012) & (p[:, 2] < em[2] + 0.025) & (fwd > -em[1] - 0.005)
    nasion = p[m][np.argmin(fwd[m])]
    # chin: the most forward centerline point below the mouth, above the throat
    m = cl & (p[:, 2] < mouth[2] - 0.02) & (p[:, 2] > mouth[2] - 0.075)
    chin = p[m][np.argmax(fwd[m])]
    # chin bottom (menton): the lowest point within 1.5 cm behind the chin
    m = cl & (fwd > chin[1] * -1 - 0.03) & (p[:, 2] < chin[2])
    menton = p[m][np.argmin(p[m][:, 2])]
    lx = p[lips][:, 0]
    cornerL = p[lips][np.argmax(lx)]; cornerR = p[lips][np.argmin(lx)]
    top = p[cl][np.argmax(p[cl][:, 2])]
    m = cl & (np.abs(p[:, 2] - (em[2] + 0.04)) < 0.01)
    back = p[m][np.argmin(fwd[m])]
    earL = p[earsL].mean(0); earR = p[earsR].mean(0)
    return np.array([eyeL, eyeR, nasion, nose, mouth, cornerL, cornerR, chin, menton, earL, earR, top, back])

LM_NAMES = ['eyeL', 'eyeR', 'nasion', 'nose', 'mouth', 'cornerL', 'cornerR', 'chin', 'menton', 'earL', 'earR', 'top', 'back']


def _similarity(src, dst):
    """Umeyama: s, R, t with dst ~ s R src + t."""
    ms, md = src.mean(0), dst.mean(0)
    a, b = src - ms, dst - md
    U, S, Vt = np.linalg.svd(b.T @ a / len(src))
    D = np.eye(3); D[2, 2] = np.sign(np.linalg.det(U @ Vt))
    R = U @ D @ Vt
    s = np.trace(np.diag(S) @ D) / (a ** 2).sum(1).mean()
    return s, R, md - s * R @ ms


def _tps(ctrl, disp, pts):
    """Thin-plate (r) spline in 3D through the control displacements, with an affine part."""
    n = len(ctrl)
    K = np.linalg.norm(ctrl[:, None] - ctrl[None], axis=2)
    P = np.hstack([np.ones((n, 1)), ctrl])
    A = np.zeros((n + 4, n + 4)); A[:n, :n] = K + 1e-6 * np.eye(n); A[:n, n:] = P; A[n:, :n] = P.T
    rhs = np.zeros((n + 4, 3)); rhs[:n] = disp
    sol = np.linalg.solve(A, rhs)
    out = np.zeros((len(pts), 3))
    for i0 in range(0, len(pts), 4000):
        q = pts[i0:i0 + 4000]
        Kq = np.linalg.norm(q[:, None] - ctrl[None], axis=2)
        out[i0:i0 + 4000] = Kq @ sol[:n] + np.hstack([np.ones((len(q), 1)), q]) @ sol[n:]
    return out


def _vertex_normals(co, faces):
    n = np.zeros_like(co)
    for f in faces:
        f = list(f)
        a, b, c = co[f[0]], co[f[1]], co[f[2]]
        fn = np.cross(b - a, c - a)
        if len(f) == 4: fn = fn + np.cross(c - a, co[f[3]] - a)
        n[f] += fn
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def _smooth(field, faces, mask, iters):
    """Laplacian smoothing of a per-vertex field over the mesh edges, only among masked vertices."""
    nv = len(field)
    e = []
    for f in faces:
        f = list(f)
        for i in range(len(f)): e.append((f[i], f[(i + 1) % len(f)]))
    e = np.array(e); e = e[mask[e[:, 0]] & mask[e[:, 1]]]
    deg = np.bincount(e.ravel(), minlength=nv).astype(float)
    f = field.copy()
    for _ in range(iters):
        acc = np.zeros_like(f)
        np.add.at(acc, e[:, 0], f[e[:, 1]]); np.add.at(acc, e[:, 1], f[e[:, 0]])
        nb = acc / np.maximum(deg, 1)[:, None]
        f = np.where((mask & (deg > 0))[:, None], 0.5 * f + 0.5 * nb, f)
    return f


def fit(co, faces, memb, body_v, eyeV, mouthV, g, log=print):
    """Displacement (NV, 3) that gives MPFB's head the GNM head's shape."""
    co = np.asarray(co, np.float64)
    gv, gj, grp = g['v'], g['j'], g['grp']
    gskin = grp('skin_exterior')
    lsideG = gv[:, 0] > 0
    lmG = _landmarks(gv, gskin, gj[2], gj[3], grp('upper_lip'), grp('lower_lip'), grp('ears') & lsideG,
                     grp('ears') & ~lsideG, 0.0012)
    cen = lambda n: co[memb[n]].mean(0)
    neckZ = cen('joint-neck')[2]
    head = body_v & (co[:, 2] > neckZ - 0.06)
    lsideM = co[:, 0] > 0
    lmM = _landmarks(co, head, cen('joint-l-eye'), cen('joint-r-eye'), memb['lips'], memb['lips'], memb['ears'] & lsideM,
                     memb['ears'] & ~lsideM, 0.0012)
    # put the GNM head over MPFB's: rotation, scale and shift from the face's landmarks (not the skull's: GNM's skull is
    # its own, and we want its face at MPFB's face size)
    use = [0, 1, 2, 3, 4, 5, 6, 7]
    s, R, t = _similarity(lmG[use], lmM[use])
    gv = (s * (R @ gv.T)).T + t; lmG = (s * (R @ lmG.T)).T + t; gj = (s * (R @ gj.T)).T + t
    log('gnm fit: scale', round(float(s), 4), 'landmark gaps (mm):',
        {n: round(float(np.linalg.norm(a - b) * 1000), 1) for n, a, b in zip(LM_NAMES, lmG, lmM)})
    # neck blend: nothing moves at the collar, everything moves from the jaw up
    lo, hi = neckZ - 0.035, lmM[8][2] + 0.005
    w = np.clip((co[:, 2] - lo) / (hi - lo), 0, 1); w = w * w * (3 - 2 * w)
    # 1) a smooth warp that carries MPFB's landmarks onto GNM's, pinned at the collar
    ring = np.where(body_v & (np.abs(co[:, 2] - lo) < 0.006))[0][::6]
    ctrl = np.vstack([lmM, co[ring]])
    dctl = np.vstack([lmG - lmM, np.zeros((len(ring), 3))])
    region = (co[:, 2] > lo - 0.01) & (np.linalg.norm(co[:, :2] - cen('joint-head')[:2], axis=1) < 0.25)
    region &= ~np.zeros(len(co), bool)
    d1 = np.zeros_like(co)
    d1[region] = _tps(ctrl, dctl, co[region])
    p1 = co + d1 * w[:, None]
    # 2) then pull the skin onto the GNM surface: nearest point, only where it is close and the surfaces face alike
    gq = g['quads']; gf = [tuple(q) for q in gq if gskin[q].all()]
    gn = _vertex_normals(gv, gf)
    bvh = BVHTree.FromPolygons([tuple(x) for x in gv], gf, all_triangles=False)
    nM = _vertex_normals(p1, [f for f in faces if body_v[list(f)].all()])
    d2 = np.zeros_like(co); ok = np.zeros(len(co), bool)
    # the lips' seam and the eyelid rims stay with the warp: the two meshes' openings don't line up closely enough to project
    eyesC = [cen('joint-l-eye'), cen('joint-r-eye')]
    deye = np.min([np.linalg.norm(co - c, axis=1) for c in eyesC], axis=0)
    near_eye = deye < 0.016
    lipsW = memb['lips']
    # and the nostrils: pulling the wings in turns the dark inside of the nostril outward
    dnose = np.where(co[:, 2] < lmM[3][2] + 0.004, np.linalg.norm(co - lmM[3], axis=1), 1.0)
    nostril = dnose < 0.024
    cand = np.where(head & (w > 0) & ~near_eye & ~lipsW & ~nostril)[0]
    for vi in cand:
        loc, nrm, fi, dist = bvh.find_nearest(tuple(p1[vi]), 0.02)
        if loc is None: continue
        if np.dot(np.array(nrm), nM[vi]) < 0.8: continue
        dn = np.dot(np.array(loc) - p1[vi], nM[vi])
        if abs(dn) > 0.008: continue
        d2[vi] = dn * nM[vi] * min(1.0, (deye[vi] - 0.016) / 0.012, (dnose[vi] - 0.024) / 0.016); ok[vi] = True   # along the normal only: no sliding; eased in away from the eyes
    # the mouth's inside and the eye sockets stay with the warp; smooth the pull so neighbors move together
    log('gnm fit: projected', int(ok.sum()), 'of', len(cand), 'head vertices, mean pull (mm)', round(float(np.linalg.norm(d2[ok], axis=1).mean() * 1000), 2))
    wt = ok.astype(float)
    sm_mask = head.copy()
    d2s = _smooth(d2, faces, sm_mask, 8); wts = _smooth(wt[:, None], faces, sm_mask, 8)[:, 0]
    d2 = np.where(ok[:, None], d2, d2s / np.maximum(wts, 1e-3)[:, None] * np.clip(wts, 0, 1)[:, None])
    d2 = _smooth(d2, faces, sm_mask, 3)
    disp = (d1 + d2) * w[:, None]
    disp[~(head | eyeV | mouthV)] = 0
    # eyes and the mouth's inside move as wholes: eyeballs to GNM's eye centers, teeth and tongue with the warp
    for side, gi_ in (('l', 2), ('r', 3)):
        ev = memb['helper-%s-eye' % side]
        c = co[ev].mean(0)
        disp[ev] = gj[gi_] - c
    disp[mouthV] = d1[mouthV]
    return disp, dict(gv=gv, gfaces=gf, lmG=lmG, lmM=lmM)
