# Stage 5: every texture, painted by where it sits on the finished figure, and the fine cloth's folds as normal maps.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import sys,os,pickle,time;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import bpy
from lib import *;from gnm import G,Q,z as Z;from who import *
from mathutils.bvhtree import BVHTree;from mathutils import Vector
from scipy.spatial import cKDTree;from PIL import Image
from scipy.ndimage import gaussian_filter as gf
os.makedirs('w/tex',exist_ok=True);t0=time.time();tick=lambda n:print(n,round(time.time()-t0,1))
s=np.load('w/s2.npz');gp=s['gp'];eyeC=(s['gj'][2]+s['gj'][3])/2;S4=pickle.load(open('w/s4.pkl','rb'));S4.update(pickle.load(open('w/s4h.pkl','rb')));LID=pickle.load(open('w/lids.pkl','rb'))
gar={k:dict(np.load('w/s3_%s.npz'%(k+'2' if k in('tunic','drape','stole') else k))) for k in WHO['wear']}
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def srgb(x):x=np.clip(x,0,1);return np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)
def save(n,a,lin=True):
    a=srgb(a) if lin else np.clip(a,0,1);Image.fromarray((a[::-1]*255+.5).astype(np.uint8)).save('w/tex/%s.png'%n)
# ---- occlusion per vertex, from the whole dressed figure
def ao_all():
    V=[];F=[];n=0
    def a(v,f):
        nonlocal n;V.append(v);F.extend((np.asarray(f)+n).tolist());n+=len(v)
    a(gp,Q[(G('skin_exterior')|G('eye_exteriors'))[Q].all(1)])
    for k,g in gar.items():
        f=g['Fl'];f=f[g['keepv'][f].any(1)] if 'keepv' in g else f;a(g['X'],f)
    for k,o in S4.items():
        if k not in('HairCards','Lashes','Tuft','Beard','Mustache','Brows'):a(o['V'],o['F'])
    B=BVHTree.FromPolygons([tuple(x) for x in np.concatenate(V)],F)
    rng=np.random.default_rng(1);D=rng.normal(size=(40,3));D=nz(D)
    def ao(P,N,dist=.16,off=.0016):
        out=np.zeros(len(P));bn=np.zeros((len(P),3))
        for i in range(len(P)):
            o=Vector(P[i]+N[i]*off);c=0;w=0
            for d in D:
                k=d@N[i];e=d if k>0 else -d;k=abs(k)
                if k<.08:continue
                h=B.ray_cast(o,Vector(e),dist);w+=k
                if h[0] is None:c+=k
                else:c+=k*(h[3]/dist)**1.0*.6
            out[i]=c/w
        return out
    return ao
if not os.path.exists('w/ao.pkl') or 'ao' in sys.argv:
    ao=ao_all();A={};ex=G('skin');A['head']=np.ones(len(gp));i=np.where(ex)[0];A['head'][i]=ao(gp[i],vnormals(gp,Q[ex[Q].all(1)])[i]);tick('ao head')
    for k,g in gar.items():
        n=int(g['nl']);A[k]=ao(g['X'][:n],vnormals(g['X'],g['Fh'])[:n],.2,.004)
    for k,o in S4.items():
        nn=vnormals(o['V'],o['F']);A[k]=ao(o['V'],nn,.12,.002) if k not in('HairCards','Lashes','Tuft','Beard','Mustache','Brows') else np.ones(len(o['V']))
    pickle.dump(A,open('w/ao.pkl','wb'));tick('ao')
A=pickle.load(open('w/ao.pkl','rb'))
def nmap(h,P,N):
    """tangent-space normals from a height field (meters) over a surface given by its position map"""
    du=np.roll(P,-1,1)-np.roll(P,1,1);dv=np.roll(P,-1,0)-np.roll(P,1,0);lu=np.linalg.norm(du,axis=2);lv=np.linalg.norm(dv,axis=2);ok=(lu>1e-7)&(lv>1e-7)&(lu<.01)&(lv<.01)
    gu=(np.roll(h,-1,1)-np.roll(h,1,1))/np.maximum(lu,1e-7);gv=(np.roll(h,-1,0)-np.roll(h,1,0))/np.maximum(lv,1e-7);gu,gv=[np.clip(np.where(ok,g,0),-1.2,1.2) for g in(gu,gv)]
    return nz(np.stack([-gu,-gv,np.ones_like(gu)],2))
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
which=[a for a in sys.argv[1:] if a!='ao'] or ['skin','eye','cloth','hair','misc']
# ======================= skin =======================
def warp(uv):
    x=(uv[...,0]-.5)*2;y=(uv[...,1]-.56)/.53;return np.stack([.5+.49*np.tanh(1.9*x)/np.tanh(1.9),.5+.49*np.tanh(1.7*y)/np.tanh(1.7)],-1)
