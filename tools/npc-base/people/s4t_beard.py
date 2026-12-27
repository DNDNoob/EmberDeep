# Stage 4t (Teb only): a full beard, a mustache and bushy brows, made of a thousand small locks that grow from the skin and hang.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import sys,pickle,numpy as np,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *;from gnm import G,Q
from mathutils.bvhtree import BVHTree;from mathutils import Vector
from scipy.spatial import cKDTree
s=np.load('w/s2.npz');gp=s['gp'];eyeC=(s['gj'][2]+s['gj'][3])/2;rng=np.random.default_rng(12);nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
skF=Q[G('skin_exterior')[Q].all(1)];skN=vnormals(gp,skF);sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
from beardline import grows,length
bvh=lambda V,F:BVHTree.FromPolygons([tuple(x) for x in V],[tuple(map(int,f)) for f in F]);skB=bvh(gp,skF)
r=np.load('w/s3_robe.npz');t=np.load('w/s3_tunic2.npz');tf=t['Fh'];tf=tf[t['keepv'][tf].any(1)];st=np.load('w/s3_stole2.npz');clB=bvh(np.concatenate([t['X'],r['X'],st['X']]),np.concatenate([tf,r['Fh']+len(t['X']),st['Fh']+len(t['X'])+len(r['X'])]))
# ---- a smooth outer direction for the whole beard: the skin's normals, eased over a couple of centimeters. it lights the locks as one soft mass
sN=nz(lap(skN,skF,25))
kd=cKDTree(gp[np.unique(skF)]);ku=np.unique(skF)
def roots(F,dens,gap,seed):
    """scattered points on the faces F; dens(p) 0..1; no two closer than gap(p)"""
    r=np.random.default_rng(seed);T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]);a=np.linalg.norm(np.cross(gp[T[:,1]]-gp[T[:,0]],gp[T[:,2]]-gp[T[:,0]]),axis=1);n=60000;i=r.choice(len(T),n,p=a/a.sum());u,v=r.random((2,n));m=u+v>1;u[m],v[m]=1-u[m],1-v[m]
    P=gp[T[i,0]]*(1-u-v)[:,None]+gp[T[i,1]]*u[:,None]+gp[T[i,2]]*v[:,None];src=T[i,0];k=r.random(n)<dens(P-eyeC);P,src=P[k],src[k];ga=gap(P-eyeC);cell={};out=[]
    for j in range(len(P)):
        c=tuple(np.floor(P[j]/.006).astype(int));ok=True
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                for dz in(-1,0,1):
                    for q in cell.get((c[0]+dx,c[1]+dy,c[2]+dz),()):
                        if np.linalg.norm(P[q]-P[j])<ga[j]:ok=False;break
        if ok:cell.setdefault(c,[]).append(j);out.append(j)
    return P[out],src[out]
