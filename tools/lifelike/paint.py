# The skin's textures, painted by where each texel sits on the average head. All are neutral: the game adds the skin tone, hair color and amounts.
#   skin.webp    color, around 0.8: blood in the cheeks, nose and ears, thin skin round the eyes, blotches, soft shade in the folds
#   relief.webp  gray, 0.5 is flat: pores and fine skin grain
#   stubble.webp gray, single short hairs all over, for stubble and buzz cuts
#   masks.webp   gray, six squares: freckles, brows, beard area / scalp area, age lines, lips
import sys,os
from gnm import *;from lib import *;from zones import *
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def srgb(x):x=np.clip(x,0,1);return np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)
def warp(uv):
    """gives the middle of the face more of the texture than the back of the head"""
    x=(uv[...,0]-.5)*2;y=(uv[...,1]-.56)/.53;return np.stack([.5+.49*np.tanh(1.9*x)/np.tanh(1.9),.5+.49*np.tanh(1.7*y)/np.tanh(1.7)],-1)
def frame(v):
    """a head in the painter's frame: x to its left, y back, z up, from the point between the eyes"""
    e=(landmarks(v)[36:48]).mean(0);p=v-[0,e[1],0];c=(JT[2]+JT[3])/2;return np.stack([v[:,0],-(v[:,2]-c[2]),v[:,1]-c[1]],-1)
