# Stage 5 for Aritea and Ezonai: every texture. Ossi's skin, eye and hair painters with these two people's own features, and their own cloth.
# s5_paint.py ao | skin eye | cloth | misc hair   (the parts can run side by side once ao is done)
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import reuse,json,numpy as np
girl=ME=='aritea';GAR=dict(aritea=('gown','skirt'),ezonai=('tunic','tail','trousers2'))[ME];args=sys.argv[1:]
lin=lambda h:np.array([(lambda c:c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)(((h>>s)&255)/255) for s in(16,8,0)])
SK=lin(P_['skin']);f3=lambda c:'('+','.join('%.4f'%x for x in c)+')'
g={'__name__':'__main__'};sys.argv=['x']+(['ao'] if 'ao' in args else [])
NOAO="('Hair','Lashes','HairCap')"
reuse.run('s5_paint.py',g,[("for k in WHO['wear']}","for k in %r}"%(GAR,)),("(k+'2' if k in('tunic','drape','stole') else k)","k"),("k not in('HairCards','Lashes','Tuft','Beard','Mustache','Brows')","k not in "+NOAO),
  ("which=[a for a in sys.argv[1:] if a!='ao'] or ['skin','eye','cloth','hair','misc']","which=%r"%([a for a in args if a in('skin','eye','hair')],))],upto='# ======================= skin')
if args==['ao']:sys.exit()
A,gar,S4,gp,eyeC=[g[k] for k in('A','gar','S4','gp','eyeC')];from gnm import G,Q;from PIL import Image,ImageDraw;sm,nz,save,nmap,srgb,tick=[g[k] for k in('sm','nz','save','nmap','srgb','tick')];from lib import *;from scipy.ndimage import gaussian_filter as gf
# ---- skin: young faces, so no lines, no kohl, no beauty mark; features sit where this head has them
s=np.load('w/s2.npz');rr=gp-eyeC;ul=rr[G('upper_lip')];lipz=ul[np.abs(ul[:,0])<.003][:,2].min();ex=s['gj'][2][0];tipz=rr[G('nose_region')];tipz=tipz[np.argmin(tipz[:,1])][2]
g['hair_field']=hair_field;g['BROW']=np.array(P_['brow'])/SK;g['HAIRC']=np.array(P_['hair'])*.55/SK;g['FR']=P_['freckles'];BL=P_['blush']
# her face's paint was laid out for eyes 27.7 mm from the middle and a mouth 62.5 mm below them: stretch to this face
fit="P_=m[:,:,:3]*np.array([%.5f,1,1]);zq=P_[:,:,2];P_=np.stack([P_[:,:,0],P_[:,:,1],np.where(zq<0,np.interp(zq,[-1,%.5f,%.5f,0],[%.5f,-.0625,-.0320,0]),zq)],2)"%(.0277/ex,lipz,tipz,-1-lipz-.0625)
fr_="""
    fm=np.clip(cheek*1.0+nosz*.9+fore*.35+np.exp(-((ax/.030)**2+((z_+.022)/.012)**2))*front,0,1)
    for cell,sd,lo,k in((.0036,51,.30,1.),(.0024,52,.32,.9),(.0052,53,.20,.8)):
        w_=worley3(P_,cell,sd);pk_=sm(.2,.9,noise3(np.floor(P_/cell),1.,sd+9)+.5*f0);tint(sm(lo,lo*.45,w_+.05*f2)*fm*pk_*FR*1.35*k,(.70,.52,.40))
    tint(sm(.17,.07,w1+.02*f2)"""
