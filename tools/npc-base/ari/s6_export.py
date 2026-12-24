# Stage 6 for Aritea and Ezonai: the parts on the skeleton in the rest pose, with the face's expressions, written as a GLB. s6_export.py OUT.glb
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import reuse,json
girl=ME=='aritea';GAR=dict(aritea=('gown','skirt'),ezonai=('tunic','tail','trousers2'))[ME];R0=json.load(open('w/joints.json'))['rest'];HX=R0['hand_l'][0];S0=P_.get('head',.97)
g=globals();P0=P_
reuse.run('s6_export.py',g,[("S_=.97","S_=%r"%S0),("for k in WHO['wear']}","for k in %r}"%(GAR,)),("(k+'2' if k in('tunic','drape','stole') else k)","k"),("SMALL=dict(","SMALL=dict(gown_n=1024,tunic=1024,tunic_n=1024,trousers2_n=1024,leather=256,leather_n=256,wool=256,wool_n=256,")],upto="mat('skin',tex=")
mat('skin',tex='skin',nor='skin_n',rtex='skin_r',spec=.4);mat('handskin',rough=.60,spec=.38);mat('eye',tex='eye',rough=.06,spec=.6);mat('teeth',(.60,.54,.45),.28);mat('gum',(.36,.10,.09),.38)
if girl:mat('gown',tex='gown',nor='gown_n',rough=.90,spec=.25);mat('skirt',tex='skirt',nor='skirt_n',rough=.901,spec=.25);mat('braid',tex='trim',nor='trim_n',rough=.62);mat('leather',(.10,.012,.014),.55)
else:
    for k in('tunic','tail'):mat(k,tex=k,nor=k+'_n',rough=.92,spec=.25)
    mat('trousers2',tex='trousers2',nor='trousers2_n',rtex='trousers2_r',spec=.4);mat('leather',tex='leather',nor='leather_n',rough=.50);mat('leather2',(1.,.92,.86),tex='leather',nor='leather_n',rough=.56);mat('sole',(.022,.013,.009),.8);mat('brass',(.42,.30,.15),.42,metal=1.);mat('linen2',tex='wool',nor='wool_n',rough=.92,spec=.25)
mat('wool',tex='wool',nor='wool_n',rough=.902,spec=.25);mat('gold',(.92,.74,.44),.34,metal=.75)
mat('hair',tex='hair',nor='hair_n',rough=.48 if girl else .66,spec=.5 if girl else .3,clip=.40,two=True);mat('twist',tex='braid',nor='braid_n',rough=.46);mat('cap',tex='braid',nor='braid_n',rough=.52,clip=.44,two=True);mat('lash',tex='lash',rough=.75,clip=.40,two=True)
reuse.run('s6_export.py',g,[("mild=.16 if TEB else .24","mild=%.2f"%(.16 if girl else .12)),("('Beard','Mustache','Brows','HairCards')","('Hair',)"),("k.ratio=dict(","k.ratio=dict(Gown=.13,Tunic=.13,Tail=.3,Trousers=.14,Boots=.10,Soles=.25,Circlet=.12,Collar=.2,CollarCord=.15,Twists=.15,BootStraps=.3,Belt=.2,Buckle=.3,"),("D(hap*eyeI*(.35 if TEB else .55)+win*.10)","D(hap*eyeI*.12-win*%.2f)"%(.17 if girl else .15)),("blink=D(win*1.18)","blink=D(win*%.2f)"%(1.35 if girl else 1.33))],start='parts=[]',upto='# ---- head skin: what the wrap covers goes')
# ---- head skin: what the hair hides for good, and the bust below the collar, go
h=np.load('w/headuv.npz');F,uv=h['F'],h['uv'];c=gv[F].mean(1);eyeC=(gj[2]+gj[3])/2;hf=hair_field(gv-eyeC)[F].min(1);NZ_=R0['neck_01'][2];ear=G('ears')[F].any(1)
low_=NZ_-(.050 if girl else .150);keep=((hf<.022)|ear)&((c[:,2]>low_)|((c[:,1]>-.02)&(c[:,2]>NZ_-.03)));F,uv=F[keep],uv[keep]
obj('Head',gb,F,uv,lim4(GW),0,['skin'],keys={k:v for k,v in KEY.items()})
reuse.run('s6_export.py',g,[("np.abs(C[list(f)][:,0]).min()>.375","np.abs(C[list(f)][:,0]).min()>%.4f"%(HX-.045)),("np.clip((np.abs(C[:,0])-.47)/.05,0,1)","np.clip((np.abs(C[:,0])-%.4f)/.05,0,1)"%(HX+.054))],start="m=G('teeth')[Q].all(1)",upto="# ---- clothes")
def rest_normals(N,w):
    """normals taken in the relaxed stance and carried back through the bones. Left to the rest pose, a crease at the elbow turns some over"""
    N=np.einsum('vij,vj->vi',np.linalg.inv(np.einsum('vb,bij->vij',w,MB))[:,:3,:3],N);return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
for k in GAR:
    q=gar[k];n=int(q['nl']);X,w=q['X'][:n],lim4(q['w'][:n]);F=q['Fl'];uv=UVS[k]
    if k=='trousers2':m=X[F][:,:,2].min(1)<.90;F,uv=F[m],uv[m]          # the shirt hides the rest for good
    obj(k.capitalize().rstrip('2'),rest(X,w),F,uv,w,0,[k],N=rest_normals(vnormals(X,q['Fl']),w))
for k,o in S4.items():
    w=lim4(o['w']);V=o['V'] if w[:,bi['head']].min()>.999 else rest(o['V'],w);keys=None;ao=np.clip(.25+.80*A[k],0,1).astype(np.float32);al=None
    if k=='Lashes':src=o['src'];V=V+base[src];keys={q:KEY[q][src] for q in('blink','smile','browsUp')};ao=None
    if o['mat']=='gold':ao=np.maximum(ao,.8).astype(np.float32)
    if k=='HairCap':al=o['dens'];ao=np.full(len(V),.86 if girl else .60,np.float32)
    if k=='Hair':
        # locks darken toward the scalp and underneath one another
        from scipy.spatial import cKDTree;cap=cKDTree(S4['HairCap']['V']);d=cap.query(o['V'])[0];t=o['UV'];ao=np.clip(.55+d/(.016 if girl else .030),.55,1).astype(np.float32) if girl else np.clip(.36+d/.026*.64,.36,1).astype(np.float32)
        if girl:zz=o['V'][:,2]-(NZ_+.02);ao=np.where(zz<0,np.maximum(ao,.9),ao).astype(np.float32)
    N_=None
    if k=='Hair':      # one soft surface: light the locks as the head of hair, not as separate cards
        N_=rest_normals(o['N'],w)
    obj(k,V,o['F'],o['UV'],w,0,[o['mat']],ao=ao,keys=keys,alpha=al,N=N_)
reuse.run('s6_export.py',g,[("'/w/'+NPC+'.blend'","'/w/%s.blend'"%ME)],start="if FAR:\n    from collections")
