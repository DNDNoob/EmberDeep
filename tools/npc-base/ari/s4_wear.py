# Stage 4 for Aritea and Ezonai: what is sewn, strapped and worn on top of the cloth, then their hair and lashes.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import reuse,json
g_=reuse.run('s4_wear.py',{'__name__':'__main__'},[("for k in WHO['wear']}","for k in %r}"%(P_['garments'],))],upto='# ---------------- head wrap')
g_.update(reuse.run('s4_wear.py',g_,start='def torus(',upto="ears=G('ears')"));g_.update(reuse.run('s4_wear.py',g_,start='def ribbon(',upto="v,f,u=ribbon('neck'"))
globals().update({k:v for k,v in g_.items() if not k.startswith('__')})
J=json.load(open('w/joints.json'));NZ_=J['rest']['neck_01'][2];WZ=P_['waist'];GSK=np.where(G('skin_exterior'))[0];gT=cKDTree(gp[GSK]);girl=ME=='aritea'
if ME=='ezonai':
    # the shirt's tail hangs outside the trousers
    for _ in range(2):
        t_=gar['tail'];n_=0
        for k_,d_ in(('trousers',.006),):
            B_=bvh(gar[k_]['X'],gar[k_]['Fh'])
            for i,x in enumerate(t_['X']):
                p,n,_f,_d=B_.find_nearest(Vector(x),.06)
                if p is not None and (Vector(x)-p).dot(n)<d_:t_['X'][i]=x+np.array(n)*(d_-(Vector(x)-p).dot(n));n_+=1
        print('tail moved off the trousers',n_)
    t_['X']=lap(t_['X'],t_['Fh'],2,mask=t_['X'][:,2]<P_['waist']-.02);np.savez('w/s3_tail.npz',**t_)
if ME=='ezonai':
    # where the shirt's tail hangs over the thighs it moves just as the trousers under it do, so a step never shows through
    g_t,g_r=gar['tail'],gar['trousers'];d_,i_=cKDTree(g_r['X']).query(g_t['X'],k=12);wt=lap(g_r['w'][i_].mean(1),g_t['Fh'],10);q=np.clip((P_['waist']-.02-g_t['X'][:,2])/.10,0,1)[:,None];w0_=np.zeros_like(wt);w0_[:,bi['pelvis']]=1;g_t['w']=w0_*(1-q)+wt*q;np.savez('w/s3_tail.npz',**g_t)
    # the trouser legs are tucked into the boots
    t_=gar['trousers'];lb=[f for f in P['F'] if Cp[list(f)][:,2].max()<.60];B_=bvh(Cp,lb);X_=t_['X']
    for i in np.where(X_[:,2]<.455)[0]:
        p,n,_f,_d=B_.find_nearest(Vector(X_[i]));q=np.clip((.455-X_[i,2])/.065,0,1);q=q*q*(3-2*q);X_[i]=X_[i]*(1-q)+(np.array(p)+np.array(n)*.008)*q
    np.savez('w/s3_trousers2.npz',**t_)
top=gar[P_['garments'][0]];topB=bvh(top['X'],top['Fh'])
def flip(v,f,u,out):
    """faces turned to look away from out(v)"""
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);m=v[f].mean(1)
    return (v,f[:,::-1],u[:,::-1]) if (fn*(m-out(m))).sum()<0 else (v,f,u)
def tube_(P,r,M=6,close=False,sq=1.):
    """a cord along points P; r a number or one per point"""
    P=np.asarray(P,float);n=len(P);T_=nz(np.roll(P,-1,0)-np.roll(P,1,0)) if close else nz(np.gradient(P,axis=0));r=np.broadcast_to(r,(n,));u_=np.array([.13,.21,1.]);e1=nz(np.cross(T_,u_));e2=np.cross(T_,e1);R=np.stack([P+(e1*np.cos(a)+e2*np.sin(a)*sq)*r[:,None] for a in np.linspace(0,2*np.pi,M,endpoint=False)],1)
    v,f,u=grid(R,cu=True,cv=close);L=np.linalg.norm(np.diff(P,axis=0),axis=1).sum();u=u*[1,L/(2*np.pi*r.mean()*1.2)];return flip(v,f,u,lambda m:P[cKDTree(P).query(m)[1]])
