# Stage 3 for Aritea and Ezonai: their garments, draped by Blender's cloth simulation as the arms come down. s3_cloth.py gown|skirt|tunic|tail|trousers
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import reuse
globals().update({k:v for k,v in reuse.run('s3_drape.py',{'__name__':'__main__'},[("RIGGED=part in('robe','tunic')","RIGGED=part in('gown','tunic')")],upto='arm_t=lambda').items() if not k.startswith('__')})
J=json.load(open('w/joints.json'));R0=J['rest'];NZ_=R0['neck_01'][2];HX=R0['hand_l'][0];WZ=P_['waist'];ARM=[i for i,b in enumerate(bones) if any(b.startswith(k) for k in('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb'))]
def tube(NA,rows):
    """rows of (z, rx, ry, cy, pleat depth, pleat count)"""
    th=np.linspace(0,2*np.pi,NA,endpoint=False);V=[]
    for z,rx,ry,cy,pd,pc in rows:
        pl=1+pd*np.sin(pc*th+1.1*np.sin(3*th)+.4);V.append(np.stack([rx*pl*np.sin(th),cy-ry*pl*np.cos(th),np.full(NA,z)],1))
    n=len(rows);return np.concatenate(V),np.array([[j*NA+i,(j+1)*NA+i,(j+1)*NA+(i+1)%NA,j*NA+(i+1)%NA] for j in range(n-1) for i in range(NA)])
def spine_leg(X,k0,z0,z1):
    w=np.zeros((len(X),len(bones)));below=np.clip((z0-X[:,2])/(z0-z1),0,1);sd=np.clip(np.abs(X[:,0])/.1,0,1);k=k0*sd*below;w[:,bi['pelvis']]=1-k;w[np.arange(len(w)),np.where(X[:,0]>0,bi['thigh_l'],bi['thigh_r'])]=k;return w
T=s['tights'];TF=AF[T[AF].all(1)];ip=lambda x,a,b:np.interp(x,a,b);noarm=bodyF[(W[:,ARM].sum(1)<.5)[bodyF].all(1)]
if part in('gown','tunic'):
    F=TF;ax=np.abs(C[:,0]);end=HX+(.020 if part=='gown' else .016);bot=WZ-(.05 if part=='gown' else .045)
    keep=((C[F][:,:,2].min(1)>bot)|((ax[F].min(1)>.24)&(C[F][:,:,2].min(1)>.9)))&(ax[F].mean(1)<end);F0=F[keep];F,u=compact(F0);V=C[u].copy();R=C[u];w0=W[u]
    a=np.clip((np.abs(R[:,0])-.17)/(end-.17),0,1)*(W[u][:,ARM].sum(1)>.5)
    # wool does not dip into every hollow of the body: ease the torso first
    tor=(a<.02);soft=lap(V,F,8 if part=='gown' else 10,mask=tor&(C[u][:,2]<NZ_-.05));cl=.02;V=np.where(tor[:,None],V+np.clip((soft-V),-cl,cl)*[1,1,0],V)
    n=vnormals(V,F);n=lap(n,F,3);n/=np.linalg.norm(n,axis=1,keepdims=True)
    V=V+n*((.008+.004*a) if part=='gown' else (.016+.024*a**1.2))[:,None]
    A=np.concatenate([a[:,None],R],1);V,Fl=cc(V,F);A=cc(A,F,smooth=False)[0];a,R=A[:,0],A[:,1:]
    x,y,z=V[:,0],V[:,1],V[:,2]
    if part=='gown':cut=np.where(z>NZ_-.06,np.hypot(x/1.08,y+.022)-.058,1.)
    else:
        zs=NZ_-.120;cut=np.where(z>NZ_-.06,np.hypot(x/1.08,y+.030)-.078,1.);cut=np.where((y<-.02)&(z>zs),np.minimum(cut,np.abs(x)-(.003+(z-zs)*.24)),cut)
    kf=(cut[Fl]>0).sum(1)>=3
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components   # only the garment itself, no loose rings of cloth
    e=edges_of(Fl[kf]);_,lb=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(V),len(V))),False);kf[kf]=lb[Fl[kf][:,0]]==np.bincount(lb[Fl[kf][:,0]]).argmax()
    Fl,u=compact(Fl[kf]);V,a,R=V[u],a[u],R[u];nl=len(V);b,be=border(Fl,nl)
    for l in loops(be):
        if len(l)>12:smooth_loop(V,l,25)
    Vh,Fh=cc(V,Fl);aux=cc(np.concatenate([a[:,None],R],1),Fl,smooth=False)[0];a,R=aux[:,0],aux[:,1:]
    bh,_=border(Fh,len(Vh));zz=Vh[:,2];top=bh&(zz>NZ_-.16)&(np.abs(R[:,0])<.2);k=lap(top.astype(float)[:,None],Fh,6)[:,0]
    pin=np.maximum(np.where(top,1.,0),np.clip(k*1.5,0,.7)*(k>.05));pin=np.where((zz<WZ+.012)&(a<.01),1,pin);pin=np.maximum(pin,np.where(a>.955,.95 if part=='gown' else .6,0));w0=body_weights(Vh,C)
    collider('body',C,bodyF,.003,w=W)
    if part=='gown':X=sim(part,Vh,Fh,pin,34,shrink=-.015,bend=1.6,tens=15,mass=.3,selfc=False,w=w0)
    else:X=sim(part,Vh,Fh,pin,42,shrink=-.045,bend=.25,tens=12,mass=.25,selfc=False,w=w0)
