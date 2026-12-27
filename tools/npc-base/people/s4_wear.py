# Stage 4: what is wound, strung, sewn or strapped on: head wrap, sash, woven trims, beads, brass, pouches, slippers.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *;from gnm import G,Q;from who import *;import pickle
import bpy
from mathutils.bvhtree import BVHTree;from mathutils import Vector,Matrix
from scipy.spatial import cKDTree;from scipy.interpolate import CubicSpline
s=np.load('w/s2.npz');P=pickle.load(open('w/s2.pkl','rb'));Cp,W,gp,GW=s['Cp'],s['W'],s['gp'],s['GW'];bones=[str(b) for b in s['bones']];bi={b:i for i,b in enumerate(bones)};NB=len(bones)
gar={k:dict(np.load('w/s3_%s.npz'%k)) for k in WHO['wear']}
OUT={};rng=np.random.default_rng(5)
bvh=lambda V,F:BVHTree.FromPolygons([tuple(x) for x in V],[tuple(map(int,f)) for f in F])
W1=lambda n,b:np.eye(NB)[[bi[b]]*n]
def put(name,V,F,UV,w,mat):
    """F quads or tris (m,4); UV per corner m,4,2"""
    OUT[name]=dict(V=np.asarray(V,float),F=np.asarray(F,int),UV=np.asarray(UV,float),w=w,mat=mat);print(name,len(V),'verts',len(F),'quads')
def grid(P,cu=False,cv=False,uv=None):
    """quads over an nv,nu,3 grid; cu/cv close it"""
    nv,nu=P.shape[:2];j,i=np.meshgrid(np.arange(nv-(not cv)),np.arange(nu-(not cu)),indexing='ij');j,i=j.ravel(),i.ravel();a=lambda j,i:(j%nv)*nu+i%nu
    F=np.stack([a(j,i),a(j,i+1),a(j+1,i+1),a(j+1,i)],1);U=np.stack([np.stack([(i+dx)/(nu-(not cu)),(j+dy)/(nv-(not cv))],1) for dx,dy in((0,0),(1,0),(1,1),(0,1))],1)
    return P.reshape(-1,3),F,U
def merge(L):
    V,F,U=[],[],[];n=0
    for v,f,u in L:V.append(v);F.append(f+n);U.append(u);n+=len(v)
    return np.concatenate(V),np.concatenate(F),np.concatenate(U)
def nz(v):return v/np.linalg.norm(v,axis=-1,keepdims=True)
eyeC=(s['gj'][2]+s['gj'][3])/2  # rest = posed for the head
skF=Q[G('skin_exterior')[Q].all(1)];skB=bvh(gp,skF);skN=vnormals(gp,skF)
# ---------------- head wrap ----------------
hc=eyeC+np.array([0,.083,.035])
def edge_z(th):
    """height of the wrap's lower edge round the head (th 0 = front), above the eyes: over the forehead, above the ears, low on the nape"""
    f=np.cos(th);return eyeC[2]+np.where(f>0,.028+.034*np.abs(f)**.6,.028-.058*np.abs(f)**.9)
def shell(th,zc,up):
    """point of the head's surface in direction th at height zc"""
    d=Vector((np.sin(th),-np.cos(th),0));r=skB.ray_cast(Vector((hc[0],hc[1],zc))+d*.3,-d,.3)
    return np.array(r[0]) if r[0] is not None else None
# the dome: rows from the edge up to a crown that leans back; its radius is the skull's plus the cloth's fullness
NT,NR=56,9;th=np.linspace(0,2*np.pi,NT,endpoint=False);D=np.zeros((NR,NT,3));top=np.array([0,eyeC[1]+.112,eyeC[2]+(.172 if TEB else .158)])
for j in range(NR):
    t=j/(NR-1)
    for i,a in enumerate(th):
        ez=edge_z(a);e=shell(a,ez,0);e=e+nz(np.array([np.sin(a),-np.cos(a),0]))*.0035
        # an arc from the edge out and over to the crown
        r0=np.hypot(e[0]-top[0],e[1]-top[1]);d=np.array([e[0]-top[0],e[1]-top[1]])/r0;ph=t*np.pi/2
        full=.020*np.sin(np.pi*min(1,t*1.35))**.8*(1-.25*np.cos(a))
        rr=r0*np.cos(ph)**.75+full;zz=ez+(top[2]-ez)*np.sin(ph)**.92
        D[j,i]=[top[0]+d[0]*rr,top[1]+d[1]*rr,zz]
