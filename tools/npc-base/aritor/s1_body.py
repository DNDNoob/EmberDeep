# Stages 1 and 2 for a townsperson: their MPFB body, their own GNM head on it (faces.json), a few years on the face, weights and the relaxed stance.
import sys,os;H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from people import *;import stage,json,numpy as np
os.makedirs('w',exist_ok=True);json.dump(json.load(open(os.path.join(H,'faces.json')))[ME],open('w/face.json','w'))
g={'__name__':'__main__'};NECK=1.4071 if GIRL else 1.5503     # every body is brought to the height the clothes are cut for
stage.run('s1_body.py',g,[("repr(os.path.join(H,ME+'.json'))","repr(os.path.abspath('w/face.json'))"),('"k_=1."',repr("k_=%r/rig.data.bones['neck_01'].head_local.z"%NECK))],upto="run('s2_join.py',[])")
if P_['age']:
    # skin that has let go: jowls and cheeks lower, hollow temples, longer ears and nose tip
    from age import older;s=dict(np.load('w/s1.npz'));s['gv']=older(s['gv'],s['gj'][2:4].mean(0),P_['age']);np.savez('w/s1.npz',**s)
stage.run('s1_body.py',g,[('for z in np.arange(.05,1.45,.05):','for z in ():')],start="run('s2_join.py',[])")
