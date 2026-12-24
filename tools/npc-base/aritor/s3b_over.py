# Stage 3b for a townsperson: the garment worn over the rest. jerkin (carter), coat (merchant), apron (weaver), shawl (matron).
# The jerkin and the coat's top are the shirt's own surface, thickened and cut; the coat's skirt, the apron and the shawl are draped over what is under them.
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import stage,reuse,numpy as np
part=P_['over'];sys.argv=['x',part];g=globals()
reuse.run('s3_drape.py',g,[("RIGGED=part in('robe','tunic')","RIGGED=False")],upto='arm_t=lambda')
J=json.load(open('w/joints.json'));NZ_=J['rest']['neck_01'][2];WZ=P_['waist'];from gnm import G,Q;gp=s['gp'];skF=Q[G('skin_exterior')[Q].all(1)]
gar={k:dict(np.load('w/s3_%s.npz'%k)) for k in P_['garments']}
tree=lambda V,F:BVHTree.FromPolygons([tuple(x) for x in V],[tuple(map(int,f)) for f in F])
def under(names):
    V,F,n=[],[],0
    for k in names:V.append(gar[k]['X']);F.append(gar[k]['Fh']+n);n+=len(gar[k]['X'])
    return np.concatenate(V),np.concatenate(F)
def out_at(B,phi,z,d,cy=-.05,most=9.):
    o=Vector((np.sin(phi)*.7,cy-np.cos(phi)*.7,z));r=B.ray_cast(o,Vector((-np.sin(phi),np.cos(phi),0)),.7);R=.7-r[3] if r[0] is not None else .13;return min(R,most)+d
def smooth_ring(R,it):
    for _ in range(it):R=np.maximum(R,.5*R+.25*(np.roll(R,1)+np.roll(R,-1)))
    for _ in range(it*2):R=.5*R+.25*(np.roll(R,1)+np.roll(R,-1))
    return R
