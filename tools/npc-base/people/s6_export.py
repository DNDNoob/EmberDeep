# Stage 6: puts the parts on the skeleton in the rest pose, with the face's expressions, and writes the GLB.
# FAR=1 writes the light copy shown from a few meters off: no expressions, about a tenth of the triangles, one mesh per material.
# See docs/npc-base.md. Runs from the work folder; build.sh runs the stages in order.
import sys,pickle,json,struct;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import bpy;from lib import *;from gnm import *;from who import *
OUTF=sys.argv[1];FAR=bool(__import__('os').environ.get('FAR'))
s=np.load('w/s2.npz');bones=[str(b) for b in s['bones']];bi={b:i for i,b in enumerate(bones)};MB=s['MB'];gv,GW,C,W=s['gv'],s['GW'],s['C'],s['W'];gj=s['gj'];S_=.97
S4=pickle.load(open('w/s4.pkl','rb'));S4.update(pickle.load(open('w/s4h.pkl','rb')));A=pickle.load(open('w/ao.pkl','rb'));UVS=pickle.load(open('w/uvs.pkl','rb'));P=pickle.load(open('w/s2.pkl','rb'))
gar={k:dict(np.load('w/s3_%s.npz'%(k+'2' if k in('tunic','drape','stole') else k))) for k in WHO['wear']}
bpy.ops.wm.open_mainfile(filepath=__import__('os').getcwd()+'/w/s1.blend');rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
for o in list(bpy.data.objects):
    if o is not rig:bpy.data.objects.remove(o)
rig.name='Rig';sc=bpy.context.scene
bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT');eb=rig.data.edit_bones
for n,j in(('eye_l',2),('eye_r',3)):
    b=eb.new(n);b.head=gj[j].tolist();b.tail=(gj[j]+np.array([0,-.02,0])).tolist();b.parent=eb['head'];b.use_deform=True
bpy.ops.object.mode_set(mode='OBJECT')
def lim4(w):
    k=np.argsort(-w,1)[:,4:];w=w.copy();np.put_along_axis(w,k,0,1);return w/w.sum(1,keepdims=True)
def rest(X,w):
    T=np.linalg.inv(np.einsum('vb,bij->vij',w,MB));return np.einsum('vij,vj->vi',T[:,:3,:3],X)+T[:,:3,3]
MATS={}
# painted at 2048, shipped at what shows: only the face's color and relief and the shared linen sheet's color keep it
SMALL=dict(skin_r=1024,robe=1024,robe_n=1024,skirt=1024,skirt_n=1024,linen_n=1024)
def img(n,data=False):
    f=__import__('os').getcwd()+'/w/tex/%s.png'
    if n in SMALL:
        from PIL import Image;q=Image.open(f%n);q=q.resize((SMALL[n],SMALL[n]),Image.LANCZOS) if q.width>SMALL[n] else q;q.save(f%('small_'+n));n='small_'+n
    im=bpy.data.images.load(f%n,check_existing=True)
    if data:im.colorspace_settings.name='Non-Color'
    return im
def mat(name,col=(1,1,1),rough=.8,tex=None,nor=None,rtex=None,metal=0,clip=None,vc=True,spec=.5,two=False,ns=1.):
    if FAR:nor=rtex=None
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Specular IOR Level'].default_value=spec
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img(tex);nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
        if clip is not None:
            g=nt.nodes.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=clip;nt.links.new(t.outputs['Alpha'],g.inputs[0]);nt.links.new(g.outputs[0],b.inputs['Alpha'])
    if nor:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img(nor,True);n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=ns;nt.links.new(t.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],b.inputs['Normal'])
    if rtex:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img(rtex,True);sp=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(t.outputs['Color'],sp.inputs['Color']);nt.links.new(sp.outputs['Green'],b.inputs['Roughness'])
    m.use_backface_culling=not two;MATS[name]=m;return m
