# Stage 1: a grown woman's body from MPFB 2, and the whole GNM head (tools/npc-base/gnm-woman-identity.json) set over it.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import bpy,sys,os,importlib,math,numpy as np
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from gnm import *;from who import *
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
M_=lambda n:importlib.import_module('bl_ext.user_default.mpfb.'+n)
HS=M_('services.humanservice').HumanService;TS=M_('services.targetservice').TargetService;HOP=M_('entities.objectproperties').HumanObjectProperties
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
h=HS.create_human(mask_helpers=False)
for k,v in WHO['body'].items():HOP.set_value(k,v,entity_reference=h)
TS.reapply_macro_details(h)
rig=HS.add_builtin_rig(h,'game_engine');me=h.data;NV=len(me.vertices)
kb=me.shape_keys.key_blocks;a=np.empty(NV*3);kb[0].data.foreach_get('co',a);C=a.copy()
for k in kb[1:]:
    if k.value==0 or k.mute:continue
    b=np.empty(NV*3);k.data.foreach_get('co',b);r=np.empty(NV*3);k.relative_key.data.foreach_get('co',r);C+=k.value*(b-r)
C=C.reshape(-1,3);k_=NECK/rig.data.bones['neck_01'].head_local.z;C*=k_;rig.data.transform(Matrix.Scale(k_,4));print('body scaled by',k_)
memb={g.name:np.zeros(NV,bool) for g in h.vertex_groups};nm={g.index:g.name for g in h.vertex_groups}
bones=[b.name for b in rig.data.bones];bi={n:i for i,n in enumerate(bones)}
W=np.zeros((NV,len(bones)))
for v in me.vertices:
    for g in v.groups:
        n=nm[g.group];memb[n][v.index]=True
        if n in bi:W[v.index,bi[n]]=g.weight
faces=[tuple(p.vertices) for p in me.polygons];uv=me.uv_layers[0].data
fuv=[[tuple(uv[l].uv) for l in p.loop_indices] for p in me.polygons]
cen=lambda n:C[memb[n]].mean(0)
print('height',C[memb['body'],2].max(),'eyes',cen('joint-l-eye'),'neck',cen('joint-neck'),[n for n in memb if 'head' in n or 'neck' in n])
# ---- GNM head
import json;I=np.array(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..',WHO['identity'])))['identity'])
gv0=conv(verts(I));gj=conv(JT+np.einsum('i,ijk->jk',I,JB))
em=(cen('joint-l-eye')+cen('joint-r-eye'))/2+(np.array([0,.004,.016]) if TEB else 0);gem=(gj[2]+gj[3])/2
print('eye dist mpfb',np.linalg.norm(cen('joint-l-eye')-cen('joint-r-eye')),'gnm',np.linalg.norm(gj[2]-gj[3]))
S=0.97
# keep the head's depth where the neck meets: match eyes in height, and the neck's center front to back
off=em-S*gem
gv=S*gv0+off
if TEB:
    from age import older;gv=older(gv,em)
mneck=lambda P,z,mask:P[mask&(np.abs(P[:,2]-z)<.008)]
zc=cen('joint-neck')[2]+.02
bodyv=memb['body'];g_skin=G('skin_exterior')
nb=mneck(C,zc,bodyv&(np.abs(C[:,0])<.09));ng=mneck(gv,zc,g_skin&(np.abs(gv[:,0])<.09))
print('neck y: body',nb[:,1].min(),nb[:,1].max(),'gnm',ng[:,1].min(),ng[:,1].max(),'x body',nb[:,0].max(),'gnm',ng[:,0].max())
np.savez('w/s1.npz',C=C,W=W,bones=np.array(bones),gv=gv,gj=S*gj+off,off=off,S=S,**{'m_'+k:v for k,v in memb.items() if k in('body','helper-tights','helper-skirt','helper-l-eye','helper-r-eye')})
import pickle;pickle.dump(dict(faces=faces,fuv=fuv),open('w/s1.pkl','wb'))
bpy.ops.wm.save_as_mainfile(filepath=__import__('os').getcwd()+'/w/s1.blend')
