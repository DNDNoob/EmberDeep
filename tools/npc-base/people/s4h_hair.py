# Stage 4h: hair at the temples and nape, a braid, lashes.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import sys;src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'s4_wear.py')).read();exec(src[:src.index("# ---------------- head wrap")]);
hc=eyeC+np.array([0,.083,.035])
def edge_z(th):
    f=np.cos(th);return eyeC[2]+np.where(f>0,.028+.034*np.abs(f)**.6,.028-.058*np.abs(f)**.9)
H=np.array([0,0,0]);rel=lambda p:p-eyeC
earV=gp[G('ears')];
import scipy.spatial as sp
# ---- the cap: skin faces where hair grows and the wrap does not cover, lifted and combed back
cen_=gp[skF].mean(1);R=cen_-eyeC;ang=np.arctan2(R[:,0],-(R[:,1]-.083))      # 0 front, +-pi back
ab=np.abs(ang);ears=G('ears')[skF].any(1)
def hair_field(p):
    """>0 where hair grows (meters inside the hairline)"""
    r=p-eyeC;x,y,z=np.abs(r[...,0]),r[...,1],r[...,2]
    # temple: behind a line that comes down in front of the ear and ends in a point (the sideburn)
    front=y-(.050+.018*np.clip((.02-z)/.05,0,1)+.004*np.sin(z*260))
    low=z+.030                                            # the sideburn stops at mid-ear
    side=np.minimum(front,low)
    back=np.minimum(y-.105,z+.092-.02*np.clip(1-x/.05,0,1))     # behind the ears down to the nape
    return np.maximum(side,back)
hf=hair_field(gp);use=(hf[skF]>-.004).any(1)&(gp[skF][:,:,2].max(1)<edge_z(ang)+.03)&~(ears)
F=skF[use];F,u=compact(F);V=gp[u].copy();N=skN[u];h=hf[u]
lift=.0012+.0065*np.clip(h/.02,0,1)**.7;V=V+N*lift[:,None]
# comb direction: back and up over the ear at the temple; down and to her left at the nape
r=V-eyeC;U=np.zeros((len(F),4,2));x=r[:,0]
s_side=np.stack([(r[:,1]*.86+r[:,2]*.50)/.07,(-r[:,1]*.50+r[:,2]*.86)/.035],1)
th_=np.arctan2(r[:,0],r[:,1]-.083);s_back=np.stack([(-r[:,2]*.8+th_*.02)/.07,(th_*.075+r[:,2]*.25)/.035+.37],1)
isb=(r[F][:,:,1].mean(1)>.108)
U=np.where(isb[:,None,None],s_back[F],s_side[F]);col=np.clip(h/.010+.35,0,1)          # alpha density toward the hairline
hair={}
def putc(name,V,F,U,w,mat,dens):OUT[name]=dict(V=V,F=F,UV=U,w=w,mat=mat,dens=dens);print(name,len(V),len(F))
w=GW[u];putc('HairCap',V,F,U,w,'hair',col)
# ---- cards: loose locks laid over the cap, from the hairline back under the wrap; short wisps at the front
cards=[];dens=[];eT=cKDTree(gp[G('ears')]);skB=bvh(gp,skF[~G('ears')[skF].any(1)])
capB=bvh(V,F)
def card(p0,dirn,L,wd,liftk,seed,segs=5,sag=0.):
    r_=np.random.default_rng(seed);p=p0.copy();d=nz(dirn);P_=[];Ns=[]
    for k in range(segs+1):
        t=k/segs;q,n,_,dd=skB.find_nearest(Vector(p));n=np.array(n);q=np.array(q);hgt=.004+liftk*np.sin(np.pi*min(1,.15+t*.95));P_.append(q+n*hgt);Ns.append(n)
        d=nz(d-n*(d@n)+np.array([0,0,-sag]));p=q+d*L/segs
    P_=np.array(P_);Ns=np.array(Ns);T_=nz(np.gradient(P_,axis=0));S_=nz(np.cross(T_,Ns));tp=wd*np.interp(np.linspace(0,1,segs+1),[0,.2,.75,1],[.55,1,.9,.45])[:,None]
    G_=np.stack([P_-S_*tp/2,P_+Ns*tp*.10,P_+S_*tp/2],1)
    v,f,uu=grid(G_);col_=r_.integers(0,4);uu=np.stack([uu[:,:,1],(uu[:,:,0]+col_)/4],-1);return v,f,uu
