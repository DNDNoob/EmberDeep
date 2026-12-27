# Stage 3: robe, tunic or skirt, draped by Blender's cloth simulation while the arms come down from the rest pose.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import sys,time;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *;from who import *;import bpy,pickle
from mathutils.bvhtree import BVHTree
from mathutils import Vector
s=np.load('w/s2.npz');P=pickle.load(open('w/s2.pkl','rb'));C,Cp,W=s['C'],s['Cp'],s['W'];bones=[str(b) for b in s['bones']];bi={b:i for i,b in enumerate(bones)}
AF=np.array([f for f in P['faces']]);part=sys.argv[1]
bodyF=AF[s['body'][AF].all(1)]
sc=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
RIGGED=part in('robe','tunic')
if RIGGED:
    with bpy.data.libraries.load('w/s1.blend') as (a_,b_):b_.objects=[n for n in a_.objects if n in('Rig',) or 'rig' in n.lower() or 'game' in n.lower() or n.endswith('.rig')] or list(a_.objects)
    rig=next(o for o in b_.objects if o and o.type=='ARMATURE');sc.collection.objects.link(rig)
    from mathutils import Matrix,Quaternion
    MB=s['MB']
    for i,b in enumerate(bones):
        pb=rig.pose.bones[b];pb.rotation_mode='QUATERNION'
    NP=22
    for pb in rig.pose.bones:pb.keyframe_insert('rotation_quaternion',frame=1);pb.keyframe_insert('location',frame=1)
    order=[]
    def rec(pb):
        order.append(pb)
        for c in pb.children:rec(c)
    for pb in rig.pose.bones:
        if pb.parent is None:rec(pb)
    for pb in order:
        pb.matrix=Matrix(MB[bi[pb.name]].tolist())@rig.data.bones[pb.name].matrix_local;bpy.context.view_layer.update()
    for pb in rig.pose.bones:pb.keyframe_insert('rotation_quaternion',frame=NP);pb.keyframe_insert('location',frame=NP)
def skin(o,w):
    for i,b in enumerate(bones):
        ii=np.where(w[:,i]>1e-3)[0]
        if len(ii):
            g=o.vertex_groups.new(name=b)
            for j in ii:g.add([int(j)],float(w[j,i]),'REPLACE')
    m=o.modifiers.new('arm','ARMATURE');m.object=rig
def obj(n,V,F):
    m=bpy.data.meshes.new(n);m.from_pydata(V.tolist(),[],F.tolist());o=bpy.data.objects.new(n,m);sc.collection.objects.link(o);return o
def collider(n,V,F,out=.004,w=None):
    o=obj(n,V,F)
    if w is not None:skin(o,w)
    o.modifiers.new('c','COLLISION');o.collision.thickness_outer=out;o.collision.thickness_inner=.02;o.collision.cloth_friction=12;return o
def sim(n,V,F,pin,frames=45,shrink=0,bend=.5,tens=15,mass=.3,selfc=True,sew=None,pressure=0,damp=5,w=None):
    o=obj(n,V,F)
    if w is not None:skin(o,w)
    g=o.vertex_groups.new(name='pin')
    for i in np.where(pin>0)[0]:g.add([int(i)],float(pin[i]),'REPLACE')
    md=o.modifiers.new('Cloth','CLOTH');c=md.settings;c.quality=6;c.mass=mass;c.tension_stiffness=tens;c.compression_stiffness=tens;c.shear_stiffness=5;c.bending_stiffness=bend;c.tension_damping=damp;c.compression_damping=damp;c.shear_damping=damp;c.air_damping=1.5
    c.vertex_group_mass='pin';c.pin_stiffness=1;c.shrink_min=shrink
    k=md.collision_settings;k.collision_quality=4;k.distance_min=.003;k.use_self_collision=selfc;k.self_distance_min=.003;k.self_friction=5
    md.point_cache.frame_start=1;md.point_cache.frame_end=frames;t=time.time()
    for f in range(1,frames+1):sc.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg).to_mesh();a=np.empty(len(e.vertices)*3);e.vertices.foreach_get('co',a);print(n,'verts',len(V),'sim',round(time.time()-t,1),'s moved',np.linalg.norm(a.reshape(-1,3)-V,axis=1).mean().round(4));return a.reshape(-1,3)
