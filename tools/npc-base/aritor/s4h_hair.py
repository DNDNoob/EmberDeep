# Stage 4h for a townsperson: hair, lashes, and the men's beards. curls: ../ari's own, for the merchant. back: short hair combed back (carter).
# bun: hair parted in the middle and drawn over the ears into a coiled knot, "a traditional bun" (the women).
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import stage,reuse,pickle
g=globals();DO=P_['hairdo'];HEAD_="rng=np.random.default_rng(12);cards=[]"
src_wear=stage.source('s4_wear.py',upto="if girl:\n    # a standing collar")
# ../ari's hair stage starts by running the top of its s4_wear: hand it the version meant for this person
pre=[("src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'s4_wear.py')).read();exec(src[:src.index(\"if girl:\\n    # a standing collar\")]);","exec(src_wear);")]
LASH=("LS=(.0074,.0030) if girl else (.0056,.0022)","LS=(.0062,.0030) if girl else (.0056,.0022)")
if DO=='curls':
    stage.run('s4h_hair.py',g,pre+[("sp=.0084 if r[2]>.045 else .0076","sp=.0074 if r[2]>.045 else .0066"),("[.014,.018,.044,.070]","[.012,.016,.030,.042]"),("[.0025,.0060,.0092]","[.0025,.0052,.0070]"),("[.0066,.0092,.0120]","[.0060,.0078,.0092]")],upto="LS=(")
