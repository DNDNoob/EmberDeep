# Fits a GNM head to a front portrait: picks the most likely face (by GNM's own sampler) whose eyes, nose, mouth, chin and outline fall
# on points read off the picture. fit_face.py NAME OUT.json   needs GNM_HEAD_NPZ and GNM_REPO
import sys,os,json;H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(H,'..','people'));sys.path.insert(0,os.environ.get('NPCB',''))
from gnm import *
# picture points, in pixels (x right, y down). l/r are the picture's left and right
PTS=dict(
 aritea=dict(eyeL=(300,279),eyeR=(410,276),outL=(270,283.5),inL=(326.7,287),inR=(386,283.5),outR=(436.7,281.7),lidU=(298.5,268.5),lidD=(298.5,290),lidU2=(409,265),lidD2=(409,287),
  tip=(356.7,338),alL=(326,346.7),alR=(379,346.7),sub=(357,358),moL=(316.5,396),moR=(398,394.3),lipU=(357,380),lipM=(357,392.7),lipD=(357,410.7),chin=(357,464),
  sil=[(235.7,290),(475,290),(257.7,390),(460,383),(281.7,433),(430,427),(247,350),(470,345)]),
 ezonai=dict(eyeL=(302.3,282.3),eyeR=(395.7,281),outL=(280,285),inL=(325,286.5),inR=(374,285.5),outR=(416,282.5),lidU=(302,273),lidD=(302,291),lidU2=(395,272),lidD2=(395,290),
  tip=(349,336),alL=(322.3,341.7),alR=(375,340),sub=(350,352),moL=(314.5,385.3),moR=(387.3,384.7),lipU=(350,371.7),lipM=(350,383.3),lipD=(350,399),chin=(350,450),
  sil=[(241.7,316),(449,310),(260.7,390),(429,390),(290,427),(406.7,423)]))
from people import PEOPLE
who,out=sys.argv[1:3];L=PTS[who];g=PEOPLE[who]['gnm'];eth=g['ethnicity']
r=np.random.default_rng(5);S=np.array([ident(g['gender'],eth,r.normal(size=64)) for _ in range(500)]);mu=S.mean(0)
if g['fem']:mu=mu+g['fem']*fem(tuple(eth))
U_,s_,Vt=np.linalg.svd(S-S.mean(0),full_matrices=False);k=60;B=(s_[:k,None]/np.sqrt(len(S)))*Vt[:k]
ex=G('skin_exterior')&~G('ears');nose=G('nose_region');ul,ll=G('upper_lip'),G('lower_lip')
sys.path.insert(0,os.path.join(H,'..','people'));from lib import border,loops
b,be=border(Q[G('skin_exterior')[Q].all(1)],len(T));v0=T;ey=JT[2:4].mean(0)
rims=[l for l in loops(be) if 20<len(l)<120 and abs(v0[l][:,1].mean()-ey[1])<.02 and v0[l][:,2].mean()>ey[2]-.03]
rims.sort(key=lambda l:v0[l][:,0].mean())     # GNM: x to the person's left = picture right; y up; z forward
D_=1.35                                        # camera distance, meters
def pick(v,j):
    """which vertex each picture point is, on the current head"""
    R=[];a=lambda m:np.where(m)[0]
    R+=[(('j',3),L['eyeL']),(('j',2),L['eyeR'])]
    for l,(o,i,u,d) in zip(rims,(('outL','inL','lidU','lidD'),('outR','inR','lidU2','lidD2'))):
        p=v[l];sg=np.sign(p[:,0].mean());R+=[(l[np.argmax(sg*p[:,0])],L[o]),(l[np.argmin(sg*p[:,0])],L[i])];c=p[:,0].mean();m=np.abs(p[:,0]-c)<.006;ii=np.array(l)[m];R+=[(ii[np.argmax(v[ii,1])],L[u]),(ii[np.argmin(v[ii,1])],L[d])]
    n=a(nose);mid=a(ex&(np.abs(v[:,0])<.0035));tip=n[np.argmax(v[n,2])];R.append((tip,L['tip']));nn=n[np.abs(v[n,1]-v[tip,1]+.006)<.008];R+=[(nn[np.argmin(v[nn,0])],L['alL']),(nn[np.argmax(v[nn,0])],L['alR'])]
    lu=a(ul&~G('mouth_sock'));ld=a(ll&~G('mouth_sock'));al=np.r_[lu,ld];R+=[(al[np.argmin(v[al,0])],L['moL']),(al[np.argmax(v[al,0])],L['moR'])]
    mu_=lu[np.abs(v[lu,0])<.004];md=ld[np.abs(v[ld,0])<.004];R+=[(mu_[np.argmax(v[mu_,1])],L['lipU']),(md[np.argmin(v[md,1])],L['lipD']),(mu_[np.argmin(v[mu_,1]-.3*v[mu_,2])],L['lipM'])]
    s=mid[(v[mid,1]<v[tip,1]-.003)&(v[mid,1]>v[mu_,1].max()+.001)&(v[mid,2]>v[tip,2]-.032)];R.append((s[np.argmin(v[s,2]-0*v[s,1])],L['sub']))
    c=mid[(v[mid,1]<v[md,1].min()-.012)&(v[mid,1]>v[md,1].min()-.07)&(v[mid,2]>v[tip,2]-.055)];R.append((c[np.argmin(v[c,1]+.35*(v[tip,2]-v[c,2]))],L['chin']));return R
