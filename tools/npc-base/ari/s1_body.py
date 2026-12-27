# Stages 1 and 2 for Aritea or Ezonai: their MPFB body, their own GNM head on it, weights and the relaxed stance. NPC=aritea|ezonai
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import reuse;H=os.path.dirname(os.path.abspath(__file__))
S_=P_.get('head',.97)
run=lambda n,s:reuse.run(n,{'__name__':'__main__'},s)
run('s1_body.py',[("WHO['body']",repr(P_['macros'])),("k_=NECK/rig.data.bones['neck_01'].head_local.z","k_=1."),
 ("os.path.join(os.path.dirname(os.path.abspath(__file__)),'..',WHO['identity'])",repr(os.path.join(H,ME+'.json'))),("S=0.97","S=%r"%S_),("if TEB:\n    from age import older;gv=older(gv,em)","from young import younger;gv=younger(gv,S*gem+off,abs(S*(gj[2]-gj[3])[0])/2,P_['young'])"),("from who import *","from who import *;P_=%r"%P_)])
run('s2_join.py',[])
import numpy as np,bpy
if ME=='aritea':
    # The body under her gown is only a dress form: a plain, smooth torso with no detail. It is what the wool hangs on, and it is never exported.
    import pickle;from scipy.ndimage import gaussian_filter as gf;from mathutils.bvhtree import BVHTree;from mathutils import Vector
    q=dict(np.load('w/s2.npz'));C=q['C'];AF=np.array(pickle.load(open('w/s2.pkl','rb'))['faces']);NZ_=q['neck'][2];bn=[str(b) for b in q['bones']];arm=[i for i,b in enumerate(bn) if b.startswith(('upperarm','lowerarm','hand'))]
    wa=q['W'][:,arm].sum(1);F=AF[q['body'][AF].all(1)];F=F[wa[F].max(1)<.5];B=BVHTree.FromPolygons([tuple(x) for x in C],[tuple(f) for f in F.tolist()]);z0,z1=P_['waist']-.09,NZ_-.05;cy=-.045
    th=np.linspace(-np.pi,np.pi,73)[:-1];zs=np.linspace(z0,z1,40);R=np.full((40,72),np.nan)
    for a,z in enumerate(zs):
        for b,t in enumerate(th):
            h=B.ray_cast(Vector((0,cy,z)),Vector((np.sin(t),-np.cos(t),0)),.3)
            if h[0] is not None and abs(h[0][0])<.150:R[a,b]=h[3]
        m=np.isnan(R[a]);R[a,m]=np.interp(th[m],th[~m],R[a,~m],period=2*np.pi)
    # the front hangs straight from the collarbone to the waist
    fr=np.exp(-(np.abs(th)/1.15)**4)[None];u=np.clip((zs-P_['waist'])/(1.315-P_['waist']),0,1)[:,None];ia,ib=np.argmin(np.abs(zs-P_['waist'])),np.argmin(np.abs(zs-1.315));line=R[ia]*(1-u)+R[ib]*u+.010*np.sin(np.pi*u);on=((zs>=zs[ia])&(zs<=zs[ib]))[:,None]
    R=np.where(on,R*(1-fr)+line*fr,R);R=gf(R,(2.2,2.5),mode=('nearest','wrap'))
    from scipy.interpolate import RegularGridInterpolator;f=RegularGridInterpolator((zs,np.r_[th,np.pi]),np.c_[R,R[:,0]],bounds_error=False,fill_value=None)
    sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
    for k,o in(('body',0.),('tights',.002)):
        m=q[k]&(C[:,2]>z0)&(C[:,2]<z1);p=C[m];t=np.arctan2(p[:,0],-(p[:,1]-cy));r=np.hypot(p[:,0],p[:,1]-cy);w=sm(z0,z0+.03,p[:,2])*sm(z1,z1-.05,p[:,2])*sm(.45,.10,wa[m]);k_=1+w*((f(np.c_[p[:,2],t])+o)/r-1);d=np.zeros_like(p);d[:,0]=p[:,0]*(k_-1);d[:,1]=(p[:,1]-cy)*(k_-1);q['C'][m]+=d;q['Cp'][m]+=d
    np.savez('w/s2.npz',**q)
s=np.load('w/s2.npz');rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
M=s['MB'];bn=[str(b) for b in s['bones']];J={b:(M[i]@np.r_[np.array(rig.data.bones[b].head_local),1])[:3].round(4).tolist() for i,b in enumerate(bn)};J0={b:[round(x,4) for x in rig.data.bones[b].head_local] for b in bn}
import json;json.dump(dict(posed=J,rest=J0),open('w/joints.json','w'),indent=0)
C=s['Cp'][s['body']]
print('height',s['gp'][:,2].max().round(3))
for z in np.arange(.05,1.45,.05):
    m=(np.abs(C[:,2]-z)<.012)&(np.abs(C[:,0])<.20)&(np.abs(C[:,0])<(.135 if z>.6 else .2));print('z %.2f'%z,'halfwidth',np.abs(C[m,0]).max().round(3) if m.any() else '-','y',C[m,1].min().round(3) if m.any() else '',C[m,1].max().round(3) if m.any() else '')
for b in('pelvis','spine_01','spine_02','spine_03','neck_01','head','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l'):print(b,J[b],J0[b])