def necks(v):
    d,i=gT.query(v,k=6);return GW[GSK][i].mean(1)
def cuffs(back,wd,mat_,tile):
    """a band sewn round each sleeve near its end; back: how far from the end its middle sits, wd: its width"""
    L=[]
    for sg,sd in((1,'l'),(-1,'r')):
        A_,B_=np.array(J['posed']['lowerarm_'+sd]),np.array(J['posed']['hand_'+sd]);ax=nz(B_-A_);m=(top['X'][:,0]*sg>.12)&(top['a']>.55);t_=(top['X'][m]-A_)@ax;end=np.percentile(t_,99.5);c=A_+ax*(end-back);q=top['X'][m];c=c+nz(ax)*0;near=np.abs((q-c)@ax)<wd;c=q[near].mean(0);c=c-ax*((c-A_)@ax-(end-back))
        e1=nz(np.cross(ax,[0,1,.2]));e2=np.cross(ax,e1);ph_=np.linspace(0,2*np.pi,40,endpoint=False);D_=np.outer(np.cos(ph_),e1)+np.outer(np.sin(ph_),e2);R=[]
        for h in np.linspace(-wd/2,wd/2,5):
            r=[]
            for d in D_:
                o=c+ax*h;x=topB.ray_cast(Vector(o+d*.12),Vector(-d),.12);r.append(.12-x[3] if x[0] is not None else .03)
            R.append(r)
        r=np.array(R).max(0)
        for _ in range(3):r=np.maximum(r,.5*r+.25*(np.roll(r,1)+np.roll(r,-1)))
        for _ in range(4):r=.5*r+.25*(np.roll(r,1)+np.roll(r,-1))
        G_=np.array([c+ax*h+D_*(r+o)[:,None] for h,o in((-wd/2-.0005,-.004),(-wd/2,.0014),(-wd/2+.003,.0026),(wd/2-.003,.0026),(wd/2,.0014),(wd/2+.0005,-.006))]);v,f,u=grid(G_,cu=True);L.append(flip(v,f,u*tile,lambda m_,c=c,ax=ax:c+np.outer((m_-c)@ax,ax)))
    v,f,u=merge(L);put('Cuffs',v,f,u,wfrom(v,top),mat_)
# the neck opening's edge, by angle round the neck
b,be=border(top['Fh'],len(top['X']));lp=[l for l in loops(be) if len(l)>30 and top['X'][l][:,2].mean()>NZ_-.12 and abs(top['X'][l][:,0].mean())<.03];nl_=max(lp,key=len);NE=top['X'][nl_];cy=-.022
def neck_r(th,z_):
    d=Vector((np.sin(th),-np.cos(th),0));h=skB.ray_cast(Vector((0,cy,z_)) +d*.3,-d,.3);return np.linalg.norm(np.array(h[0])[:2]-[0,cy])
print('neck opening',len(nl_),NE.min(0).round(3),NE.max(0).round(3))
hull_={}
def hull(phi,z_,B,cy_=-.05):
    d=Vector((np.sin(phi),-np.cos(phi),0));r=B.ray_cast(Vector((0,cy_,z_))+d*.5,-d,.5);return np.linalg.norm(np.array(r[0])[:2]-[0,cy_]) if r[0] is not None else .13