def paint(V0,out,ao):
    face=G('skin')[Q].all(1);q=Q[face];uv=warp(z['quad_uvs'][face]);tri=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);U=np.concatenate([uv[:,[0,1,2]],uv[:,[0,2,3]]])
    gp=frame(V0);nr=vnormals(gp,q);soft=lambda n,it:lap(G(n).astype(float)[:,None],q,it);LMP=frame(V0*1.)
    lm=landmarks(np.stack([gp[:,0],gp[:,1],gp[:,2]],-1))
    b,be=border(Q[G('skin_exterior')[Q].all(1)],len(gp));lids=[l for l in loops(be) if 20<len(l)<140 and abs(gp[l][:,2].mean())<.02 and gp[l][:,1].mean()<.04];print('lid rims',[(len(l),gp[l].mean(0).round(3)) for l in lids])
    rimd=np.min([cKDTree(gp[l]).query(gp)[0] for l in lids],0)[:,None]
    N=int(os.environ.get('PAINT_N',2048));M=np.concatenate([gp,nr,soft('upper_lip',1),soft('lower_lip',1),soft('ears',2),rimd,ao[:,None]],1);(m,),cov=raster(U,tri,[M[tri]],N,14)
    P=m[:,:,:3];Nn=nz(m[:,:,3:6]);x,y,zz=P[:,:,0],P[:,:,1],P[:,:,2];ul,ll,ear,rim,oc=[m[:,:,k] for k in range(6,11)];ax=np.abs(x);lip=np.maximum(ul,ll)
    # feature positions on the average head
    ex=np.abs(lm[36:48,0]).mean();ez=lm[36:48,2].mean();nosez=lm[33,2];tipz=lm[30,2];mz=lm[60:68,2].mean();chz=lm[8,2];mw=np.abs(lm[[48,54],0]).mean();al=np.abs(lm[[31,35],0]).mean();cor=np.abs(lm[[36,45],0]).mean()
    print('eye',ex,ez,'nose',nosez,tipz,'mouth',mz,mw,'chin',chz,'corner',cor)
    front=sm(.045,.0,y);g=lambda d,w:np.exp(-(d/w)**2);dx=ax-ex;ze=zz-ez
    f0=noise3(P,.045,1,2);f1=noise3(P,.012,2,2);f2=noise3(P,.0035,3,2);f3=noise3(P,.0011,4,1)
    cheek=np.exp(-(((ax-.040)/.021)**2+((zz-(nosez+.008))/.018)**2))*front;nosz=np.exp(-((x/.016)**2+((zz-tipz)/.014)**2))*front;chin=np.exp(-((x/.018)**2+((zz-(chz+.012))/.013)**2))*front;fore=sm(.028,.042,zz)*front*sm(.10,.07,zz)
    under=np.exp(-((dx/.015)**2+((ze+.0145)/.0055)**2))*front;sock=np.exp(-((dx/.019)**2+((ze-.006)/.012)**2))*front
    c=np.ones((N,N,3),np.float32)*.80
    def tint(w,rgb):
        nonlocal c;c=c*(1-w[:,:,None])+c*np.array(rgb,np.float32)*w[:,:,None]
    c*=(1+.045*f0+.035*f1+.035*f2+.02*f3)[:,:,None];c*=1+np.stack([.018*f1,-.030*f1,-.034*f1],2)
    tint(cheek*.45,(1.04,.84,.81));tint(nosz*.40,(1.03,.83,.80));tint(ear*.45,(1.05,.78,.72));tint(chin*.28,(1.03,.88,.85));tint(fore*.25,(1.02,1.02,.95));tint(under*.45,(.78,.68,.72));tint(sock*.35,(.82,.71,.70))
    tint(sm(chz-.004,chz-.04,zz)*.22*front,(.94,.88,.85));tint(sm(.0022,.0006,rim)*.6,(1.0,.70,.66))
    # relief
    pr=worley3(P*[1,1,.85],.00130,21);pk=.42+.58*np.clip(nosz+cheek*.9+chin*.7+fore*.5,0,1);pore=np.exp(-(pr/.32)**2);rel=-.62*pore*(1-lip)*(.55+.45*pk)+.24*f3+.42*f2*(1-lip)
    rel+=np.sin(x*2*np.pi/.0021+5*f2)*lip*.34
    rel=rel*(1-.6*ear);c*=(1-.09*pore*pk)[:,:,None]
    k=np.clip(oc*1.10,0,1);c*=.16+.84*np.stack([k**.75,k**1.05,k**1.15],2)
    seam=np.exp(-((zz-mz-.0012*np.cos(ax/mw*np.pi)*0)/.0012)**2)*sm(mw+.002,mw-.003,ax)*front*lip;c*=(1-.35*seam)[:,:,None]
    c[~P.any(2)]=np.array([.62,.60,.60])*.8
    Image.fromarray((srgb(c)[::-1]*255+.5).astype(np.uint8)).save(out+'/skin.webp',quality=84,method=6)
    Image.fromarray((np.clip(.5+rel*.40,0,1)[::-1]*255+.5).astype(np.uint8)).save(out+'/relief.webp',quality=62,method=6)
    # ---- short hairs lying the way they grow: down the face and neck, away from the crown on the skull
    r3=P-np.array([0,.12,.095]);up=np.zeros_like(P);skull=sm(-.01,.03,inside_hairline(x,y,zz))[:,:,None];D=nz(nz(r3)*skull+np.array([0,0,-1.])*(1-skull)+Nn*0);D=nz(D-Nn*(D*Nn).sum(2,keepdims=True));E=np.cross(Nn,D);st=np.zeros((N,N),np.float32)
    for i in range(3):
        o=(i-1)*.30;d2=D*np.cos(o)+E*np.sin(o);e2=E*np.cos(o)-D*np.sin(o);st=np.maximum(st,sm(.25,1.0,noise3(np.stack([(P*d2).sum(2)/.0024,(P*e2).sum(2)/.00042,(P*Nn).sum(2)/.004+i*9],2),1.,51+i)))
    # ---- masks
    w1=worley3(P,.0062,11);sel=noise3(np.floor(P/.0062),1.,12);w2=worley3(P,.012,13);spread=np.clip(cheek*1.0+nosz*.9+fore*.45+.10*front+np.exp(-((zz-nosez-.012)/.02)**2)*front*.5,0,1)
    fr=np.clip(sm(.26,.10,w1+.05*f2)*np.clip(.55+.5*sel,0,1)+.8*sm(.19,.08,w2+.03*f2),0,1)*spread
    # brows: single hairs, near upright at the inner end and lying along the brow toward the temple. thickness is a threshold on this
    bl=[lm[i] for i in(21,20,19,18,17)];br=[lm[i] for i in(22,23,24,25,26)];bx=np.array([(abs(a[0])+abs(b_[0]))/2 for a,b_ in zip(bl,br)]);bz=np.array([(a[2]+b_[2])/2 for a,b_ in zip(bl,br)]);print('brow',bx.round(4),bz.round(4))
    x0,x1=bx[0]-.002,bx[-1]+.001;bt=(ax-x0)/(x1-x0);bc=np.interp(ax,bx,gf(bz,.4))-.0012;bd=zz-bc;bw=.0078*np.interp(bt,[0,.12,.5,1],[.78,1.,.80,.34]);env=sm(-.06,.16,bt)*sm(1.08,.80,bt)*np.clip(1-np.abs(bd)/np.maximum(bw,1e-5),0,1)**.8*front
    an=np.interp(bt,[0,.2,.5,1],[1.25,.75,.28,-.35]);st=np.zeros_like(x)
    for i in range(3):
        o=(i-1)*.16;c2,s2=np.cos(an+o),np.sin(an+o);A2=np.stack([(ax*c2+zz*s2)/.0065,(-ax*s2+zz*c2)/.00032,np.sign(x)*3+i*7.],2);st=np.maximum(st,sm(-.05,.6,noise3(A2,1.,41+i)))
    brow=np.clip(env*(.42+.62*st),0,1)
    # where a beard grows: mustache, chin, jaw, up to the sideburns; bare below the lower lip's corners and high on the cheek
    line=beard_line(ax,lm);low=chz-.020
    bd_=sm(-.003,.007,line-zz+.0016*f1)*sm(low-.012,low+.008,zz)*sm(.105,.085,y);bd_*=1-lip**.5*1.;bd_*=1-.75*np.exp(-(((ax-.013)/.005)**2+((zz-mz+.014)/.004)**2));bd_=np.clip(bd_*(1-ear),0,1)
    # scalp: distance inside a natural hairline, 0 at the line, 1 at 3 cm in
    sc=np.clip((inside_hairline(x,y,zz)+.0022*f1)/.03*.88+.12,0,1)*(1-ear)
    # age: every fold, as a depth
    wr=np.zeros((N,N),np.float32);wob=.0012*noise3(P,.02,31)+.0005*noise3(P,.005,32)
    for i,h in enumerate((.034,.0425,.051,.059)):wr+=g(zz-h-8*x*x*.1+wob*.6+.0011*np.sin(x*95+i*1.7),.0011)*sm(.048,.018,ax)*(.55+.45*np.sin(ax*160+i*2))*.95*front
    wr+=g(ax-.0062+wob,.0010)*sm(.004,.012,zz)*sm(.034,.024,zz)*.8*front
    cx,cz=ax-(cor+.002),ze+.001;d=np.hypot(cx,cz);t_=np.arctan2(cz,cx);wr+=np.where(cx>-.001,np.abs(np.cos(t_*4.6+.6+90*wob))**18,0)*sm(.002,.006,d)*sm(.026,.010,d)*1.0*(np.abs(t_)<1.15)*sm(.058,.03,y)
    for i,(o,w_) in enumerate(((.0125,.0009),(.0170,.0012),(.0215,.0012))):wr+=g(ze+o+7.*(dx+.002)**2*(1+i*.3)-.0035*i*.5+wob*.5,w_)*sm(.019,.008,np.abs(dx-.002*i))*(.8-.2*i)*front
    a_,b_=np.array([al+.004,nosez+.007]),np.array([mw+.007,mz-.002]);v_=b_-a_;t=np.clip(((ax-a_[0])*v_[0]+(zz-a_[1])*v_[1])/(v_@v_),0,1);dd=np.hypot(ax-a_[0]-t*v_[0]-.0035*np.sin(t*np.pi),zz-a_[1]-t*v_[1]);wr+=g(dd,.0016)*(1-.45*t)*1.25*front
    a_,b_=np.array([mw+.003,mz-.004]),np.array([mw+.006,chz+.012]);v_=b_-a_;t=np.clip(((ax-a_[0])*v_[0]+(zz-a_[1])*v_[1])/(v_@v_),0,1);wr+=g(np.hypot(ax-a_[0]-t*v_[0],zz-a_[1]-t*v_[1]),.0013)*(1-.6*t)*.8*front
    wr+=np.abs(np.sin(ax*2*np.pi/.0062+8*wob/.0012*.1))**10*np.exp(-((zz-(mz+.0105))/.0035)**2)*sm(mw,.004,ax)*.35*front
    for h in(-.030,-.047,-.062):wr+=g(zz-(chz+h)-6*x*x+wob*2,.0013)*sm(.06,.03,ax)*.85*(y<.06)
    st=st*np.clip(gf(np.maximum(bd_,sc),6)*3,0,1)                    # only where it can show, which keeps the file small
    S=min(N,1536);im=Image.fromarray((np.clip(st,0,1)[::-1]*255+.5).astype(np.uint8)).resize((S,S),Image.LANCZOS);im.save(out+'/stubble.webp',quality=38,method=6)
    A=[fr,brow,bd_,sc,np.clip(wr,0,1.25)/1.25,lip];S=N//2
    sheet=np.zeros((2*S,3*S),np.float32)
    for i,a in enumerate(A):
        a=a[::-1];a=a.reshape(S,2,S,2).mean((1,3));sheet[(i//3)*S:(i//3+1)*S,(i%3)*S:(i%3+1)*S]=a
    Image.fromarray((np.clip(sheet,0,1)*255+.5).astype(np.uint8)).save(out+'/masks.webp',quality=80,method=6)
    for n in('skin','relief','stubble','masks'):print(n,os.path.getsize(out+'/%s.webp'%n)//1024,'KB')
