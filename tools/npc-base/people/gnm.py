# Google's GNM head model (Apache 2.0): its mesh, its identity and expression shapes, and its two small sampler networks in plain numpy.
import numpy as np
import os
# GNM_HEAD_NPZ: the model file (docs/npc-base.md says where from). GNM_REPO: a checkout of github.com/google/GNM, for its small sampler networks
NPZ=os.environ['GNM_HEAD_NPZ']; D=os.path.join(os.environ['GNM_REPO'],'gnm/shape/data/semantic_sampler','')
z=np.load(NPZ); names=[str(n) for n in z['vertex_group_names']]; G=lambda n:z['vertex_groups'][names.index(n)]>.5
IB=z['vertex_identity_basis'];EB=z['expression_basis'];T=z['template_vertex_positions'];Q=z['quads'];JT=z['template_joint_positions'];JB=z['joint_identity_basis']; EN=[str(x) for x in z['expression_names']]
def mlp(f,x):
    d=np.load(f)
    for i,a in enumerate(d['activations']):
        x=x@d['kernel_%d'%i]+d['bias_%d'%i]
        if a=='relu':x=np.maximum(x,0)
    return x
def ident(g,e,lat):
    c=np.zeros(6,np.float32);c[g]=1;c[2:]=e;return mlp(D+'identity_decoder_model.npz',np.concatenate([lat.astype(np.float32),c])[None])[0]
EX='SURPRISE DISGUST SUCK COMPRESS_FACE STRETCH_FACE HAPPY SQUINT PLATYSMA BLOW FUNNELER SMILE_WIDE CORNERS_DOWN PUCKER WINK_LEFT WINK_RIGHT MOUTH_LEFT MOUTH_RIGHT LIPS_ROLL_IN SNARL TONGUE_CENTER'.split()
def expr(n,lat=None):
    c=np.zeros(20,np.float32);c[EX.index(n)]=1;return mlp(D+'expression_decoder_model.npz',np.concatenate([np.zeros(64,np.float32) if lat is None else lat.astype(np.float32),c])[None])[0]
def verts(i,e=None):
    v=T+np.einsum('i,ivk->vk',i,IB)
    if e is not None:v=v+np.einsum('i,ivk->vk',e,EB)
    return v
conv=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)
_r=np.random.default_rng(99);_L=_r.normal(size=(200,64))
def fem(e=(1,0,0,0)): return np.mean([ident(0,e,l)-ident(1,e,l) for l in _L],0)