mat('skin',tex='skin',nor='skin_n',rtex='skin_r',spec=.4);mat('handskin',rough=.62,spec=.38);mat('eye',tex='eye',rough=.06,spec=.6);mat('teeth',(.56,.48,.36),.30);mat('gum',(.36,.10,.09),.38)
mat('robe',tex='robe',nor='robe_n',rough=.88,spec=.25);mat('skirt',tex='skirt',nor='skirt_n',rough=.881,spec=.25);mat('tunic',tex='linen',nor='linen_n',rough=.90,spec=.25);mat('apron',tex='linen',nor='linen_n',rough=.92,spec=.25);mat('drape',tex='linen',nor='linen_n',rough=.86,spec=.25,two=True);mat('tails',tex='linen',nor='linen_n',rough=.87,spec=.25,two=True)
mat('wrap',tex='cloth',nor='cloth_n',rough=.861,spec=.25);mat('sash',tex='cloth',nor='cloth_n',rough=.871,spec=.25);mat('trim',tex='trim',nor='trim_n',rough=.72);mat('brass',(.78,.50,.17),.34,metal=1.);mat('beadA',(.03,.24,.25),.22);mat('beadB',(.42,.05,.02),.28);mat('leather',(.13,.055,.025),.58)
mat('lash',tex='lash',rough=.75,clip=.42,two=True)
if TEB:mat('stole',tex='linen',nor='linen_n',rough=.93,spec=.2,two=True);mat('beard',tex='beard',nor='beard_n',rough=.58,spec=.35,clip=.42,two=True);mat('bcap',tex='bcap',nor='bcap_n',rough=.62,spec=.3,clip=.44,two=True)
else:mat('hair',tex='hair',nor='hair_n',rough=.52,clip=.42,two=True);mat('braid',tex='braid',nor='braid_n',rough=.50);mat('cap',tex='braid',nor='braid_n',rough=.54,clip=.44,two=True)
parts=[]
allb=bones+['eye_l','eye_r']
def thin(name,F,UV,V):
    """the far copy's locks: two in five of them, wider to cover, one flat strip of two faces each"""
    if name=='HairCards':return F,UV,V
    from collections import defaultdict
    n=len(V);par=np.arange(n)
    for f in F:par[f]=par[f].min()
    for _ in range(12):
        for k in range(4):np.minimum.at(par,F[:,k],par[F].min(1))
    L=defaultdict(list)
    for i,r in enumerate(par):L[r].append(i)
    V=V.copy();Fo=[];Uo=[];r=np.random.default_rng(2)
    # corner uv of each vertex: one lock is one uv strip
    uvv=np.zeros((n,2));uvv[F.ravel()]=UV.reshape(-1,2);keep=.7 if name=='Brows' else .42
    for ids in L.values():
        if r.random()>keep:continue
        ids=np.array(sorted(ids)).reshape(-1,3);a=[0,len(ids)//2,len(ids)-1];g=ids[a];m=V[g].mean(1,keepdims=True);V[g]=m+(V[g]-m)*(1.2 if name=='Brows' else 1.65)
        for j in(0,1):f=[g[j,0],g[j,2],g[j+1,2],g[j+1,0]];Fo.append(f);Uo.append(uvv[f])
    F0,U0=np.array(Fo),np.array(Uo);return F0,U0,V
def obj(name,V,F,UV,w,fm,mats,ao=None,keys=None,smooth=True,alpha=None,N=None):
    """F quads; UV per corner; fm material index per face; ao per vertex; keys {name:delta}"""
    if FAR:
        if name in('Teeth','Lashes','Cord','TrimHem'):return
        keys=None
        if ao is None:ao=np.ones(len(V))
        if name in('Beard','Mustache','Brows','HairCards'):F,UV,V=thin(name,F,UV,V)
    F,u=compact(F);V=V[u];w=w[u]
    m=bpy.data.meshes.new(name);m.from_pydata(V.tolist(),[],F.tolist());l=m.uv_layers.new(name='UVMap');l.data.foreach_set('uv',UV.reshape(-1).astype(np.float32))
    for k in mats:m.materials.append(MATS[k])
    m.polygons.foreach_set('material_index',np.asarray(fm,np.int32) if not np.isscalar(fm) else np.full(len(F),fm,np.int32))
    if ao is not None:
        c=m.color_attributes.new('ao','FLOAT_COLOR','POINT');a=ao[u] if ao.ndim==1 else ao[u];col=np.ones((len(V),4),np.float32);col[:,:3]=a[:,None] if a.ndim==1 else a;
        if alpha is not None:col[:,3]=alpha[u]
        c.data.foreach_set('color',col.ravel())
    m.shade_smooth();m.validate()
    if N is not None:m.normals_split_custom_set_from_vertices(N[u].tolist())
    o=bpy.data.objects.new(name,m);sc.collection.objects.link(o)
    for i,b in enumerate(allb[:w.shape[1]]):
        ii=np.where(w[:,i]>.004)[0]
        if len(ii):
            g=o.vertex_groups.new(name=b)
            for j in ii:g.add([int(j)],float(w[j,i]),'REPLACE')
    if FAR and name not in('Beard','Mustache','Brows','HairCards'):
        k=o.modifiers.new('d','DECIMATE');k.ratio=dict(Eyes=.25,Head=.10,Wrap=.09,Hands=.12,Braid=.16,Brass=.2,BeadsA=.25,BeadsB=.2,Slippers=.06,BeardCap=.12,HairCap=.12,Sash=.10,Robe=.12,Skirt=.16,Lamp=.3).get(name,.35);bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='d')
    if keys:
        o.shape_key_add(name='Basis')
        for k,d in keys.items():
            sk=o.shape_key_add(name=k);sk.data.foreach_set('co',(V+d[u]).ravel());sk.value=0
    o.parent=rig;md=o.modifiers.new('Armature','ARMATURE');md.object=rig;parts.append(o);print(name,'tris',2*len(F),'verts',len(V));return o
