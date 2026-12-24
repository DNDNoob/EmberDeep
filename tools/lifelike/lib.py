# Mesh and texture helpers for the lifelike head's build (the same ones the market people's build uses): UV rasterizing, 3D noise, smoothing.
import numpy as np
def edges_of(F):
    e=np.concatenate([F[:,[k,(k+1)%F.shape[1]]] for k in range(F.shape[1])]);return e
def vnormals(V,F):
    n=np.zeros_like(V[:,:3]);d1=V[F[:,2],:3]-V[F[:,0],:3];d2=V[F[:,3%F.shape[1]],:3]-V[F[:,1],:3] if F.shape[1]==4 else V[F[:,2],:3]-V[F[:,1],:3];fn=np.cross(d1,d2)
    if F.shape[1]==3:fn=np.cross(V[F[:,1],:3]-V[F[:,0],:3],V[F[:,2],:3]-V[F[:,0],:3])
    for k in range(F.shape[1]):np.add.at(n,F[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def tris(F): return np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]) if F.shape[1]==4 else F
def border(F,n):
    e=np.sort(edges_of(F),1);u,c=np.unique(e,axis=0,return_counts=True);b=np.zeros(n,bool);b[u[c==1].ravel()]=True;return b,u[c==1]
def loops(be):
    """ordered closed loops of the border edges"""
    nb={}
    for a,b in be:nb.setdefault(int(a),[]).append(int(b));nb.setdefault(int(b),[]).append(int(a))
    seen=set();L=[]
    for s in nb:
        if s in seen:continue
        l=[s];seen.add(s);cur=s
        while 1:
            nx=[x for x in nb[cur] if x not in seen]
            if not nx:break
            cur=nx[0];seen.add(cur);l.append(cur)
        L.append(l)
    return L
def smooth_loop(V,l,it=10):
    p=V[l].copy()
    for _ in range(it):p=.5*p+.25*(np.roll(p,1,0)+np.roll(p,-1,0))
    V[l]=p
def lap(X,F,it,mask=None,k=.5):
    e=np.unique(np.sort(edges_of(F),1),axis=0);e=np.concatenate([e,e[:,::-1]]);deg=np.maximum(np.bincount(e[:,0],minlength=len(X)),1)[:,None];X=X.copy()
    for _ in range(it):
        a=np.zeros_like(X);np.add.at(a,e[:,0],X[e[:,1]]);Y=X*(1-k)+k*a/deg;X=Y if mask is None else np.where(mask[:,None],Y,X)
    return X
def compact(F,*A):
    u,inv=np.unique(F,return_inverse=True);return (inv.reshape(F.shape),u)+tuple(a[u] for a in A)
def raster(UV,T,attrs,N,margin=8):
    """fills N x N maps with vertex attributes over UV triangles. UV: t,3,2 in 0..1; attrs list of t,3,k. row 0 is v=0. returns maps, mask"""
    out=[np.zeros((N,N,a.shape[2]),np.float32) for a in attrs];msk=np.zeros((N,N),bool);P=UV*N-.5
    x0=np.clip(np.floor(P[:,:,0].min(1)).astype(int),0,N-1);x1=np.clip(np.ceil(P[:,:,0].max(1)).astype(int),0,N-1);y0=np.clip(np.floor(P[:,:,1].min(1)).astype(int),0,N-1);y1=np.clip(np.ceil(P[:,:,1].max(1)).astype(int),0,N-1)
    d=(P[:,1,0]-P[:,0,0])*(P[:,2,1]-P[:,0,1])-(P[:,2,0]-P[:,0,0])*(P[:,1,1]-P[:,0,1])
    # group by box size and do them in batches
    w=np.maximum(x1-x0,y1-y0)+1;ok=np.abs(d)>1e-9
    for s in np.unique(2**np.ceil(np.log2(w[ok])).astype(int)):
        ids=np.where(ok&(w<=s)&(w>s//2))[0]
        g=np.arange(s);gx,gy=np.meshgrid(g,g)
        for c in range(0,len(ids),max(1,2_000_000//(s*s))):
            i=ids[c:c+max(1,2_000_000//(s*s))];X=x0[i][:,None,None]+gx;Y=y0[i][:,None,None]+gy
            ax,ay=P[i,0,0][:,None,None],P[i,0,1][:,None,None];bx,by=P[i,1,0][:,None,None]-ax,P[i,1,1][:,None,None]-ay;cx,cy=P[i,2,0][:,None,None]-ax,P[i,2,1][:,None,None]-ay;D=d[i][:,None,None]
            b=((X-ax)*cy-(Y-ay)*cx)/D;cc_=((Y-ay)*bx-(X-ax)*by)/D;a=1-b-cc_;eps=-1e-3;m=(a>=eps)&(b>=eps)&(cc_>=eps)&(X<N)&(Y<N)
            t,yy,xx=np.where(m);bw=np.stack([a[m],b[m],cc_[m]],1);px,py=X[m],Y[m]
            for o,A in zip(out,attrs):o[py,px]=np.einsum('nk,nkj->nj',bw,A[i[t]])
            msk[py,px]=True
    full=msk.copy()
    for _ in range(margin):
        if full.all():break
        cnt=np.zeros((N,N),np.float32);S=[np.zeros_like(o) for o in out]
        for dy,dx in((0,1),(1,0),(0,-1),(-1,0)):
            r=np.roll(full,(dy,dx),(0,1));cnt+=r
            for s_,o in zip(S,out):s_+=np.roll(o,(dy,dx),(0,1))*r[:,:,None]
        new=(~full)&(cnt>0)
        for s_,o in zip(S,out):o[new]=s_[new]/cnt[new][:,None]
        full|=new
    return out,msk
def noise3(P,cell,seed,octaves=1):
    """smooth 3D value noise, about -1..1, features of size cell (same unit as P)"""
    from scipy.ndimage import map_coordinates
    out=0;amp=1;tot=0
    for o in range(octaves):
        g=np.random.default_rng(seed+o).normal(size=(48,48,48)).astype(np.float32);q=np.moveaxis(P,-1,0)/(cell/2**o)+17.3*o
        out=out+amp*map_coordinates(g,q.reshape(3,-1),order=3,mode='grid-wrap').reshape(P.shape[:-1]);tot+=amp;amp*=.5
    return out/tot*1.2
def worley3(P,cell,seed):
    """distance to the nearest of scattered points, in cells (0 at a point)"""
    q=P.reshape(-1,3)/cell;i=np.floor(q).astype(int);best=np.full(len(q),9.,np.float32);r=np.random.default_rng(seed).random((32,32,32,3)).astype(np.float32)
    for dx in(-1,0,1):
        for dy in(-1,0,1):
            for dz in(-1,0,1):
                j=i+[dx,dy,dz];p=j+r[j[:,0]%32,j[:,1]%32,j[:,2]%32];best=np.minimum(best,((q-p)**2).sum(1))
    return np.sqrt(best).reshape(P.shape[:-1])
