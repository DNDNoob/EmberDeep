# Stage 4 for a townsperson: what is sewn, wound and strapped on. The collar, cuffs, belt, lacing and shoes are ../ari's; ours are the trims of the
# garment on top, the merchant's sash, the weaver's laced front and the matron's shawl pin.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import stage
g=globals();OV=P_['over'];CUT='# belt, buckle and the belt';SHOES='# ---------------- shoes';COLLAR='if girl:\n    # a standing collar'
stage.run('s4_wear.py',g,upto=COLLAR)
over={k:dict(np.load('w/s3_%s.npz'%k)) for k in dict(jerkin=('jerkin','flaps'),coat=('coat','flaps'),apron=('apron',),shawl=('shawl',))[OV]};gar.update(over)
if GIRL:
    # a woven band round the neck, the belt at the seam and the cuffs
    v,f,u=ribbon('neck',top['X'],top['Fh'],lambda p:p[:,2].mean()>NZ_-.12 and abs(p[:,0].mean())<.03,.017,rows=3,lift=.0030);put('NeckBand',v,f,u,necks(v)*.35+wfrom(v,top)*.65,'braid')
    stage.run('s4_wear.py',g,[("('gown','skirt')","('gown','skirt')+(('apron',) if OV=='apron' else ())")],start="    # the waist seam's narrow woven belt",upto="else:\n    # the shirt's narrow neck band")
else:stage.run('s4_wear.py',g,start="    # the shirt's narrow neck band",upto=CUT)
if OV=='jerkin':
    stage.run('s4_wear.py',g,[("('tunic','tail')","('tunic','tail','jerkin','flaps')")],start=CUT,upto=SHOES)
    # the jerkin's bound edges, and three straps across its open front
    for k,n in(('jerkin','JerkinTrim'),('flaps','FlapTrim')):v,f,u=ribbon(n,gar[k]['X'],gar[k]['Fh'],lambda p:True,.0095,rows=3,tile=.06,lift=.0022);put(n,v,f,u*[1,.3],wfrom(v,gar[k]),'leather')
elif OV=='coat':
    for k,n in(('coat','CoatTrim'),('flaps','SkirtTrim')):v,f,u=ribbon(n,gar[k]['X'],gar[k]['Fh'],lambda p:abs(p[:,0].mean())<.05,.026,rows=4,tile=.060,lift=.0028);put(n,v,f,u,wfrom(v,gar[k]),'braid')
    # a sash of wound cloth: three turns that cross in front, and its two ends
    hw=.046;ph,H=waist(np.linspace(WZ-hw,WZ+hw,7),('tunic','tail','coat','flaps'),120);turns=[]
    for t,(tl,z0,wd,lf) in enumerate(((.016,-.018,.050,.004),(-.020,.016,.050,.007),(.004,.0,.046,.0115))):
        R=[]
        for s_ in np.linspace(-1,1,9):
            fold=.0024*np.sin(s_*7+1.5*np.sin(ph+t)+t*2);lift=lf+.0055*(1-abs(s_)**4)+fold*(1-s_*s_);R.append(np.stack([(H+(lift if abs(s_)<1 else -.002))*np.sin(ph),-.05-(H+(lift if abs(s_)<1 else -.002))*np.cos(ph),WZ+z0+tl*np.cos(ph)+s_*wd/2],1))
        turns.append(flip(*grid(np.array(R),cu=True),lambda m:np.stack([0*m[:,0],0*m[:,0]-.05,m[:,2]],1)))
    for k,(p0,L,wd) in enumerate(((.46,.34,.060),(.62,.27,.055))):
        oB=bvh(np.concatenate([gar['flaps']['X'],gar['tail']['X']]),np.concatenate([gar['flaps']['Fh'],gar['tail']['Fh']+len(gar['flaps']['X'])]));R=[]
        for q in np.linspace(0,1,16):
            z=WZ-.004-L*q;row=[]
            for u_ in np.linspace(-1,1,8):f_=p0+u_*wd*(.45+.55*min(1,q*2.5))/.30/1.6;r=hull(f_,z,oB)+.010+.006*k+.004*np.sin(u_*6+k)*(1-.4*q);row.append([r*np.sin(f_),-.05-r*np.cos(f_),z])
            R.append(row)
        R=np.array(R)
        for _ in range(4):R[1:-1]=.5*R[1:-1]+.25*(R[2:]+R[:-2])
        turns.append(flip(*grid(R),lambda m:np.stack([0*m[:,0],0*m[:,0]-.05,m[:,2]],1)))
    v,f,u=merge(turns);w=wW(len(v));lo=np.clip((WZ-.05-v[:,2])/.1,0,1)[:,None];w=w*(1-lo)+wfrom(v,gar['flaps'],8)*lo;put('Sash',v,f,u*[8,1],w,'sash')
