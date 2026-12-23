# Stage 3b: apron, sash tails and the head wrap's loose end, draped over what stage 3 made.
# See docs/npc-base.md, "The woman". Runs from the work folder; build.sh runs the stages in order.
import sys;sys.argv=['x',sys.argv[1]];src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'s3_drape.py')).read();exec(src[:src.index("arm_t=lambda")])
sk=np.load('w/s3_skirt.npz');SV,SF=sk['X'],sk['Fh'];B=BVHTree.FromPolygons([tuple(x) for x in SV],[tuple(f) for f in SF.tolist()])
if part=='tails':
    q=np.load('w/s3_apron.npz');SF=np.concatenate([SF,q['Fh']+len(SV)]);SV=np.concatenate([SV,q['X']]);B=BVHTree.FromPolygons([tuple(x) for x in SV],[tuple(f) for f in SF.tolist()])
if part=='drape':
    q=np.load('w/s3_robe.npz');from gnm import G,Q;gp=s['gp'];SV,SF=np.concatenate([q['X'],gp]),np.concatenate([q['Fh'],Q[G('skin_exterior')[Q].all(1)]+len(q['X'])]);B=BVHTree.FromPolygons([tuple(x) for x in SV],[tuple(f) for f in SF.tolist()])
collider('skirt',SV,SF,.004)
ax=np.array([0,-.05])
def out_at(phi,zz,d,extra=None):
    o=Vector((ax[0]+np.sin(phi)*.6,ax[1]-np.cos(phi)*.6,zz));r=B.ray_cast(o,Vector((-np.sin(phi),np.cos(phi),0)),.6)
    p=np.array(r[0]) if r[0] is not None else np.array([ax[0]+np.sin(phi)*.13,ax[1]-np.cos(phi)*.1,zz]);return p+np.array([np.sin(phi),-np.cos(phi),0])*d
if part=='apron':
    NU,NV_=30,36;wd=.205;V=[]
    for j in range(NV_):
        t=j/(NV_-1);zz=.985-.60*t
        for i in range(NU):
            u=-1+2*i/(NU-1);half=wd*(.62+.38*min(1,t*3));x=u*half
            # rounded lower corners
            q=max(0,t-.86)/.14;x*=1-.10*q*q*abs(u)**3
            r0=.16+.10*t;phi=np.arctan2(x,r0)*1.0;p=out_at(phi,zz,.012+.012*t);p[0]=x*.92 if abs(x)<.2 else p[0]
            p[1]-=.006*np.sin(u*13+1.3*np.sin(4*u))*min(1,.35+t);V.append(p)
    V=np.array(V)
    # outside the skirt for sure: the row's own depth never behind the hull
    F=np.array([[j*NU+i,(j+1)*NU+i,(j+1)*NU+i+1,j*NU+i+1] for j in range(NV_-1) for i in range(NU-1)]);pin0=np.repeat(np.arange(NV_)<2,NU)
elif part=='tails':
    V=[];F=[];pin0=[]
    for k,(ph0,L,w0) in enumerate(((.98,.40,.075),(1.12,.31,.075))):
        NU,NV_=8,26;b=len(V)
        for j in range(NV_):
            t=j/(NV_-1);zz=.975-L*t
            for i in range(NU):
                u=-1+2*i/(NU-1);p=out_at(ph0+u*w0*(.45+.55*min(1,t*2.5))/.33,zz,.016+.010*k+.004*np.sin(u*7+k)*(1-.5*t));V.append(p);pin0.append(j<2)
        F+=[[b+j*NU+i,b+(j+1)*NU+i,b+(j+1)*NU+i+1,b+j*NU+i+1] for j in range(NV_-1) for i in range(NU-1)]
    V=np.array(V);F=np.array(F);pin0=np.array(pin0)
if part in('apron','tails'):
    O=V.copy();V=lap(V,F,14);c_=np.array([0,-.05]);d_=V[:,:2]-c_;l_=np.linalg.norm(d_,axis=1,keepdims=True);V[:,:2]+=d_/l_*(.012 if part=='apron' else .020);V[:,2]=O[:,2];V[pin0]=lap(O,F,4)[pin0]
if part=='drape':
    # the loose end of the head wrap: from the back of the wrap forward over her right shoulder and down her chest
    NU,NV_=12,44;L0=np.array([(-.045,.085,1.50),(-.085,.055,1.43),(-.115,.015,1.365),(-.12,-.05,1.335),(-.115,-.11,1.29),(-.105,-.15,1.22),(-.10,-.165,1.13),(-.10,-.17,1.04)]);
    from scipy.interpolate import CubicSpline
    cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L0,axis=0),axis=1))];cs=CubicSpline(cl,L0);V=[]
    for j in range(NV_):
        t=j/(NV_-1);c=cs(t*cl[-1]);d=cs(t*cl[-1],1);d/=np.linalg.norm(d)
        out=np.array([c[0]*1.2,c[1]+.03,.35 if t<.6 else 0]);out-=d*out.dot(d);out/=np.linalg.norm(out);side=np.cross(d,out)
        wd=.028+.045*min(1,t*2.2)
        for i in range(NU):
            u=-1+2*i/(NU-1);V.append(c+side*u*wd+out*(.012+.006*np.cos(u*8+2*t)))
    V=np.array(V);F=np.array([[j*NU+i,(j+1)*NU+i,(j+1)*NU+i+1,j*NU+i+1] for j in range(NV_-1) for i in range(NU-1)]);pin0=np.repeat(np.arange(NV_)<4,NU)
Vh,Fh=cc(V,F);pin=cc(np.repeat(pin0.astype(float)[:,None],3,1),F,smooth=False)[0][:,0]
X=sim(part,Vh,Fh,(pin>.9).astype(float),45,shrink=-.02,bend=.35,tens=12,mass=.25,selfc=False)
X,c=nudge_out(X,Fh,.0045,SV,SF);print('nudged',c)
if part=='drape':
    w=np.zeros((len(X),len(bones)));kB=__import__('scipy.spatial',fromlist=['cKDTree']).cKDTree(q['X']);d_,i_=kB.query(X);w=q['w'][i_];hd=np.clip((X[:,2]-1.36)/.08,0,1)[:,None];hd=np.maximum(hd,np.clip((X[:,1]-.03)/.03,0,1)[:,None]*(X[:,2:]>1.33));w=w*(1-hd);w[:,bi['head']]+=hd[:,0]
    np.savez('w/s3_drape.npz',X=X,Fh=Fh,Fl=F,nl=len(V),w=lap(w,Fh,6),a=np.zeros(len(X)));sys.exit()
w=np.zeros((len(X),len(bones)));below=np.clip((.93-X[:,2])/.35,0,1);sd=np.clip(np.abs(X[:,0])/.1,0,1);k=.16*sd*below;w[:,bi['pelvis']]=1-k;w[np.arange(len(w)),np.where(X[:,0]>0,bi['thigh_l'],bi['thigh_r'])]=k
np.savez('w/s3_%s.npz'%part,X=X,Fh=Fh,Fl=F,nl=len(V),w=w,a=np.zeros(len(X)));print('low',len(F))