if 'skin' in args or 'eye' in args:
    reuse.run('s5_paint.py',g,[("N_=2048;use","N_=%d;use"%int(os.environ.get('SKINPX','2048'))),("P_=m[:,:,:3];",fit+";"),("tint(cheek*.55,(1.06,.76,.72))","tint(cheek*%.2f,(1.05,.74,.72))"%BL),
      ("tint(nosz*.5,","tint(nosz*%.2f,"%(BL*.8)),("tint(under*.55,","tint(under*.06,"),("tint(sock*.45,(.74,.62,.60))","tint(sock*.10,(.88,.74,.72))"),("zl=z_+.0705","zl=z_+.0625"),("al*=(1+.055*f0+.045*f1+.05*f2+.03*f3)","al*=(1+.022*f0+.016*f1+.020*f2+.018*f3)"),("np.stack([.02*f1,-.03*f1,-.035*f1],2)","np.stack([.008*f1,-.012*f1,-.012*f1],2)"),("bc=.0165+.0085*","bc=%s*"%(".0118+.0030" if girl else ".0112+.0026")),("tint(mole*(not TEB),","tint(mole*0,"),
      ("tint(sm(.17,.07,w1+.02*f2)",fr_.strip('\n').lstrip()),("*.20*front,(.68,.54,.44))","*%.3f*front,(.68,.54,.44))"%(.20*P_['freckles'])),
      ("tint(lip*(.70 if TEB else .92),(.78,.50,.47) if TEB else (.90,.52,.50))","tint(lip*.90,%s)"%('(.90,.50,.52)' if girl else '(.88,.60,.56)')),("al*=(1-.10*pore)","al*=(1-.05*pore)"),("hgt-=.000055*pore","hgt-=.000026*pore"),
      ("hgt-=.00026*wr;","wr=wr*np.where(lip>.35,.8,.04);hgt-=.00026*wr;"),("bw=.0046*","bw=%.4f*"%(.0043 if girl else .0052)),
      ("brow[:,:,None]*.88)+np.array([.060,.046,.042])*brow[:,:,None]*.88","brow[:,:,None]*%.2f)+BROW*brow[:,:,None]*%.2f"%((.84,)*2 if girl else (.90,)*2)),
      ("kh=np.clip(kh,0,1)*front*(.35 if TEB else 1);","kh=np.clip(kh,0,1)*front*%.2f;wing=wing*0;"%(.42 if girl else .30)),("np.array([.02,.018,.02])*kh","np.array([.16,.085,.07])*kh"),("tint(smud*(.25 if TEB else .42),(.50,.40,.40))","tint(smud*.16,(.70,.52,.50))"),
      ("ins=np.zeros((N_,N_),bool)","nh=sm(.62,.34,ao)*sm(.024,.018,ax)*sm(.016,.006,np.abs(z_+.040))*sm(.01,-.005,y);al*=(1-.80*nh)[:,:,None]*np.array([1,.86,.82])**nh[:,:,None];hw=sm(-.002,.007,hair_field(m[:,:,:3]))[:,:,None];al=al*(1-hw)+HAIRC*hw;ins=np.zeros((N_,N_),bool)"),
      ("-.10*kh+.15*brow","-.04*kh+.15*brow"),
      ("irc=np.array([.120,.050,.014])","irc=np.array(%s)"%f3(P_['iris'])),("np.array([.10,.045,.010])*np.exp","np.array(%s)*np.exp"%f3(P_['iris_glow'])),("np.array([.50,.43,.355] if TEB else [.56,.49,.43])","np.array([.62,.57,.53])"),("c*=(1-.62*sh)","c*=(1-.50*sh)"),("ir=np.hypot(*(iv[lf][:,:2]-iv[lf][:,:2].mean(0)).T).max()*.97","ir=np.hypot(*(iv[lf][:,:2]-iv[lf][:,:2].mean(0)).T).max()*%.3f"%(1.06 if girl else 1.02)),("(1-.75*sm(.80,1.0,q))","(1-.62*sm(.82,1.0,q))"),
      ],start='# ======================= skin',upto='# ======================= cloth')
# ======================= cloth, in its real colors =======================
reuse.run('s5_paint.py',g,[("GRID=dict(stole=(12,92,0),skirt=(96,40,1),apron=(30,36,0),drape=(12,44,0))","GRID=dict(skirt=(96,42,1),tail=(80,20,1))"),("if k=='tunic':","if k=='-':")],start='GRID=dict(',upto="if 'cloth' in which:")
unwrap,bake,weave=g['unwrap'],g['bake'],g['weave']
def noise_tile(n,sx,sy,seed):
    q=np.random.default_rng(seed).standard_normal((n,n));fx,fy=np.fft.fftfreq(n)[None,:],np.fft.fftfreq(n)[:,None];o=np.real(np.fft.ifft2(np.fft.fft2(q)*np.exp(-2*np.pi**2*((fx*sx)**2+(fy*sy)**2))));return o/o.std()