dv,df,du=grid(D,cu=True);dB=bvh(dv,df[:, :]);
fold=np.random.default_rng(3)
def band(tilt,roll,zoff,wid,lift,seed,over,NT=72,NW=12):
    """one turn of cloth, laid over whatever was wound before it"""
    r=np.random.default_rng(seed);rot=np.array(Matrix.Rotation(tilt,3,'X')@Matrix.Rotation(roll,3,'Y'));c=np.array([0,eyeC[1]+.095,eyeC[2]+.075+zoff])
    p1,p2,p3=r.random(3)*6.28;k1=r.uniform(1.9,2.6);n0=rot@np.array([0,0,1]);O=np.zeros((NW,NT,3));Dd=np.zeros((NW,NT,3));T_=np.zeros((NW,NT))
    sws=np.sin(np.linspace(-1,1,NW)*np.pi/2)
    for i in range(NT):
        a=2*np.pi*i/NT;d=rot@np.array([np.cos(a),np.sin(a),0]);wd=wid*(1+.16*np.sin(2*a+p1)+.08*np.sin(3*a+p2))
        for j,sw in enumerate(sws):
            o=c+n0*sw*wd/2;h=over.ray_cast(Vector(o+d*.35),Vector(-d),.35);O[j,i]=o;Dd[j,i]=d;T_[j,i]=.35-h[3] if h[0] is not None else np.nan
    m=np.isnan(T_);T_[m]=np.interp(np.where(m.ravel())[0],np.where(~m.ravel())[0],T_.ravel()[~m.ravel()])
    Ts=T_.copy()
    for _ in range(5):Ts=np.maximum(Ts,.5*Ts+.25*(np.roll(Ts,1,1)+np.roll(Ts,-1,1)));
    for _ in range(6):Ts=.5*Ts+.25*(np.roll(Ts,1,1)+np.roll(Ts,-1,1));P2=np.pad(Ts,((1,1),(0,0)),'edge');Ts=.6*Ts+.2*(P2[2:]+P2[:-2])
    Ts=np.maximum(Ts,T_+.0005);R=np.zeros((NW,NT,3))
    for i in range(NT):
        a=2*np.pi*i/NT
        for j,sw in enumerate(sws):
            q=sw*k1*2.4+1.1*np.sin(a+p3)+.45*np.sin(2*a+p2);ridge=(1-abs(np.sin(q)))**1.4;e=abs(sw)
            hh=.0065*(1-e**5)**.5-.0036*ridge*(1-e**3)+.0008*np.sin(9*a+3*sw+p1)*(1-e**2);R[j,i]=O[j,i]+Dd[j,i]*(Ts[j,i]+hh if e<.995 else T_[j,i]-.0012)
    return grid(R,cu=True)
B_=[(-.36,0,-.030,.052,.000,1),(-.20,.30,.000,.050,.002,2),(-.24,-.34,.012,.050,.004,3),(-.02,.16,.038,.050,.005,4),(-.10,-.16,.044,.046,.007,5)]
if TEB:B_=[(-.30,.02,-.034,.054,.000,1),(-.16,.40,-.002,.054,.002,2),(-.16,-.40,.004,.054,.004,3),(-.26,.08,.022,.054,.005,4),(-.10,-.20,.036,.050,.006,5),(-.16,.16,.050,.046,.006,6),(-.20,-.06,.062,.040,.004,7)]
bl=[];vs,fs=[dv],[df];nn_=len(dv)
for b in B_:
    v_,f_,u_=band(*b[:5],b[5],bvh(np.concatenate(vs),np.concatenate(fs)));bl.append((v_,f_,u_));vs.append(v_);fs.append(f_+nn_);nn_+=len(v_)