elif part=='skirt':
    # wool cut in gores: close at the waist, clear of the hands, wide at the floor
    zs=np.linspace(WZ+.006,.030,42);t=(zs[0]-zs)/(zs[0]-zs[-1]);h=[WZ,1.02,.94,.86,.78,.70,.55,.30,.02]
    rows=[(z,ip(z,h[::-1],[.128,.150,.172,.189,.197,.206,.250,.335,.425][::-1]),ip(z,h[::-1],[.092,.105,.125,.143,.160,.180,.228,.315,.400][::-1]),-.058+.035*q,(.006+.050*q)*min(1,q*6),11) for z,q in zip(zs,t)]
    V,Fl=tube(96,rows);nl=len(V);Vh,Fh=cc(V,Fl);pin=(Vh[:,2]>WZ-.012).astype(float);a=np.zeros(len(Vh))
    collider('body',Cp,noarm,.005);collider('floor',np.array([[-2,-2,0],[2,-2,0],[2,2,0],[-2,2,0.]]),np.array([[0,1,2,3]]))
    X=sim(part,Vh,Fh,pin,46,shrink=0,bend=3.,tens=15,mass=.35)
elif part=='tail':
    zs=np.linspace(WZ+.020,.745,20);h=[1.14,1.06,.98,.90,.82,.74]
    rows=[(z,ip(z,h[::-1],[.152,.164,.184,.202,.216,.226][::-1]),ip(z,h[::-1],[.108,.122,.134,.142,.148,.154][::-1]),ip(z,h[::-1],[-.040,-.034,-.022,-.018,-.020,-.022][::-1]),.030+.022*(zs[0]-z)/.4,10) for z in zs]
    V,Fl=tube(80,rows);nl=len(V);Vh,Fh=cc(V,Fl);pin=(Vh[:,2]>WZ+.002).astype(float);a=np.zeros(len(Vh))
    collider('body',Cp,noarm,.016);X=sim(part,Vh,Fh,pin,42,shrink=-.03,bend=.3,tens=12,mass=.25)
elif part=='trousers':
    F=TF[(C[TF][:,:,2].min(1)>.335)&(C[TF][:,:,2].max(1)<WZ+.02)&(np.abs(C[TF][:,:,0]).max(1)<.27)];F,u=compact(F);V=C[u].copy()
    leg=V[:,2]<.86;soft=lap(V,F,8,mask=leg);V=np.where(leg[:,None],soft,V);n=lap(vnormals(V,F),F,3);n/=np.linalg.norm(n,axis=1,keepdims=True)
    V=V+n*(.010+.016*np.interp(V[:,2],[.335,.42,.60,.86,.95],[.1,1.,.9,.5,0]))[:,None];V,Fl=cc(V,F);V[:,0]=np.where(V[:,2]<.84,np.sign(V[:,0])*np.maximum(np.abs(V[:,0]),.006),V[:,0]);nl=len(V)
    Vh,Fh=cc(V,Fl);pin=((Vh[:,2]>WZ-.10)|(Vh[:,2]<.352)).astype(float);a=np.zeros(len(Vh));collider('body',Cp,bodyF,.003)
    X=sim(part,Vh,Fh,pin,40,shrink=-.15,bend=.6,tens=14,mass=.35,selfc=False)
X,bad=nudge_out(X,Fh,.007 if part!='trousers' else .005,Cp,bodyF);print('nudged',bad)
if part in('gown','tunic'):
    from gnm import G,Q;bf=Q[G('skin_exterior')[Q].all(1)];bf=bf[s['gp'][bf][:,:,2].max(1)<NZ_+.035];m=(a<.05)&(X[:,2]>NZ_-.2);Y=X[m];Y,b2=nudge_out(Y,Fh,.004,s['gp'],bf);X[m]=Y;print('off the bust',b2)
if part in('gown','tunic'):
    X=lap(X,Fh,4,mask=(a>.30)&(a<.70));X,_b=nudge_out(X,Fh,.006,Cp,bodyF)      # the crook of the elbow folds into itself: open it
    w=w0;inarm=a>.02;w2=w.copy();w2[inarm]=0;w2[np.ix_(np.where(inarm)[0],ARM)]=w[np.ix_(np.where(inarm)[0],ARM)];z0=w2.sum(1)<.2
    side=np.where(X[:,0]>0,bi['upperarm_l'],bi['upperarm_r']);w2[z0&inarm]=0;w2[np.where(z0&inarm)[0],side[z0&inarm]]=1;w=w2/w2.sum(1,keepdims=True)
    hnd=[i for i in ARM if not bones[i].startswith(('upperarm','lowerarm'))];tot=w[:,hnd].sum(1);w[:,hnd]=0;w[np.arange(len(w)),np.where(X[:,0]>0,bi['lowerarm_l'],bi['lowerarm_r'])]+=tot
    hd=w[:,bi['head']].copy();w[:,bi['head']]=0;w[:,bi['neck_01']]+=hd
elif part=='skirt':w=spine_leg(X,.16,.98,.55)
elif part=='tail':w=spine_leg(X,.55,1.0,.78)
else:w=body_weights(X)
w=lap(w,Fh,8);np.savez('w/s3_%s.npz'%part,X=X,Fh=Fh,Fl=Fl,nl=nl,w=w,a=a);print('low faces',len(Fl))
