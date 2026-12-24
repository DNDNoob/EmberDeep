# Stage 4h for Aritea and Ezonai: a full head of hair (a cap on the scalp, then locks as cards), her circlet, and both people's lashes.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import reuse
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'s4_wear.py')).read();exec(src[:src.index("if girl:\n    # a standing collar")]);S4=pickle.load(open('w/s4.pkl','rb'));OUT.clear()
rel=lambda p:p-eyeC;ip=np.interp;earM=G('ears')
# ---- where hair grows: height above the eyes at which it starts, by how far back that place is; >0 inside, in meters
field=lambda p:hair_field(rel(p))
hf=field(gp);use=(hf[skF]>-.005).any(1)&~earM[skF].any(1)&(gp[skF][:,:,1].mean(1)>eyeC[1]-.05);F=skF[use];F,u=compact(F);V=gp[u].copy();h=hf[u]
v0,F0=V,F;V,F=cc(V,F);h=cc(np.repeat(h[:,None],3,1),F0,smooth=False)[0][:,0];src4=cKDTree(gp[u])
TH=.0075 if girl else .011;N=vnormals(V,F)
if (N*(V-eyeC-[0,.08,.0])).sum()<0:N=-N
if girl:                                             # a centre part: hair lies lower along it
    r=rel(V);part=np.exp(-(r[:,0]/.0035)**2)*(r[:,2]>.05)*(r[:,1]<.115)
else:part=0
V=V+N*(.0012+TH*np.clip(h/.028,0,1)**.7*(1-.75*part)+(0 if girl else .0035*np.clip(h/.03,0,1)*noise3(V,.022,5,2)))[:,None];r=rel(V)
if girl:
    ph_=np.arctan2(np.abs(r[:,0]),np.maximum(r[:,2]+.03,-.2));U_=np.stack([ph_*.09/.08,(r[:,1]*.8+.25*r[:,2])/.040],1)
else:U_=np.stack([np.arctan2(r[:,1]-.08,r[:,2]+.02)*.09/.075,np.arctan2(r[:,0],r[:,2]+.03)*.09/.045],1)
UV=U_[F];wrap_=lambda a:np.where((a.max(1)-a.min(1)>.9)[:,None],0,a)
if not girl:UV=np.stack([wrap_(UV[:,:,0]),wrap_(UV[:,:,1])],-1)
def putc(name,V,F,U,w,mat,dens):OUT[name]=dict(V=np.asarray(V),F=np.asarray(F),UV=np.asarray(U),w=w,mat=mat,dens=dens);print(name,len(V),'verts',len(F),'quads')
putc('HairCap',V,F,UV,W1(len(V),'head'),'cap',np.clip(h/.010+.30,0,1));capB=bvh(V,F);CV=V;CN=N
scalp=np.where((h>.004)&(rel(V)[:,2]>-.09))[0]
def ribbon_card(P,Nn,wd,row,bulge=.12,uoff=0.,cols=2):
    """a lock of hair along P facing Nn; wd per point; row picks one of the texture's four locks"""
    T_=nz(np.gradient(P,axis=0));Nn=nz(Nn-T_*(Nn*T_).sum(1,keepdims=True));S_=np.cross(T_,Nn);wd=np.broadcast_to(wd,(len(P),))[:,None]
    G_=np.stack([P-S_*wd/2,P+Nn*wd*bulge,P+S_*wd/2],1) if cols==2 else np.stack([P-S_*wd/2,P+S_*wd/2],1);v,f,uu=grid(G_);return v,f,np.stack([uu[:,:,1]*(1-uoff)+uoff,(uu[:,:,0]*.96+.02+row)/4],-1),nz(np.repeat(Nn,G_.shape[1],0)+.0)