if part in('jerkin','coat'):
    t=gar['tunic'];thick=.0075 if part=='jerkin' else .0105;nl=int(t['nl']);V0=t['X'][:nl];F=t['Fl'];a=t['a'][:nl];n=vnormals(t['X'],t['Fh']);n=lap(n,t['Fh'],6);n/=np.linalg.norm(n,axis=1,keepdims=True);n=n[:nl]
    X=lap(V0,F,10 if part=='jerkin' else 14,mask=a<.10);TX,TF=t['X'],t['Fh'];TB=tree(TX,TF);x,y,z=X.T
    # the front stands open: a narrow gap at the waist, wider up to the shoulders; armholes at the shoulder; clear of the neck
    gap=(.012+.105*np.clip((z-WZ-.02)/(NZ_-.045-WZ),0,1)**1.35) if part=='jerkin' else (.022+.075*np.clip((z-WZ-.02)/(NZ_-.045-WZ),0,1)**1.1)
    cut=np.where(y<-.045,np.abs(x)-gap,1.);cut=np.minimum(cut,.085-a if part=='jerkin' else .13-a);cut=np.where(z>NZ_-.09,np.minimum(cut,np.hypot(x/1.05,y+.024)-(.088 if part=='jerkin' else .092)),cut)
    kf=(cut[F]>0).sum(1)>=3;F,u=compact(F[kf]);V=X[u]+n[u]*.004;w=t['w'][:nl][u];nl=len(V)
    b,be=border(F,nl)
    for l in loops(be):
        if len(l)>10:smooth_loop(V,l,60)
    Vh,Fh=cc(V,F);w=cc(np.concatenate([w,w*0],1)[:,:len(bones)],F,smooth=False)[0]
    # out from the shirt by its own thickness, eased and pushed by turns so that neither the shirt's small folds nor the hollow of the back show
    bh,bhe=border(Fh,len(Vh));LP=[l for l in loops(bhe) if len(l)>20]
    def clear(X,d):
        for i,p in enumerate(X):
            q,nn,_,_d=TB.find_nearest(Vector(p))
            if q is not None:
                h=(Vector(p)-q).dot(nn)
                if h<d:X[i]=p+np.array(nn)*(d-h)
        return X
    for r_ in range(5):
        Vh=clear(lap(Vh,Fh,5),thick*(1 if r_<4 else .8))
        for l in LP:smooth_loop(Vh,l,8)
    Vh=lap(Vh,Fh,4)
    for l in LP:smooth_loop(Vh,l,10)
    if part=='jerkin':Vh=Vh+vnormals(Vh,Fh)*(.0016*noise3(Vh,.07,3,2))[:,None]      # hardened leather: broad soft dents, no fine folds
    if part=='jerkin':Vh=clear(Vh,.0035)
    else:                                 # the coat is never taken off: the shirt under it goes, but for a hand's breadth inside the edges
        KB=tree(Vh,Fh);tn=vnormals(TX,TF)[:len(V0)];cov=np.array([KB.ray_cast(Vector(p),Vector(m),.05)[0] is not None for p,m in zip(V0,tn)]).astype(float);cov=lap(cov[:,None],t['Fl'],10)[:,0]
        t['keepv']=np.r_[cov<.985,np.ones(len(TX)-len(V0),bool)];np.savez('w/s3_tunic.npz',**t);print('shirt hidden',(~t['keepv']).sum())
    np.savez('w/s3_%s.npz'%part,X=Vh,Fh=Fh,Fl=F,nl=nl,w=lap(w,Fh,4),a=np.zeros(len(Vh)));print(part,'faces',len(F))
    # what hangs below the belt: a short flap for the jerkin, a long skirt split in front for the coat
    SV,SF=under(('tail','trousers'));B=tree(SV,SF);NA=88;zs=np.linspace(WZ+.012,WZ-.125,9) if part=='jerkin' else np.linspace(WZ+.012,.40,34);gp0=.10 if part=='jerkin' else .13;ph=np.linspace(gp0,2*np.pi-gp0,NA);R=[]
    prev=None
    for j,z in enumerate(zs):
        q=j/(len(zs)-1);r=np.array([out_at(B,f,z,.008,most=.30) if abs((f+np.pi/2)%np.pi-np.pi/2)>-1 else 0 for f in ph]);full=(.004 if part=='jerkin' else .010+.075*q)
        hull=smooth_ring(np.r_[r,r[::-1][:0]],6)
        if prev is not None:hull=np.maximum(hull,prev*(.999 if part=='jerkin' else 1.0))
        prev=hull;pl=1+(0. if part=='jerkin' else .045*q)*np.sin(9*ph+1.3*np.sin(3*ph));op=ph if part=='jerkin' else np.pi+(ph-np.pi)*(1-.02*q)
        rr=(hull+full)*pl;R.append(np.stack([rr*np.sin(op),-.05-rr*np.cos(op),np.full(NA,z)],1))
    V=np.concatenate(R);F=np.array([[j*NA+i,(j+1)*NA+i,(j+1)*NA+i+1,j*NA+i+1] for j in range(len(zs)-1) for i in range(NA-1)]);nl=len(V);Vh,Fh=cc(V,F)
    if part=='coat':
        collider('under',SV,SF,.006);pin=(Vh[:,2]>WZ-.012).astype(float);Xh=sim('skirts',Vh,Fh,pin,44,shrink=0,bend=2.5,tens=15,mass=.4,selfc=False);Xh=lap(Xh,Fh,2)
    else:Xh=lap(Vh,Fh,4)
    Xh,c=nudge_out(Xh,Fh,.007,SV,SF);print('nudged',c)
    from scipy.spatial import cKDTree
    # it moves as what it hangs over does, eased, so a step swings it and never shows through
    d_,i_=cKDTree(SV).query(Xh,k=16);wu=np.concatenate([gar['tail']['w'],gar['trousers']['w']])[i_].mean(1);k=np.clip((WZ-.02-Xh[:,2])/.10,0,1)[:,None]*(1. if part=='jerkin' else .9);w0=np.zeros_like(wu);w0[:,bi['pelvis']]=1;w=w0*(1-k)+wu*k
    if part=='coat':                      # the split tails follow their own leg, and across the back both
        sd=np.clip(Xh[:,0]/.16*.5+.5,0,1);leg=np.zeros_like(w);leg[:,bi['thigh_l']]=sd;leg[:,bi['thigh_r']]=1-sd;q=np.clip((WZ-.10-Xh[:,2])/.25,0,1)[:,None]*.55;w=w0*(1-q)+leg*q
    np.savez('w/s3_flaps.npz',X=Xh,Fh=Fh,Fl=F,nl=nl,w=lap(w,Fh,14),a=np.zeros(len(Xh)));print('flaps',len(F))