else:
    stage.run('s4h_hair.py',g,pre+([("TH=.0075 if girl else .011","TH=.0075 if girl else .008"),(".0035*np.clip(h/.03,0,1)*noise3",".0012*np.clip(h/.03,0,1)*noise3")] if DO=='back' else []),upto=HEAD_)
    rng=np.random.default_rng(12);cards=[];ex,ey,ez=eyeC;skP=np.concatenate([gp,CV]);HB=bvh(gp,skF[~earM[skF].any(1)]);cc_=np.array([0,ey+.085,ez+.010])
    def scalp_pt(y,a,off):
        """a point over the scalp: y behind the eyes, angle a from straight up (0) out to the side"""
        c=Vector((0,ey+y,ez+.030));d=Vector((np.sin(a),0,np.cos(a)));q=skB.ray_cast(c+d*.25,-d,.25);return np.array(q[0])+np.array(d)*off if q[0] is not None else None
    def clear(P,need,it=4):
        for _ in range(it):
            for i in range(1,len(P)):
                p,n,_f,d=HB.find_nearest(Vector(P[i]));n=np.array(n);hh=(P[i]-np.array(p))@n
                if d<.05 and hh<need[i]:P[i]=P[i]+n*(need[i]-hh)
            Q_=P.copy();Q_[1:-1]=.5*P[1:-1]+.25*(P[2:]+P[:-2]);P=Q_
        return P
    outw=lambda P:nz(P-cc_)
    def along(path,n,k=1.):
        path=np.array([q for q in path if q is not None]);cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))];return CubicSpline(cl,path)(np.linspace(0,1,n)**k*cl[-1])
    def hairline(a):
        """how far back the hair starts at angle a"""
        for yy in np.arange(-.03,.07,.001):
            q=scalp_pt(yy,a,0.)
            if q is not None and field(q[None])[0]>.0008:return yy
        return .05
    if DO=='back':
        # locks that leave the scalp and lie back over one another; longest on top, close at the sides and nape
        cand=rng.permutation(scalp);got=[];pick=[]
        for i in cand:
            r=rel(CV[i]);sp=.0062 if r[2]>.04 else .0066
            if not got or np.min(np.linalg.norm(np.array(got)-CV[i],axis=1))>sp:got.append(CV[i]);pick.append(i)
        PJ=CV[pick];JN=np.stack([noise3(PJ,.035,40+q,2) for q in range(3)],1);print('locks',len(pick))
        for k,i in enumerate(pick):
            r_=np.random.default_rng(3000+k);p=CV[i];nn=CN[i];r=rel(p);hi=ip(r[2],[-.08,-.02,.03,.070],[0,.12,.60,1.]);hh=ip(h[i],[0,.018],[.45,1]);L=ip(hi,[0,.12,.6,1],[.013,.018,.036,.056])*hh*r_.uniform(.8,1.15)
            # the way it is combed: straight back on top with a little sweep to one side, back and down at the sides, down at the nape
            back=np.array([.10+.22*JN[k,0]-p[0]*1.5,1.,-.10-1.5*(1-hi)*(1 if r[1]>.03 else .7)]);d=nz(back+r_.normal(0,.10,3));d=nz(d-nn*(d@nn)*.95);lift_=ip(hi,[0,.3,1],[.12,.22,.42])*(1.35 if r[1]<.03 else 1);n_=7;q=p-nn*.0015;P=[q];d=nz(d+nn*lift_)
            for j in range(1,n_):
                q=q+d*L/(n_-1);a_,n2,_f,dd=skB.find_nearest(Vector(q));n2=np.array(n2);hq=(q-np.array(a_))@n2;need=.0045+.0055*hi*min(1,j/2)+.0020*JN[k,1]*hi
                if hq<need:q=q+n2*(need-hq)
                P.append(q);t_=nz(back-n2*(back@n2));d=nz(d*.55+t_*.55-n2*.16)
            P=np.array(P);O=nz(outw(P)+r_.normal(0,.12,3));wd=ip(hi,[0,.3,1],[.0060,.0080,.0105])*r_.uniform(.8,1.2)*ip(np.linspace(0,1,n_),[0,.2,.7,1],[.75,1,.9,.45]);cards.append(ribbon_card(P,O,wd,r_.integers(0,4),bulge=.14))
    else:
        BC=np.array([0,ey+.181,ez+.010]);BN=nz(np.array([0,1.,.22]))       # the knot: its middle, and the way it faces
        def lock(sg,t,lay,k):
            """t 0: along the forehead's edge; 1: from the crown straight back"""
            r_=np.random.default_rng(700+k);j=lambda s_:r_.normal(0,s_);o=.0078+.0030*lay
            if t<.62:                                                       # starts at the hairline, from the parting down to the ear, and sweeps over the ear
                a0=.05+1.32*(t/.62);y0=hairline(sg*a0)+.0012+.0012*lay;A1=min(1.52,a0+.42*(1-a0/1.6)+.10);pts=[scalp_pt(y0,sg*a0,.0010+.0012*lay),scalp_pt(y0+.012,sg*(a0+(A1-a0)*.35),o*.62),scalp_pt(max(.040,y0+.030),sg*(a0+(A1-a0)*.75),o*.95),scalp_pt(max(.075,y0+.055),sg*A1,o),scalp_pt(.112,sg*(A1*.94),o)]
            else:                                                           # starts at the parting farther back
                q=(t-.62)/.38;y0=.035+.095*q;A1=1.20-.55*q;pts=[scalp_pt(y0,sg*.04,.0012),scalp_pt(y0+.010,sg*A1*.40,o*.9),scalp_pt(min(y0+.024,.150),sg*A1*.80,o),scalp_pt(min(y0+.045,.160),sg*A1*.95,o)]
            pts=[p for p in pts if p is not None];e=nz(np.array([pts[-1][0]-BC[0],0,pts[-1][2]-BC[2]])+1e-6)*.026;pts+=[BC+e*1.15-BN*.022+[j(.002),0,j(.002)],BC+e*.75-BN*.010]
            P=along(pts,15);nd=o*np.r_[.12,.5,np.ones(11),.6,.3];P=clear(P,nd);O=outw(P);tt=np.linspace(0,1,15);S_=nz(np.cross(np.gradient(P,axis=0),O));P=P+S_*(np.sin(tt*8+r_.uniform(0,6))*.0010)[:,None]
            wd=[.021,.015,.0085][lay]*r_.uniform(.85,1.15)*ip(tt,[0,.12,.6,.9,1],[.75,1,1,.7,.5]);return ribbon_card(P,O,wd,r_.integers(0,4),bulge=.10)
        k=0
        for lay,m in((0,30),(1,34),(2,22)):
            for sg in(1,-1):
                for i in range(m):cards.append(lock(sg,(i+rng.uniform(.2,.8))/m,lay,k));k+=1
        # the coil: a thick twisted rope wound twice round and tucked under itself
        e1=np.array([1.,0,0]);e2=np.cross(BN,e1);tt=np.linspace(0,1,120);an=tt*2*np.pi*2.35+.6;rr=ip(tt,[0,.12,.5,1],[.004,.013,.0245,.0385]);C0=BC+(e1*np.cos(an)[:,None]+e2*np.sin(an)[:,None])*rr[:,None]+BN*ip(tt,[0,.3,.65,1],[.017,.014,.006,-.008])[:,None]
        T_=nz(np.gradient(C0,axis=0));O=nz(BN-T_*(T_@BN)[:,None]);S_=np.cross(T_,O);rad=ip(tt,[0,.1,.6,1],[.0060,.0098,.0115,.0070]);tw=[];cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C0,axis=0),axis=1))]
        for m in range(3):
            a=cl/.052*2*np.pi+m*2*np.pi/3;c=C0+S_*(np.cos(a)*rad*.50)[:,None]+O*(np.sin(a)*rad*.42)[:,None];v,f,uu=tube_(c,rad*.74,8);uu=np.stack([uu[:,:,1]*.35,(uu[:,:,0]*.98+.01+m)/3],-1);tw.append((v,f,uu))
        v,f,u_=merge(tw);putc('Twists',v,f,u_,W1(len(v),'head'),'twist',np.ones(len(v)))
        pin=np.array([BC+BN*.015+(e1*np.cos(.5)+e2*np.sin(.5))*x-BN*.004*abs(x)/.05 for x in np.linspace(-.062,.066,10)]);v,f,u_=merge([tube_(pin,ip(np.linspace(0,1,10),[0,.85,1],[.0010,.0022,.0026]),7),torus(pin[-1],nz(pin[-1]-pin[-2]),np.array([0,0,1.]),.0042,.0020,12,6)]);putc('HairPin',v,f,u_,W1(len(v),'head'),'gold',np.ones(len(v)))
    v,f,u_=merge([c[:3] for c in cards]);nrm=np.concatenate([c[3] for c in cards]);putc('Hair',v,f,u_,W1(len(v),'head'),'hair',np.ones(len(v)));OUT['Hair']['N']=nrm;OUT['Hair']['card']=np.repeat(np.arange(len(cards)),[len(c[0]) for c in cards])