def waist(zs,parts,NA=96):
    V_,F_=[],[];n=0
    for k in parts:
        g=gar[k];m=(g['a']<.01)[g['Fh']].all(1);V_.append(g['X']);F_.append(g['Fh'][m]+n);n+=len(g['X'])
    B=bvh(np.concatenate(V_),np.concatenate(F_));ph=np.linspace(0,2*np.pi,NA,endpoint=False);H=np.array([[hull(a,z_,B) for a in ph] for z_ in zs]).max(0)
    for _ in range(3):H=np.maximum(H,.25*np.roll(H,1)+.5*H+.25*np.roll(H,-1))
    for _ in range(6):H=.25*np.roll(H,1)+.5*H+.25*np.roll(H,-1)
    return ph,H
wW=lambda n:W1(n,'spine_01')*.35+W1(n,'spine_02')*.65
def band(ph,H,prof,cy_=-.05,tile=(1,1)):
    R=np.array([np.stack([(H+d)*np.sin(ph),cy_-(H+d)*np.cos(ph),np.full(len(ph),z_)],1) for d,z_ in prof]);v,f,u=grid(R,cu=True);return flip(v,f,u*list(tile),lambda m:np.stack([0*m[:,0],0*m[:,0]+cy_,m[:,2]],1))
th0=np.arctan2(NE[:,0],-(NE[:,1]-cy));o_=np.argsort(th0);
def edge(th):
    """the opening's edge point in direction th"""
    t=np.r_[th0[o_]-2*np.pi,th0[o_],th0[o_]+2*np.pi];q=np.concatenate([NE[o_]]*3);return np.stack([np.interp(th,t,q[:,k]) for k in range(3)],-1)
if girl:
    # a standing collar, open in a narrow V at the throat
    NA=72;R=[];s_=np.linspace(0,1,NA);prof=[(-.10,.0045),(0,.0065),(.35,.0068),(.7,.0068),(.97,.0066),(1.02,.0045),(.97,.0022),(.6,.0022),(.1,.0022)]
    for t,o in prof:
        g_ap=.035+.36*max(t,0)**1.2;th=g_ap+(2*np.pi-2*g_ap)*s_;E=edge(np.where(th>np.pi,th-2*np.pi,th));zt=NZ_+.040+.014*(1-np.cos(th))/2-.006*np.exp(-(np.minimum(th,2*np.pi-th)/.5)**2);row=[]
        for a,e,z1 in zip(th,E,zt):
            z_=e[2]+(z1-e[2])*max(t,0) if t>=0 else e[2]-.008;rt=neck_r(a,min(z1,z_+.0));re=np.hypot(e[0],e[1]-cy);q=np.clip(t,0,1)**.55;r_=max(re*(1-q)+(rt+.004)*q,rt+.002)+o;r_=re+o+.004 if t<0 else r_;row.append([np.sin(a)*r_,cy-np.cos(a)*r_,z_])
        R.append(np.array(row))
    R=np.array(R)
    for _ in range(4):R[:,1:-1]=.5*R[:,1:-1]+.25*(R[:,2:]+R[:,:-2])
    v,f,u=grid(R);v,f,u=flip(v,f,u,lambda m:np.stack([0*m[:,0],0*m[:,0]+cy,m[:,2]],1)) if False else (v,f,u);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);
    if (fn[:NA*2]*(v[f[:NA*2]].mean(1)-[0,cy,NZ_])).sum()<0:f,u=f[:,::-1],u[:,::-1]
    put('Collar',v,f,u*[9,1.5],necks(v),'wool');topR=R[4]*.5+R[5]*.5;put('CollarCord',*(c:=tube_(topR+[0,0,.0008],.0017,5)),necks(c[0]),'gold')
    e=(R[1][0]+R[1][-1])/2;d_=nz(np.array([0,-1,.25]));dv=[torus(e+d_*.003+np.array([0,0,-.004]),d_,np.array([0,0,1.]),.0060,.0016,14,5)];put('Clasp',*(c:=merge(dv)),necks(c[0]),'gold')
    # the waist seam's narrow woven belt, and braid at the cuffs
    ph,H=waist(np.linspace(WZ-.012,WZ+.012,5),('gown','skirt'));v,f,u=band(ph,H,[(-.004,WZ+.0135),(.0025,WZ+.0135),(.0045,WZ+.009),(.0045,WZ-.007),(.0025,WZ-.0115),(-.004,WZ-.0115)]);put('Belt',v,f,u*[18,1],wW(len(v)),'braid')
    cuffs(.014,.021,'braid',[7,1])