# ---- expressions: Google's own, split into the eyes' part and the mouth's part
eyeI=np.array([('eye_region' in n) for n in EN]);low=~eyeI
def D(e):return S_*conv(np.einsum('i,ivk->vk',e,EB))
hap,sup,fun=expr('HAPPY'),expr('SURPRISE'),expr('FUNNELER');win=expr('WINK_LEFT')*np.array(['left_eye' in n for n in EN])+expr('WINK_RIGHT')*np.array(['right_eye' in n for n in EN]);wide=expr('SMILE_WIDE')
# smiles that keep the lips together: undo the parting that comes with them, using the pairs of lip points that touch at rest
from scipy.spatial import cKDTree
ui,li=np.where(G('upper_lip')&~G('mouth_sock'))[0],np.where(G('lower_lip')&~G('mouth_sock'))[0];d_,k_=cKDTree(gv[li]).query(gv[ui]);pq=d_<.0011;ui,li=ui[pq],li[k_[pq]];print('touching lip pairs',len(ui))
def closed(d,tools):
    gap=(d[ui]-d[li]).ravel();T_=np.stack([(t[ui]-t[li]).ravel() for t in tools],1);w=np.linalg.solve(T_.T@T_+np.eye(len(tools))*(T_**2).sum()*.004,-T_.T@gap);print('close with',w.round(2),'gap mm',np.abs(gap.reshape(-1,3)[:,2]).max()*1e3,'->',np.abs((gap+T_@w).reshape(-1,3)[:,2]).max()*1e3);return d+sum(a*t for a,t in zip(w,tools))
