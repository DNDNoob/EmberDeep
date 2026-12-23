# Stage 2: eases the head's bust onto the body, gives every point its bones, and works out the game's relaxed stance.
# See docs/npc-base.md, "The woman". Runs from the work folder; build.sh runs the stages in order.
import sys,numpy as np,pickle,bpy
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from gnm import *
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
s=np.load('w/s1.npz');P=pickle.load(open('w/s1.pkl','rb'));C,W,gv=s['C'],s['W'],s['gv'].copy();bones=[str(b) for b in s['bones']];bi={b:i for i,b in enumerate(bones)}
body=s['m_body'];F=[f for f in P['faces'] if body[list(f)].all()];Fuv=[u for f,u in zip(P['faces'],P['fuv']) if body[list(f)].all()]
bpy.ops.wm.open_mainfile(filepath='w/s1.blend');rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
neck=np.array(rig.data.bones['neck_01'].head_local);head=np.array(rig.data.bones['head'].head_local);print('neck',neck,'head',head,'bust bottom',gv[:,2].min())
W=np.where(W<.01,0,W);W/=np.maximum(W.sum(1,keepdims=True),1e-9)
bvh=BVHTree.FromPolygons([tuple(x) for x in C],F)
skin=G('skin')
# the bust eases onto the body's own surface below the neck
zt=neck[2]+.015
for i in np.where(skin&(gv[:,2]<zt))[0]:
    r=np.hypot(gv[i,0]/1.1,gv[i,1]-neck[1]+.02)
    t=np.clip((zt-gv[i,2])/.055,0,1);t=max(t,np.clip((r-.085)/.04,0,1) if gv[i,2]<zt-.01 else 0);t=t*t*(3-2*t)
    p,n,fi,d=bvh.find_nearest(Vector(gv[i]))
    gv[i]=gv[i]*(1-t)+np.array(p)*t
# weights: the head joint's share is GNM's own; what is left comes from the body's nearest skin
gw=z['skinning_weights'].T;gh=np.clip(gw[:,1:].sum(1),0,1)
GW=np.zeros((len(gv),len(bones)))
for i in range(len(gv)):
    p,n,fi,d=bvh.find_nearest(Vector(gv[i]));f=list(F[fi]);dd=1/(np.linalg.norm(C[f]-np.array(p),axis=1)+1e-4);w=(W[f]*dd[:,None]).sum(0)/dd.sum()
    if gv[i,2]>neck[2]+.05: w=w*0; w[bi['neck_01']]=1        # above the neck's root only neck and head
    else:
        w[bi['neck_01']]+=w[bi['head']];w[bi['head']]=0
    w=w/w.sum();GW[i]=w*(1-gh[i]);GW[i,bi['head']]+=gh[i]
nonskin=~skin;GW[nonskin]=0;GW[nonskin,bi['head']]=1
# smooth the neck's weights over the mesh
e=np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]);e=np.concatenate([e,e[:,::-1]]);deg=np.bincount(e[:,0],minlength=len(gv))
for _ in range(12):
    a=np.zeros_like(GW);np.add.at(a,e[:,0],GW[e[:,1]]);GW=np.where((skin&(deg>0))[:,None],.5*GW+.5*a/np.maximum(deg,1)[:,None],GW)
def lim4(w):
    k=np.argsort(-w,1)[:,4:];w=w.copy();np.put_along_axis(w,k,0,1);return w/w.sum(1,keepdims=True)
W=lim4(np.where(W.sum(1,keepdims=True)>0,W,np.eye(len(bones))[bi['pelvis']]));GW=lim4(GW)
# body skin that the bust replaces goes: inside the bust's outline, less a small overlap
bb=BVHTree.FromPolygons([tuple(x) for x in gv],[tuple(q) for q in Q[G('skin_exterior')[Q].all(1)]])
gone=np.zeros(len(C),bool)
# the bust's rim
sk=Q[G('skin_exterior')[Q].all(1)];from collections import Counter
ec=Counter(tuple(sorted((int(q[a]),int(q[(a+1)%4])))) for q in sk for a in range(4));rim=set(v for k,c in ec.items() if c==1 for v in k if gv[v,2]<neck[2]);rimP=gv[list(rim)];print('rim',len(rim),rimP.min(0),rimP.max(0))
from scipy.spatial import cKDTree
kr=cKDTree(rimP)
for i in np.where(body)[0]:
    if C[i,2]>neck[2]+.02: gone[i]=True;continue
    p,n,fi,d=bb.find_nearest(Vector(C[i]))
    if d<.006 and kr.query(C[i])[0]>.012: gone[i]=True
F2=[(f,u) for f,u in zip(F,Fuv) if not gone[list(f)].all()]
print('body faces',len(F),'->',len(F2))
# ---- relaxed pose as the game's relax(): bone matrices
def turn(n,q):
    pb=rig.pose.bones[n];M=rig.matrix_world@pb.matrix;loc=M.to_translation();R=Matrix.Translation(loc)@q.to_matrix().to_4x4()@Matrix.Translation(-loc)
    pb.matrix=rig.matrix_world.inverted()@R@M;bpy.context.view_layer.update()
at=lambda n:(rig.matrix_world@rig.pose.bones[n].matrix).to_translation()
for sd in'lr':
    A,E=at('upperarm_'+sd),at('lowerarm_'+sd);sg=1 if E.x>A.x else -1
    turn('upperarm_'+sd,(E-A).normalized().rotation_difference(Vector((sg*.16,-.02,-1)).normalized()))
    A,E,H=at('upperarm_'+sd),at('lowerarm_'+sd),at('hand_'+sd);turn('lowerarm_'+sd,(H-E).normalized().rotation_difference((E-A).normalized()))
    E,H,Mi=at('lowerarm_'+sd),at('hand_'+sd),at('middle_01_'+sd);turn('hand_'+sd,(Mi-H).normalized().rotation_difference((H-E).normalized()))
    turn('lowerarm_'+sd,Quaternion((1,0,0),-.22 if False else .22*-1))
    sg=1 if sd=='l' else -1
    for f in('index','middle','ring','pinky'):
        for k in('01','02','03'):turn(f+'_'+k+'_'+sd,Quaternion((0,-1,0),-sg*(.12 if k=='01' else .2)))
MB=np.array([np.array(rig.pose.bones[b].matrix@rig.data.bones[b].matrix_local.inverted()) for b in bones])
def lbs(X,w,inv=False):
    T=np.einsum('vb,bij->vij',w,MB)
    if inv:T=np.linalg.inv(T)
    return np.einsum('vij,vj->vi',T[:,:3,:3],X)+T[:,:3,3]
Cp,gp=lbs(C,W),lbs(gv,GW)
np.savez('w/s2.npz',C=C,W=W,Cp=Cp,gv=gv,GW=GW,gp=gp,MB=MB,bones=np.array(bones),gone=gone,tights=s['m_helper-tights'],skirt=s['m_helper-skirt'],body=body,neck=neck,head=head,gj=s['gj'])
pickle.dump(dict(F=[f for f,u in F2],Fuv=[u for f,u in F2],faces=P['faces'],fuv=P['fuv']),open('w/s2.pkl','wb'))