exF=G('skin')[Q].all(1);np.savez('w/headuv.npz',uv=warp(Z['quad_uvs'][exF]),F=Q[exF])
if 'skin' in which:
    N_=2048;use=G('skin_exterior')[Q].all(1);q=Q[use];uv=warp(Z['quad_uvs'][use]);T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);U=np.concatenate([uv[:,[0,1,2]],uv[:,[0,2,3]]]);nr=vnormals(gp,q)
    gr=lambda n:G(n).astype(float)[:,None]
    soft=lambda n,it:lap(gr(n),q,it)
    rimd=np.min([cKDTree(gp[l]).query(gp)[0] for l in LID],0)[:,None]
    M=np.concatenate([gp-eyeC,nr,soft('upper_lip',1),soft('lower_lip',1),soft('ears',2),soft('nose_region',4),rimd,A['head'][:,None]],1)
    (m,),msk=raster(U,T,[M[T]],N_,12);tick('raster skin')
    P_=m[:,:,:3];Nn=nz(m[:,:,3:6]);ul,ll,ear,nose,rim,ao=[m[:,:,k] for k in range(6,12)];x,y,z_=P_[:,:,0],P_[:,:,1],P_[:,:,2];ax=np.abs(x);lip=np.maximum(ul,ll)
    ex,ez=.0277,0.;front=sm(.045,.0,y)
    f0=noise3(P_,.045,1,2);f1=noise3(P_,.012,2,2);f2=noise3(P_,.0035,3,2);f3=noise3(P_,.0011,4,1)
    cheek=np.exp(-(((ax-.040)/.020)**2+((z_+.036)/.017)**2))*front;nosz=np.exp(-((x/.015)**2+((z_+.045)/.013)**2))*front;chin=np.exp(-((x/.018)**2+((z_+.100)/.014)**2))*front;fore=sm(.02,.035,z_)*front
    dx=(ax-ex);under=np.exp(-((dx/.015)**2+((z_+.0135)/.0055)**2))*front;sock=np.exp(-((dx/.019)**2+((z_-.004)/.012)**2))*front
    al=np.ones((N_,N_,3),np.float32)*.80
    def tint(w,rgb):
        global al;al=al*(1-w[:,:,None])+al*np.array(rgb,np.float32)*w[:,:,None]
    al*=(1+.055*f0+.045*f1+.05*f2+.03*f3)[:,:,None]*np.array([1,1,1]);al*=1+np.stack([.02*f1,-.03*f1,-.035*f1],2)
    tint(cheek*.55,(1.06,.76,.72));tint(nosz*.5,(1.04,.78,.74));tint(ear*.4,(1.05,.78,.72));tint(chin*.3,(1.03,.86,.83));tint(fore*.25,(1.02,1.03,.96))
    tint(under*.55,(.70,.60,.64));tint(sock*.45,(.74,.62,.60));tint(sm(-.105,-.135,z_)*.25,(.93,.86,.82))
    if TEB:tint(sm(.9,2.0,noise3(P_,.020,91,2))*.22,(.80,.66,.58))
    # sun spots and freckles, a beauty mark by the mouth
    w1=worley3(P_,.0075,11);sel=noise3(np.floor(P_/.0075),1.,12);tint(sm(.17,.07,w1+.02*f2)*(cheek*.8+fore*.3+nosz*.4)*.32,(.70,.56,.46));w2=worley3(P_,.019,13);tint(sm(.13,.06,w2+.02*f2)*.20*front,(.68,.54,.44))
    if TEB:w3=worley3(P_,.016,14);tint(sm(.24,.10,w3+.05*f2)*.42*sm(-.2,.7,noise3(P_,.03,15)+fore*.6),(.60,.44,.36))      # age spots, most on the brow and temples
    dm=np.sqrt((x+.0265)**2+(z_+.0585)**2);mole=sm(.0017,.0010,dm)*front;tint(mole*(not TEB),(.22,.13,.12))
    # lips: a dull rose, darker where they meet, lighter on the crest
    zl=z_+.0705;tint(lip*(.70 if TEB else .92),(.78,.50,.47) if TEB else (.90,.52,.50));line=np.exp(-((zl-.0002)/.0011)**2)*lip
    hgt=np.zeros((N_,N_),np.float32)
    # ---- fine relief, in meters
    pr=worley3(P_*[1,1,.85],.00125,21);pk=.35+.65*np.clip(nosz+cheek*.9+chin*.7+fore*.5,0,1);pore=np.exp(-(pr/.30)**2)*pk*(1-lip);hgt-=.000055*pore;al*=(1-.10*pore)[:,:,None]
    hgt+=.000028*f3+(.000055 if TEB else .000038)*f2*(1-lip)
    wr=np.zeros((N_,N_),np.float32);g=lambda d,w:np.exp(-(d/w)**2);wob=.0012*noise3(P_,.02,31)+.0005*noise3(P_,.005,32)
    for k,zz in enumerate((.0375,.0455,.0535)):wr+=g(z_-zz-.10*x*x*8+wob*.5+.0011*np.sin(x*95+k*1.7),.0009)*sm(.046,.020,ax)*(.55+.45*np.sin(ax*160+k*2))*.75*front
    wr+=g(ax-.0055+wob,.0008)*sm(.010,.015,z_)*sm(.031,.024,z_)*.55*front
    cx,cz=ax-.0455,z_+.0015;d=np.hypot(cx,cz);th=np.arctan2(cz,cx);wr+=np.where(cx>-.001,np.abs(np.cos(th*4.6+.6+90*wob))**22,0)*sm(.002,.006,d)*sm(.024,.010,d)*.85*(np.abs(th)<1.15)*sm(.055,.03,y)
    for k,(o,w_) in enumerate(((.0125,.0007),(.0165,.0009))):wr+=g(z_+o+7.*(dx+.002)**2*(1+k*.3)-.0035*k+wob*.5,w_)*sm(.018,.008,np.abs(dx-.002*k))*(.7-.25*k)*front
    a_,b_=np.array([.0175,-.047]),np.array([.0305,-.079]);v_=b_-a_;t=np.clip(((ax-a_[0])*v_[0]+(z_-a_[1])*v_[1])/(v_@v_),0,1);dd=np.hypot(ax-a_[0]-t*v_[0]-.003*np.sin(t*np.pi),z_-a_[1]-t*v_[1]);wr+=g(dd,.0011)*(1-.55*t)*1.0*front
    wr+=g(np.hypot((ax-.0315-.2*(-.0815-z_)),(z_+.0865)*.35),.0012)*.45*front*(z_<-.075)
    wr+=g(np.hypot((np.sin(x*2*np.pi/.0019+5*f2)*.0005),0),.00035)*lip*.30
    for zz in(-.132,-.150):wr+=g(z_-zz-6*x*x+wob*2,.0010)*sm(.06,.03,ax)*.8*(y<.05)
    if TEB:
        from beardline import grows
        for k,zz in enumerate((.034,.0405,.0475,.0545,.061)):wr+=g(z_-zz-6*x*x*(1-.15*k)+wob*.9+.0013*np.sin(x*80+k*2.1),.00085)*sm(.052,.030,ax)*(.7+.3*np.sin(ax*130+k*1.7))*1.0*front       # a forehead that has been raised at customers for fifty years
        for k in range(3):wr+=g(z_-(.0125+.0042*k)-.22*(ax-.026)+3*(ax-.03)**2+wob*.5,.0006)*sm(.043,.050,ax)*sm(.066,.056,ax)*.6*sm(.055,.03,y)
        for k in range(5):wr+=g((ax-.036-.0055*k)-.35*(z_+.045)-.004*np.sin(z_*150+k)+wob,.0007)*sm(-.026,-.036,z_)*sm(-.072,-.058,z_)*(.5+.4*np.sin(z_*300+k*2))*front*.7              # fine lines down the cheeks
        wr+=.5*np.abs(noise3(P_,.0028,93))*front*sm(-.03,-.01,z_)*sm(.03,.02,z_)*sm(.012,.020,ax)*.8        # crepe round the eyes
        wr*=1.5;al*=(1-.30*sm(0,.008,grows(P_)))[:,:,None]
    hgt-=.00026*wr;al*=(1-.13*np.clip(wr,0,1.3)*(1-lip*.4))[:,:,None]*1.;al*=(1-np.clip(line,0,1)*.45)[:,:,None]
    # ---- brows: single hairs, near upright at the inner end and lying along the brow toward the temple
    bt=(ax-.0105)/.0365;bc=.0165+.0085*np.sin(np.clip(bt,0,1)**.85*np.pi*.62)-.0035*np.clip(bt-.72,0,1)/.28*1.2;bd=(z_-bc);bw=.0046*np.interp(bt,[0,.12,.45,1],[.75,1.,.85,.22]);env=sm(-.02,.10,bt)*sm(1.04,.86,bt)*sm(1.25,.55,np.abs(bd)/np.maximum(bw,1e-5))*front
    an=np.interp(bt,[0,.2,.5,1],[1.25,.75,.30,-.35]);ca,sa=np.cos(an),np.sin(an);al_=ax*ca+z_*sa;pe=-ax*sa+z_*ca;st=np.zeros_like(x)
    for k in range(3):
        o=(k-1)*.16;c2,s2=np.cos(an+o),np.sin(an+o);A2=np.stack([(ax*c2+z_*s2)/.0050,(-ax*s2+z_*c2)/.00030,np.sign(x)*3+k*7.],2);st=np.maximum(st,sm(.72,1.05,noise3(A2,1.,41+k)))
    brow=np.clip(env**1.4*(.20+.80*st),0,1)*(not TEB);al=al*(1-brow[:,:,None]*.88)+np.array([.060,.046,.042])*brow[:,:,None]*.88;hgt+=.00012*st*env
    # ---- kohl along the lids and a soft smudge above
    up=(z_>-.0035-.12*np.abs(dx));kh=np.where(up,sm(.0026,.0008,rim+.0003*f2),sm(.0014,.0004,rim+.0002*f2)*.75);wing=g(np.hypot((z_-.0002-(ax-.0445)*.42),0),.0009)*sm(.0405,.0425,ax)*sm(.0525,.0465,ax)*front;kh=np.clip(kh,0,1)*front*(.35 if TEB else 1);al=al*(1-kh[:,:,None]*.93)+np.array([.02,.018,.02])*kh[:,:,None]*.93
    smud=np.where(up,sm(.0085,.002,rim),sm(.0045,.001,rim)*.6)*front;tint(smud*(.25 if TEB else .42),(.50,.40,.40))
    # occlusion, warm in the shallow parts as light bleeds through skin
    aoc=np.clip(ao*1.12,0,1);k=np.stack([aoc**.75,aoc**1.05,aoc**1.15],2);al*=.18+.82*k
    ins=np.zeros((N_,N_),bool);a_=(np.array([0,0,0.])==0).any();cov_=P_.any(2);al[~cov_]=np.array([.10,.030,.022])
    save('skin',al*1.0);save('skin_n',nmap(gf(hgt,.6),P_,Nn)*.5+.5,False)
    ro=.60+.05*f1+.05*f2-.13*(nosz+.5*fore+.35*cheek)-.20*lip+.12*pore+.05*wr-.10*kh+.15*brow-.12*sm(.0022,.0006,rim)*(z_<0);ro=np.clip(ro,.28,.85);save('skin_r',np.stack([np.ones_like(ro),ro,np.zeros_like(ro)],2),False);tick('skin')