L_=[];N_=[];C_=[];S_=[]
def lock(p0,src,d,L,wd,segs,g,floor,roll,bow,pinch=0.,root=.42,dark=1.,wisp=False):
    """one lock: starts at p0 going d, bends down with g, keeps off skin and cloth, narrows to a point"""
    p=p0-np.array(skN[src])*.0012;P=[p];d=nz(d);st=L/segs;Ns=[]
    q,n,_,_=skB.find_nearest(Vector(p0));n0=np.array(n)
    for k in range(segs):
        dd=d+np.array([-(p[0])*pinch,0,-g]);d=nz(dd);p=p+d*st
        q,n,_,dist=skB.find_nearest(Vector(p));n=np.array(n);h=(p-np.array(q))@n;need=floor*min(1,(k+1)/2)
        if h<need:p=p+n*(need-h);d=nz(p-P[-1])
        q,n,_,dist=clB.find_nearest(Vector(p),.05)
        if q is not None:
            n=np.array(n);h=(p-np.array(q))@n
            if h<.005:p=p+n*(.005-h);d=nz(p-P[-1])
        P.append(p)
    P=np.array(P);T=nz(np.gradient(P,axis=0));out=n0;S=nz(np.cross(T,out));U=nz(np.cross(S,T));cr,sr=np.cos(roll),np.sin(roll);S,U=S*cr+U*sr,U*cr-S*sr
    t=np.linspace(0,1,segs+1);w=(wd*np.interp(t,[0,.15,.55,.85,1],[.7,1,.95,.6,.18]))[:,None]
    V=np.stack([P-S*w/2,P+U*w*bow,P+S*w/2],1);nv,nu=V.shape[:2];j,i=np.meshgrid(np.arange(nv-1),np.arange(2),indexing='ij');j,i=j.ravel(),i.ravel();a=lambda j,i:j*3+i
    F=np.stack([a(j,i),a(j,i+1),a(j+1,i+1),a(j+1,i)],1);col=3 if wisp else rng.integers(0,3);UV=np.stack([np.stack([(j+dy)/(nv-1),((i+dx)/2+col)/4],1) for dx,dy in((0,0),(1,0),(1,1),(0,1))],1)
    X=V.reshape(-1,3);kk=ku[kd.query(X)[1]];n_=nz(sN[kk]*.8+np.array([0,-.30,.42])+n0*.5+np.repeat(U,3,0)*.35+np.stack([np.tile([-1,0,1],nv)]*3,1)*np.repeat(S,3,0)*.28)
    if (np.cross(X[F[0,1]]-X[F[0,0]],X[F[0,2]]-X[F[0,0]])@n0)<0:F=F[:,::-1];UV=UV[:,::-1]
    c=np.repeat((root+(1-root)*np.clip(t/.55,0,1)**.8)*dark,3);L_.append((X,F,UV));N_.append(n_);C_.append(c[:,None]*(1-rng.random()**2*np.array([.02,.09,.20])));S_.append(np.full(len(X),src))
def pack(name,mat):
    global L_,N_,C_,S_
    V=[];F=[];U=[];n=0
    for v,f,u in L_:V.append(v);F.append(f+n);U.append(u);n+=len(v)
    o=dict(V=np.concatenate(V),F=np.concatenate(F),UV=np.concatenate(U),N=np.concatenate(N_),shade=np.concatenate(C_),src=np.concatenate(S_),mat=mat);o['w']=np.zeros((len(o['V']),len(s['bones'])));o['w'][:,[str(b) for b in s['bones']].index('head')]=1;print(name,len(L_),'locks',2*len(o['F']),'tris');L_,N_,C_,S_=[],[],[],[];return o
OUT={}
# ---- beard: under layer first, longer and flatter; then the shorter, looser locks over it
rr=gp-eyeC;g_=grows(rr);lipm=G('upper_lip')|G('lower_lip');F=skF[(g_[skF]>-.001).all(1)&~lipm[skF].any(1)]
for lay,(gp_,kL,fl,wd,lift) in enumerate(((.0066,1.0,.0025,.0105,.35),(.0060,.88,.0056,.0085,.58),(.0076,1.02,.0075,.0095,.74))):
    P,src=roots(F,lambda r:sm(-.001,.004,grows(r))*np.where((np.abs(r[:,0])<.031)&(r[:,2]>-.066)&(r[:,1]<-.015),0,1),lambda r:gp_*(1+0*r[:,0]),20+lay)
    for p,k in zip(P,src):
        x,y,z=p-eyeC;ax=abs(x);sg=np.sign(x);n=skN[k];edge=float(sm(.0,.014,grows((p-eyeC)[None]))[0]);L=length((p-eyeC)[None])[0]*kL*rng.uniform(.78,1.15)*(.45+.55*edge)
        chin=np.exp(-(ax/.024)**2)*sm(-.075,-.095,z);cheek=sm(.02,.05,y)
        d=n*(lift*(.55+.45*edge)*(1-.45*cheek))+np.array([sg*.10*(1-chin)+rng.normal(0,.13),-.22-.30*cheek+rng.normal(0,.10),-1.0])
        lock(p,k,d,L,wd*rng.uniform(.75,1.2)*(.6+.4*edge),6 if L>.03 else 4,.16,fl*(.5+.5*edge),rng.normal(0,.35),.16,pinch=5.*sm(-.085,-.12,z),root=.50 if lay else .40,dark=rng.uniform(.78,1.08)*(1 if lay else .86),wisp=lay==2)