nm_={tuple(L[q]):q for q in('tip','alL','alR','sub','lipU','lipM','lipD','chin')};w=np.zeros(k);sc=None
for it in range(14):
    I=mu+w@B;v=verts(I);J=JT+np.einsum('i,ijk->jk',I,JB);R=pick(v,J);P3=[];Bs=[];X2=[];sg=[]
    for i,p in R:
        if isinstance(i,tuple):P3.append(J[i[1]]);Bs.append(np.einsum('ki,ij->kj',B,JB[:,i[1]]));sg.append(.7)
        else:P3.append(v[i]);Bs.append(np.einsum('ki,ij->kj',B,IB[:,i]));sg.append({'tip':12.,'alL':.5,'alR':.5,'sub':2.,'lipU':.5,'lipM':.5,'lipD':.5,'chin':.8}.get(nm_.get(tuple(p)),1.))
        X2.append(p)
    # the outline: the widest skin at that height
    if sc is not None:
        for q in L['sil']:
            y=(cy-q[1])/sc;m=np.where(ex&(np.abs(v[:,1]-y)<.004)&(v[:,2]>J[2:4,2].mean()-.075))[0];sd=1 if q[0]>cx else -1
            pr=v[m,0]*D_/(D_-(v[m,2]-zc));i=m[np.argmax(sd*pr)];P3.append(v[i]);Bs.append(np.einsum('ki,ij->kj',B,IB[:,i]));X2.append(q);sg.append(2.2)
    P3,Bs,X2,sg=np.array(P3),np.array(Bs),np.array(X2,float),np.array(sg);zc=J[2:4,2].mean();f=D_/(D_-(P3[:,2]-zc))
    # scale and shift from the current points, then the face
    a=P3[:,:2]*f[:,None];b_=X2*[1,-1];ma,mb=np.average(a,0,1/sg),np.average(b_,0,1/sg);sc=(((a-ma)*(b_-mb)).sum(1)/sg).sum()/(((a-ma)**2).sum(1)/sg).sum();cx,cy=mb[0]-sc*ma[0],-(mb[1]-sc*ma[1])
    pix=np.stack([a[:,0]*sc+cx,-a[:,1]*sc+cy],1);res=X2-pix;n=len(P3)
    A=np.concatenate([(Bs[:,:,0]*(f*sc)[:,None]),-(Bs[:,:,1]*(f*sc)[:,None])])/np.r_[sg,sg][:,None];y_=np.r_[res[:,0],res[:,1]]/np.r_[sg,sg]
    # outline points only move sideways
    if it:A[n+len(R):]=0;y_[n+len(R):]=0
    # a front picture says nothing about how far the nose stands out: ask for a young nose
    iN=[j for j,p in enumerate(X2[:len(R)]) if tuple(p) in(tuple(L['tip']),tuple(L['alL']),tuple(L['alR']))];zt=P3[iN,2]*[1,-.5,-.5];zd=zt.sum();zr=np.einsum('jk,j->k',Bs[iN][:,:,2],[1,-.5,-.5])
    if os.environ.get('DBG') and it in(0,13):print('nose stands out mm',round(zd*1e3,1))
    A=np.concatenate([A,zr[None]/.00015]);y_=np.r_[y_,(PEOPLE[who]['gnm'].get('nose',zd)-zd)/.00015]
    lam=float(os.environ.get('LAM','12'));y_=y_+A@w;w=w+.6*(np.linalg.solve(A.T@A+lam*np.eye(k),A.T@y_)-w)
    if it in(0,13) and os.environ.get('DBG'):
        nmz={tuple(z):q for q,z in L.items() if q!='sil'}
        print(' '.join(f"{nmz.get(tuple(p),'sil')}:{r_[0]:.0f},{r_[1]:.0f}" for p,r_ in zip(X2,res)))
        print('J',J[2:4].round(4).tolist())
    if it in(0,5,13):print(it,'mean miss px',np.abs(res).mean().round(2),'px per m',round(sc),'|w|',np.linalg.norm(w).round(2))
I=mu+w@B;json.dump(dict(model='GNM Head v3 (google/gnm-v3, file v3_0/gnm_head.npz), Apache 2.0',made_with='fit_face.py: the likeliest face from GNM\'s sampler that lands on points read off '+who+'\'s head picture',identity=[round(float(x),6) for x in I]),open(out,'w'),indent=0)
