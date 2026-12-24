# Stage 3 for a townsperson: the garments they share with Aritea and Ezonai. s3_cloth.py gown|skirt|tunic|tail|trousers
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import stage
W_=P_['wide']
stage.run('s3_cloth.py',{'__name__':'__main__'},[('[.128,.150,.172,.189,.197,.206,.250,.335,.425][::-1]',repr([round(x*W_,4) for x in(.128,.150,.172,.189,.197,.206,.250,.335,.425)][::-1])),
  ('[.092,.105,.125,.143,.160,.180,.228,.315,.400][::-1]',repr([round(x*W_,4) for x in(.092,.105,.125,.143,.160,.180,.228,.315,.400)][::-1])),
  ('[.152,.164,.184,.202,.216,.226][::-1]',repr([round(x*W_,4) for x in(.152,.164,.184,.202,.216,.226)][::-1]))]+
  ([("np.hypot(x/1.08,y+.022)-.058,1.)","np.hypot(x/1.08,y+.022)-.058,1.);f_=np.arctan2(np.abs(x),-(y+.022));nk=np.hypot(x,y+.022)<.115;cut=np.where(nk&(z>NZ_-.11),np.minimum(cut,NZ_+.026-%.3f*np.exp(-(f_/.62)**2)-z),cut)"%(.086 if P_['over']=='apron' else .040))] if sys.argv[1]=='gown' else []))      # the neckline: level behind, dipping in front
if sys.argv[1]=='gown':
    # the shoulder seam's crease, eased away
    from lib import lap,vnormals;import numpy as np;from mathutils.bvhtree import BVHTree;from mathutils import Vector
    q=dict(np.load('w/s3_gown.npz'));s=np.load('w/s2.npz');NZ=s['neck'][2];X=q['X'];m=(q['a']<.22)&(X[:,2]>NZ-.17)&(X[:,2]<NZ-.012);X=lap(X,q['Fh'],22,mask=m)
    import pickle;AF=np.array(pickle.load(open('w/s2.pkl','rb'))['faces']);F=AF[s['body'][AF].all(1)];B=BVHTree.FromPolygons([tuple(x) for x in s['Cp']],[tuple(f) for f in F.tolist()])
    for i in np.where(m)[0]:
        p,n,_,d=B.find_nearest(Vector(X[i]));h=(Vector(X[i])-p).dot(n)
        if h<.005:X[i]+=np.array(n)*(.005-h)
    q['X']=X;np.savez('w/s3_gown.npz',**q)