elif part=='apron':
    SV,SF=under(('skirt',));B=tree(SV,SF);collider('under',SV,SF,.004);NU,NV_=34,44;V=[];zs=np.linspace(WZ+.010,.265,NV_)
    for j,z in enumerate(zs):
        q=j/(NV_-1);half=(.140+.150*min(1,q*2.2)**.8+.05*q)*(1-.12*max(0,q-.93)/.07);row=[]
        for i in range(NU):
            u=-1+2*i/(NU-1);xx=u*half*(1-.10*max(0,q-.90)/.10*abs(u)**4);p0=np.arctan2(xx,.13+.18*q);r=out_at(B,p0,z,.010+.006*q);row.append([r*np.sin(p0),-.05-r*np.cos(p0)-.005*np.sin(u*10+1.4*np.sin(3*u))*min(1,.3+q),z-.018*max(0,q-.94)/.06*abs(u)**3*-1])
        V.append(row)
    V=np.array(V).reshape(-1,3);F=np.array([[j*NU+i,(j+1)*NU+i,(j+1)*NU+i+1,j*NU+i+1] for j in range(NV_-1) for i in range(NU-1)]);O=V.copy();V=lap(V,F,8);V[:NU*2]=O[:NU*2];nl=len(V);Vh,Fh=cc(V,F);pin=(Vh[:,2]>WZ-.006).astype(float)
    X=sim('apron',Vh,Fh,pin,45,shrink=-.02,bend=.4,tens=12,mass=.25,selfc=False);X,c=nudge_out(X,Fh,.0045,SV,SF);print('nudged',c);from scipy.spatial import cKDTree;d_,i_=cKDTree(SV).query(X,k=8);w=gar['skirt']['w'][i_].mean(1)
    np.savez('w/s3_apron.npz',X=X,Fh=Fh,Fl=F,nl=nl,w=lap(w,Fh,10),a=np.zeros(len(X)));print('apron',len(F))
else:
    # a wool shawl over both shoulders, crossed low on the chest and pinned: rings that start round the neck and widen down over the upper arms
    SV,SF=under(('gown',));n0=len(SV);SV=np.concatenate([SV,gp]);SF=np.concatenate([SF,skF+n0]);B=tree(SV,SF);collider('under',SV,SF,.005);NA,NV_=92,30;V=[]
    for i in range(NA):
        f=2*np.pi*i/(NA-1);c=np.cos(f);d=Vector((np.sin(f),-c,0));lead=np.exp(-(min(f,2*np.pi-f)/.60)**2);zz=np.linspace(NZ_+.012,.95,150);r=[]
        for z in zz:h=B.ray_cast(Vector((0,-.03,z))+d*.6,-d,.6);r.append(.6-h[3] if h[0] is not None else .06)
        r=np.maximum.accumulate(np.minimum(np.array(r),.232));al=np.r_[0,np.cumsum(np.hypot(np.diff(r),np.diff(zz)))]          # down over the shoulder, by length of cloth
        a0=al[np.argmax(r>r[0]+.012+.022*abs(np.sin(f))+.020*lead)];L=.245+.045*max(0,-c)+.10*lead;t=a0+L*np.linspace(0,1,NV_);rr=np.interp(t,al,r)+.011+.004*np.sin(7*f+5*np.linspace(0,1,NV_))*np.linspace(0,1,NV_);z_=np.interp(t,al,zz)
        V.append(np.stack([rr*np.sin(f),-.03-rr*c-(.007 if f>np.pi else 0)*lead,z_],1))
    V=np.array(V).transpose(1,0,2)
    for _ in range(5):V[:,1:-1]=.5*V[:,1:-1]+.25*(V[:,2:]+V[:,:-2]);V[1:-1]=.6*V[1:-1]+.2*(V[2:]+V[:-2])
    V=V.reshape(-1,3);F=np.array([[j*NA+i,(j+1)*NA+i,(j+1)*NA+i+1,j*NA+i+1] for j in range(NV_-1) for i in range(NA-1)]);nl=len(V);Vh,Fh=cc(V,F)
    jj=np.repeat(np.arange(NV_),NA);ii=np.tile(np.arange(NA),NV_);p0=((jj<3)|((np.minimum(ii,NA-1-ii)<3)&(jj<NV_*.75))).astype(float);pin=cc(np.repeat(p0[:,None],3,1),F,smooth=False)[0][:,0]
    X=sim('shawl',Vh,Fh,(pin>.9).astype(float),46,shrink=-.02,bend=.9,tens=12,mass=.35,selfc=False);X,c=nudge_out(X,Fh,.0065,SV,SF);X=lap(X,Fh,2);X,c=nudge_out(X,Fh,.0060,SV,SF);print('nudged',c)
    from scipy.spatial import cKDTree;gw=gar['gown'];d_,i_=cKDTree(gw['X']).query(X,k=24);w=gw['w'][i_].mean(1)
    for sd in'lr':                        # it lies on the shoulders: an arm lifts it only a little
        for b_ in('upperarm_','lowerarm_'):k=w[:,bi[b_+sd]]*(.45 if b_=='upperarm_' else 1.);w[:,bi[b_+sd]]-=k;w[:,bi['clavicle_'+sd]]+=k*.5;w[:,bi['spine_03']]+=k*.5
    np.savez('w/s3_shawl.npz',X=X,Fh=Fh,Fl=F,nl=nl,w=lap(w,Fh,20),a=np.zeros(len(X)));print('shawl',len(F))