# ======================= eyes =======================
if 'eye' in which:
    n=512;yy,xx=np.mgrid[0:n,0:n]/n*2-1.;R=.0125;r=np.hypot(xx,yy)*R;iv=Z['template_vertex_positions'][G('irises')];ec=Z['template_joint_positions'][2];lf=G('left_eye')[G('irises')];ir=np.hypot(*(iv[lf][:,:2]-iv[lf][:,:2].mean(0)).T).max()*.97;print('iris radius',ir);np.save('w/iris.npy',[ir,R])
    P3=np.stack([xx,yy,np.zeros_like(xx)],2);c=np.ones((n,n,3))*np.array([.50,.43,.355] if TEB else [.56,.49,.43]);c*=(1+.03*noise3(P3,.12,1))[:,:,None];ve=np.abs(noise3(P3*[1,2.2,1],.16,5,3));c=c*(1-(sm(.07,.0,ve)*sm(.45,.9,np.abs(xx)))[:,:,None]*np.array([.05,.45,.45]))
    c*=(1-.45*sm(.45,1.0,np.abs(xx)))[:,:,None]*np.array([1,.96,.94])
    q=r/ir;a=np.arctan2(yy,xx);fib=noise3(np.stack([np.cos(a)*9,np.sin(a)*9,q*1.2],2),1.,7,2);irc=np.array([.120,.050,.014])*(1+.42*fib)[:,:,None]*(.55+.75*sm(.25,.75,q)*(1-.35*sm(.75,1,q)))[:,:,None]+np.array([.10,.045,.010])*np.exp(-((q-.50-.05*fib)/.10)**2)[:,:,None]
    if TEB:irc=irc*np.array([.75,1.05,1.5])
    irc*=(1-.75*sm(.80,1.0,q))[:,:,None]
    if TEB:irc=irc*(1-.55*sm(.78,.90,q))[:,:,None]+np.array([.16,.17,.18])*(.55*sm(.78,.90,q))[:,:,None]      # the pale ring old eyes get
    w=sm(1.05,.95,q)[:,:,None];c=c*(1-w)+irc*w;pu=sm(.40,.34,q)[:,:,None];c=c*(1-pu)+.004*pu
    # the upper lid's shade
    sh=sm(-.05,.42,yy);c*=(1-.62*sh)[:,:,None];c*=(1-.25*sm(-.25,-.55,yy))[:,:,None];save('eye',c);tick('eye')
