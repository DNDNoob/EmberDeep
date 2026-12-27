# Builds models/lifelike/: the head, its hairstyles and its four textures. docs/lifelike-head.md says how to run it.
import sys,os;import bpy                              # bpy only for its fast ray casting
from shapes import *;from paint import warp,paint;from ao import occlusion;from lids import lashes;from pack import *
from scipy.spatial import cKDTree;from lib import vnormals
out=sys.argv[1];os.makedirs(out,exist_ok=True);only=sys.argv[2:]
V=verts(MEAN);half=sym;Vs0=(V+np.stack([-V[MI][:,0],V[MI][:,1],V[MI][:,2]],1))/2
# ---- the head's own mesh: skin and the front of the eyes
sk=G('skin');fs=sk[Q].all(1);q=Q[fs];uv=warp(z['quad_uvs'][fs]);
# what the shirt covers is left out
_c=Vs0[q].mean(1);_d=np.degrees(np.arctan2(np.abs(_c[:,0]),_c[:,2]-.004));_k=_c[:,1]>np.interp(_d,[0,18,60,110,180],[.118,.124,.142,.154,.156])-.009;q,uv=q[_k],uv[_k]
ex=G('eye_exteriors');fe=ex[Q].all(1);qe=Q[fe];c=V[qe].mean(1);ec=np.stack([JT[2],JT[3]]);qe=qe[c[:,2]>ec[0,2]-.001]
use=np.unique(np.concatenate([q.ravel(),qe.ravel()]))
# left of the face first, in the model's own order, then the middle line, then the mirrored right: only half of each shape is stored
L=use[(MI[use]>use)&np.isin(MI[use],use)];C=use[MI[use]==use];R=MI[L];assert len(L)*2+len(C)==len(use),(len(L),len(C),len(use))
order=np.concatenate([L,C,R]);new=np.full(len(T),-1);new[order]=np.arange(len(order));H=len(L)+len(C)
Vs=(V+np.stack([-V[MI][:,0],V[MI][:,1],V[MI][:,2]],1))/2                                            # the average head, made symmetric
def corners(q,uv):
    """one vertex per (point, uv): seams split"""
    k=np.concatenate([new[q].reshape(-1,1).astype(float),np.round(uv.reshape(-1,2),5)],1);u,i=np.unique(k,axis=0,return_inverse=True);return u[:,0].astype(int),u[:,1:],i.reshape(-1,4)
P=Pack();P.meta.update(step=STEP,half=H,left=len(L),middle=len(C));P.add('base',Vs[order][:H],STEP)
pt,puv,fq=corners(q,uv);P.add('skinPoint',pt);P.add('skinUv',puv,1/8192);P.add('skinQuad',fq);P.add('skinPointQuad',new[q])
ue=np.unique(qe);ne=np.full(len(T),-1);ne[ue]=np.arange(len(ue));P.add('eyePoint',new[ue]);P.add('eyeQuad',ne[qe]);P.meta['eyes']=[ec[0].tolist(),ec[1].tolist()]
# ---- shapes: the sliders, the starting faces, age and a blink
from faces import STARTS,AGE,BLINK,SMILE,RANGE
names=[];
def shape(n,dv):names.append(n);P.add('shape:'+n,half(dv)[order][:H],STEP)
for k in DIR:shape(k,np.tensordot(DIR[k],IB[:HEAD],1)*RANGE.get(k,2.6))
for i,s in enumerate(STARTS):shape('start%d'%i,np.tensordot(s-MEAN,IB[:HEAD],1))
shape('age',AGE(Vs));shape('blink',BLINK);shape('smile',SMILE);P.meta['shapes']=names;print(len(names),'shapes')
# ---- things that sit on the head follow the three nearest points of it
tree=cKDTree(Vs[order]);nskin=np.concatenate([new[np.unique(q)]]);treeS=cKDTree(Vs[order][nskin])
def worn(P,name,v,f,u,n=None,at=None,col=None,u8=1/512):
    P.add(name+':pos',v,STEP);P.add(name+':tri',f);P.add(name+':uv',u,u8 if u.max()<4 else 1/512)
    if at is not None:P.add(name+':at',np.stack([new[at]]*3,1));P.add(name+':w',np.tile([[255,0]],(len(v),1)))
    else:
        d,i=treeS.query(v,k=3);w=1/np.maximum(d,1e-4)**2;w=np.round(w/w.sum(1,keepdims=True)*255).astype(int);P.add(name+':at',nskin[i]);P.add(name+':w',w[:,:2])
    if n is not None:P.add(name+':nor',np.round(n*127))
    if col is not None:P.add(name+':col',np.round(np.clip(col,0,1)*255))
lv,lf,lu,lb=lashes(Vs);worn(P,'lash',lv,lf,lu,at=lb)
# clothes go with the head; every hairstyle and beard is a file of its own, fetched when someone first wears it
from hair import STYLES;from clothes import JACKET
def dressed(P,k,o):
    P.meta.setdefault('worn',{})[k]=dict(kind=o['kind']);worn(P,k,o['V'],o['F'],o['UV'],o['N'],col=o['C'])
dressed(P,'jacket',JACKET())
for k,o in STYLES(Vs).items():
    W=Pack();W.meta['step']=STEP;dressed(W,k,o);print(k,len(o['V']),'points',len(o['F']),'triangles',W.save(out+'/hair-%s.bin'%k)[0]//1024,'KB')
size,raw,s=P.save(out+'/head.bin');print('head.bin',size//1024,'KB of',raw//1024);
if 'geometry' not in only:paint(V,out,occlusion(V,Q[(sk|ex)[Q].all(1)],np.where(sk)[0],vnormals(V,Q[fs])))