rng=np.random.default_rng(12);cards=[]
if girl:
    # what the hair can lie on: head, collar, gown
    cp=S4['Collar'];sm_=np.concatenate([gp,top['X'],cp['V']]);sF=np.concatenate([skF[~earM[skF].any(1)],top['Fh']+len(gp),cp['F']+len(gp)+len(top['X'])]);HB=bvh(sm_,sF);ex,ey,ez=eyeC
    def clear(P,need,it=4,fix=1):
        for _ in range(it):
            for i in range(fix,len(P)):
                p,n,_f,d=HB.find_nearest(Vector(P[i]));n=np.array(n);hh=(P[i]-np.array(p))@n
                if d<.05 and hh<need[i]:P[i]=P[i]+n*(need[i]-hh)
            Q_=P.copy();Q_[1:-1]=.5*P[1:-1]+.25*(P[2:]+P[:-2]);Q_[:fix]=P[:fix];P=Q_
        return P
    def outward(P):
        o=[]
        for q in P:
            p,n,_f,d=HB.find_nearest(Vector(q));a=nz(q-np.array([0,ey+.085 if q[2]>NZ_ else -.02,q[2]])) ;o.append(nz(np.array(n)*.6+a*.4))
        o=np.array(o)
        for _ in range(4):o[1:-1]=.5*o[1:-1]+.25*(o[2:]+o[:-2])
        return nz(o)
    def scalp_pt(y,z_or_ang,off):
        """a point over the scalp: y behind the eyes, angle from straight up (0) out to the side"""
        a=z_or_ang;c=Vector((0,ey+y,ez+.030));d=Vector((np.sin(a),0,np.cos(a)));q=skB.ray_cast(c+d*.25,-d,.25);return np.array(q[0])+np.array(d)*off if q[0] is not None else None
    ANG=np.array([.02,.25,.45,.65,.85,1.05,1.2,1.35,1.5]);HY={}
    for sg in(1,-1):                                 # how far back the hairline runs at each angle round the head
        o=[]
        for a in ANG:
            y_=.05
            for yy in np.arange(-.03,.06,.001):
                q=scalp_pt(yy,sg*a,0.)
                if q is not None and field(q[None])[0]>.0005:y_=yy;break
            o.append(y_)
        HY[sg]=np.array(o)
    def lock(sg,grp,t,lay,seed):
        """grp front: from the part over the temple, down before the shoulder. back: down behind it. t 0..1 spreads the locks"""
        r_=np.random.default_rng(seed);o=.0085+.0045*lay+r_.uniform(0,.002);j=lambda s_:r_.normal(0,s_)
        if grp=='front':
            y0=ip(t,[0,1],[.004,.075])+j(.002);q=min(1,t/.55);q=q*q*(3-2*q);A_=(.03,.22,.45,.70,.95,1.20,1.40)
            old=np.interp(A_,(.03,.45,.9,1.3),(0,.010+.012*(1-t),.026+.026*(1-t),.044+.034*(1-t)))+y0;hug=np.interp(A_,ANG,HY[sg])+.0015+.0010*lay+np.array([.0,.0005,.001,.0015,.003,.006,.010]);path=[scalp_pt(h_*(1-q)+o_*q,sg*a,o*k) for a,h_,o_,k in zip(A_,hug,old,(.45,.50+.2*q,.55+.3*q,.62+.38*q,.75+.25*q,.9+.1*q,1.))]
            path=[q for q in path if q is not None];x1=.080+.010*lay*.5;q=1-t             # q 1: the lock nearest the face
            q=1-t;x1=.069+.014*t+.0045*lay
            path+=[np.array([sg*(x1+j(.0015)),ey+.046-.027*q+.036*t+j(.002),ez-.022]),np.array([sg*(.068+.020*t+j(.003)),ey+.040-.036*q+.034*t,ez-.075]),np.array([sg*(.073+.033*t+j(.004)),ey+.038-.032*q+.018*t,ez-.130]),
                   np.array([sg*(.078+.040*t+j(.004)),-.095+.012*t,ez-.185]),np.array([sg*(.076+.046*t+j(.005)),-.140+.022*t,ez-.260]),np.array([sg*(.076+.046*t+j(.007)),-.160+.026*t,ez-.340])]
            end=ez-.405-.030*(1-abs(2*t-1))+j(.018);path.append(np.array([sg*(.074+.044*t+j(.009)),-.158+.026*t,end]))
        else:
            y0=ip(t,[0,1],[.070,.128])+j(.002);amax=ip(t,[0,1],[1.45,.75]);path=[scalp_pt(min(y0+dy,.150),sg*a,o*k) for a,dy,k in((.05,0,.55),(amax*.40,.008,.9),(amax*.72,.018,1.),(amax,.028,1.))]
            path=[q for q in path if q is not None];X=.092*(1-t)**.75+.004;Yb=ey+.115+.060*np.sqrt(max(0,1-(X/.10)**2))
            path+=[np.array([sg*(X*.93+j(.002)),Yb+.002,ez-.040]),np.array([sg*(X*.95+j(.003)),Yb-.006,ez-.100]),np.array([sg*(X*1.05+j(.004)),max(Yb-.015,.060),ez-.170]),np.array([sg*(X*1.18+j(.005)),.082,ez-.260]),np.array([sg*(X*1.22+j(.007)),.078,ez-.360]),np.array([sg*(X*1.20+j(.010)),.070,ez-.445-.035*t+j(.018)])]
        path=np.array(path);cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))];n=20;P=CubicSpline(cl,path)(np.linspace(0,1,n)**.96*cl[-1])
        P=clear(P,np.r_[np.full(1,.002),np.full(n-1,o)]);wv=r_.uniform(0,6);tt=np.linspace(0,1,n);O=outward(P)
        if grp=='front':                             # beside the face the locks turn to the front, so they hang over the temples and ears
            O=nz(O+np.array([0,-1.,0])*(1.1*np.interp(P[:,2],[ez-.26,ez-.15,ez-.0,ez+.03],[0,1,1,0])*(1-.6*t))[:,None])
        S_=nz(np.cross(np.gradient(P,axis=0),O));P=P+S_*(np.sin(tt*9+wv)*.0035*tt)[:,None]+O*(np.sin(tt*7+wv*2)*.0025*tt)[:,None]
        wd=[.032,.023,.013][lay]*r_.uniform(.85,1.15)*ip(tt,[0,.08,.3,.8,1],[.95,.95,1,1,.72])*(.62+.38*min(1,t/.4) if grp=='front' else 1);return ribbon_card(P,O,wd,r_.integers(0,4),uoff=0)
    k=0
    for lay,nf,nb in((0,24,15),(1,24,17),(2,16,12)):
        for sg in(1,-1):
            for grp,m in(('front',nf),('back',nb)):
                for i in range(m):cards.append(lock(sg,grp,(i+rng.uniform(.2,.8))/m,lay,900+k));k+=1
    # the two side strands, twisted and drawn back over the rest to the back of the head
    tw=[]
    for sg in(1,-1):
        way=[(.028,.55),(.050,.88),(.080,1.02),(.112,1.00),(.138,.72)];pts=[scalp_pt(.012,sg*.34,.012)]+[scalp_pt(y,sg*a,.0195) for y,a in way];d=skB.ray_cast(Vector((sg*.004,ey+.40,ez+.038)),Vector((0,-1,0)),.5);pts=[p for p in pts if p is not None]+[np.array(d[0])+[0,.018,0]];pts=np.array(pts)
        cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))];n=64;tt=np.linspace(0,1,n);C0=CubicSpline(cl,pts)(tt*cl[-1]);T_=nz(np.gradient(C0,axis=0));O=np.array([nz(q-np.array([0,ey+.085,ez+.0])) for q in C0]);O=nz(O-T_*(O*T_).sum(1,keepdims=True));S_=np.cross(T_,O);rad=ip(tt,[0,.12,.8,1],[.0045,.0066,.0062,.0045])
        for m in range(2):
            a=tt*cl[-1]/.040*2*np.pi*sg+m*np.pi;c=C0+S_*(np.cos(a)*rad*.62)[:,None]+O*(np.sin(a)*rad*.45)[:,None];v,f,uu=tube_(c,rad*.80,7);uu=np.stack([uu[:,:,1]*.35,(uu[:,:,0]*.98+.01+m)/2],-1);tw.append((v,f,uu))
    v,f,u_=merge(tw);putc('Twists',v,f,u_,W1(len(v),'head'),'twist',np.ones(len(v)))
    d=skB.ray_cast(Vector((0,ey+.40,ez+.036)),Vector((0,-1,0)),.5);c=np.array(d[0])+[0,.021,0];v,f,u_=torus(c,np.array([1.,0,.1]),np.array([0,0,1.]),.0085,.0028,16,6);putc('HairTie',v,f,u_,W1(len(v),'head'),'gold',np.ones(len(v)))
    # the fall under the tie
    for i in range(7):
        r_=np.random.default_rng(70+i);x=(i-3)*.0045;path=np.array([c+[x*.3,.002,-.004],c+[x,.010,-.030],[x*2.2,ey+.180,ez-.075],[x*3.2,ey+.168,ez-.150],[x*3.8,.092,ez-.240],[x*4+r_.normal(0,.004),.090,ez-.345-.02*r_.random()]]);cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))];P=clear(CubicSpline(cl,path)(np.linspace(0,1,14)*cl[-1]),np.full(14,.021));cards.append(ribbon_card(P,outward(P),.020*ip(np.linspace(0,1,14),[0,.15,.8,1],[.4,1,.9,.5]),i%4))