# ======================= cloth =======================
GRID=dict(stole=(12,92,0),skirt=(96,40,1),apron=(30,36,0),drape=(12,44,0))
def gridUV(k,n,F):
    if k=='tails':
        NU,NV_=8,26;st=np.arange(n)//(NU*NV_);j,i=(np.arange(n)%(NU*NV_))//NU,np.arange(n)%NU;U=np.stack([(i/(NU-1)*.44+.03+st*.5),1-(j/(NV_-1)*.96+.02)],1);return U[F]
    NU,NV_,cl=GRID[k];j,i=np.arange(n)//NU,np.arange(n)%NU;U=np.stack([i/(NU if cl else NU-1)*.98+.01,1-(j/(NV_-1)*.98+.01)],1)[F].copy()
    if cl:w=(U[:,:,0].max(1)-U[:,:,0].min(1))>.5;U[w,:,0]=np.where(U[w,:,0]<.5,U[w,:,0]+.98,U[w,:,0])
    return U
def unwrap(V,F,ang=66,k=None):
    if k in GRID or k=='tails':return gridUV(k,len(V),F)
    if k=='tunic':
        c=V[F];m=c.mean(1);arm=np.abs(m[:,0])>.14;U=np.stack([(c[:,:,0]+.16)/.32*.68+.01,(c[:,:,2]-1.03)/.33*.95+.02],-1)
        for sg,x0 in((1,.72),(-1,.86)):
            q=arm&(np.sign(m[:,0])==sg)
            if q.any():p=c[q];ce=p.reshape(-1,3).mean(0);a=np.arctan2(p[:,:,0]-ce[0],p[:,:,1]-ce[1])/np.pi*.5+.5;w=(a.max(1)-a.min(1))>.5;a[w]=np.where(a[w]<.5,a[w]+1,a[w]);z0,z1=p[:,:,2].min(),p[:,:,2].max();U[q]=np.stack([x0+a*.10,(p[:,:,2]-z0)/(z1-z0)*.9+.05],-1)
        return U
    V=lap(V,F,30)
    me=bpy.data.meshes.new('u');me.from_pydata(V.tolist(),[],F.tolist());o=bpy.data.objects.new('u',me);bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=np.radians(ang),island_margin=.0,area_weight=.3);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,margin=.004);bpy.ops.object.mode_set(mode='OBJECT')
    u=np.empty(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',u);bpy.data.objects.remove(o);u=u.reshape(-1,4,2);lo,hi=u.min((0,1)),u.max((0,1));print('uv box',lo,hi);return (u-lo)/(hi-lo).max()*.99+.005
def bake(V,Fl,Fh,nl,UVl,N_,extra):
    """fold normals of the fine cloth on the coarse one, plus position/extra maps. the first nl fine vertices are the coarse ones"""
    UVh=cc(np.zeros((nl,3)),Fl,UVl,smooth=False)[2];nh=vnormals(V,Fh);nlw=vnormals(V[:nl],Fl)
    tl=np.concatenate([Fl[:,[0,1,2]],Fl[:,[0,2,3]]]);ul=np.concatenate([UVl[:,[0,1,2]],UVl[:,[0,2,3]]]);th=np.concatenate([Fh[:,[0,1,2]],Fh[:,[0,2,3]]]);uh=np.concatenate([UVh[:,[0,1,2]],UVh[:,[0,2,3]]])
    e1,e2=V[tl[:,1]]-V[tl[:,0]],V[tl[:,2]]-V[tl[:,0]];d1,d2=ul[:,1]-ul[:,0],ul[:,2]-ul[:,0];D=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1];D=np.where(np.abs(D)<1e-12,1e-12,D)
    Tn=nz((e1*d2[:,1:2]-e2*d1[:,1:2])/D[:,None]);Bn=nz((e2*d1[:,0:1]-e1*d2[:,0:1])/D[:,None])
    (nm,),mk=raster(uh,th,[np.concatenate([nh,V],1)[th]],N_,10);(lo,),_=raster(ul,tl,[np.concatenate([nlw[tl],np.repeat(Tn[:,None],3,1),np.repeat(Bn[:,None],3,1),extra[tl]],2)],N_,10)
    n,P=nz(nm[:,:,:3]),nm[:,:,3:6];N,T,B=nz(lo[:,:,:3]),lo[:,:,3:6],lo[:,:,6:9];T=nz(T-N*(T*N).sum(2,keepdims=True));B=nz(B-N*(B*N).sum(2,keepdims=True))
    return nz(np.stack([(n*T).sum(2),(n*B).sum(2),np.maximum((n*N).sum(2),.05)],2)),P,n,lo[:,:,9:],mk