else:
    # the shirt's narrow neck band, and the lace across its opening
    v,f,u=ribbon('neck',top['X'],top['Fh'],lambda p:p[:,2].mean()>NZ_-.12 and abs(p[:,0].mean())<.03,.013,rows=3,lift=.0032);put('NeckBand',v,f,u*[1,.5],necks(v)*.5+wfrom(v,top)*.5,'linen2')
    cuffs(.013,.020,'linen2',[4,.5])
    fr=NE[(NE[:,1]<cy-.03)&(np.abs(NE[:,0])<.045)];L_=fr[fr[:,0]>0];R_=fr[fr[:,0]<=0];lo=fr[:,2].min();hi=lo+.085;print('lace',lo,hi)
    def side(S,z_):
        q=S[np.argmin(np.abs(S[:,2]-z_))].copy();sg=1 if S is L_ else -1;p,n,_,_d=topB.find_nearest(Vector(q+[sg*.007,-.004,0]));n=np.array(n);n=n if n[1]<0 else -n;return np.array(p)+n*.0042
    zs=[lo+.012,lo+.034,lo+.056];cr=[]
    for k in range(3):
        a,c=side(L_,zs[k]),side(R_,zs[k]);cr.append(tube_(np.array([a+(c-a)*t+np.array([0,-.003*np.sin(np.pi*t),0]) for t in np.linspace(0,1,7)]),.0014,5))
        if k<2:
            for A_,B_ in((side(L_,zs[k]),side(R_,zs[k+1])),(side(R_,zs[k]),side(L_,zs[k+1]))):cr.append(tube_(np.array([A_+(B_-A_)*t+np.array([0,-.004*np.sin(np.pi*t),0]) for t in np.linspace(0,1,7)]),.0014,5))
    for S,dx in((L_,.012),(R_,-.010)):
        a=side(S,zs[2]);P3=[]
        for t in np.linspace(0,1,10):
            q=a+np.array([dx*t,-.006,-.075*t]);p,n,_,_d=topB.find_nearest(Vector(q));n=np.array(n);n=n if n[1]<0 else -n;P3.append(np.array(p)+n*(.0040))
        cr.append(tube_(np.array(P3),.0014,5))
    v,f,u=merge(cr);put('Lace',v,f,u,wfrom(v,top),'leather')
    # belt, buckle and the belt's loose end
    ph,H=waist(np.linspace(WZ-.020,WZ+.020,7),('tunic','tail'),120);hw=.021;v,f,u=band(ph,H,[(-.004,WZ+hw-.0015),(.0035,WZ+hw),(.0058,WZ+hw-.003),(.0062,WZ),(.0058,WZ-hw+.003),(.0035,WZ-hw),(-.004,WZ-hw+.0015)]);put('Belt',v,f,u*[6,.3],wW(len(v)),'leather')
    def on(phi,z_,d):
        r=np.interp(phi%(2*np.pi),np.r_[ph,2*np.pi],np.r_[H,H[0]])+d;return np.array([r*np.sin(phi),-.05-r*np.cos(phi),z_])
    c=.10;w_=.020/.16;sq=[on(c+w_*np.sign(np.cos(a))*min(1,abs(np.cos(a))*1.35),WZ+.027*np.sign(np.sin(a))*min(1,abs(np.sin(a))*1.35),.0095) for a in np.linspace(0,2*np.pi,28,endpoint=False)]
    bk=[tube_(np.array(sq),.0026,6,close=True),tube_(np.array([on(c-w_+w_*2.05*t,WZ,.0095+.0025*np.sin(np.pi*t)) for t in np.linspace(0,1,7)]),.0020,6)];v,f,u=merge(bk);put('Buckle',v,f,u,wW(len(v)),'brass')
    R=[]
    for z_,d in((hw-.003,.0062),(hw-.004,.0095),(0,.0100),(-hw+.004,.0095),(-hw+.003,.0062)):R.append(np.array([on(c+w_*1.0+t*.50,WZ+z_*(1 if t<.9 else 1-(t-.9)*7.5)-.004*t,d) for t in np.linspace(0,1,12)]))
    v,f,u=grid(np.array(R));v,f,u=flip(v,f,u,lambda m:m*[0,0,1]+[0,-.05,0]);put('BeltEnd',v,f,u*[1,.3],wW(len(v)),'leather')