def tnormal(h,k):gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5;return nz(np.stack([-gx*k,-gy*k,np.ones_like(gx)],2))
def rgb(im):a=np.asarray(im,float)/255;return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def blossoms(P,Nn,C_,r_,seed):
    """five-petalled flowers sewn at points C_ of the surface: how much thread covers each place, and its height"""
    out=np.zeros(P.shape[:2]);rng=np.random.default_rng(seed)
    for c in C_:
        d=np.linalg.norm(P-c,axis=2);m=d<r_*1.15
        if not m.any():continue
        n=nz(Nn[m].mean(0));e1=nz(np.cross(n,[.1,.2,1.]));e2=np.cross(n,e1);q=P[m]-c;a=np.arctan2(q@e2,q@e1)+rng.uniform(0,6);r=np.hypot(q@e1,q@e2)/r_;pet=np.abs(np.cos(2.5*a))**.6*.72+.26;v=sm(pet,pet-.14,r)*(1-.9*sm(.05,.0,np.abs(r-.24)))
        out[m]=np.maximum(out[m],v)
    return out
def story_hem(W_,H_,wid,hgt):
    """the skirt's sewing, drawn flat: white froughter trees and blossoms above, a woven band of storybook figures round the hem. wid(z): cloth width at height z; hgt: cloth height"""
    S=2;im=Image.new('RGBA',(W_*S,H_*S),(0,0,0,0));d=ImageDraw.Draw(im);rng=np.random.default_rng(3);U0=W_*S*.98;px=lambda x,z,u0,z0:(W_*S*.01+u0*U0+x/wid(z0)*U0,H_*S*(1-(.01+(z0+z)/hgt*.98)))
    def poly(pts,u0,z0,col):d.polygon([px(x,z,u0,z0) for x,z in pts],fill=col)
    def disc_(x,z,r,u0,z0,col):poly([(x+r*np.cos(a),z+r*np.sin(a)) for a in np.linspace(0,2*np.pi,18)],u0,z0,col)
    def line(pts,wd,u0,z0,col):
        for (a,b),(c,e) in zip(pts[:-1],pts[1:]):
            t=np.array([c-a,e-b]);L=np.hypot(*t)+1e-9;n=np.array([-t[1],t[0]])/L*wd/2;poly([(a+n[0],b+n[1]),(c+n[0],e+n[1]),(c-n[0],e-n[1]),(a-n[0],b-n[1])],u0,z0,col);disc_(c,e,wd/2,u0,z0,col)
    WH=(238,230,212,255);GO=(205,160,74,255)
    def blossom(u0,z0,r):
        a0=rng.uniform(0,6)
        for k in range(5):a=a0+k*2*np.pi/5;poly([(r*(.18*np.cos(a)+.0),r*.18*np.sin(a))]+[(r*(.60*np.cos(a)+.34*np.cos(b)),r*(.60*np.sin(a)+.34*np.sin(b))) for b in np.linspace(a-1.9,a+1.9,9)],u0,z0,WH)
        disc_(0,0,r*.17,u0,z0,GO)
    def tree(u0,z0,h):
        line([(0,0),(0,h*.5)],h*.045,u0,z0,WH);line([(-h*.12,0),(h*.12,0)],h*.03,u0,z0,WH)
        for sg in(-1,1):
            for z_,L,a in((.22,.30,.75),(.36,.30,.95),(.48,.26,1.2)):
                p=np.array([0,h*z_]);q=p+h*L*np.array([sg*np.cos(a),np.sin(a)]);line([p,q],h*.028,u0,z0,WH)
                for b in(-.55,.0,.55):e=q+h*.12*np.array([sg*np.cos(a+b),np.sin(a+b)]);line([q,e],h*.02,u0,z0,WH);disc_(*e,h*.038,u0,z0,WH)
        disc_(0,h*.68,h*.04,u0,z0,WH);line([(0,h*.5),(0,h*.66)],h*.022,u0,z0,WH)
    # rows up the skirt, opening out toward the hem
    for r,(z_,n,k) in enumerate(((.235,9,'t'),(.345,12,'b'),(.455,8,'t'),(.565,11,'b'),(.665,7,'t'),(.765,10,'b'),(.870,8,'b'))):
        for i in range(n):
            u=((i+.5*(r%2)+.25)/n+rng.uniform(-.006,.006))%1
            if .012<u<.988:(tree(u,z_-.035,.082) if k=='t' else blossom(u,z_,.0165))
    # the band
    b0,b1=.050,.185;full=lambda z0,z1,col:d.rectangle([0,H_*S*(1-(.01+z1/hgt*.98)),W_*S,H_*S*(1-(.01+z0/hgt*.98))],fill=col)
    full(b0,b1,(28,92,116,255));full(b0+.012,b0+.040,(38,104,62,255))
    for a,b_,c in((b0,b0+.004,GO),(b0+.006,b0+.009,WH),(b1-.004,b1,GO),(b1-.009,b1-.006,WH),(b0-.012,b0-.009,GO),(b1+.009,b1+.012,GO)):full(a,b_,c)
    CO=[(196,52,40,255),(232,178,52,255),(240,232,214,255),(62,120,190,255),(222,110,40,255),(120,60,130,255),(52,150,110,255)];SKN=[(236,190,150,255),(170,112,72,255),(110,68,44,255)];n=36;g0=b0+.018
    def person_(u,i,hat):
        c=CO[(i*3)%7];c2=CO[(i*3+2)%7];sk=SKN[i%3];gown=i%2==0
        if gown:poly([(-.017,0),(.017,0),(.006,.040),(-.006,.040)],u,g0,c);poly([(-.017,.0),(.017,.0),(.0155,.005),(-.0155,.005)],u,g0,c2)
        else:poly([(-.009,.018),(.009,.018),(.0075,.042),(-.0075,.042)],u,g0,c);line([(-.004,.018),(-.006,0)],.005,u,g0,(70,42,28,255));line([(.004,.018),(.007,0)],.005,u,g0,(70,42,28,255))
        up=[.045,.026][i%3>0];line([(-.006,.037),(-.018,up)],.0042,u,g0,c2);line([(.006,.037),(.018,[.026,.047][i%2])],.0042,u,g0,c2);disc_(0,.0495,.0078,u,g0,sk);disc_(0,.0535,.0080,u,g0,[(214,164,80,255),(60,36,24,255),(150,66,34,255)][i%3]);disc_(0,.0480,.0066,u,g0,sk)
        if hat:poly([(-.008,.056),(-.004,.065),(0,.058),(.004,.065),(.008,.056)],u,g0,GO)
    def horse(u,i):
        c=[(238,228,206,255),(120,70,40,255)][i%2];s_=1 if i%4<2 else -1;q=lambda P_:[(s_*x,z) for x,z in P_];poly(q([(-.022,.018),(.016,.018),(.018,.034),(-.022,.034)]),u,g0,c)
        for x in(-.019,-.011,.007,.014):poly(q([(x-.0022,0),(x+.0022,0),(x+.0025,.020),(x-.0025,.020)]),u,g0,c)
        poly(q([(.010,.030),(.019,.030),(.027,.052),(.020,.055)]),u,g0,c);poly(q([(.019,.055),(.024,.057),(.035,.046),(.032,.042)]),u,g0,c);line(q([(-.022,.032),(-.030,.016)]),.004,u,g0,GO);line(q([(.012,.036),(.020,.056)]),.004,u,g0,GO);poly(q([(-.010,.026),(.006,.026),(.006,.037),(-.010,.037)]),u,g0,CO[(i*2)%7])
    def castle(u):
        for x,h in((-.018,.050),(0,.066),(.018,.050)):poly([(x-.008,0),(x+.008,0),(x+.008,h),(x-.008,h)],u,g0,(214,196,160,255));poly([(x-.010,h),(x+.010,h),(x,h+.018)],u,g0,CO[0])
        poly([(-.005,0),(.005,0),(.005,.018),(0,.024),(-.005,.018)],u,g0,(70,42,28,255))
    def sun(u):
        disc_(0,.050,.011,u,g0,CO[1])
        for a in np.linspace(0,2*np.pi,10,endpoint=False):line([(.014*np.cos(a),.050+.014*np.sin(a)),(.020*np.cos(a),.050+.020*np.sin(a))],.0025,u,g0,CO[1])
        disc_(-.010,.006,.006,u,g0,CO[4]);disc_(.010,.006,.006,u,g0,CO[2])
    def boat(u):
        poly([(-.024,.012),(.024,.012),(.016,.0),(-.016,.0)],u,g0,(120,70,40,255));line([(0,.012),(0,.066)],.003,u,g0,(70,42,28,255));poly([(.002,.018),(.022,.024),(.002,.062)],u,g0,WH);poly([(-.002,.018),(-.018,.022),(-.002,.056)],u,g0,CO[0])
    for i in range(n):
        u=(i+.5)/n;k=i%12
        (person_(u,i,k==0) if k in(0,1,3,5,6,8,10) else horse(u,i) if k in(2,7) else castle(u) if k==4 else sun(u) if k==9 else boat(u))
    return np.asarray(im.resize((W_,H_),Image.LANCZOS))[::-1]