if OV=='apron':
    v,f,u=ribbon('ApronTrim',gar['apron']['X'],gar['apron']['Fh'],lambda p:True,.016,rows=3,tile=.045,lift=.0024);put('ApronTrim',v,f,u,wfrom(v,gar['apron']),'braid')
    # the dress is laced up the front: two bound edges, and a cord through rings
    top_=NZ_-.105;zs=np.linspace(WZ+.030,top_,8);half=lambda z:.016+.016*(z-WZ)/(top_-WZ)
    def on_(x,z,d):h=topB.ray_cast(Vector((x,-.6,z)),Vector((0,1,0)),.8);n=np.array(h[1]);n=n if n[1]<0 else -n;return np.array(h[0])+n*d
    cr=[];ey=[]
    for sg in(1,-1):
        zz=np.linspace(WZ+.016,top_+.014,30);P1=np.array([on_(sg*(half(z)+.007),z,.0022) for z in zz]);P1[1:-1]=.5*P1[1:-1]+.25*(P1[2:]+P1[:-2]);cr.append(tube_(P1,.0034,6,sq=.45))
        for z in zs:c=on_(sg*half(z),z,.0036);ey.append(torus(c,nz(c-np.array([0,.02,z])),np.array([0,0,1.]),.0034,.0010,10,5))
    v,f,u=merge(cr);put('LaceEdge',v,f,u,wfrom(v,top),'leather');v,f,u=merge(ey);put('Rings',v,f,u,wfrom(v,top),'gold');co=[]
    for a,b in zip(zs[:-1],zs[1:]):
        for sg in(1,-1):A_,B_=on_(sg*half(a),a,.0052),on_(-sg*half(b),b,.0052);co.append(tube_(np.array([A_+(B_-A_)*t+np.array([0,-.0030*np.sin(np.pi*t)-(.0012 if sg>0 else 0),0]) for t in np.linspace(0,1,7)]),.0017,5))
    v,f,u=merge(co);put('Lace',v,f,u,wfrom(v,top),'linen2')
if OV=='shawl':
    v,f,u=ribbon('ShawlTrim',gar['shawl']['X'],gar['shawl']['Fh'],lambda p:True,.020,rows=3,tile=.05,lift=.0026);put('ShawlTrim',v,f,u,wfrom(v,gar['shawl'],12),'braid')
    sB=bvh(gar['shawl']['X'],gar['shawl']['Fh']);z=NZ_-.205;h=sB.ray_cast(Vector((0,-.6,z)),Vector((0,1,0)),.8);c=np.array(h[0])+[0,-.007,0];d_=np.array([0,-1.,.10]);L=[torus(c,d_,np.array([0,0,1.]),.0165,.0024,24,6),torus(c,d_,np.array([0,0,1.]),.0085,.0016,16,5),tube_(np.array([c+[x,-.0035,.006*np.sign(x)*abs(x)/.03] for x in np.linspace(-.030,.030,7)]),np.interp(np.linspace(0,1,7),[0,.8,1],[.0009,.0017,.0028]),6)]
    v,f,u=merge(L);w=wfrom(v,gar['shawl'],12);put('Pin',v,f,u,np.repeat(w.mean(0)[None],len(v),0),'gold')
stage.run('s4_wear.py',g,[],start=SHOES)