def body_weights(X,Cp=Cp):
    B=BVHTree.FromPolygons([tuple(x) for x in Cp],[tuple(f) for f in bodyF.tolist()]);w=np.zeros((len(X),len(bones)))
    for i,x in enumerate(X):
        p,n,fi,d=B.find_nearest(Vector(x));f=bodyF[fi];dd=1/(np.linalg.norm(Cp[f]-np.array(p),axis=1)+1e-4);w[i]=(W[f]*dd[:,None]).sum(0)/dd.sum()
    return w
def nudge_out(X,F,d,Bv,Bf):
    """push cloth that ended inside the body back out to d meters"""
    B=BVHTree.FromPolygons([tuple(x) for x in Bv],[tuple(f) for f in Bf.tolist()]);c=0
    for i,x in enumerate(X):
        p,n,fi,_=B.find_nearest(Vector(x),.05)
        if p is None:continue
        h=(Vector(x)-p).dot(n)
        if h<d:X[i]+=np.array(n)*(d-h);c+=1
    return X,c
arm_t=lambda i:None
sh={k:np.array([Cp[(W[:,bi['upperarm_'+k]]>.5),2].max()]) for k in'lr'}
# distance down the arm for every rest vertex: from the shoulder joint, along the A-pose arm
def armdist(Cr):
    import bpy as b
    out=np.zeros(len(Cr))
    return out
rigb=np.load('w/arms.npz') if False else None
if part in('robe','tunic'):
    T=s['tights'];F=AF[T[AF].all(1)]
    z=C[F][:,:,2]
    # rest-pose arm: how far out from the shoulder joint (x is enough in the A-pose)
    armw=W[:,[bi[b+x] for b in('upperarm_','lowerarm_','hand_') for x in'lr']].sum(1)
    # helper vertices have weights of their own
    ax=np.abs(C[:,0])
    keep=(z.min(1)>.90)|(ax[F].min(1)>.25)
    end=.44 if part=='robe' else .515
    keep&=~(ax[F].mean(1)>end)&(z.max(1)<1.385)
    F=F[keep];F,u=compact(F);V=C[u].copy();R=C[u];w0=W[u]
    a=np.clip((np.abs(R[:,0])-.17)/(end-.17),0,1)*(armw[u]>.5)       # 0 at the shoulder, 1 at the cuff
    n=vnormals(V,F)
    base=.012 if part=='robe' else .004
    flare=.040 if part=='robe' else .004
    V=V+n*(base+flare*a**1.3)[:,None]
    V,F=cc(V,F);A=np.concatenate([a[:,None],R],1)
    # carry the rest position and arm distance along the same subdivision
    _F=compact(AF[T[AF].all(1)][keep])[0]
    A=cc(A,_F,smooth=False)[0];Fl=F;nl=len(V)
    a,R=A[:,0],A[:,1:]
    # the neck opening, cut on the level-1 mesh: a deep V on the robe, a small round neck with a slit on the tunic
    zn=1.315;x,y,zz=V[:,0],V[:,1],V[:,2];front=y<-.02
    if part=='robe': cut=np.where(front,np.abs(x)-(.012+(zz-1.115)*.40),np.hypot(x/1.0,(y+.03))-.078)
    else: cut=np.where(front,np.maximum(np.minimum(np.abs(x)-.0*x-(.006+(zz-1.20)*.12),99),-99),1.)
    if part=='robe': cut=np.where(front&(zz<1.115),1,cut);cut=np.where(~front&(zz<1.28),1,cut)
    else:
        rad=np.hypot(x,(y+.035));cut=np.where(zz>1.27,rad-.088-.0*x,1.);sl=np.abs(x)-(.004+np.clip(zz-1.238,0,1)*.45);cut=np.where(front&(zz>1.238),np.minimum(cut,sl),cut)
    kf=(cut[Fl]>0).sum(1)>=3;Fl=Fl[kf]
    Fl,u=compact(Fl);V,a,R,cut=V[u],a[u],R[u],cut[u];nl=len(V)
    b,be=border(Fl,nl)
    for l in loops(be):
        if len(l)>12:smooth_loop(V,l,25)
    aux=np.concatenate([a[:,None],R],1)
    Vh,Fh=cc(V,Fl);aux=cc(aux,Fl,smooth=False)[0];a,R=aux[:,0],aux[:,1:]
    bh,bhe=border(Fh,len(Vh));zz=Vh[:,2]
    pin=np.zeros(len(Vh));top=bh&(zz>1.05)&(np.abs(R[:,0])<.2)
    k=lap(top.astype(float)[:,None],Fh,6)[:,0];pin=np.maximum(np.where(top,1.,0),np.clip(k*1.5,0,.7)*(k>.05))
    wst=zz<.985;pin=np.where(wst&(a<.01),1,pin)
    w0=body_weights(Vh,C)
    collider('body',C,bodyF,.004 if part=='robe' else .001,w=W)
    if part=='robe':X=sim(part,Vh,Fh,pin,42,shrink=-.07,bend=.35,tens=12,mass=.35,selfc=False,w=w0)
    else:X=sim(part,Vh,Fh,pin,34,shrink=-.05,bend=.2,tens=12,mass=.2,selfc=False,w=w0)