sd=0
for sg in(1,-1):
    for k in range(34):
        z_=rng.uniform(-.030,.040);y_=.050+.018*np.clip((.02-z_)/.05,0,1)+rng.uniform(-.001,.020);q=skB.ray_cast(Vector((sg*.3,eyeC[1]+y_,eyeC[2]+z_)),Vector((-sg,0,0)),.4)
        if q[0] is None:continue
        up=.55+.9*np.clip((.02-z_)/.05,0,1);c_=card(np.array(q[0]),np.array([0,.8,up*.62+rng.normal(0,.10)]),rng.uniform(.040,.062),rng.uniform(.008,.014),rng.uniform(.0012,.0032),sd);sd+=1
        if eT.query(c_[0])[0].min()>.0045:cards.append(c_)
    for k in () if TEB else range(2):        # wisps that got away, in front of the ear
        q=skB.ray_cast(Vector((sg*.3,eyeC[1]+.046+.007*k,eyeC[2]+.028-.012*k)),Vector((-sg,0,0)),.4)
        if q[0] is None:continue
        cards.append(card(np.array(q[0]),np.array([0,.12+.05*k,-1]),rng.uniform(.06,.085),.0040,.0050,sd,segs=8));sd+=1
v,f,u_=merge(cards);putc('HairCards',v,f,u_,W1(len(v),'head'),'hair',np.ones(len(v)))
if not TEB:
    # ---- the braid
    rob=gar['robe'];both=np.concatenate([gp,rob['X']]);bF=np.concatenate([skF,rob['Fh']+len(gp)]);aB=bvh(both,bF)
    def sp_(th,dz,o):
        d=Vector((np.sin(th),-np.cos(th),0));q=skB.ray_cast(Vector((0,-.03,eyeC[2]+dz))+d*.3,-d,.3);return tuple(np.array(q[0])+np.array(d)*o)
    K=np.array([sp_(2.75,-.042,.004),sp_(2.45,-.066,.010),sp_(2.05,-.092,.017),(.083,-.005,1.343),(.094,-.036,1.326),(.094,-.075,1.302),(.090,-.115,1.255),(.086,-.140,1.20),(.082,-.155,1.14),(.080,-.158,1.085),(.079,-.156,1.045)])
    rad=lambda t:np.interp(t,[0,.12,.7,.93,1],[.0110,.0135,.0115,.0085,.0070])
    cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))];cs=CubicSpline(cl/cl[-1],K);NS=110;ts=np.linspace(0,1,NS);C0=cs(ts)
    for it in range(3):
        for i in range(NS):              # rest it on whatever is under it
            p,n,_,d=aB.find_nearest(Vector(C0[i]));hh=(Vector(C0[i])-p).dot(n);need=rad(ts[i])*1.55
            if ts[i]>.12 and (hh<need or (ts[i]>.35 and hh>need*1.1)):C0[i]=np.array(p)+np.array(n)*need
        C0=np.stack([np.convolve(np.pad(C0[:,k],6,'edge'),np.ones(13)/13,'valid') for k in range(3)],1)
    T_=nz(np.gradient(C0,axis=0));Nn=np.zeros_like(C0)
    for i in range(NS):
        p,n,_,d=aB.find_nearest(Vector(C0[i]));Nn[i]=n
    Nn=np.stack([np.convolve(np.pad(Nn[:,k],8,'edge'),np.ones(17)/17,'valid') for k in range(3)],1);Nn=nz(Nn-T_*(Nn*T_).sum(1,keepdims=True));S_=np.cross(T_,Nn)
    br=[];turns=9.5;nseg=NS
    for m in range(3):
        ph=ts*turns*2*np.pi/1.0*.5*2/2+m*2*np.pi/3;r=rad(ts);c=C0+S_*(np.sin(ph)*r*.95)[:,None]+Nn*(np.sin(2*ph)*r*.42)[:,None]
        tt=nz(np.gradient(c,axis=0));e1=nz(Nn-tt*(Nn*tt).sum(1,keepdims=True));e2=np.cross(tt,e1);M=8
        G_=np.stack([c+(e1*np.cos(a)*.80+e2*np.sin(a)*1.12)*(r*.78*(1+.05*np.cos(3*a+ts*40)))[:,None] for a in np.linspace(0,2*np.pi,M,endpoint=False)],1)
        v,f,uu=grid(G_,cu=True);uu=np.stack([uu[:,:,1]*9,(uu[:,:,0]*.98+.01+m)/4*4],-1);br.append((v,f,uu))
    v,f,u_=merge(br);d_,i_=cKDTree(rob['X']).query(v,k=6);wb=rob['w'][i_].mean(1);hd=np.clip((v[:,2]-1.335)/.06,0,1)[:,None];wb=wb*(1-hd);wb[:,bi['head']]+=hd[:,0];nbk=lambda v:wb
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);
    putc('Braid',v,f,u_,wb,'braid',np.ones(len(v)))
    # tie and tuft
    e=C0[-1];tie=[];ax=T_[-1]
    G_=np.array([[e+ax*q+(S_[-1]*np.cos(a)+Nn[-1]*np.sin(a))*rr for a in np.linspace(0,2*np.pi,10,endpoint=False)] for q,rr in((-.010,.0085),(-.009,.0112),(-.004,.0118),(.000,.0116),(.003,.0112),(.004,.0080))]);v,f,uu=grid(G_,cu=True);putc('Tie',v,f,uu,np.repeat(wb[-1:],len(v),0),'brass',np.ones(len(v)))
    tf=[]
    for k in range(14):
        a=k/14*2*np.pi;p0=e+(S_[-1]*np.cos(a)+Nn[-1]*np.sin(a))*.0055;dd=nz(ax+(S_[-1]*np.cos(a)+Nn[-1]*np.sin(a))*.18);L=.048*(.8+.4*rng.random());P_=np.array([p0+dd*L*t+np.array([0,0,-1])*0*t for t in np.linspace(0,1,5)]);sdv=nz(np.cross(dd,Nn[-1] if abs(np.sin(a))<.7 else S_[-1]))
        for i in range(1,5):
            p,n,_,d=aB.find_nearest(Vector(P_[i]));hh=(Vector(P_[i])-p).dot(n)
            if hh<.003:P_[i]=np.array(p)+np.array(n)*.003
        wd=np.array([.006,.009,.009,.008,.004])[:,None];G_=np.stack([P_-sdv*wd/2,P_+sdv*wd/2],1);v,f,uu=grid(G_);uu=np.stack([uu[:,:,1],(uu[:,:,0]+k%4)/4],-1);tf.append((v,f,uu))
    v,f,uu=merge(tf);putc('Tuft',v,f,uu,np.repeat(wb[-1:],len(v),0),'hair',np.ones(len(v)))