TL=[D(expr(n)*low) for n in('SURPRISE','FUNNELER','LIPS_ROLL_IN','PUCKER','COMPRESS_FACE','PLATYSMA','STRETCH_FACE')]
mild=.16 if TEB else .24;base=closed(D(hap*low*mild),TL)+D(hap*eyeI*(.35 if TEB else .55)+win*.10)
KEY=dict(mouthOpen=D(sup*low*1.0),smile=closed(D(hap*low*.45),TL)+D(hap*eyeI*.5),blink=D(win*1.18),browsUp=D(sup*eyeI*.9),pucker=D(fun*low*.8))
gb=gv+base
ang=lambda p:np.arctan2(p[:,0],-(p[:,1]-eyeC[1]-.083));eyeC=(gj[2]+gj[3])/2
f_=lambda a:np.cos(a);edge=lambda a:eyeC[2]+np.where(f_(a)>0,.028+.034*np.abs(f_(a))**.6,.028-.058*np.abs(f_(a))**.9)
# ---- head skin: what the wrap covers goes
h=np.load('w/headuv.npz');F,uv=h['F'],h['uv'];c=gv[F].mean(1);keep=c[:,2]<edge(ang(c))+.016
keep&=~((c[:,2]<1.262)&(c[:,1]>-.03));F,uv=F[keep],uv[keep]
obj('Head',gb,F,uv,lim4(GW),0,['skin'],keys={k:v for k,v in KEY.items()})
m=G('teeth')[Q].all(1);t=G('gums')[Q].all(1)|G('tongue')[Q].all(1);c=gv[Q].mean(1);fr=c[:,1]<eyeC[1]+np.where(m,.030,.022);use=(m|t)&fr
WH=np.zeros((len(gv),len(allb)));WH[:,bi['head']]=1
obj('Teeth',gb,Q[use],Z_uv[use] if False else np.zeros((use.sum(),4,2)),WH,np.where(m[use],0,1),['teeth','gum'],keys={k:KEY[k] for k in('mouthOpen','smile','pucker')},ao=np.where(np.abs(gv[:,1]-eyeC[1])>0,np.clip(1-(gv[:,1]-(eyeC[1]-.01))/.035,.12,.8),1).astype(np.float32))
ir,R=np.load('w/iris.npy');ex=G('eye_exteriors')[Q].all(1);F=Q[ex];c=gv[F].mean(1);k=np.where(c[:,0]>0,2,3);F=F[c[:,1]<gj[k][:,1]+.002];lf=gv[F].mean(1)[:,0]>0
cen=np.where(lf[:,None],gj[2],gj[3]);p=gv[F]-cen[:,None];uv=np.stack([p[:,:,0]/(R*S_)*.5+.5,p[:,:,2]/(R*S_)*.5+.5],-1);we=np.zeros((len(gv),len(allb)));we[:,len(bones)]=G('left_eye');we[:,len(bones)+1]=G('right_eye')
obj('Eyes',gb if False else gv,F,uv,we,0,['eye'])
# ---- hands (the sleeves cover the arms)
F=np.array([f for f in P['F'] if np.abs(C[list(f)][:,0]).min()>.375]);N=vnormals(C,F);kn=.86+.10*noise3(C,.02,5,2)+.05*noise3(C,.005,6);col=np.stack([kn,kn*.96,kn*.94],1)*.92
fing=np.clip((np.abs(C[:,0])-.47)/.05,0,1);col*=np.stack([1+0*fing,1-.05*fing,1-.05*fing],1)
obj('Hands',C,F,np.zeros((len(F),4,2)),lim4(W),0,['handskin'],ao=np.clip(col,0,1))
# ---- clothes
for k in WHO['wear']:
    g=gar[k];n=int(g['nl']);F=g['Fl'];uv=UVS[k];X,w=g['X'][:n],lim4(g['w'][:n])
    if 'keepv' in g:q=g['keepv'][F].any(1);F,uv=F[q],uv[q]
    obj(k.capitalize(),rest(X,w),F,uv,w,0,[k])
for k,o in S4.items():
    if k=='TrimHem':continue
    w=lim4(o['w']);V=o['V'] if w[:,bi['head']].min()>.999 else rest(o['V'],w);keys=None;ao=np.clip(.25+.80*A[k],0,1)
    if k=='Lashes':src=o['src'];V=V+base[src];keys={q:KEY[q][src] for q in('blink','smile','browsUp')}
    if k=='HairCap':
        # thin toward the hairline: the strands' cut-off is read against this
        o['mat']='bcap' if TEB else 'cap'
    if k in('Lashes',):ao=None
    if k in('Beard','Mustache','Brows','BeardCap'):
        src=o['src'];V=V+base[src];keys={q:KEY[q][src] for q in(('blink','browsUp') if k=='Brows' else ('mouthOpen','smile','pucker'))};ao=o['shade']*(1 if k=='Brows' else .82+.18*np.clip(A['head'][src]*1.2,0,1)[:,None])
    if k=='Wrap':
        # the inside of the dome under the bands is never seen
        pass
    obj(k,V,o['F'],o['UV'],w,0,[o['mat']],ao=ao,keys=keys,alpha=o.get('dens') if k in('HairCap','BeardCap') else None,N=o.get('N'))
if FAR:
    from collections import defaultdict
    by=defaultdict(list)
    for o in parts:by[(o.data.materials[0].name,o.name in('Beard','Mustache','BeardCap'))].append(o)      # the beard stays apart, so a recipe can leave it off
    parts=[]
    for k,L in by.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in L:o.select_set(True)
        bpy.context.view_layer.objects.active=L[0]
        if len(L)>1:bpy.ops.object.join()
        parts.append(L[0])
bpy.ops.object.select_all(action='DESELECT')
for o in [rig]+parts:o.select_set(True)
bpy.context.view_layer.objects.active=rig
for pb in rig.pose.bones:pb.matrix_basis.identity()
bpy.ops.export_scene.gltf(filepath=OUTF,export_format='GLB',use_selection=True,export_skins=True,export_morph=True,export_morph_normal=True,export_animations=False,export_yup=True,export_image_format='AUTO',export_vertex_color='ACTIVE',export_all_vertex_colors=False)
bpy.ops.wm.save_as_mainfile(filepath=__import__('os').getcwd()+'/w/'+NPC+'.blend')
import os;print('wrote',os.path.getsize(OUTF)/1e6,'MB; tris',sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in parts))