OUT['Beard']=pack('Beard','beard')
# ---- mustache: parted in the middle, sweeping out and down past the corners of the mouth
F=skF[(np.abs(rr[skF][:,:,0]).max(1)<.032)&(rr[skF][:,:,2].min(1)>-.068)&(rr[skF][:,:,2].max(1)<-.0495)&(rr[skF][:,:,1].max(1)<-.012)]
for lay,(gp_,fl) in enumerate(((.0036,.0022),(.0044,.0044),(.0052,.0056))):
    P,src=roots(F,lambda r:np.where(grows(r)>0,1,0),lambda r:gp_*(1+0*r[:,0]),40+lay)
    for p,k in zip(P,src):
        x,y,z=p-eyeC;ax=abs(x);sg=np.sign(x) if ax>.0006 else rng.choice([-1,1]);n=skN[k]
        d=n*(.45+.2*lay)+np.array([sg*(.42+26*ax)+rng.normal(0,.10),-.10,-.95+rng.normal(0,.10)]);L=(.0175+.016*sm(.004,.024,ax))*rng.uniform(.8,1.12)*(.75+.25*sm(-.052,-.060,z)*1.)
        lock(p,k,d,L,.0070*rng.uniform(.7,1.15),5,.13,fl,rng.normal(0,.3),.18,root=.55,dark=rng.uniform(.84,1.08),wisp=lay==2)
OUT['Mustache']=pack('Mustache','beard')
# ---- brows: stiff white hairs, up at the inner end and out toward the temple, a few of them wild
for sg in(1,-1):
    for k in range(40):
        bt=rng.uniform(.0,1.);x=.0105+.0365*bt;bc=.0165+.0085*np.sin(bt**.85*np.pi*.62)-.0042*np.clip(bt-.72,0,1)/.28;zz=bc-.0010+rng.normal(0,.0019)*np.interp(bt,[0,.5,1],[1,1,.5])
        h=skB.ray_cast(Vector((sg*x,eyeC[1]-.2,eyeC[2]+zz)),Vector((0,1,0)),.4)
        if h[0] is None:continue
        p=np.array(h[0]);n=np.array(h[1]);kk=ku[kd.query(p)[1]];an=np.interp(bt,[0,.2,.5,1],[1.15,.70,.22,-.42])+rng.normal(0,.20);d=np.array([sg*np.cos(an),0,np.sin(an)])+n*rng.uniform(.12,.42)
        lock(p,kk,d,rng.uniform(.009,.0135)*np.interp(bt,[0,.15,.8,1],[.8,1,1,.7])*(1.45 if rng.random()<.10 else 1),rng.uniform(.0040,.0066),4,.10,.0008,rng.normal(0,.3),.16,root=.45,dark=rng.uniform(.42,.92),wisp=True)
OUT['Brows']=pack('Brows','beard')
# ---- under it all, a thin combed layer on the skin, ragged at its edge, so no bare skin shows between the locks
use=(g_[skF]>-.0035).any(1)&~lipm[skF].any(1);F,u=compact(skF[use]);V=gp[u]+skN[u]*(.0006+.0012*np.clip(g_[u]/.01,0,1))[:,None];r_=gp[u]-eyeC;UV=np.stack([-r_[:,2]/.07,(np.arctan2(r_[:,0],-(r_[:,1]-.06))*.075)/.035],1)
OUT['BeardCap']=dict(V=V,F=F,UV=UV[F],mat='bcap',src=u,N=sN[u],shade=.72*np.ones((len(u),3)),dens=np.clip(g_[u]/.007+.42,0,1),w=np.tile(OUT['Beard']['w'][:1],(len(u),1)));print('BeardCap',2*len(F),'tris')
o=pickle.load(open('w/s4h.pkl','rb'));o['HairCap']['mat']='bcap';o['HairCards']['mat']='beard'
for k in('HairCap','HairCards'):o[k]['N']=nz(sN[ku[kd.query(o[k]['V'])[1]]]+[0,-.2,.35])
o.update(OUT);del o['Lashes']      # his are too thin and pale to see
pickle.dump(o,open('w/s4h.pkl','wb'))