elif part=='skirt':
    T=s['skirt'];F=AF[T[AF].all(1)];F,u=compact(F);V=Cp[u].copy()
    # a tube from the waist to the floor, fuller toward the hem; pleats gathered at the waist
    NA,NZ=96,40;V=[];th=np.linspace(0,2*np.pi,NA,endpoint=False)
    B=BVHTree.FromPolygons([tuple(x) for x in Cp],[tuple(f) for f in bodyF.tolist()])
    from collections import defaultdict
    for j in range(NZ):
        t=j/(NZ-1);zc=.985-(.985-.035)*t
        rx,ry,cy=.125+.17*t**.8,.092+.17*t**.8,-.055+.02*t
        # hips
        hip=np.exp(-((zc-.80)/.12)**2)*.055;rx+=hip;ry+=hip*.8
        pl=1+(.045+.05*t)*np.sin(16*th+1.1*np.sin(3*th))*np.clip(t*8,0,1)
        V.append(np.stack([rx*pl*np.sin(th),cy-ry*pl*np.cos(th),np.full(NA,zc)],1))
    V=np.concatenate(V);F=np.array([[j*NA+i,(j+1)*NA+i,(j+1)*NA+(i+1)%NA,j*NA+(i+1)%NA] for j in range(NZ-1) for i in range(NA)]);Fl=F;nl=len(V)
    Vh,Fh=cc(V,F);pin=(Vh[:,2]>.955).astype(float)
if part=='skirt':collider('body',Cp,bodyF,.005)
if part=='skirt':
    f=collider('floor',np.array([[-2,-2,0],[2,-2,0],[2,2,0],[-2,2,0.]]),np.array([[0,1,2,3]]))
    X=sim(part,Vh,Fh,pin,50,shrink=-.03,bend=.5,tens=12,mass=.35);a=np.zeros(len(X))
bad=0
X,bad=nudge_out(X,Fh,.006 if part!='tunic' else .003,Cp,bodyF);print('nudged',bad)
if TEB and part=='robe':X=lap(X,Fh,4)           # the pushes leave a saw edge at the armpits
w=body_weights(X)
if part!='skirt':w=w0
if part!='skirt':
    # sleeves follow the arm, not the ribs beside it
    armi=[i for i,b in enumerate(bones) if any(b.startswith(k) for k in('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb'))]
    inarm=a>.02;w2=w.copy();w2[inarm]=0;w2[np.ix_(np.where(inarm)[0],armi)]=w[np.ix_(np.where(inarm)[0],armi)];z0=w2.sum(1)<.2
    side=np.where(X[:,0]>0,bi['upperarm_l'],bi['upperarm_r']);w2[z0&inarm]=0;w2[np.where(z0&inarm)[0],side[z0&inarm]]=1
    w=w2/w2.sum(1,keepdims=True)
    hnd=[i for i,b in enumerate(bones) if b.split('_')[0] in('hand','index','middle','ring','pinky','thumb')]
    la=[bi['lowerarm_l'],bi['lowerarm_r']];tot=w[:,hnd].sum(1);w[:,hnd]=0;w[np.arange(len(w)),np.where(X[:,0]>0,la[0],la[1])]+=tot
else:
    hipz=.93;below=np.clip((hipz-X[:,2])/.35,0,1);sd=np.clip(np.abs(X[:,0])/.1,0,1);k=.16*sd*below;w[:]=0;w[:,bi['pelvis']]=1-k;w[np.arange(len(w)),np.where(X[:,0]>0,bi['thigh_l'],bi['thigh_r'])]=k
w=lap(w,Fh,8)
np.savez('w/s3_%s.npz'%part,X=X,Fh=Fh,Fl=Fl,nl=nl,w=w,a=a)
print('low faces',len(Fl))