v,f,u=merge([(dv,df,du*[6,1.5])]+[(a,b_,c*[7,.6]+[0,.7*k]) for k,(a,b_,c) in enumerate(bl)]);put('Wrap',v,f,u,W1(len(v),'head'),'wrap')
wB=bvh(v,f)
if not TEB:
    # a knot where the loose end leaves the wrap, at the back of her right side
    kn=[]
    h_=wB.ray_cast(Vector((-.20,.32,1.486)),Vector((.157,-.30,0)).normalized(),1.);kc=np.array(h_[0])+np.array(h_[1])*.004;print('knot at',kc)
    dg=gar['drape'];sh_=kc-np.array([-.045,.085,1.50]);X_=dg['X'];ln=np.clip((1.50-X_[:,2])/.11,0,1)[:,None];X_=X_+sh_*(1-ln*ln*(3-2*ln))
    w_=dg['w'].copy()
    for x_ in'lr':
        for b_ in('upperarm_','lowerarm_'):w_[:,bi['clavicle_'+x_]]+=w_[:,bi[b_+x_]]*.5;w_[:,bi['spine_03']]+=w_[:,bi[b_+x_]]*.5;w_[:,bi[b_+x_]]=0
    np.savez('w/s3_drape2.npz',X=X_,Fh=dg['Fh'],Fl=dg['Fl'],nl=dg['nl'],w=lap(w_,dg['Fh'],10),a=dg['a'])
    t=np.linspace(0,2*np.pi,20,endpoint=False);ph=np.linspace(0,2*np.pi,10,endpoint=False)
    KP=np.zeros((20,10,3))
    for a,ta in enumerate(t):
        c0=np.array([.012*np.cos(ta),.005*np.sin(2*ta),.009*np.sin(ta)]);d1=nz(np.array([-.018*np.sin(ta),.008*np.cos(2*ta),.013*np.cos(ta)]));e1=nz(np.cross(d1,[0,1,.2]));e2=np.cross(d1,e1)
        for b,pb in enumerate(ph):KP[a,b]=kc+c0+(e1*np.cos(pb)+e2*np.sin(pb))*(.0125+.0012*np.sin(3*pb+2*ta))
    v2,f2,u2=grid(KP,cu=True,cv=True);put('Knot',v2,f2,u2*[.6,1.2],W1(len(v2),'head'),'wrap')
# a row of small brass discs hung along the wrap's front edge
co=[]
def disc(c,n,r,th_=.0012,N=10):
    n=nz(n);a=nz(np.cross(n,[0,0,1]));b=np.cross(n,a);rows=[(0,th_*1.2),(.55*r,th_*1.2),(.72*r,th_*.6),(.88*r,th_*1.1),(r,th_*.3),(r*.96,-th_)]
    R=np.array([[c+(a*np.cos(q)+b*np.sin(q))*rr+n*hh for q in np.linspace(0,2*np.pi,N,endpoint=False)] for rr,hh in rows]);v,f,u=grid(R,cu=True);return v,f[:,::-1],u[:,::-1]
for a in [] if TEB else np.linspace(-1.02,1.02,15):
    ez=edge_z(np.array(a));p=shell(a,float(ez)-.0052,0);n=nz(np.array([np.sin(a),-np.cos(a),.12]));co.append(disc(p+n*.0042,n,.0054 if abs(a)>.02 else .0085))
# ---------------- jewelry: hoops, beads ----------------
earF=[]
def torus(c,ax,up,R,r,N=20,M=5,squash=1.):
    ax=nz(ax);up=nz(up-ax*(ax@up));sd=np.cross(ax,up);PP=np.array([[c+(up*np.cos(a)+sd*np.sin(a))*(R+r*np.cos(b))+ax*r*squash*np.sin(b) for b in np.linspace(0,2*np.pi,M,endpoint=False)] for a in np.linspace(0,2*np.pi,N,endpoint=False)]);return grid(PP,cu=True,cv=True)
ears=G('ears')
for sg in() if TEB else (1,-1):
    e=gp[ears&(np.sign(gp[:,0])==sg)];lob=e[np.argmin(e[:,2]+.15*np.abs(e[:,1]-e[:,1].mean()))];c=lob+np.array([sg*.0025,-.001,-.0135])
    co.append(torus(c,np.array([sg*.35,1,0]),np.array([0,0,1.]),.0150,.0014))
    co.append(torus(c-np.array([0,0,.0195]),np.array([sg*.35,1,0]),np.array([0,0,1.]),.0042,.0040,12,7))