# ---------------- shoes ----------------
import bmesh
def shoe(BT,off,vox):
    """both feet up to height BT as smooth shoes: thickened until the toes run together, then remeshed as one skin. returns points, faces, weights"""
    F=np.array([f for f in P['F'] if Cp[list(f)][:,2].max()<BT+.03]);F,uu=compact(F);bv=Cp[uu].copy();n=vnormals(bv,F);v=bv+n*np.interp(bv[:,2],*off)[:,None];parts_=[]
    for sg in(1,-1):
        k=(v[F][:,:,0].mean(1)*sg)>0;f1,u1=compact(F[k]);me=bpy.data.meshes.new('b');me.from_pydata(v[u1].tolist(),[],f1.tolist());o=bpy.data.objects.new('b',me);bpy.context.scene.collection.objects.link(o)
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
        m_=o.modifiers.new('r','REMESH');m_.mode='VOXEL';m_.voxel_size=vox;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();q=np.array([x.co[:] for x in e.vertices]);qf=[tuple(p.vertices) for p in e.polygons];qf=np.array([f_ for f_ in qf if len(f_)==4]);bpy.data.objects.remove(o)
        low=q[:,2]<.11;q=lap(q,qf,12,mask=low);nq=vnormals(q,qf);q[(nq[:,2]<-.35)&(q[:,2]<.06),2]=q[:,2].min();q=lap(q,qf,4);t_=q[qf][:,:,2].max(1)<BT+.012;qf,u2=compact(qf[t_]);parts_.append((q[u2],qf))
    v=np.concatenate([a for a,_ in parts_]);F=np.concatenate([parts_[0][1],parts_[1][1]+len(parts_[0][0])]);return v,F,lap(W[uu][cKDTree(bv).query(v,k=4)[1]].mean(1),F,4)
if girl:
    v,F,sw_=shoe(.092,([0,.03,.06,.12],[.010,.010,.008,.006]),.0075);n=vnormals(v,F);v=v-n*.0028;v[:,2]=np.maximum(v[:,2],.001);b,be=border(F,len(v))
    for l in loops(be):v[l,2]=.094;smooth_loop(v,l,12)
    put('Slippers',v,F,np.stack([v[F][:,:,0]*4,v[F][:,:,1]*4],-1),sw_,'leather')