s_=stage.source('s4h_hair.py',start='LS=(');exec(compile(s_.replace(LASH[0],LASH[1]),'lashes','exec'),g)
if not GIRL:
    # the beard's locks are Teb's, cut short: where they grow is fitted to this mouth
    rr=gp-eyeC;ul=rr[G('upper_lip')];lipz=ul[np.abs(ul[:,0])<.003][:,2].min();import beardline as BL;FULL=P_['hairdo']=='curls'
    fit=lambda r:np.stack([r[...,0],r[...,1],np.where(r[...,2]<0,r[...,2]*(-.0705/lipz),r[...,2])],-1)
    grows=lambda r:BL.grows(fit(r))-(.0 if FULL else .0035);length=lambda r:(.0135 if FULL else .0085)*(1+.45*np.exp(-(r[...,0]/.026)**2)*np.clip((-.080-r[...,2])/.02,0,1))
    b=dict(__name__='__main__',grows=grows,length=length)
    reuse.run('s4t_beard.py',b,[("from beardline import grows,length",""),("r=np.load('w/s3_robe.npz');t=np.load('w/s3_tunic2.npz');tf=t['Fh'];tf=tf[t['keepv'][tf].any(1)];st=np.load('w/s3_stole2.npz');clB=bvh(np.concatenate([t['X'],r['X'],st['X']]),np.concatenate([tf,r['Fh']+len(t['X']),st['Fh']+len(t['X'])+len(r['X'])]))","t=np.load('w/s3_tunic.npz');clB=bvh(t['X'],t['Fh'])"),
      ("(.0066,1.0,.0025,.0105,.35),(.0060,.88,.0056,.0085,.58),(.0076,1.02,.0075,.0095,.74)","(.0050,1.0,.0010,.0062,.22),(.0046,.95,.0022,.0054,.40),(.0056,1.05,.0032,.0062,.55)" if FULL else "(.0046,1.0,.0006,.0050,.12),(.0044,.95,.0012,.0044,.26),(.0056,1.05,.0018,.0050,.36)"),
      ("(.0036,.0022),(.0044,.0044),(.0052,.0056)","(.0034,.0010),(.0040,.0020),(.0050,.0028)"),("L=(.0175+.016*sm(.004,.024,ax))","L=(.0095+.0075*sm(.004,.024,ax))*%s"%('1.15' if FULL else '.85')),(",.0070*rng.uniform(.7,1.15),5,.13",",.0050*rng.uniform(.7,1.15),5,.13"),("6 if L>.03 else 4","4")],upto="# ---- brows: stiff")
    s_=reuse.src('s4t_beard.py',[("V=gp[u]+skN[u]*(.0006+.0012*np.clip(g_[u]/.01,0,1))","V=gp[u]+skN[u]*(.0004+.0005*np.clip(g_[u]/.01,0,1))")],start="# ---- under it all",upto="o=pickle.load(open('w/s4h.pkl','rb'))");exec(compile(s_,'cap','exec'),b)
    o=pickle.load(open('w/s4h.pkl','rb'));o.update(b['OUT']);pickle.dump(o,open('w/s4h.pkl','wb'))
