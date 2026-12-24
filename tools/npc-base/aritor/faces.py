# The faces of Aritor's townspeople, from Google's GNM head: a face for each body, and the eight ways a crowd's faces differ from it.
# faces.py writes faces.json beside itself. Uses the mirror's sliders (tools/lifelike/shapes.py: the most natural change of one thing a person
# would name), so it needs what that needs: GNM_HEAD_NPZ and GNM_REPO.
#
# Looks follow Andrew's book and what he has said since: most of Aritor is Koshan (an Italian complexion, "hair as black as night", high
# cheekbones, dark brown eyes that are not narrow), with Reshavi (dark or dark tan skin, curly black hair) and others among them.
import sys,os,json,numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(H,'..','..','lifelike'))
from gnm import *;from shapes import DIR,MEAN
ME_,AS,WH,BL=np.eye(4)
KOSH=.45*ME_+.55*WH;RESHAV=.55*ME_+.45*BL
# which way a Mediterranean face differs from the average of everyone: pushed further than a plain sample, which lies close to that average
SOUTH=lambda g,k:k*(identity(g,KOSH,np.random.default_rng(1).normal(size=(400,64)))[:,:HEAD].mean(0)-identity(g,np.ones(4)/4,np.random.default_rng(1).normal(size=(400,64)))[:,:HEAD].mean(0))
# gender, people, seed of the sample, and sliders in standard deviations of 4,000 heads
FACES=dict(
  carter=(1,KOSH,21,dict(cheekbones=1.0,cheeks=-.9,eyeSize=.5,jaw=.5,lips=.6,faceLength=.7,noseBridge=.8,noseLength=.7,browRidge=.6,build=-1.4,chin=.6,noseWidth=-.5)),
  merchant=(1,RESHAV,33,dict(cheekbones=.4,cheeks=-.6,lips=.9,browRidge=1.0,noseLength=.9,noseBridge=1.1,noseWidth=.2,jaw=.3,faceLength=1.1,build=-1.1,chin=.4,eyeSize=-.2)),
  weaver=(0,KOSH,31,dict(cheekbones=.6,cheeks=-.8,eyeSize=1.0,eyeTilt=-.2,jaw=-1.0,faceLength=.5,chin=.2,noseWidth=-1.2,noseBridge=1.3,noseLength=.5,lips=1.2,build=-1.3,masculine=-.9,browRidge=.3)),
  matron=(0,KOSH,52,dict(cheekbones=.6,cheeks=-.1,eyeSize=.7,eyeTilt=-.3,jaw=-.3,faceLength=.5,chin=.1,noseWidth=-.5,noseBridge=1.3,noseLength=.8,build=-.4,masculine=-.5,browRidge=.2,lips=.5)))
# How one face differs from the next in a crowd: each axis is worth about one and a half standard deviations at 1. The eyes stay exactly where they
# are, so eyeballs, lids and lashes still fit. The game mixes these for each person (src/assets/crowd-person.js).
_S=np.cov(__import__('shapes').POP.T);_A=JB[:HEAD,2:4].reshape(HEAD,-1).T
still=lambda d:d-_S@_A.T@np.linalg.solve(_A@_S@_A.T+np.eye(6)*1e-12,_A@d)
AXES={k:still(sum(w*DIR[q] for q,w in m.items())) for k,m in dict(heavy=dict(build=1.7,cheeks=1.0),bones=dict(cheekbones=1.9,cheeks=-.5),nose=dict(noseLength=1.5,noseBridge=1.5),nostrils=dict(noseWidth=1.8,noseTip=1.0),
  jaw=dict(jaw=1.8,chin=1.3),long=dict(faceLength=1.7),lips=dict(lips=1.7,mouthWidth=1.0),brow=dict(browRidge=1.8,brow=-1.0)).items()}
def face(n):
    g,p,s,k=FACES[n];pop=identity(g,p,np.random.default_rng(1).normal(size=(200,64)))[:,:HEAD].mean(0);one=identity(g,p,np.random.default_rng(s).normal(size=(1,64)))[0,:HEAD]
    return pop+(1.2 if g else .9)*(one-pop)+SOUTH(g,dict(carter=1.,merchant=0.,weaver=2.5,matron=3.)[n])+sum(v*DIR[q] for q,v in k.items())
if __name__=='__main__':
    out={}
    for n,(g,p,_,_) in FACES.items():
        I=np.zeros(253);I[:HEAD]=face(n)
        out[n]=dict(model='GNM Head v3 (google/gnm-v3, v3_0/gnm_head.npz), Apache 2.0',gender=g,identity=[round(float(x),5) for x in I],axes={k:[round(float(x),5) for x in v] for k,v in AXES.items()})
    json.dump(out,open(os.path.join(H,'faces.json'),'w'))