rob=gar['robe'];RB=bvh(rob['X'],rob['Fh']);rk=cKDTree(rob['X'])
if co:v,f,u=merge(co);put('Brass',v,f,u,W1(len(v),'head'),'brass')
# beads on a string: hangs from the sides of the neck onto the chest
def ball(c,r,ax,N=7,M=4):
    ax=nz(ax);a=nz(np.cross(ax,[.3,.2,1]));b=np.cross(ax,a);R=np.array([[c+ax*r*np.cos(p)*.86+(a*np.cos(q)+b*np.sin(q))*r*max(np.sin(p),.18) for q in np.linspace(0,2*np.pi,N,endpoint=False)] for p in np.linspace(.12,np.pi-.12,M)]);v,f,u=grid(R,cu=True);return v,f[:,::-1],u[:,::-1]
tun=gar['tunic'];chest=bvh(np.concatenate([gp,tun['X']]),np.concatenate([skF,tun['Fh']+len(gp)]))
def strand(drop,half,r,n,seed,ymid):
    P_=[];nc=np.array([0,-.035])
    for t in np.linspace(-np.pi*.93,np.pi*.93,300):
        z_=1.352-drop*((1+np.cos(t))/2)**half;h=chest.ray_cast(Vector((nc[0]+np.sin(t)*.35,nc[1]-np.cos(t)*.35,z_)),Vector((-np.sin(t),np.cos(t),0)),.35);r_=np.linalg.norm(np.array(h[0])[:2]-nc) if h[0] is not None else .06
        P_.append([nc[0]+np.sin(t)*r_,nc[1]-np.cos(t)*r_,z_])
    P_=np.array(P_);P_=np.stack([np.convolve(np.pad(P_[:,k],8,'edge'),np.ones(17)/17,'valid') for k in range(3)],1);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P_,axis=0),axis=1))];o=[];cs=CubicSpline(L,P_)
    rr=np.random.default_rng(seed);x=r
    while x<L[-1]-r:
        q=r*(1.0+.18*rr.normal())*(1.45 if abs(x-L[-1]/2)<r*1.2 else 1);x+=q;c=cs(x);d=cs(x,1);o.append(ball(c+nz(np.array([c[0],c[1]-nc[1],0]))*q*.9,q,d));x+=q*1.02
    return o
if not TEB:b1=strand(.110,1.6,.0042,0,1,0);b2=strand(.158,1.9,.0036,0,2,0)
for nm,b in () if TEB else (('BeadsA',b1),('BeadsB',b2)):
    v,f,u=merge(b);d_,i_=cKDTree(gp[G('skin_exterior')]).query(v,k=6);w=GW[G('skin_exterior')][i_].mean(1);w=lap(w,f,1);put(nm,v,f,u,w,'beadA' if nm=='BeadsA' else 'beadB')
# ---------------- tunic: keep only what shows ----------------
Xt,Ft,Fl=tun['X'],tun['Fh'],tun['Fl'];nl=int(tun['nl']);tn=vnormals(Xt,Ft)
cov=np.zeros(len(Xt),bool)
for i,x in enumerate(Xt):
    a=RB.ray_cast(Vector(x),Vector(tn[i]),.09);b=RB.ray_cast(Vector(x),Vector(-tn[i]),.02);cov[i]=a[0] is not None or b[0] is not None
vis=~cov&((tun['a']>.80)|((np.abs(Xt[:,0])<.12)&(Xt[:,1]<-.03)&(Xt[:,2]>1.10)));kt=cKDTree(Xt[vis]);d,_=kt.query(Xt);keepv=d<.022
rn=vnormals(rob['X'],rob['Fh'])
for i in np.where(cov&keepv)[0]:                   # tucked under the robe's edge
    p,n,fi,dd=RB.find_nearest(Vector(Xt[i]))
    if (Vector(Xt[i])-p).dot(n)>-.003:Xt[i]=np.array(p)-np.array(n)*.003
