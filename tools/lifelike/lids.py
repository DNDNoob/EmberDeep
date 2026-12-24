# The rims of the eyelids, and the lashes that grow from them.
import numpy as np
from gnm import *;from lib import *
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def rims(V):
    q=Q[G('skin_exterior')[Q].all(1)];_,be=border(q,len(V));c=(JT[2]+JT[3])/2;out=[]
    for l in loops(be):
        p=V[l]
        if not(20<len(l)<140 and abs(p[:,1].mean()-c[1])<.02 and p[:,2].mean()>c[2]-.02 and abs(p[:,0].mean())>.015):continue
        n=len(l);a=int(np.argmin(np.abs(p[:,0])));b=int(np.argmax(np.abs(p[:,0])));i1=[l[(a+k)%n] for k in range((b-a)%n+1)];i2=[l[(a-k)%n] for k in range((a-b)%n+1)]
        up,lo=(i1,i2) if V[i1][:,1].mean()>V[i2][:,1].mean() else (i2,i1);out.append((np.sign(p[:,0].mean()),up,lo))   # each from the inner corner outward
    return out
def lashes(V):
    """strips of 4 rows; each vertex remembers the rim vertex it grows from"""
    P=[];F=[];U=[];B=[];n=0
    for sg,up,lo in rims(V):
        c=V[up+lo].mean(0)
        for which,idx in(('u',up),('l',lo)):
            p=V[idx];t=np.linspace(0,1,len(idx));prof=np.sin(np.pi*np.clip(t,.03,.97))**.45
            if which=='u':L=.0084*prof*(.60+.55*t);D=((.05,.94),(.55,.80),(.95,.38))
            else:L=.0040*prof*(.55+.55*t);D=((-.30,.88),(-.58,.75),(-.75,.6))
            fan=(p[:,0]-c[0])/.016;rows=[p+[0,0,.0002]]
            for (dy,dz),fr in zip(D,(.4,.33,.27)):rows.append(rows[-1]+nz(np.stack([fan*.75,np.full(len(p),dy),np.full(len(p),dz)],1))*(L*fr)[:,None])
            m=len(idx);ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
            for r,row in enumerate(rows):P.append(row);U.append(np.stack([ln/.036+(0 if sg>0 else .5),np.full(m,r/3*.5+(0 if which=='u' else .5))],1));B+=idx
            for r in range(3):
                for k in range(m-1):a=n+r*m+k;F+=[[a,a+1,a+m+1],[a,a+m+1,a+m]]
            n+=4*m
    return np.concatenate(P),np.array(F),np.concatenate(U),np.array(B)
