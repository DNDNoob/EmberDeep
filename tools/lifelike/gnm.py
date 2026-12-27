# Google's GNM head model (Apache 2.0): its mesh, its shape numbers and its two small sampler networks, in plain numpy.
# GNM_HEAD_NPZ: the model file (docs/lifelike-head.md says where from). GNM_REPO: a checkout of github.com/google/GNM, for the samplers.
import numpy as np, os
z=np.load(os.environ['GNM_HEAD_NPZ']);SAMPLER=os.path.join(os.environ['GNM_REPO'],'gnm/shape/data/semantic_sampler','')
names=[str(n) for n in z['vertex_group_names']];G=lambda n:z['vertex_groups'][names.index(n)]>.5
HEAD=170                                              # of the 253 identity numbers, the first 170 shape skin and skull; the rest are eyes and teeth
IB=z['vertex_identity_basis'];EB=z['expression_basis'];T=z['template_vertex_positions'];Q=z['quads'];MI=z['mirror_indices'];EN=[str(x) for x in z['expression_names']]
JT=z['template_joint_positions'];JB=z['joint_identity_basis']
_lm=np.loadtxt(os.path.join(os.environ['GNM_REPO'],'gnm/shape/data/landmarks/head_sparse_68.txt'));LI,LW=_lm[:,0::2].astype(int),_lm[:,1::2]
def mlp(f,x):
    d=np.load(SAMPLER+f)
    for i,a in enumerate(d['activations']):
        x=x@d['kernel_%d'%i]+d['bias_%d'%i]
        if 'relu' in str(a):x=np.maximum(x,0)
    return x
def identity(gender,people,lat):
    """gender 0 female, 1 male; people: weights over the sampler's four groups; lat: (n,64) random numbers"""
    c=np.zeros((len(lat),6),np.float32);c[:,gender]=1;c[:,2:]=people;return mlp('identity_decoder_model.npz',np.concatenate([lat.astype(np.float32),c],1))
EX='SURPRISE DISGUST SUCK COMPRESS_FACE STRETCH_FACE HAPPY SQUINT PLATYSMA BLOW FUNNELER SMILE_WIDE CORNERS_DOWN PUCKER WINK_LEFT WINK_RIGHT MOUTH_LEFT MOUTH_RIGHT LIPS_ROLL_IN SNARL TONGUE_CENTER'.split()
def expression(n):
    c=np.zeros((1,84),np.float32);c[0,64+EX.index(n)]=1;return mlp('expression_decoder_model.npz',c)[0]
verts=lambda i:T+np.tensordot(i,IB[:np.shape(i)[-1]],1)
landmarks=lambda v:np.einsum('lk,...lkc->...lc',LW,v[...,LI,:])
