# The starting faces a player can pick from, and the shapes that are not sliders on Google's numbers: age, a blink and a small smile.
import numpy as np
from gnm import *;from shapes import MEAN,DIR,sym
r=np.random.default_rng(12)
# gender, weights over the sampler's four groups, seed
PICK=[(0,(0,0,1,0),1),(1,(0,0,1,0),2),(0,(0,0,0,1),3),(1,(0,0,0,1),4),(0,(0,1,0,0),5),(1,(0,1,0,0),6),(0,(1,0,0,0),7),(1,(1,0,0,0),8),(0,(.5,0,.5,0),9),(1,(0,.5,0,.5),10),(0,(0,.5,.5,0),11),(1,(.5,0,0,.5),12)]
STARTS=[identity(g,p,np.random.default_rng(s).normal(size=(1,64)))[0,:HEAD] for g,p,s in PICK]
# the samples lean toward the middle; step each a little further from the average so the faces are easy to tell apart,
# and trim the weight a little (the samples run heavy)
STARTS=[MEAN+(s-MEAN)*1.35-DIR['build']*(.65 if g==0 else .45)-DIR['masculine']*(.32 if g==0 else 0)+DIR['faceLength']*.4+(DIR['cheekbones']*.7-DIR['cheeks']*.7+DIR['noseLength']*.4+DIR['browRidge']*.25)*(1 if g==0 else .4) for s,(g,_,_) in zip(STARTS,PICK)]
RANGE=dict(eyeSize=2.6,eyeTilt=3.4,noseTip=3.,browRidge=2.8,masculine=1.5,build=2.0,jaw=2.4,cheeks=2.4)
def AGE(V):
    """skin that has let go: jowls and cheeks a little lower, hollow temples, bags under the eyes, longer ears and nose tip"""
    lm=landmarks(V);ax=np.abs(V[:,0]);d=np.zeros_like(V);sk=G('skin_exterior')[:,None]*1.
    b=lambda p,s:np.exp(-(((ax-abs(p[0]))/s[0])**2+((V[:,1]-p[1])/s[1])**2+((V[:,2]-p[2])/s[2])**2))[:,None]
    sx=np.sign(V[:,:1]);X=np.concatenate([sx,0*sx,0*sx],1)
    mouth=lm[54];jaw=lm[11];eye=lm[42:48].mean(0);tip=lm[30]
    d+=b((mouth[0]+.012,mouth[1]-.022,mouth[2]-.012),(.014,.016,.022))*(X*.0030+[0,-.0042,.0010])
    d+=b((mouth[0]+.010,mouth[1]+.020,mouth[2]-.004),(.013,.014,.02))*[0,-.0030,.0016]
    d+=b((eye[0]+.030,eye[1]+.018,eye[2]-.03),(.016,.02,.02))*(X*-.0032);d+=b((eye[0],eye[1]-.017,eye[2]+.006),(.013,.0055,.02))*[0,-.0012,.0016]
    d+=b((eye[0]+.024,lm[33][1]-.006,eye[2]-.018),(.013,.016,.02))*(X*-.0026+[0,0,-.0018])
    d+=b((eye[0]+.006,eye[1]+.012,eye[2]+.006),(.016,.006,.012))*[0,-.0016,0];d+=b((0,tip[1],tip[2]),(.011,.012,.02))*[0,-.0018,0]
    d+=b((0,lm[8][1]-.035,lm[8][2]-.035),(.02,.03,.03))*[0,-.004,.003];return d*sk
def BLINK_():
    w=expression('WINK_LEFT')*np.array(['left_eye' in n for n in EN])+expression('WINK_RIGHT')*np.array(['right_eye' in n for n in EN]);return np.tensordot(w*1.18,EB,1)*(~G('eyes'))[:,None]
BLINK=BLINK_()
_h=expression('HAPPY');SMILE=np.tensordot(_h*np.array([('eye_region' in n)*.35+('lower' in n)*.20 for n in EN]),EB,1)