np.savez('w/s3_tunic2.npz',X=Xt,keepv=keepv,Fh=Ft,Fl=Fl,nl=nl,w=tun['w'],a=tun['a'])
print('tunic low faces kept',keepv[Fl].any(1).sum(),'of',len(Fl))
# ---------------- woven trims: ribbons laid along the robe's edges ----------------
def ribbon(name,X,Fh,sel,wd,rows=5,tile=.045,lift=.0036):
    b,be=border(Fh,len(X));N=vnormals(X,Fh);B=bvh(X,Fh);L=[];ww=[]
    for l in loops(be):
        if len(l)<30 or not sel(X[l]):continue
        p=X[l][::2].copy()
        for _ in range(8):p=.5*p+.25*(np.roll(p,1,0)+np.roll(p,-1,0))
        n=N[l][::2];n=nz(lap_loop(n,6));t=nz(np.roll(p,-1,0)-np.roll(p,1,0));inw=np.cross(n,t)
        # which way is into the cloth
        c=0
        for k in range(0,len(p),7):
            q=B.find_nearest(Vector(p[k]+inw[k]*.01))[3];r=B.find_nearest(Vector(p[k]-inw[k]*.01))[3];c+=1 if q<r else -1
        if c<0:inw=-inw
        inw=nz(lap_loop(inw,6));R=[p-n*.0035+inw*.006,p-inw*.0012+n*0]
        for k in range(1,rows+1):
            q=p+inw*wd*k/rows;o=[]
            for x,m in zip(q,n):
                a,nn,_,dd=B.find_nearest(Vector(x));nn=np.array(nn);nn=nn if nn@m>0 else -nn;o.append(np.array(a)+nz(nn+m)*(lift if k<rows else .0004))
            o=np.array(o)
            for _ in range(7):o=.5*o+.25*(np.roll(o,1,0)+np.roll(o,-1,0))
            R.append(o)
        R=np.array(R);v,f,u=grid(R,cu=True);ln=np.linalg.norm(np.roll(p,-1,0)-p,axis=1).sum();u=u*[max(1,round(ln/tile)),1]
        # rows 0-1 are the turned-in edge
        rowv=np.array([0,.04]+[.04+.96*k/rows for k in range(1,rows+1)]);u[:,:,1]=np.interp(u[:,:,1]*(len(rowv)-1),np.arange(len(rowv)),rowv)
        fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);mid=np.repeat(n[None],len(R),0).reshape(-1,3)[f[:,0]]
        if (fn[len(p)*2:]*mid[len(p)*2:]).sum()<0:f=f[:,::-1];u=u[:,::-1]
        L.append((v,f,u))
    return merge(L)
def lap_loop(a,it):
    for _ in range(it):a=.5*a+.25*(np.roll(a,1,0)+np.roll(a,-1,0))
    return a
def wfrom(v,g,k=4):
    d,i=cKDTree(g['X']).query(v,k=k);x=1/(d+1e-4);return (g['w'][i]*x[:,:,None]).sum(1)/x.sum(1,keepdims=True)
v,f,u=ribbon('neck',rob['X'],rob['Fh'],lambda p:p[:,2].mean()>1.05 and abs(p[:,0].mean())<.05,.024);put('TrimNeck',v,f,u,wfrom(v,rob),'trim')
v,f,u=ribbon('cuffs',rob['X'],rob['Fh'],lambda p:abs(p[:,0].mean())>.12,.026);put('TrimCuffs',v,f,u,wfrom(v,rob),'trim')
sk=gar['skirt']
# ---------------- sash: wound cloth over robe, skirt and apron ----------------
allV=[];allF=[];n=0
OVER='stole' if TEB else 'apron'
for k in('robe','skirt')+(() if TEB else (OVER,)):
    g=gar[k];m=(g['a']<.01)[g['Fh']].all(1);allV.append(g['X']);allF.append(g['Fh'][m]+n);n+=len(g['X'])
hB=bvh(np.concatenate(allV),np.concatenate(allF))
def hull(phi,z_):
    d=Vector((np.sin(phi),-np.cos(phi),0));r=hB.ray_cast(Vector((0,-.055,z_))+d*.5,-d,.5);return np.linalg.norm(np.array(r[0])[:2]-[0,-.055]) if r[0] is not None else .13
NA=96;ph=np.linspace(0,2*np.pi,NA,endpoint=False);zs=np.linspace(.925,1.025,9);H=np.array([[hull(a,q) for a in ph] for q in zs])
Hm=H.max(0)+(.007 if TEB else 0)
for _ in range(3):Hm=np.maximum(Hm,.25*np.roll(Hm,1)+.5*Hm+.25*np.roll(Hm,-1))
for _ in range(6):Hm=.25*np.roll(Hm,1)+.5*Hm+.25*np.roll(Hm,-1)
Hm+=.002
if TEB:
    # the stole's tucked ends lie flat under the sash
    X_=gar['stole']['X'];d_=X_[:,:2]-[0,-.055];r_=np.linalg.norm(d_,axis=1);a_=np.arctan2(d_[:,0],-d_[:,1])%(2*np.pi);q_=np.clip((X_[:,2]-1.0)/.07,0,1);lim=np.interp(a_,np.r_[ph,2*np.pi],np.r_[Hm,Hm[0]])-.001+.05*q_*q_
    X_[:,:2]=[0,-.055]+d_*(np.minimum(r_,lim)/r_)[:,None];np.savez('w/s3_stole2.npz',**gar['stole'])