else:
    # curls: each lock is a short coil that leaves the scalp and falls the way the hair grows
    area=np.zeros(len(CV));t3=CV[F];a_=np.linalg.norm(np.cross(t3[:,1]-t3[:,0],t3[:,2]-t3[:,0]),axis=1);np.add.at(area,F.ravel(),np.repeat(a_/4,4))
    p_=area[scalp];p_/=p_.sum();cand=rng.choice(scalp,7000,p=p_);got=[];pick=[]
    for i in cand:                                     # even spacing
        r=rel(CV[i]);sp=.0084 if r[2]>.045 else .0076
        if not got or np.min(np.linalg.norm(np.array(got)-CV[i],axis=1))>sp:got.append(CV[i]);pick.append(i)
    print('curls',len(pick));PJ=CV[pick];JN=np.stack([noise3(PJ,.030,40+q,2) for q in range(4)],1);topc=eyeC+np.array([0,.085,0])
    for k,i in enumerate(pick):
        r_=np.random.default_rng(3000+k);p=CV[i];n=CN[i];r=rel(p);hi=ip(r[2],[-.08,-.02,.03,.075],[0,.15,.62,1.]);hh=ip(h[i],[0,.02],[.55,1])
        L=ip(hi,[0,.15,.62,1],[.014,.018,.044,.070])*hh*r_.uniform(.8,1.2);swirl=nz(np.array([-(p[1]-topc[1]-.03),p[0],0])+1e-6);down=np.array([0,-.35 if r[1]<.05 else .25,-1.])
        g_dir=down+nz(np.array([p[0]*8,(p[1]-topc[1])*6,0])+1e-6)*.55+swirl*.45+JN[k,:3]*.75+r_.normal(0,.10,3);g_dir=nz(g_dir-n*(g_dir@n)*.9);n_=9;tt=np.linspace(0,1,n_);turns=(1.05+.30*JN[k,3]+r_.uniform(-.1,.1))*(1 if hi>.3 else .7);R0=ip(hi,[0,.3,1],[.0025,.0060,.0092])*r_.uniform(.8,1.25);hand=1 if JN[k,0]+.3*JN[k,1]>0 else -1;a=tt*turns*2*np.pi*hand+JN[k,2]*3+r_.uniform(0,.8)
        lift_=ip(hi,[0,.3,1],[.10,.24,.52]);ax_=[];q=p-n*.002;d=nz(n*(lift_+.6)+g_dir*.6)
        for j in range(n_):
            ax_.append(q.copy());d=nz(d+g_dir*.22+np.array([0,0,-.10]));nn_=CN[src_i] if False else n;q=q+d*L/(n_-1)*.80
        ax_=np.array(ax_);T_=nz(np.gradient(ax_,axis=0));e1=nz(np.cross(T_,[.3,.2,.93]));e2=np.cross(T_,e1);gr=ip(tt,[0,.25,1],[0,.8,1]);c=ax_+(e1*np.cos(a)[:,None]+e2*np.sin(a)[:,None])*(R0*gr)[:,None]-(e1[0]*np.cos(a[0])+e2[0]*np.sin(a[0]))*0
        for j in range(1,n_):
            pp,nq,_f,dd=skB.find_nearest(Vector(c[j]));nq=np.array(nq);hh_=(c[j]-np.array(pp))@nq;need=.006+.004*hi
            if hh_<need:c[j]+=nq*(need-hh_)
        O=nz(nz(e1*np.cos(a)[:,None]+e2*np.sin(a)[:,None])*.45+nz(c-topc)*.85);wd=ip(hi,[0,.3,1],[.0066,.0092,.0120])*r_.uniform(.8,1.2)*ip(tt,[0,.2,.7,1],[.7,1,.9,.5]);cards.append(ribbon_card(c,O,wd,r_.integers(0,4),bulge=.10))