def weave(P,seed,k=1.):
    """slubby hand-woven cloth: threads show as fine streaks both ways"""
    a=noise3(P*[1,1,.12],.0016,seed,1);b=noise3(P*[.12,.12,1],.0016,seed+5,1);return .5*(a+b)*k
if 'cloth' in which:
    UVS={}
    for k,N_,res in(('robe',2048,0),('skirt',2048,0)):
        if 'only' in os.environ and k not in os.environ['only']:continue
        g=gar[k];n=int(g['nl']);uv=unwrap(g['X'][:n],g['Fl'],k=k);UVS[k]=uv;nm,P,nn,ex_,mk=bake(g['X'],g['Fl'],g['Fh'],n,uv,N_,A[k][:,None]);w=weave(P,60);big=noise3(P,.12,61,2);fd=np.clip(nn[:,:,2],0,1)
        c=np.ones((N_,N_,3))*.80;c*=(1+.10*big+.13*w)[:,:,None];c=c*(1+.16*fd[:,:,None]*np.array([1,1.25,1.3])*sm(1.1,1.35,P[:,:,2])[:,:,None])    # the sun has faded the shoulders
        if k=='skirt':
            zz=P[:,:,2];an=np.arctan2(P[:,:,0],-(P[:,:,1]+.05));du=sm(.34,.02,zz+.05*big);c=c*(1-du[:,:,None]*.5)+np.array([1.7,1.45,1.8] if TEB else [.62,1.6,2.2])*.55*du[:,:,None]*.5
            vv,uu=np.mgrid[0:N_,0:N_]/N_;zb=vv*.95;bnd=sm(.030,.033,zb)*sm(.092,.089,zb);zg=np.abs(((uu*44)%1)*2-1);dd=np.abs(zg-.5)*.030;m1=np.abs(zb-.061);dia=np.maximum(sm(.0065,.005,np.abs(m1+(zg)*.024-.020))*(zg<.95),sm(.0065,.0045,m1+np.abs(zg-1)*.03));edge=np.maximum(sm(.0042,.003,np.abs(zb-.033)),sm(.0042,.003,np.abs(zb-.089)));pat=np.clip(np.maximum(dia*bnd,edge),0,1);c=c*(1-pat[:,:,None])+np.array([.62,.36,.40] if TEB else [1.25,4.2,3.2])*.55*pat[:,:,None]*(.85+.3*w[:,:,None])
        else:
            a_=np.abs(P[:,:,0]);cu=sm(1.02,.93,P[:,:,2])*(a_>.15);c*=(1-.25*cu)[:,:,None]
        c*=(.35+.65*np.clip(ex_[:,:,:1]*1.1,0,1));h=.00010*w;nd=nmap(h,P,nn);nm=nz(np.stack([nm[:,:,0]+nd[:,:,0],nm[:,:,1]+nd[:,:,1],nm[:,:,2]],2));save(k,c);save(k+'_n',nm*.5+.5,False);tick(k)
    # tunic, apron, head wrap's loose end and sash tails share one sheet
    N_=2048;C_=np.ones((N_,N_,3),np.float32)*.7;NM=np.zeros((N_,N_,3),np.float32);NM[:,:,2]=1
    for k,(ox,oy,sx,sy) in dict(apron=(0,0,.5,.5),stole=(0,0,.5,.5),tunic=(.5,0,.5,.5),drape=(0,.5,.5,.5),tails=(.5,.5,.5,.5)).items():
        if k not in gar:continue
        if 'only' in os.environ:break
        g=gar[k];n=int(g['nl']);Fl,Fh=g['Fl'],g['Fh'];kf=g['keepv'][Fl].any(1) if 'keepv' in g else np.ones(len(Fl),bool);uv=np.zeros((len(Fl),4,2));uv[kf]=unwrap(g['X'][:n],Fl[kf],k=k);uv[~kf]=0
        H=N_//2;nm,P,nn,ex_,mk=bake(g['X'],Fl,Fh,n,uv,H,A[k][:,None]);w=weave(P,70+len(k));big=noise3(P,.09,71,2);c=np.ones((H,H,3))*.82;c*=(1+.07*big+.12*w)[:,:,None]
        if k=='apron':
            f=noise3(P,.05,81,3);f2=noise3(P,.05,82,3);hp=np.exp(-((np.abs(P[:,:,0])-.09)/.06)**2-((P[:,:,2]-.80)/.12)**2);br=.55+.35*noise3(P,.006,84,2);s1=sm(.25,1.15,hp*1.25+.35*f-.1)*br;s2=sm(.35,1.25,hp*1.15+.45*f2-.15)*br;s3=sm(1.5,1.9,noise3(P,.022,83,2)+.35*hp);dst=sm(.55,.40,P[:,:,2]+.03*big)
            for m_,col in((s1*.85,(.95,.55,.09)),(s2*.75,(.62,.12,.03)),(s3*.5,(.34,.16,.06)),(dst*.35,(.62,.45,.28))):c=c*(1-m_[:,:,None])+c*np.array(col)/.82*m_[:,:,None]
            ed=sm(.0,.02,.0+0*P[:,:,0])
        if k=='stole':
            # handspun wool: brown and madder stripes down both edges, thin ones between, bars across
            vv,uu=np.mgrid[0:H,0:H]/H;j=.004*noise3(P,.01,86);d=np.minimum(uu,1-uu)+j;ln=np.abs(vv-.5)+.002*j
            for m_,col in((sm(.045,.055,d)*sm(.135,.125,d),(.16,.085,.05)),(sm(.160,.166,d)*sm(.186,.180,d),(.42,.075,.045)),(sm(.215,.221,d)*sm(.236,.230,d),(.16,.085,.05)),(sm(.33,.336,d)*sm(.352,.346,d),(.10,.13,.19)),(sm(.40,.406,d)*sm(.425,.419,d),(.42,.075,.045))):c=c*(1-m_[:,:,None])+np.array(col)*(1+.25*w[:,:,None])*m_[:,:,None]
        if k=='tunic':c*=np.array([1,.985,.95])
        if k=='tails':c*=(1+.0*w)[:,:,None]
        c*=(.35+.65*np.clip(ex_[:,:,:1]*1.1,0,1));nd=nmap(.00010*w,P,nn);nm=nz(np.stack([nm[:,:,0]+nd[:,:,0],nm[:,:,1]+nd[:,:,1],nm[:,:,2]],2))
        x0,y0=int(ox*N_),int(oy*N_);C_[y0:y0+H,x0:x0+H]=c;NM[y0:y0+H,x0:x0+H]=nm;UVS[k]=uv*[sx,sy]+[ox,oy];tick(k)
    save('linen',C_);save('linen_n',NM*.5+.5,False);pickle.dump(UVS,open('w/uvs.pkl','wb'))
