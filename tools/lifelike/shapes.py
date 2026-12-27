# The sliders. Google's model has 170 numbers for the shape of a head, none with a meaning of its own. Each slider here is the most natural
# way, going by 4,000 heads from Google's own sampler, to change one thing a player would name (jaw width, nose length...) while the other
# things on the list stay put and the rest of the head moves as little as it can.
import numpy as np
from gnm import *
rng=np.random.default_rng(7);H=HEAD
POP=np.concatenate([identity(g,np.eye(4)[e],rng.normal(size=(500,64)))[:,:H] for g in(0,1) for e in range(4)]);SEX=np.repeat([0,1],2000);MEAN=POP.mean(0)
LB=landmarks(IB[:H]);LM=landmarks(verts(MEAN));skin=G('skin_exterior')
x,y,zz=0,1,2
def d(a,b,c):return (LM[a,c]-LM[b,c]),LB[:,a,c]-LB[:,b,c]          # a distance along one axis: its value and how each number changes it
def add(*t):return sum(k*v for k,(v,_) in t),sum(k*g for k,(_,g) in t)
def region(names,axis):
    m=np.zeros(len(T),bool)
    for n in names:m|=G(n)
    m&=skin;s=np.sign(T[m,0]) if axis==0 else 1.;return (verts(MEAN)[m,axis]*s).mean(),(IB[:H][:,m,axis]*s).mean(1)
sgn=np.sign(LM[45,0]-LM[36,0])
MEASURE=dict(
  faceLength=add((1,d(27,8,y))),
  jaw=add((sgn,d(12,4,x)),(sgn*.5,d(13,3,x))),
  chin=add((1,d(8,33,zz)),(.7,d(57,8,y))),
  cheekbones=region(['left_zygomatic_region','right_zygomatic_region'],0),
  cheeks=region(['left_cheek_region','right_cheek_region','left_parotid_region','right_parotid_region'],0),
  brow=add((.5,d(19,37,y)),(.5,d(24,44,y)),(.25,d(21,39,y)),(.25,d(22,42,y))),
  browRidge=add((.5,d(20,38,zz)),(.5,d(23,43,zz))),
  eyeSize=add((.5,d(37,41,y)),(.5,d(43,47,y)),(.2*sgn,d(39,36,x)),(.2*sgn,d(45,42,x))),
  eyeSpacing=add((sgn,d(42,39,x))),
  eyeTilt=add((.5,d(36,39,y)),(.5,d(45,42,y))),
  noseWidth=add((sgn,d(35,31,x))),
  noseLength=add((1,d(27,33,y))),
  noseBridge=add((.5,d(28,39,zz)),(.5,d(28,42,zz))),
  noseTip=add((1,d(30,33,zz)),(.7,d(30,33,y))),
  mouthWidth=add((sgn,d(54,48,x))),
  lips=add((1,d(51,62,y)),(1,d(66,57,y))),
)
KEYS=list(MEASURE);J=np.stack([MEASURE[k][1] for k in KEYS]);S=np.cov(POP.T)
SD=np.sqrt(np.einsum('ij,jk,ik->i',J,S,J))
# where each slider may move the head freely (distance from these landmarks, meters); elsewhere movement is held down
NEAR=dict(faceLength=(range(0,68),.09),jaw=(range(2,15),.045),chin=(range(5,12),.035),cheekbones=([1,2,14,15,36,45],.045),cheeks=(list(range(2,6))+list(range(11,15)),.05),
  brow=(range(17,27),.030),browRidge=(range(17,27),.028),eyeSize=(range(36,48),.018),eyeSpacing=(range(36,48),.026),eyeTilt=(range(36,48),.018),
  noseWidth=(range(27,36),.018),noseLength=(range(27,36),.022),noseBridge=(range(27,31),.022),noseTip=(range(29,36),.018),mouthWidth=(range(48,68),.022),lips=(range(48,68),.016))
Si=np.linalg.inv(S+np.eye(H)*np.trace(S)/H*1e-4);V0=verts(MEAN)
fsk=np.where(skin)[0][::3];B3=IB[:H][:,fsk]
def direction(i,mu=9e4):
    k=KEYS[i];lm,rad=NEAR[k];c=LM[list(lm)];dist=np.min(np.linalg.norm(V0[fsk][:,None]-c[None],axis=2),1);w=np.clip((dist-rad)/rad,0,1)
    B=(B3*np.sqrt(w)[None,:,None]).reshape(H,-1);A=Si+mu*(B@B.T)/len(fsk)*30
    # hold the other measures, softly where they naturally go together
    X=np.linalg.solve(A,J.T);M=J@X+np.diag((SD*.12)**2);e=np.zeros(len(KEYS));e[i]=SD[i];M[i,i]-=(SD[i]*.12)**2
    return X@np.linalg.solve(M,e)
DIR={k:direction(i) for i,k in enumerate(KEYS)}
def sym(dv):
    m=dv[MI].copy();m[:,0]*=-1;return (dv+m)/2
# masculine / feminine: the step between the two averages; build: the one between lean and heavy heads
DIR['build']=(lambda w:S@w/np.sqrt(w@S@w))(MEASURE['cheeks'][1]+1.6*IB[:H][:,G('skin_exterior')&(T[:,1]<.19)&(T[:,1]>.12)][:,:,0].dot(np.sign(T[G('skin_exterior')&(T[:,1]<.19)&(T[:,1]>.12),0]))/ (G('skin_exterior')&(T[:,1]<.19)&(T[:,1]>.12)).sum())
DIR['masculine']=(POP[SEX==1].mean(0)-POP[SEX==0].mean(0))
if __name__=='__main__':
    for i,k in enumerate(KEYS):print(k,'sd mm',round(SD[i]*1e3,2),'moves (in sd)',np.round(J@DIR[k]/SD,2).tolist(),'max mm',round(np.abs(np.tensordot(DIR[k],IB[:H],1)).max()*1e3,1))
    Vs=[]
    for k in DIR:
        for a in(-2.4,0,2.4):Vs.append(verts(MEAN)+a*sym(np.tensordot(DIR[k],IB[:H],1))*(.9 if k=='masculine' else 1))
    Vs=np.array(Vs,np.float32);Vs.tofile('/home/claude/work/dev/out/v.bin');print(Vs.shape)