# ---- lashes: a curved strip from each upper lid's rim. the rim is where the outer skin meets the eye socket
b,be=border(skF,len(gp));L=[l for l in loops(be) if 20<len(l)<120 and abs(gp[l][:,2].mean()-eyeC[2])<.02 and gp[l][:,1].mean()<eyeC[1]+.03]
print('lid rims',[(len(l),gp[l].mean(0).round(3)) for l in L])
pickle.dump(L,open('w/lids.pkl','wb'));las=[];src_=[]
for l in L:
    p=gp[l];c=p.mean(0);sg=np.sign(c[0]);a=np.argmin(p[:,0]);b_=np.argmax(p[:,0]);n=len(l)
    i1=[(a+k)%n for k in range((b_-a)%n+1)];i2=[(a-k)%n for k in range((a-b_)%n+1)];up=i1 if p[i1][:,2].mean()>p[i2][:,2].mean() else i2;lo=i2 if up is i1 else i1
    for which,idx in(('u',up),('l',lo)):
        q=p[idx];t=np.linspace(0,1,len(idx));prof=np.sin(np.pi*np.clip(t,0.02,.98))**.45;outr=t if sg>0 else 1-t
        if which=='u':Ln=(.0058 if TEB else .0082)*prof*(.62+.55*outr);d1,d2,d3=(-.92,.05),(-.78,.62),(-.35,.95)
        else:Ln=.0040*prof*(.6+.5*outr);d1,d2,d3=(-.85,-.35),(-.75,-.6),(-.6,-.75)
        fan=(q[:,0]-c[0])/.016;rows=[q+np.array([0,-.0004,0])]
        for (dy,dz),fr in((d1,.4),(d2,.33),(d3,.27)):
            dv_=nz(np.stack([fan*.75,np.full(len(q),dy),np.full(len(q),dz)],1));rows.append(rows[-1]+dv_*(Ln*fr)[:,None])
        v,f,uu=grid(np.array(rows));len_=np.linalg.norm(np.diff(q,axis=0),axis=1).sum();uu=np.stack([uu[:,:,0]*(len_/.016),(uu[:,:,1]*.98+.01)*.5+(.5 if which=='l' else 0)],-1)
        las.append((v,f,uu));src_+=[int(l[k]) for k in idx]*4
v,f,uu=merge(las);putc('Lashes',v,f,uu,W1(len(v),'head'),'lash',np.ones(len(v)));OUT['Lashes']['src']=np.array(src_)
pickle.dump({k:OUT[k] for k in OUT},open('w/s4h.pkl','wb'))