# ======================= tiled cloth for the wrap and sash, trim, hair, lashes =======================
def tile_noise(n,sx,sy,seed):
    g=np.random.default_rng(seed).standard_normal((n,n));fx,fy=np.fft.fftfreq(n)[None,:],np.fft.fftfreq(n)[:,None];o=np.real(np.fft.ifft2(np.fft.fft2(g)*np.exp(-2*np.pi**2*((fx*sx)**2+(fy*sy)**2))));return o/o.std()
def tnormal(h,k):gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5;return nz(np.stack([-gx*k,-gy*k,np.ones_like(gx)],2))
if 'misc' in which:
    n=512;a=tile_noise(n,14,.8,1);b=tile_noise(n,.8,14,2);cr=tile_noise(n,40,5,3)+.6*tile_noise(n,70,10,4);h=.5*(a+b);save('cloth',np.repeat((.80*(1+.09*h+.05*cr))[:,:,None],3,2));save('cloth_n',tnormal(.5*h+1.6*gf(cr,1,mode='wrap'),.55)*.5+.5,False)
    # the trim: ochre braid with a teal and cream diamond pattern, corded edges. v runs from the robe's edge inward
    H,Wd=128,256;y,x=np.mgrid[0:H,0:Wd];v=y/H;u=x/Wd;t=(u*2)%1;d=np.abs(t-.5)*2+np.abs(v-.53)*3.0;c=np.ones((H,Wd,3))*np.array([.085,.036,.018] if TEB else [.55,.27,.035]);
    def pt(m,col):
        global c;c=c*(1-m[:,:,None])+np.array(col)*m[:,:,None]
    pt(sm(.98,.92,d),(.50,.25,.045) if TEB else (.035,.13,.14));pt(sm(.60,.54,d),(.72,.62,.42));pt(sm(.30,.24,d),(.40,.035,.02));d2=np.abs(((u*2+.5)%1)-.5)*2+np.abs(v-.53)*3.;pt(sm(.34,.28,d2),(.72,.62,.42))
    cord=np.maximum(sm(.10,.07,np.abs(v-.13)),sm(.10,.07,np.abs(v-.93)));pt(cord,(.40,.22,.05) if TEB else (.60,.33,.05));tw=.5+.5*np.sin((u*32+np.where(v<.5,1,-1)*v*22)*2*np.pi);th=tile_noise(256,.7,5,9)[:H];c*=(1+.10*th+cord*(tw-.5)*.5)[:,:,None]*.95
    save('trim',c);hh=.5*th+cord*(2.5*np.sqrt(np.clip(1-((np.where(v<.5,(v-.13),(v-.93)))/.10)**2,0,1))+1.2*tw)+.8*sm(.98,.9,d);save('trim_n',tnormal(gf(hh,.7),.5)*.5+.5,False);tick('misc')