if 'cloth' in args:
    UVS={};uvw={}
    for k,N_ in ((('gown',2048),('skirt',2048)) if girl else (('tunic',2048),('tail',1024),('trousers2',1024))):
        q=gar[k];n=int(q['nl']);uv=unwrap(q['X'][:n],q['Fl'],k=k);UVS[k]=uv;nm,P,nn,ex_,mk=bake(q['X'],q['Fl'],q['Fh'],n,uv,N_,A[k][:,None]);xy=np.linalg.norm(nm[:,:,:2],axis=2,keepdims=True);nm[:,:,:2]*=np.minimum(1,.62/np.maximum(xy,1e-6));nm=nz(nm);w=weave(P,60);big=noise3(P,.12,61,2);aoc=.35+.65*np.clip(ex_[:,:,:1]*1.1,0,1);h=.00010*w
        if k in('gown','skirt'):
            col=lin(P_['dyes'][k])*1.0;c=np.ones((N_,N_,3))*col*(1+.10*big+.17*w+.10*noise3(P,.004,64,2))[:,:,None];cv=0
            if k=='skirt':
                rows=q['X'][:n].reshape(-1,96,3);wd=np.linalg.norm(np.roll(rows,-1,1)-rows,axis=2).sum(1);ht=np.linalg.norm(np.diff(rows,axis=0),axis=2).mean(1);z_=np.r_[0,np.cumsum(ht[::-1])];wz=wd[::-1];wz=np.maximum(wz,wz.max()*.0+.05);print('skirt cloth: hem',wz[0].round(2),'m round, height',z_[-1].round(2))
                S_=story_hem(N_,N_,lambda z:float(np.interp(z,z_,wz)),z_[-1]);cv=S_[:,:,3:]/255.;t=noise_tile(N_,.8,5,8);thr=(1+.13*t+.10*w)[:,:,None];c=c*(1-cv)+rgb(S_[:,:,:3])*thr*cv*.92;h=h+.00035*gf(cv[:,:,0],1.2)+.00006*t*cv[:,:,0]
                dust=sm(.12,.0,P[:,:,2]+.02*big)[:,:,None]*.25;c=c*(1-dust)+np.array([.30,.20,.12])*dust
            else:
                rg=np.random.default_rng(9);X=q['X'];Nv=vnormals(X,q['Fh']);sh=(q['a']<.25)&(X[:,2]>P_['waist']+.13)&(X[:,2]<json.load(open('w/joints.json'))['rest']['neck_01'][2]-.055);cand=rg.permutation(np.where(sh)[0]);cs_=[]
                for i in cand:
                    if all(np.linalg.norm(X[i]-c_)>.078 for c_ in cs_):cs_.append(X[i])
                b=blossoms(P,nn,cs_,.0125,4);c=c*(1-b[:,:,None])+np.array([.80,.75,.64])*(1+.12*w)[:,:,None]*b[:,:,None];h=h+.0003*gf(b,1.);print('blossoms on the bodice',len(cs_))
        elif k in('tunic','tail'):
            col=lin(P_['dyes']['tunic']);sl=noise3(P*[1,1,.05],.0045,66,1);sl2=noise3(P*[.05,.05,1],.0045,67,1);c=np.ones((N_,N_,3))*col*(1+.10*big+.13*w+.05*np.maximum(sl,0)+.05*np.maximum(sl2,0))[:,:,None];st=sm(.5,1.3,noise3(P,.07,68,3))*.18;c=c*(1-st[:,:,None]*np.array([.35,.5,.7]))
            cr=noise3(P*[1,1,.45],.020,69,3);h=h*1.6+.0009*(1-np.abs(cr))**3
        else:
            col=lin(P_['dyes']['trousers']);f=noise3(P,.05,71,3);cr=1-np.abs(noise3(P*[1,1,.8],.016,72,3));fine=worley3(P,.0022,73);wear=sm(.2,1.2,f+.6*np.exp(-((P[:,:,2]-.56)/.07)**2)*(P[:,:,1]<-.03));c=np.ones((N_,N_,3))*col*(1+.16*f-.25*cr**8+.10*fine)[:,:,None];c=c*(1-wear[:,:,None]*.35)+col*2.1*wear[:,:,None]*.35;h=.0007*-(cr**6)+.00012*fine
            r_=np.stack([np.ones_like(f),np.clip(.62-.12*wear+.10*cr**6,.35,.9),np.zeros_like(f)],2);save('trousers2_r',r_,False)
        c=c*aoc;nd=nmap(gf(h,.6),P,nn);nm=nz(np.stack([nm[:,:,0]+nd[:,:,0],nm[:,:,1]+nd[:,:,1],nm[:,:,2]],2));save(k,c);save(k+'_n',nm*.5+.5,False);tick(k)
    pickle=__import__('pickle');pickle.dump(UVS,open('w/uvs.pkl','wb'))