else:
    BT=.385;SO=.020;v,F,bW=shoe(BT,([0,.06,.10,.2,.4],[.013,.013,.017,.018,.021]),.0105);n=vnormals(v,F);z_=v[:,2]
    wr=np.sin(z_*150+6*noise3(v,.05,3))*np.exp(-((z_-.135)/.045)**2)*.0030+.0020*noise3(v,.035,4,2)*(z_>.07);v=v+n*(wr-.0035*(z_<.10))[:,None];b,be=border(F,len(v))
    for l in loops(be):v[l,2]=BT+.004;smooth_loop(v,l,12)
    v[:,2]=SO+np.maximum(v[:,2],0)*(1-SO/BT);
    put('Boots',v,F,np.stack([np.arctan2(v[F][:,:,0]-np.sign(v[F][:,:,0])*.19,v[F][:,:,1])*.35,v[F][:,:,2]*2.2],-1),bW,'leather2')
    so=[];sw=[]
    for sg in(1,-1):
        m=(v[:,0]*sg>0)&(v[:,2]<SO+.022);q=v[m];c=np.array([q[:,0].mean(),(q[:,1].min()+q[:,1].max())/2]);NA=60;ph_=np.linspace(0,2*np.pi,NA,endpoint=False);ln=(q[:,1].max()-q[:,1].min())/2
        # the sole's outline: how far the boot reaches in each direction
        r=np.array([((q[:,:2]-c)@np.array([np.cos(a),np.sin(a)])).max() for a in ph_]);r=.5*r+.25*(np.roll(r,1)+np.roll(r,-1));O=[]
        for k in range(NA):
            a=ph_[k];da=(np.roll(r,-1)[k]-np.roll(r,1)[k])/(ph_[1]*2);O.append(c+r[k]*np.array([np.cos(a),np.sin(a)])+da*np.array([-np.sin(a),np.cos(a)]))
        O=np.array(O);d=nz(O-c);heel=np.clip((O[:,1]-(c[1]+ln*.25))/.02,0,1);arch=np.exp(-((O[:,1]-c[1]-ln*.12)/.035)**2)*.0045
        R=[np.c_[O-d*.012,np.full(NA,SO+.010)],np.c_[O+d*.0035,np.full(NA,SO+.007)],np.c_[O+d*.0040,np.full(NA,SO+.001)],np.c_[O+d*(.0015-.002*heel[:,None]),0*O[:,0]+.006+arch],np.c_[O+d*(.0010-.002*heel[:,None]),0*O[:,0]+.0004+arch],np.c_[O*.02+c*.98,0*O[:,0]+.002]]
        a_=grid(np.array(R),cu=True);so.append(flip(*a_,lambda m,c=c:np.c_[np.tile(c,(len(m),1)),0*m[:,0]+.02]));sw.append(W1(NA*len(R),'foot_l' if sg>0 else 'foot_r')*.0+W1(NA*len(R),'foot_l' if sg>0 else 'foot_r'))
        # toes bend with the ball of the foot
        bl='ball_l' if sg>0 else 'ball_r'
        if bl in bi:t=np.clip((c[1]-ln*.35-so[-1][0][:,1])/.03,0,1)[:,None];sw[-1]=sw[-1]*(1-t)+W1(len(t),bl)*t
    v2,f2,u2=merge(so);put('Soles',v2,f2,u2,np.concatenate(sw),'sole')
    # a strap round each ankle
    st=[];sB=bvh(v,F)
    for sg in(1,-1):
        q=v[(v[:,0]*sg>0)&(np.abs(v[:,2]-.145)<.012)];c=q.mean(0);PP=[]
        for a in np.linspace(0,2*np.pi,28,endpoint=False):
            d=np.array([np.cos(a),np.sin(a),0]);h=sB.ray_cast(Vector(np.array([c[0],c[1],.150-.012*np.sin(a)*-1])+d*.2),Vector(-d),.2);PP.append(np.array(h[0])+d*.0015 if h[0] is not None else c+d*.05)
        PP=np.array(PP);
        for _ in range(3):PP=.5*PP+.25*(np.roll(PP,1,0)+np.roll(PP,-1,0))
        dd=nz((PP-c)*[1,1,0]);R=np.array([PP+dd*o+[0,0,h] for o,h in((-.003,.0085),(.0028,.0080),(.0034,0),(.0028,-.0080),(-.003,-.0085))]);st.append(flip(*grid(R,cu=True),lambda m,c=c:np.c_[np.tile(c[:2],(len(m),1)),m[:,2]]));
    v3,f3,u3=merge(st);w3=bW[cKDTree(v).query(v3)[1]];put('BootStraps',v3,f3,u3*[5,.3],w3,'leather')
pickle.dump(OUT,open('w/s4.pkl','wb'))
