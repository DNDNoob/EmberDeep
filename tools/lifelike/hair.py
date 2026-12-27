# The hairstyles and beards: locks of hair as narrow ribbons, each grown from a root on the average head step by step: it follows the style's
# comb, falls with gravity, and rests on whatever is under it (skull, ears, shoulders). The game paints single hairs on the ribbons.
import numpy as np
from gnm import *;from lib import *;from zones import *
from mathutils.bvhtree import BVHTree;from mathutils import Vector
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
X,Y,Z=np.eye(3);sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def STYLES(V):
    c=(JT[2]+JT[3])/2;fr=lambda p:(p[...,0],-(p[...,2]-c[2]),p[...,1]-c[1])          # to the painter's frame
    lm0=landmarks(V);lm=np.stack(fr(lm0),-1);C=np.array([0,c[1]+.040,c[2]-.088])        # the middle of the skull
    sk=G('skin_exterior');q=Q[sk[Q].all(1)];ear=G('ears');qn=q[~ear[q].any(1)];tri=np.concatenate([qn[:,[0,1,2]],qn[:,[0,2,3]]])
    B=BVHTree.FromPolygons(V.tolist(),q.tolist());BS=BVHTree.FromPolygons(V.tolist(),qn.tolist());VN=vnormals(V,q)
    A=np.linalg.norm(np.cross(V[tri[:,1]]-V[tri[:,0]],V[tri[:,2]]-V[tri[:,0]]),axis=1)
    def near(p,b=B):
        a,n,_,d=b.find_nearest(Vector(p));return np.array(a),np.array(n),d
    def roots(n,keep,seed,gap,tries=40):
        """n points spread evenly over the skin where keep(points) is true"""
        r=np.random.default_rng(seed);t=r.choice(len(tri),n*tries,p=A/A.sum());u=r.random((n*tries,2));f=u.sum(1)>1;u[f]=1-u[f];T_=V[tri[t]];p=T_[:,0]+(T_[:,1]-T_[:,0])*u[:,:1]+(T_[:,2]-T_[:,0])*u[:,1:];p=p[keep(p)];out=[]
        from collections import defaultdict
        g=defaultdict(list)
        for a in p:
            k=tuple((a//gap).astype(int));o=[b for i in(-1,0,1) for j in(-1,0,1) for l in(-1,0,1) for b in g[(k[0]+i,k[1]+j,k[2]+l)]]
            if all(((a-b)**2).sum()>gap*gap for b in o):
                g[k].append(a);out.append(a)
                if len(out)==n:break
        return np.array(out)
    P_=[];F_=[];U_=[];N_=[];C_=[]
    def begin():
        nonlocal P_,F_,U_,N_,C_;P_,F_,U_,N_,C_=[],[],[],[],[]
    def end(kind):return dict(kind=kind,V=np.concatenate(P_),F=np.concatenate(F_),UV=np.concatenate(U_),N=np.concatenate(N_),C=np.concatenate(C_))
    def ribbon(pts,nrm,w,r,shade=1.,round_=.62,col=None,center=C,roll=0.):
        """pts along the lock, nrm the way its face points. shade darkens the root side"""
        n=len(pts);T_=nz(np.gradient(pts,axis=0));S=nz(np.cross(T_,nrm));Nn=np.cross(S,T_)
        if roll:S,Nn=S*np.cos(roll)+Nn*np.sin(roll),Nn*np.cos(roll)-S*np.sin(roll)
        t=np.linspace(0,1,n);b=sum(len(p) for p in P_);k=int(r.integers(0,4));flip=r.random()<.5
        P_.append(np.stack([pts-S*w[:,None]/2,pts+S*w[:,None]/2],1).reshape(-1,3));v0,v1=(k+.02)/4,(k+.98)/4
        if flip:v0,v1=v1,v0
        U_.append(np.stack([np.repeat(t,2),np.tile([v0,v1],n)],1));out=nz(pts-center);m=nz(Nn*(1-round_)+out*round_);N_.append(np.stack([nz(m-S*.35),nz(m+S*.35)],1).reshape(-1,3))
        i=np.arange(n-1)*2+b;F_.append(np.concatenate([np.stack([i,i+1,i+3],1),np.stack([i,i+3,i+2],1)]))
        d=np.clip(shade*(np.ones(n) if col is None else col),0,1);C_.append(np.stack([np.repeat(d,2),np.full(n*2,r.random())],1))
    def grow(p,d,L,segs,r,comb,h,fall=lambda t:0.,sub=2,b=B,stiff=.55):
        """a path: comb(p,n,t) is where the style wants it to go, h(t) how far off the skin it rides"""
        pts=[];nr=[];n=near(p,BS)[1];d=nz(d);m=segs*sub;p=p+n*h(0.)
        for i in range(m+1):
            t=i/m
            if i%sub==0:pts.append(p.copy());nr.append(n.copy())
            want=comb(p,n,t);g=fall(t);d=nz(d*stiff+nz(want*(1-g)-Y*g)*(1-stiff));p2=p+d*L/m;a,n2,dist=near(p2,b);hh=h((i+1)/m);s=(p2-a)@n2
            if dist<.06 and s<hh:p2=a+n2*hh
            if dist<.05:n=nz(n*.5+n2*.5)
            d=nz(d*.5+nz(p2-p)*.5);p=p2
        return np.array(pts),np.array(nr)
    tang=lambda v,n:nz(v-n*(v@n))
    ins=lambda p:inside_hairline(*fr(p));scalp=lambda e:(lambda p:ins(p)>e)
    def taper(n,w,tip=.45,root=.7):return w*np.interp(np.linspace(0,1,n),[0,.18,.7,1],[root,1,.92,tip])
    def covers(pts,low):
        """a lock that would hang over the face"""
        x,y,h_=fr(pts);return ((y<.03)&(np.abs(x)<.056)&(h_<np.where(np.abs(x)<.03,.060,.045))&(h_>low)).any()
    out={}
    # ---- short crop: swept a little forward and up on top, close at the sides
    begin();r=np.random.default_rng(3)
    for p in roots(980,scalp(-.001),31,.0054):
        x,y,h_=fr(p);top=sm(.055,.10,h_);edge=ins(p);n=near(p,BS)[1]
        L=(.015+.027*top+.011*top*sm(.03,-.01,y))*r.uniform(.8,1.2);fwd=np.array([x*2.5+r.normal(0,.25),-.10,1.])*top+np.array([0,-1.,-.25 if y>.03 else .12])*(1-top)
        j=r.normal(0,.22,3);up=.42+.35*top;pts,nr=grow(p,nz(tang(fwd,n)+n*up*1.3+j),L,3,r,lambda p,n,t:tang(fwd+j,n)+n*up*(1-t),lambda t:.0008+.009*top*np.sin(np.pi*min(1,t*.6+.05)),stiff=.6)
        ribbon(pts,nr,taper(len(pts),r.uniform(.0085,.013),.35,.85),r,shade=.80+.20*sm(-.002,.012,edge)*r.uniform(.6,1.),col=np.linspace(.70,1,len(pts)),roll=r.normal(0,.25))
    out['crop']=end('hair')
    # ---- side part: a line on the head's left, everything laid over from it
    begin();r=np.random.default_rng(4);px=.034
    def comb_part(p,n,t,s,j):
        x,y,h_=fr(p);top=sm(.045,.085,h_);side=np.array([s*1.,-.05,-.28+.25*(y<0)]);down=np.array([0,-1.,-.55]);return tang(side*top+down*(1-top)+j,n)
    for lay in range(2):
        for p in roots(560-160*lay,scalp(.000),41+lay,.0066):
            x,y,h_=fr(p);n=near(p,BS)[1];top=sm(.050,.09,h_);s=1. if x>px else -1.;ed=ins(p);front=sm(.02,-.02,y)*top
            L=(.030+.062*top*(.6 if s>0 else 1.)+.012*lay)*r.uniform(.8,1.15);j=r.normal(0,.09,3);lift=(.0025+.004*lay+.0135*front*sm(.10,.0,abs(x+.01)))*r.uniform(.7,1.2)
            front*=sm(.004,.020,abs(x-px));quiff=np.array([s*.8,.45,.35])*front;pts,nr=grow(p,nz(comb_part(p,n,0,s,j)+n*(.25+.9*front)+quiff),L,6,r,lambda p,n,t:comb_part(p,n,t,s,j)+n*.6*front*(1-t)**2,lambda t:.0010+lift*np.sin(np.pi*min(1,.10+t*.62)),fall=lambda t:.18*t)
            if covers(pts,.0):continue
            ribbon(pts,nr,taper(len(pts),r.uniform(.011,.016),.4,.8),r,shade=.62+.38*sm(-.002,.012,ed)*r.uniform(.75,1),col=np.linspace(.60,1,len(pts)),roll=r.normal(0,.12))
    out['part']=end('hair')
    # ---- long: parted near the middle, falling past the shoulders
    begin();r=np.random.default_rng(5);px=.010
    for lay in range(2):
        for p in roots(400-90*lay,scalp(.0),51+lay,.0082):
            x,y,h_=fr(p);n=near(p,BS)[1];s=1. if x>px+r.normal(0,.0015) else -1.;ed=ins(p);top=sm(.05,.09,h_);face=sm(.045,.0,y);j=r.normal(0,.06,3)
            tip=lm0[8][1]-.120+r.normal(0,.026);L=max(.05,(p[1]-tip)+abs(x)*.0+.055*top*r.uniform(.8,1.1));bk=-.42 if y>.03 else -.30
            def comb(p,n,t,s=s,j=j):
                x,y,h_=fr(p);a=x*s;fw=sm(.055,.0,y)
                over=np.array([s,.0,-.42*fw-.10]);fall_=np.array([s*np.interp(a,[.06,.082,.10],[.55,.03,-.10]),-1.,-.30*fw*sm(-.03,.02,h_)+(.55 if y<.05 else -.55)*sm(-.105,-.125,h_)])
                tp=sm(.050,.088,h_)*sm(.088,.066,a);v=over*tp+fall_*(1-tp);return tang(v,n)+j if h_>-.09 else v+j
            rd=(.0022+.0050*lay+.0035)*r.uniform(.7,1.2)
            pts,nr=grow(p,nz(comb(p,n,0)+n*(.30 if top>.3 else .08)),L,15,r,comb,lambda t:.0010+rd*sm(0,.22,t)+.004*sm(.3,.8,t),fall=lambda t:.25+.6*sm(.2,.6,t),stiff=.62)
            if covers(pts,-.10):continue
            wv=np.sin(np.linspace(0,1,len(pts))*r.uniform(5,8)+r.uniform(0,6))*np.linspace(0,1,len(pts))**1.5*.0045;Tn=nz(np.gradient(pts,axis=0));pts=pts+np.cross(Tn,nr)*wv[:,None]
            ribbon(pts,nr,taper(len(pts),r.uniform(.015,.022),.35,.62),r,shade=(.60+.40*sm(-.002,.012,ed))*(.72+.28*lay)*r.uniform(.82,1),col=np.interp(np.linspace(0,1,len(pts)),[0,.12,.45,.62,1],[.62,1,.9,.72,.9]),round_=.55,roll=r.normal(0,.10))
    out['long']=end('hair')
    # ---- curls: loose coils standing off the head
    begin();r=np.random.default_rng(6)
    for p in roots(540,scalp(.000),61,.0074):
        x,y,h_=fr(p);n=near(p,BS)[1];ed=ins(p);o=nz(n*.8+nz(p-C)*.4+r.normal(0,.22,3)+Y*.05);H_=(.026+.030*sm(.0,.09,h_))*r.uniform(.75,1.2)*(.55+.45*sm(0,.02,ed));turns=r.uniform(1.6,2.6);ph=r.uniform(0,6.3);e1=nz(np.cross(o,Y+.01*X));e2=np.cross(o,e1);k=11;t=np.linspace(0,1,k);R_=r.uniform(.0050,.0085)*np.interp(t,[0,.25,1],[.3,1,.85]);hand=1 if r.random()<.5 else -1
        a=ph+hand*t*turns*2*np.pi;pts=p+o*(t*H_)[:,None]+e1*(np.cos(a)*R_)[:,None]+e2*(np.sin(a)*R_)[:,None]-Y*(t**2*H_*.22)[:,None]
        for i in range(k):
            q_,nn,d=near(pts[i],BS)
            if (pts[i]-q_)@nn<.0015:pts[i]=q_+nn*.0015
        rad=e1*np.cos(a)[:,None]+e2*np.sin(a)[:,None];ribbon(pts,rad,taper(k,r.uniform(.0075,.0105),.6,.9),r,shade=r.uniform(.8,1.),col=np.linspace(.34,1,k),round_=.45)
    out['curls']=end('hair')
    # ---- top bun: everything drawn up tight to a knot at the back of the crown
    begin();r=np.random.default_rng(7);kn=C+nz(np.array([0,.80,-.52]))*.0;a,n,_=near(C+nz(np.array([0,.86,-.50]))*.2,BS);K=a+n*.020;kn=n
    for p in roots(420,scalp(-.001),71,.0084):
        nn=near(p,BS)[1];ed=ins(p);D_=np.linalg.norm(p-a);L=D_*1.10
        if D_<.02:continue
        lift=.0012+.0035*r.random();j=r.normal(0,.03,3);pts,nr=grow(p,nz(tang(a-p,nn)+j+nn*.05),L,7,r,lambda p,n,t:tang(a+kn*.006-p,n)+j*(1-t),lambda t:.0008+lift*np.sin(np.pi*min(1,.15+t*.9))+.004*t**3,b=BS,stiff=.35)
        ribbon(pts,nr,taper(len(pts),r.uniform(.011,.016),.35,.9),r,shade=.62+.38*sm(-.002,.012,ed)*r.uniform(.8,1),col=np.linspace(.72,1,len(pts)))
    e1=nz(np.cross(kn,X));e2=np.cross(kn,e1)
    for i in range(120):       # the knot: locks wound over a flattened ball
        ph=r.uniform(0,6.3);th0=r.uniform(-.9,1.1);k=9;t=np.linspace(0,1,k);az=ph+t*r.uniform(1.6,2.8);el=th0+.75*np.sin(t*np.pi+ph)*.7;R_=.0265*r.uniform(.90,1.04);o=(e1*np.cos(az)[:,None]+e2*np.sin(az)[:,None])*np.cos(el)[:,None]+kn*(np.sin(el)*.82)[:,None];pts=K+o*R_
        ribbon(pts,nz(o),taper(k,r.uniform(.009,.013),.5,.6),r,shade=r.uniform(.72,1.),round_=.75,center=K,col=np.interp(np.sin(el),[-1,-.2,1],[.35,.8,1]))
    for i in range(16):        # a few wisps that got away at the nape and temples
        s=1 if i%2 else -1;y0=c[2]-.035-r.uniform(0,.012) if i<8 else c[2]-.16;hgt=c[1]+(.012 if i<8 else -.045)+r.normal(0,.006);h=BS.ray_cast(Vector((s*.3 if i<8 else s*r.uniform(.005,.04),hgt,y0 if i<8 else y0-.2)),Vector((-s,0,0)) if i<8 else Vector((0,0,1)),.4)
        if h[0] is None:continue
        p=np.array(h[0]);pts,nr=grow(p,np.array([0,-1,.2]),r.uniform(.03,.055),6,r,lambda p,n,t:np.array([s*.12,-1,.12]),lambda t:.0010+.004*t,fall=lambda t:.5);ribbon(pts,nr,taper(len(pts),.0035,.3,.6),r)
    out['bun']=end('hair')
    # ---- beards
    mz=lm[60:68,2].mean();mw=np.abs(lm[[48,54],0]).mean();lipm=G('upper_lip')|G('lower_lip');lt=BVHTree.FromPolygons(V.tolist(),q[lipm[q].any(1)].tolist())
    offlip=lambda p,g:np.array([lt.find_nearest(Vector(a))[3]>g for a in p]) if len(p) else np.zeros(0,bool)
    def beard_zone(p):
        x,y,h_=fr(p);ax=np.abs(x);return (h_<beard_line(ax,lm)-.002)&(h_>lm[8,2]-.014+.25*np.clip(y-.03,0,1))&(y<.088)
    def tache(p):
        x,y,h_=fr(p);ax=np.abs(x);return (h_<lm[33,2]-.0015-.12*ax)&(h_>mz-.006)&(ax<mw+.0015)&(y<.03)
    def comb_b(p,n,t):
        x,y,h_=fr(p);s=np.sign(x);m=(h_>mz+.001)&(abs(x)<mw+.004)
        return tang(np.array([s*.95,-1,.0]) if m else np.array([x*3.,-1.,.25*sm(.05,.0,y)]),n)
    def fuzz(zone,n,gap,seed,ln,tries=160):
        r=np.random.default_rng(seed)
        for p in roots(n,lambda p:zone(p)&offlip(p,.0018),seed,gap,tries):
            x,y,h_=fr(p);nn=near(p,BS)[1];m=(h_>mz)&(abs(x)<mw+.004);chin=sm(.03,.0,abs(x))*sm(mz-.012,mz-.03,h_);fade=sm(0,.012,beard_line(abs(x),lm)-h_) if not m else 1.
            L=(ln[0] if m else (ln[1]+ln[2]*chin)*(.45+.55*fade)*(1-.45*sm(.03,.07,y)))*r.uniform(.8,1.2);j=r.normal(0,.12,3);pts,nr=grow(p,nz(comb_b(p,nn,0)+nn*.55+j),L,3,r,lambda p,n,t:comb_b(p,n,t)+j+n*.10,lambda t:.0004+(.0035 if m else .0045)*np.sin(np.pi*min(1,.05+t*.55)),stiff=.5)
            if not m or True:
                e=pts[-1];dl=lt.find_nearest(Vector(e))[3]
                if m and dl<.0008 and e[1]-c[1]<mz+.001:continue
            ribbon(pts,nr,taper(len(pts),r.uniform(.0062,.0092),.5,.9),r,shade=r.uniform(.8,1),col=np.linspace(.66,1,len(pts)),round_=.35,roll=r.normal(0,.3))
    begin();fuzz(tache,170,.0021,81,(.0115,.012,0),1500);out['mustache']=end('beard')
    begin();fuzz(lambda p:beard_zone(p),900,.0036,82,(.0125,.0135,.0105));out['beard']=end('beard')
    return out