if 'misc' in args:
    n=512;a=noise_tile(n,14,.8,1);b=noise_tile(n,.8,14,2);cr=noise_tile(n,40,5,3)+.6*noise_tile(n,70,10,4);h=.5*(a+b);col=lin(P_['dyes']['gown' if girl else 'tunic'])*(1.12 if girl else 1.);save('wool',col*(1+.12*h+.05*cr)[:,:,None]);save('wool_n',tnormal(.5*h+(.6 if girl else 1.6)*gf(cr,1,mode='wrap'),.5)*.5+.5,False)
    f=noise_tile(n,26,26,5);f2=noise_tile(n,7,7,6);f3_=noise_tile(n,1.8,1.8,7);col=np.array([.085,.034,.016]);save('leather',col*(1+.22*f+.10*f2+.08*f3_)[:,:,None].clip(.3,2));save('leather_n',tnormal(.5*f3_+.8*f2,.45)*.5+.5,False)
    if girl:
        # woven braid in cream and gold with a red diamond
        H_,Wd=64,128;y,x=np.mgrid[0:H_,0:Wd];v=y/H_;u=x/Wd;c=np.ones((H_,Wd,3))*np.array([.62,.36,.10]);t=(u*2)%1;d=np.abs(t-.5)*2+np.abs(v-.5)*2.6
        for m_,k_ in((sm(.95,.86,d),(.74,.66,.50)),(sm(.56,.46,d),(.25,.012,.016)),(sm(.24,.16,d),(.66,.42,.12))):c=c*(1-m_[:,:,None])+np.array(k_)*m_[:,:,None]
        cd=np.maximum(sm(.10,.06,np.abs(v-.08)),sm(.10,.06,np.abs(v-.92)));tw=.5+.5*np.sin((u*16+v*6)*2*np.pi);c=c*(1-cd[:,:,None])+np.array([.70,.44,.13])*(.6+.6*tw)[:,:,None]*cd[:,:,None];save('trim',c);save('trim_n',tnormal(gf(cd*2+sm(.95,.86,d)+.8*tw*cd,.8),.9)*.5+.5,False)
if 'hair' in args:
    g.update(tnormal=tnormal,tile_noise=noise_tile);H=np.array(P_['hair']);lc=np.array(P_['brow'])*(1.0 if girl else .8)
    reuse.run('s5_paint.py',g,[("gy=rng.random()<.07","gy=False"),("np.array([.026,.0145,.0085])*b","np.array(%s)*b*np.array([1,b**.12,b**.22])"%f3(H)),("b=rng.uniform(.55,1.5)","b=rng.uniform(.58,1.42)"),("(.55+.75*u[m])","(.72+.45*u[m])"),
      ("c=np.array([.030,.0165,.0095])","c=np.array(%s)"%f3(H*.88)),("gyk=sm(1.9,2.4,","gyk=0*sm(1.9,2.4,"),("np.full((n,n*2,3),70 if TEB else 14,np.uint8)","np.ones((n,n*2,3),np.uint8)*np.array(%r,np.uint8)"%([int(255*x) for x in srgb(lc)],))],start="if 'hair' in which:")
tick('done')