sb=[];r=np.random.default_rng(8)
for k,(zc,wd,li,tl) in enumerate(((.947,.050,.002,.10),(.995,.052,.003,-.08),(.972,.046,.009,.05))):
    p1,p2=r.random(2)*6.28;R=np.zeros((11,NA,3))
    for i,a in enumerate(ph):
        for j in range(11):
            sw=-1+2*j/10;zz=zc+sw*wd/2*(1+.15*np.sin(2*a+p1))+tl*.12*np.sin(a+p2);q=sw*6.0+1.1*np.sin(a+p1)+.6*np.sin(3*a+p2);rg=(1-abs(np.sin(q)))**1.3
            rr=Hm[i]+li+.009*(1-sw*sw)**.5-.0042*rg*(1-sw**4)-.004*(abs(sw)>.95);R[j,i]=[rr*np.sin(a),-.055-rr*np.cos(a),zz]
    v,f,u=grid(R,cu=True);sb.append((v,f,u*[9,.8]+[0,k*.3]))
PHI=1.53 if TEB else 1.05
# the knot the tails hang from
kc=np.array([np.sin(PHI)*(np.interp(PHI,ph,Hm)+.022),-.055-np.cos(PHI)*(np.interp(PHI,ph,Hm)+.022),.972]);out=nz(np.array([np.sin(PHI),-np.cos(PHI),0]));sd=np.cross([0,0,1],out);KP=np.zeros((20,10,3))
for a,ta in enumerate(t:=np.linspace(0,2*np.pi,20,endpoint=False)):
    c0=sd*.013*np.cos(ta)+out*.007*np.sin(2*ta)+np.array([0,0,1])*.010*np.sin(ta);d1=nz(-sd*.022*np.sin(ta)+out*.012*np.cos(2*ta)+np.array([0,0,1])*.017*np.cos(ta));e1=nz(np.cross(d1,out));e2=np.cross(d1,e1)
    for b,pb in enumerate(np.linspace(0,2*np.pi,10,endpoint=False)):KP[a,b]=kc+c0+(e1*np.cos(pb)+e2*np.sin(pb))*(.0145+.0016*np.sin(3*pb+2*ta))
v,f,u=grid(KP,cu=True,cv=True);sb.append((v,f,u*[.6,1.2]));v,f,u=merge(sb);put('Sash',v,f,u,W1(len(v),'pelvis')*.6+W1(len(v),'spine_01')*.4,'sash')
# ---------------- belt pouches ----------------
def pouch(phi,ztop,sz,seed):
    r=np.random.default_rng(seed);rad=np.interp(phi,ph,Hm)+.012;o=nz(np.array([np.sin(phi),-np.cos(phi),0]));sd=np.cross([0,0,1],o);prof=[(.0,.62),(.10,.60),(.17,.36),(.22,.34),(.30,.62),(.45,.92),(.62,1.0),(.80,.90),(.92,.62),(1.0,.12)]
    R=np.zeros((len(prof),18,3));H_=sz*2.3
    for j,(t_,q) in enumerate(prof):
        for i in range(18):
            a=2*np.pi*i/18;g=1+(.13*np.sin(7*a+seed) if t_<.35 else .035*np.sin(5*a+seed+3*t_));x,y=np.cos(a)*sz*q*g,np.sin(a)*sz*.72*q*g
            hr=np.interp(phi,ph,Hm);zz=ztop-t_*H_;R[j,i]=np.array([0,-.055,0])+o*(max(rad,hullz(phi,zz)+.006)+sz*.55+y)+sd*x+np.array([0,0,zz])
    return grid(R,cu=True)
sB=bvh(np.concatenate([sk['X'],gar[OVER]['X']]),np.concatenate([sk['Fh'],gar[OVER]['Fh']+len(sk['X'])]))
def hullz(phi,z_):
    d=Vector((np.sin(phi),-np.cos(phi),0));r=sB.ray_cast(Vector((0,-.055,z_))+d*.5,-d,.5);return np.linalg.norm(np.array(r[0])[:2]-[0,-.055]) if r[0] is not None else .13
