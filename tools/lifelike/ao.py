# Soft shade in the folds of the face: how much of the sky each point sees, by casting rays at the head itself.
import numpy as np;from mathutils.bvhtree import BVHTree;from mathutils import Vector
def occlusion(V,F,idx,N,dist=.12,off=.0012,rays=48):
    B=BVHTree.FromPolygons(V.tolist(),F.tolist());r=np.random.default_rng(1);D=r.normal(size=(rays,3));D/=np.linalg.norm(D,axis=1,keepdims=True);out=np.ones(len(V))
    for i in idx:
        o=Vector(V[i]+N[i]*off);c=w=0
        for d in D:
            k=d@N[i];e=d if k>0 else -d;k=abs(k)
            if k<.08:continue
            h=B.ray_cast(o,Vector(e),dist);w+=k;c+=k if h[0] is None else k*h[3]/dist*.6
        out[i]=c/w
    return out
