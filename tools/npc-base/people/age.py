# Years on a face: moves the GNM head's points the way an old face goes. Works in meters from the point between the eyes (x out, y back, z up).
import numpy as np
from gnm import G
from lib import vnormals
from gnm import Q
def older(V,eye,k=1.):
    V=V.copy();sk=G('skin_exterior');q=Q[sk[Q].all(1)];N=vnormals(V,q);p=V-eye;x,y,z=np.abs(p[:,0]),p[:,1],p[:,2];sg=np.sign(p[:,0]);fr=np.clip((.055-y)/.03,0,1)*sk
    g=lambda dx,sx,dz,sz:np.exp(-((dx/sx)**2+(dz/sz)**2))
    d=np.zeros_like(V);n=lambda w,a:np.multiply(N,(w*a*fr)[:,None],out=np.zeros_like(N))
    d+=n(g(x-.029,.013,z+.0165,.0050),.0022)          # bags under the eyes
    d+=n(g(x-.030,.017,z+.0245,.0045),-.0026)         # and the trough below them
    d+=n(g(x-.047,.013,z+.050,.018),-.0052)           # hollow cheeks
    d+=n(g(x-.047,.013,z+.018,.010),.0016)            # over sharp cheekbones
    d+=n(g(x-.060,.012,z-.022,.018),-.0040)           # hollow temples
    d+=n(g(x-.024,.014,z-.0165,.0060),.0026)          # the brow's ridge
    d+=n(g(x-.031,.012,z-.0095,.0045),-.0016)         # deep-set above the lid
    # the fold from nose to mouth: a groove with a roll outside it
    a,b=np.array([.0180,-.043]),np.array([.0310,-.080]);v=b-a;t=np.clip(((x-a[0])*v[0]+(z-a[1])*v[1])/(v@v),0,1);s=((x-a[0]-t*v[0])*-v[1]+(z-a[1]-t*v[1])*v[0])/np.hypot(*v)   # s>0 outside
    f=np.clip(1.2-t*.6,0,1)*np.exp(-(((z-a[1])*(z>a[1])+(b[1]-z)*(z<b[1]))/.008)**2);d+=n(np.exp(-(s/.0026)**2)*f,-.0017);d+=n(np.exp(-((s-.0065)/.0050)**2)*f,.0017)
    d+=n(g(x-.036,.010,z+.093,.012),.0024)            # jowls
    d+=n(g(x-.0,.0055,z+.028,.016),.0012)             # a bony bridge
    # things that hang lower with age: the nose's tip, the outer lids, the ears
    d[:,2]-=.0030*g(x,.012,z+.043,.010)*fr*(y<.0);d[:,2]-=.0016*g(x-.040,.010,z-.006,.008)*fr
    e=G('ears');ez=np.clip((.02-z)/.05,0,1);d[:,2]-=.0050*e*ez;d[:,0]+=sg*.0015*e
    return V+d*k