v,f,u_=merge([c[:3] for c in cards]);nrm=np.concatenate([c[3] for c in cards])
if girl:
    d_,i_=cKDTree(top['X']).query(v,k=8);wb=top['w'][i_].mean(1);am=[i for i,b_ in enumerate(bones) if b_.startswith(('upperarm','lowerarm'))];wb[:,bi['spine_03']]+=wb[:,am].sum(1)*.85;wb[:,am]*=.15
    hd=np.clip((v[:,2]-(ez-.175))/.10,0,1)[:,None];hd=hd*hd*(3-2*hd);w=wb*(1-hd);w[:,bi['head']]+=hd[:,0];w=w/w.sum(1,keepdims=True)
else:w=W1(len(v),'head')
putc('Hair',v,f,u_,w,'hair',np.ones(len(v)));OUT['Hair']['N']=nrm;OUT['Hair']['card']=np.repeat(np.arange(len(cards)),[len(c[0]) for c in cards])
if girl:
    # the circlet: two fine gold strands and a small knot, resting on the hair and across the brow
    aB=bvh(np.concatenate([gp,CV]),np.concatenate([skF[~earM[skF].any(1)],F+len(gp)]));NA=90;th=np.linspace(0,2*np.pi,NA,endpoint=False);f_=np.cos(th);zc=ez+.063+.006*(f_-1)*-1*0+np.where(f_<0,.010*f_,0);C0=[]
    hv=OUT['Hair']['V'];hv=hv[hv[:,2]>ez+.01];ha=np.arctan2(hv[:,0],-(hv[:,1]-ey-.083));hr=np.hypot(hv[:,0],hv[:,1]-ey-.083)
    for a,z_ in zip(th,zc):
        d=Vector((np.sin(a),-np.cos(a),0));q=aB.ray_cast(Vector((0,ey+.083,z_))+d*.3,-d,.3);R_=np.hypot(q[0][0],q[0][1]-ey-.083);m=(np.abs((ha-a+np.pi)%(2*np.pi)-np.pi)<.05)&(np.abs(hv[:,2]-z_)<.010);R_=max(R_+.0015,np.percentile(hr[m],96)+.0022 if m.sum()>2 else 0);C0.append(R_)
    C0=np.array(C0)
    for _ in range(3):C0=np.maximum(C0,.5*C0+.25*(np.roll(C0,1)+np.roll(C0,-1)))
    for _ in range(5):C0=.5*C0+.25*(np.roll(C0,1)+np.roll(C0,-1))
    C1=np.stack([np.sin(th)*C0,ey+.083-np.cos(th)*C0,zc],1);O=np.stack([np.sin(th),-np.cos(th),0*th],1);tw=[]
    for m in range(2):
        s_=np.sin(th*11+m*np.pi);tw.append(tube_(C1+np.array([0,0,1])*(s_*.0021)[:,None]+O*(.0016+.0008*np.cos(th*11+m*np.pi))[:,None],.00125,6,close=True))
    k0=C1[0]+[0,-.0030,0];tw+=[torus(k0+[sx*.0034,0,sz],np.array([0,1.,0]),np.array([0,0,1.]),.0032,.0011,12,5) for sx,sz in((1,0),(-1,0))]+[torus(k0+[0,-.0004,-.0046],np.array([0,1.,0]),np.array([0,0,1.]),.0026,.0011,12,5)]
    v,f,u_=merge(tw);putc('Circlet',v,f,u_,W1(len(v),'head'),'gold',np.ones(len(v)))
LS=(.0062,.0030) if girl else (.0056,.0022)
reuse.run('s4h_hair.py',globals(),[("Ln=(.0058 if TEB else .0082)*prof","Ln=%r*prof"%LS[0]),("Ln=.0040*prof","Ln=%r*prof"%LS[1])],start='# ---- lashes:')
# upper lashes only: at this size the lower ones read as dots
o=OUT['Lashes'];up_=o['UV'][:,:,1].max(1)<=.5;o['F'],o['UV']=o['F'][up_],o['UV'][up_];pickle.dump({k:OUT[k] for k in OUT},open('w/s4h.pkl','wb'))
