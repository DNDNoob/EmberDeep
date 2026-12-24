# A crew jacket's shoulders and collar over a plain shirt, cut to Google's GNM body (Apache 2.0), whose head is the same head.
# GNM_BODY_NPZ: the body's model file. Colors: the first number is soft shade, the second says shirt (0), jacket (.5) or trim (1).
import numpy as np,os
from gnm import JT;from lib import *
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def JACKET():
    B=np.load(os.environ['GNM_BODY_NPZ']);n=[str(x) for x in B['vertex_group_names']];j=[str(x) for x in B['joint_names']];V=B['template_vertex_positions']-(B['template_joint_positions'][j.index('left_eye')]-JT[2])
    V=(V+V[B['mirror_indices']]*[-1,1,1])/2;s=B['vertex_groups'][n.index('skin_exterior')]>.5;q=B['quads'];q=q[s[q].all(1)];c=V[q].mean(1);q=q[(c[:,1]>-.12)&(c[:,1]<.21)&(np.abs(c[:,0])<.34)];q,u=compact(q);V=V[u].astype(float)
    # cloth bridges the hollows of the body: smooth it, then keep it outside the skin
    N=vnormals(V,q);deg=lambda p:np.degrees(np.arctan2(np.abs(p[:,0]),p[:,2]-.004))
    def shell(off,it):
        X=lap(V+N*off,q,it);d=((X-V)*N).sum(1);X=X+N*np.maximum(off*.55-d,0)[:,None];return lap(X,q,2)
    neck=lambda p,front,side,back:np.interp(deg(p),[0,18,60,110,180],[front,front+.006,side,back-.002,back])
    P=[];F=[];C=[];U=[];NN=[];k=0
    def put(X,f,ao,part,nrm=None):
        nonlocal k;f,uu=compact(f);X=X[uu];ao=np.broadcast_to(ao,len(uu)) if np.ndim(ao)==0 else ao[uu];nn=vnormals(X,f) if nrm is None else nrm[uu]
        P.append(X);NN.append(nn);C.append(np.stack([ao,np.full(len(X),part)],1));U.append(np.stack([X[:,0]+X[:,2]*.6,X[:,1]-X[:,2]*.6],1)*8+8);F.append(tris(f)+k);k+=len(X)
    # ---- shirt: only the part that shows in the jacket's opening
    S=shell(.0042,6);top=neck(S,.118,.142,.156);cf=S[q].mean(1);S[:,1]=np.where(np.abs(S[:,1]-top)<.006,np.minimum(S[:,1],top),S[:,1]);use=(S[q][:,:,1]<=top[q]+.0005).all(1)&(np.abs(cf[:,0])<.13)
    put(S,q[use],.45+.55*sm(.02,-.03,S[:,1]-top+.03),0.)
    def band(path,prof,part,ao,close=False):
        """a strip swept along a path: prof is rows of (outward, up)"""
        T_=nz(np.gradient(path,axis=0));up=np.array([0,1.,0]);O=nz(np.cross(T_,up)) ;O*=np.sign((O*(path-[0,0,.004])).sum(1).mean());R=[path+O*o+up*h for o,h in prof];m=len(path);X=np.concatenate(R);i,jj=np.meshgrid(np.arange(m-1),np.arange(len(prof)-1));a=(jj*m+i).ravel();f=np.stack([a,a+1,a+m+1,a+m],1)
        nn=vnormals(X,f);mid=X-np.repeat(path.mean(0)[None],len(X),0)
        return X,f,nn,ao
    th=np.radians(np.linspace(-180,180,97));rib=[]
    # the shirt's rolled neckband
    import mathutils;from mathutils.bvhtree import BVHTree;from mathutils import Vector
    def ring(X,front,side,back,ts):
        T3=BVHTree.FromPolygons(X.tolist(),q.tolist());out=[]
        for t in ts:
            d=np.array([np.sin(t),0,np.cos(t)]);y=np.interp(abs(np.degrees(t)),[0,18,60,110,180],[front,front+.006,side,back-.002,back]);h=T3.ray_cast(Vector((0,y,.004)),Vector(d),.4);out.append(np.array(h[0]))
        return np.array(out)
    r=ring(S,.118,.142,.156,th);X,f,nn,_=band(r,[(-.0035,-.001),(-.002,.0035),(.0008,.0045),(.0030,.0025),(.0036,-.002),(.0024,-.0055)],0.,1);
    if (nn*(X-[0,.13,.004])).sum()<0:f=f[:,::-1];nn=-nn
    put(X,f,.80,0.,nn)
    # ---- jacket
    J=shell(.0135,16);Nj=vnormals(J,q);x,y,z_=J.T
    fold=noise3(J*[1,.55,1],.050,3)*.0028+noise3(J*[.5,1.4,1],.026,5)*.0013;fold*=sm(.02,.07,np.abs(x));J=J+Nj*fold[:,None]
    open_=.012+.62*np.clip(y-.030,0,1)                                                       # the front falls open above the zip
    topj=neck(J,.2,.150,.166);cf=J[q].mean(1)
    # slide the cloth's own points onto the opening and the neckline so the edges run clean
    front=(z_>.03)&(y>-.2);e=front&(np.abs(np.abs(x)-open_)<.0065);J[e,0]=np.sign(x[e])*open_[e];e=np.abs(y-topj)<.006;J[e,1]=topj[e]
    ok=((np.abs(J[:,0])>=open_-1e-4)|(J[:,2]<.03))&(J[:,1]<=topj+1e-4);use=ok[q].all(1)&(cf[:,1]>-.115)
    ao=.62+.38*sm(.0,.016,np.where(J[:,2]>.03,np.abs(J[:,0])-open_,1.))*sm(.0,.02,topj-J[:,1]);ao*=1-.35*np.clip(-fold/.003,0,1);put(J,q[use],ao,.5)
    # the zip's edges, folded back a little
    for sg in(1,-1):
        T3=BVHTree.FromPolygons(J.tolist(),q.tolist());pts=[]
        for yy in np.linspace(-.108,.142,40):
            xx=.012+.62*max(yy-.030,0);h=T3.ray_cast(Vector((sg*xx,yy,.4)),Vector((0,0,-1)),.6)
            if h[0] is not None and h[0][2]>.012:pts.append(np.array(h[0])+[0,0,.001])
        pts=np.array(pts);T_=nz(np.gradient(pts,axis=0));rows=[pts+np.array([sg*a,0,b]) for a,b in((-.0045,-.006),(-.0045,.0005),(-.002,.0032),(.0035,.0030),(.0070,.0004))];X=np.concatenate(rows);m=len(pts);i,jj=np.meshgrid(np.arange(m-1),np.arange(4));a=(jj*m+i).ravel();f=np.stack([a,a+1,a+m+1,a+m],1);nn=vnormals(X,f)
        if nn[2*m:3*m,2].mean()<0:f=f[:,::-1];nn=-nn
        put(X,f,.92,1.,nn)
    # a standing collar, open at the throat
    ts=np.radians(np.linspace(50,310,90));tt=np.where(ts>np.pi,ts-2*np.pi,ts);r=ring(J,.2,.150,.166,tt);end=sm(0,.10,np.linspace(0,1,90))*sm(0,.10,np.linspace(1,0,90));
    for kk in range(3):r[1:-1]=(r[:-2]+2*r[1:-1]+r[2:])/4
    T_=nz(np.gradient(r,axis=0));O=nz(np.cross(T_,[0,1.,0]));O*=np.sign((O*(r-[0,0,.004])).sum(1).mean());H=(.013+.015*end)
    rows=[r+O*(o+s_*h*H[:,None]/.03*0)+np.array([0,1.,0])*(h*H)[:,None]+O*(lean*H)[:,None] for o,s_,h,lean in((.0012,0,-.25,0),(.0030,0,.0,.02),(.0032,0,.35,.0),(.0034,0,.75,-.02),(.0030,0,.97,-.03),(.0008,0,1.04,-.03),(-.0018,0,.98,-.03),(-.0022,0,.6,-.01),(-.0022,0,.1,.0),(-.002,0,-.3,-.02))]
    X=np.concatenate(rows);m=90;i,jj=np.meshgrid(np.arange(m-1),np.arange(9));a=(jj*m+i).ravel();f=np.stack([a,a+1,a+m+1,a+m],1);nn=vnormals(X,f)
    if (nn[m:3*m]*np.concatenate([O,O])).sum()<0:f=f[:,::-1];nn=-nn
    put(X,f,np.repeat([.7,.8,.95,1,1,1,.8,.55,.4,.3],m),1.,nn)
    return dict(kind='clothes',V=np.concatenate(P),F=np.concatenate(F),UV=np.concatenate(U),N=np.concatenate(NN),C=np.concatenate(C))
if __name__=='__main__':
    o=JACKET();print(o['V'].shape,o['F'].shape)