if 'hair' in which:
    n=512;C_=np.zeros((n,n,3));Al=np.zeros((n,n));Hh=np.zeros((n,n));rng=np.random.default_rng(4)
    # four locks stacked in v, hairs run along u: full at the root (u=0), feathered at the tip
    for L in range(4):
        y0=L*n/4+n/8
        for k in range(150):
            off=rng.normal(0,.30)*n/8;off=np.clip(off,-n/8+3,n/8-3);st=int(max(0,rng.normal(-.02,.05))*n);en=int(np.clip(1-abs(off)/(n/8)*.35-abs(rng.normal(0,.14)),.3,.995)*n);xs=np.arange(st,en);u=xs/n;yv=y0+off*(1-.25*u)+4*np.sin(u*rng.uniform(2,6)+rng.uniform(0,6))*u;gy=rng.random()<.07;b=rng.uniform(.55,1.5);col=np.array([.17,.155,.14])*b if gy else np.array([.026,.0145,.0085])*b;hv=rng.random()
            for dy in(0,1):
                yi=np.clip(yv.astype(int)+dy,0,n-1);m=hv>=Hh[yi,xs]-.35;C_[yi[m],xs[m]]=col*(.55+.75*u[m])[:,None];Al[yi[m],xs[m]]=1;Hh[yi[m],xs[m]]=hv
    cov=gf(Al,.6);fill=np.stack([gf(C_[:,:,k]*Al,6)/np.maximum(gf(Al,6),1e-3) for k in range(3)],2);C2=np.where(Al[:,:,None]>0,C_,fill);a8=(np.clip(cov*1.25,0,1)*255).astype(np.uint8);rgb=(srgb(C2)*255).astype(np.uint8);Image.fromarray(np.dstack([rgb,a8])[::-1]).save('w/tex/hair.png');save('hair_n',tnormal(gf(Hh,.7),1.1)*.5+.5,False)
    # braid: solid combed hair, u along the strand
    a=tile_noise(256,30,.9,5);b=tile_noise(256,60,2.5,6);gyk=sm(1.9,2.4,tile_noise(256,60,.8,7));c=np.array([.030,.0165,.0095])*(1+.45*a+.3*b)[:,:,None].clip(.15,3);c=c*(1-gyk[:,:,None]*.75)+np.array([.16,.145,.13])*gyk[:,:,None]*.75;al_=np.clip(.62+.30*a+.10*b,0,1);Image.fromarray(np.dstack([(srgb(np.clip(c,0,1))*255).astype(np.uint8),(al_*255).astype(np.uint8)])[::-1]).save('w/tex/braid.png');save('braid_n',tnormal(a+1.3*b,.55)*.5+.5,False)
    if TEB:
        # white locks: four across v, 1024 fine so single hairs show up close; nearly solid in the middle, split and ragged toward the tip
        n=1024;C_=np.zeros((n,n));Yl=np.zeros((n,n));Al=np.zeros((n,n));Hh=np.zeros((n,n));rng=np.random.default_rng(14);hw=n/8
        for L in range(4):
            y0=L*n/4+hw;tuft=rng.normal(0,.5,(5,));ph=rng.uniform(0,6,5)
            few=L==3            # the fourth is a handful of single hairs, for the brows and for wisps over the beard
            for k in range(9 if few else 230):
                c_=rng.integers(0,5);off=np.clip(((c_-2)/2.6+.24*rng.normal())*hw*.86,-hw+5,hw-5);st=int(max(0,rng.normal(-.02,.03))*n);en=int(np.clip(1-(abs(off)/hw)**2*.30-abs(rng.normal(0,.13)),.35,.995)*n);xs=np.arange(st,en);u=xs/n
                if few:off=((k+rng.uniform(.2,.8))/9*2-1)*hw*.80
                tx=0 if few else ((c_-2)/2.6*hw*.60+tuft[c_]*10);yv=y0+off*(1-u**1.6*(.35 if few else .75))+tx*u**1.6*.75+5*np.sin(u*rng.uniform(3,7)+ph[c_])*u;b=np.clip(rng.normal(.80,.13),.35,1.05)*(.45 if rng.random()<.10 else 1);hv=rng.random();yl=rng.uniform(0,1)
                if few:b=max(b,.62);wd_=np.clip((1-(xs-st)/max(en-st,1))**.6*8,1,8)
                for dy in range(9) if few else (0,1):
                    yi=np.clip(yv.astype(int)+dy,0,n-1);m=(hv>=Hh[yi,xs]-.3)&((dy<wd_) if few else True);C_[yi[m],xs[m]]=b*(.80+.20*u[m])*(1 if dy else .82);Yl[yi[m],xs[m]]=yl;Al[yi[m],xs[m]]=1;Hh[yi[m],xs[m]]=hv
        cov=np.clip(gf(Al,.55)*1.35,0,1);fl=lambda q:np.where(Al>0,q,gf(q*Al,6)/np.maximum(gf(Al,6),1e-3));g_=fl(C_);y_=fl(Yl)
        def hairpng(name,g_,y_,a):Image.fromarray(np.dstack([(srgb(np.stack([g_,g_*(.985-.03*y_),g_*(.95-.11*y_)],2))*255).astype(np.uint8),(np.clip(a,0,1)*255).astype(np.uint8)])[::-1]).save('w/tex/%s.png'%name)
        hairpng('beard',g_,y_,cov);save('beard_n',tnormal(gf(Hh,.8),1.0)*.5+.5,False)
        a=tile_noise(512,30,1.0,5);b=tile_noise(512,60,3,6);hairpng('bcap',np.clip(.52*(1+.40*a+.2*b),.08,1),np.clip(.5+.3*b,0,1),np.clip(.60+.32*a+.10*b,0,1));save('bcap_n',tnormal(a+1.3*b,.55)*.5+.5,False);tick('white hair')
    # lashes: dark curved hairs, upper lid in the top... v 0-.5 is the upper lid (root at 0), .5-1 the lower
    n=512;L_=np.zeros((n,n*2));
    for part,(v0,cnt,wd) in enumerate(((0,34,2.0),(.5,15,1.2)) if TEB else ((0,50,2.5),(.5,24,1.5))):
        for k in range(cnt):
            x0=(k+rng.uniform(.1,.9))/cnt*n*2;ln=rng.uniform(.55,.99)*n*.5;ys=np.arange(int(ln));t_=ys/ln;cl=rng.normal(0,14);xs=x0+cl*t_**1.5
            for y_,x_,tt in zip(ys,xs,t_):
                w_=wd*(1-tt)**.6+.45
                for q in range(int(np.floor(x_-w_)),int(np.ceil(x_+w_))+1):
                    L_[int(v0*n)+y_,q%(n*2)]=max(L_[int(v0*n)+y_,q%(n*2)],np.clip(w_-abs(q-x_)+.5,0,1))
    al8=(np.clip(L_,0,1)*255).astype(np.uint8);Image.fromarray(np.dstack([np.full((n,n*2,3),70 if TEB else 14,np.uint8),al8])[::-1]).save('w/tex/lash.png');tick('hair')