pp=[pouch(-1.62,.945,.034,1)] if TEB else [pouch(-1.02,.948,.034,1),pouch(-1.52,.945,.029,2)];v,f,u=merge(pp);put('Pouches',v,f[:,::-1],u[:,::-1]*[2,1.4],W1(len(v),'pelvis'),'leather')
if TEB:
    # ---------------- his trade at his belt: a small brass oil lamp on a cord ----------------
    ph0=-.98;o=nz(np.array([np.sin(ph0),-np.cos(ph0),0]));sd=np.cross([0,0,1],o);zl=.838;rad=hullz(ph0,zl)+.034;c0=np.array([0,-.055,zl])+o*rad;L=[]
    def turned(prof,c=c0,N=20):
        G_=np.array([[c+(o*np.cos(a)+sd*np.sin(a))*r_+np.array([0,0,h_]) for a in np.linspace(0,2*np.pi,N,endpoint=False)] for r_,h_ in prof]);v,f,u=grid(G_,cu=True);return v,f[:,::-1],u[:,::-1]
    L.append(turned([(.001,-.0235),(.017,-.0235),(.0175,-.0215),(.010,-.0185),(.0085,-.016),(.016,-.0125),(.0255,-.006),(.0295,.0005),(.0285,.0060),(.0235,.0110),(.0170,.0145),(.0150,.0165),(.0155,.0180),(.0125,.0215),(.0075,.0245),(.0040,.0262),(.0033,.0280),(.0052,.0305),(.0050,.0335),(.0028,.0355),(.0005,.0360)]))
    def pipe(K,R,N=9,M=18,sq=1.):
        cs_=CubicSpline(np.linspace(0,1,len(K)),K);t_=np.linspace(0,1,M);C_=cs_(t_);T_=nz(cs_(t_,1));e1=nz(np.cross(T_,o));e2=np.cross(T_,e1);r_=np.interp(t_,np.linspace(0,1,len(R)),R)
        G_=np.array([[C_[k]+(e1[k]*np.cos(a)+e2[k]*np.sin(a)*sq)*r_[k] for a in np.linspace(0,2*np.pi,N,endpoint=False)] for k in range(M)]);return grid(G_,cu=True)
    at=lambda s_,h_,q=0:c0+sd*s_+np.array([0,0,h_])+o*q
    L.append(pipe([at(.020,-.003),at(.038,-.001),at(.052,.008),at(.064,.0155),at(.072,.0165)],[.0135,.0100,.0072,.0066,.0088]))      # the spout
    L.append(pipe([at(.0735,.0166),at(.0700,.0163),at(.062,.0145)],[.0087,.0058,.0040],M=5))                                            # and its mouth
    L.append(pipe([at(-.024,.007),at(-.040,.016),at(-.054,.012),at(-.056,-.003),at(-.044,-.011),at(-.026,-.006)],[.0035,.0030,.0030,.0030,.0028,.0034],N=7,M=22))
    top=np.array([0,-.055,.945])+o*(np.interp(ph0%(2*np.pi),ph,Hm)+.016)
    v,f,u=merge(L);put('Lamp',v,f,u,W1(len(v),'pelvis'),'brass')
    cd=[pipe([at(.040,.0045),at(.022,.045,-.004),top+sd*.002],[.0016,.0016,.0016],N=5,M=10),pipe([at(-.044,.0175),at(-.020,.050,-.004),top-sd*.002],[.0016,.0016,.0016],N=5,M=10)]
    v,f,u=merge(cd);put('Cord',v,f,u,W1(len(v),'pelvis'),'leather')
# ---------------- slippers: the feet, thickened and closed over the toes ----------------
F=np.array([f for f in P['F'] if Cp[list(f)][:,2].max()<.075]);F,uu=compact(F);v=Cp[uu].copy();b,_=border(F,len(v));v=lap(v,F,14,mask=~b);n=vnormals(v,F);v=v+n*np.where(b,.004,.007)[:,None];v[:,2]=np.maximum(v[:,2],.001);v[v[:,2]<.012,2]*=.3
U=np.stack([v[F][:,:,0]*4,v[F][:,:,1]*4],-1);put('Slippers',v,F,U,W[uu],'leather')
pickle.dump(OUT,open('w/s4.pkl','wb'));pickle.dump(dict(D=(dv,df)),open('w/s4b.pkl','wb'))
