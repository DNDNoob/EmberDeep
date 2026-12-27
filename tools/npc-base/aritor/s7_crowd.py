# Stage 7 for a townsperson: the two light copies a crowd is drawn from, made out of the finished person in w/NAME.blend (stage 6).
#   mid   a few thousand triangles, one mesh, one color picture and one picture of the full person's own folds and features (normals in the
#         person's own frame), the nine ways faces differ
#   far   a few hundred triangles, painted per vertex, no pictures
# Both keep the skeleton, so one set of baked motions drives them. Every vertex carries _part = what dyes it (SLOTS) + 16 * when it is worn
# (0 always, 1 the extra top layer, 2 the beard). src/assets/crowd-person.js draws them. s7_crowd.py OUT.glb
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *
import bpy,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import gaussian_filter,distance_transform_edt
from scipy.spatial import cKDTree
OUT=sys.argv[1];SIZE=1024;T0=time.time();tick=lambda *a:print('%5.1f'%(time.time()-T0),*a,flush=True)
bpy.ops.wm.open_mainfile(filepath='w/%s.blend'%ME);D=bpy.data;rig=D.objects['Rig'];BN=[b.name for b in rig.data.bones]
SLOTS=dict(skin=0,handskin=0,tunic=1,tail=1,gown=1,skirt=1,linen2=1,apron=2,shawl=2,jerkin=3,coat=3,flaps=3,trousers2=4,sash=5,hair=6,cap=6,twist=6,beard=7,bcap=7)   # anything else keeps its own color (8)
EXTRA=dict(carter=('Jerkin','Flaps','JerkinTrim','FlapTrim'),weaver=('Apron','ApronTrim'),matron=('Shawl','ShawlTrim','Pin'),merchant=())[ME]
AXES=('heavy','bones','nose','nostrils','jaw','long','lips','brow','ears')
# triangles: mid, far, and how much more of the picture a part gets than its size (a face is looked at)
PLAN=dict(Head=(1700,150,2.6),Eyes=(140,0,3.),Hands=(760,48,1.2),HairShell=(620,90,1.3),Twists=(300,30,1.),BeardShell=(360,40,1.5),Tunic=(860,150,1.),Tail=(360,60,1.),Trousers=(420,70,.9),Boots=(480,64,.9),
  Gown=(900,170,1.),Skirt=(760,130,.85),Slippers=(180,12,.6),Jerkin=(520,90,1.),Coat=(620,120,1.),Flaps=(420,60,1.),Apron=(300,40,1.),Shawl=(560,90,1.),Belt=(120,16,1.),Sash=(260,24,1.),SashEnds=(120,8,1.),
  Cuffs=(120,0,.8),NeckBand=(130,0,1.1),JerkinTrim=(150,0,.7),FlapTrim=(110,0,.7),CoatTrim=(280,16,.8),ApronTrim=(110,0,.8),ShawlTrim=(220,12,.8),Buckle=(40,0,1.),Lace=(90,0,.8),BootStraps=(60,0,.7),HairPin=(24,0,.7),Pin=(24,0,.7))
SKIP=('Teeth','Lashes','Rings','Soles','BeltEnd','LaceEdge','Hair','HairCap','Beard','Mustache','BeardCap')
cr=lambda a,b:a[...,0]*b[...,1]-a[...,1]*b[...,0]                                 # cross product of flat vectors
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)

# ---- the full person, read out once
class High:
    def __init__(s,names):
        V=[];F=[];U=[];M=[];N=[];C=[];W=[];K=[];n=0;s.mats=[]
        for nm in names:
            o=D.objects[nm];m=o.data;m.calc_loop_triangles();lt=m.loop_triangles;v=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',v);v=v.reshape(-1,3)
            if m.shape_keys:m.shape_keys.key_blocks[0].data.foreach_get('co',q:=np.empty(len(v)*3));v=q.reshape(-1,3)
            f=np.empty(len(lt)*3,np.int64);lt.foreach_get('vertices',f);l=np.empty(len(lt)*3,np.int64);lt.foreach_get('loops',l);uv=np.empty(len(m.loops)*2);m.uv_layers[0].data.foreach_get('uv',uv)
            cn=np.empty(len(m.loops)*3);m.corner_normals.foreach_get('vector',cn);mi=np.empty(len(lt),np.int64);lt.foreach_get('material_index',mi)
            col=np.ones((len(v),4))
            if m.color_attributes:m.color_attributes[0].data.foreach_get('color',q:=np.empty(len(v)*4));col=q.reshape(-1,4)
            w=np.zeros((len(v),len(BN)),np.float32);gi=[BN.index(g.name) for g in o.vertex_groups]
            for x in m.vertices:
                for g in x.groups:w[x.index,gi[g.group]]=g.weight
            k=np.zeros((len(v),len(AXES),3),np.float32)
            if m.shape_keys:
                for j,a in enumerate(AXES):
                    if a in m.shape_keys.key_blocks:m.shape_keys.key_blocks[a].data.foreach_get('co',q:=np.empty(len(v)*3));k[:,j]=q.reshape(-1,3)-v
            V.append(v);F.append(f.reshape(-1,3)+n);U.append(uv.reshape(-1,2)[l].reshape(-1,3,2));N.append(cn.reshape(-1,3)[l].reshape(-1,3,3));M.append(mi+len(s.mats));C.append(col);W.append(w);K.append(k);n+=len(v);s.mats+=[x.material for x in o.material_slots]
        s.V,s.F,s.U,s.N,s.M,s.C,s.W,s.K=[np.concatenate(x) for x in(V,F,U,N,M,C,W,K)];s.T=BVHTree.FromPolygons(s.V.tolist(),s.F.tolist());s.im={}
        a=s.V[s.F];s.area=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1).sum()/2;u=s.U;s.uarea=np.abs(cr(u[:,1]-u[:,0],u[:,2]-u[:,0])).sum()/2
    def bary(s,t,p):
        a,b,c=[s.V[s.F[t,i]] for i in range(3)];v0,v1,v2=b-a,c-a,p-a;d=lambda x,y:(x*y).sum(-1);d00,d01,d11,d20,d21=d(v0,v0),d(v0,v1),d(v1,v1),d(v2,v0),d(v2,v1);q=np.maximum(d00*d11-d01*d01,1e-18);v=(d11*d20-d01*d21)/q;w=(d00*d21-d01*d20)/q
        r=np.clip(np.stack([1-v-w,v,w],-1),0,1);return r/r.sum(-1,keepdims=True)
    def picture(s,i,blur=0.):
        """a material's own color as a picture, or one color"""
        key=(i,round(blur,1))
        if key not in s.im:
            m=s.mats[i];b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'];im=None
            if b.is_linked:
                n=b.links[0].from_node
                while n.type!='TEX_IMAGE':n=next(l.from_node for q in n.inputs if q.is_linked for l in q.links if l.from_node.type!='VERTEX_COLOR')
                g=n.image;a=np.empty(len(g.pixels),np.float32);g.pixels.foreach_get(a);a=a.reshape(g.size[1],g.size[0],4).astype(np.float64)
                if g.colorspace_settings.name=='sRGB':a[:,:,:3]=lin(a[:,:,:3]) if not g.is_float else a[:,:,:3]
                if blur>.4:
                    al=a[:,:,3:]*1.;q=np.stack([gaussian_filter(a[:,:,c]*al[:,:,0],blur,mode='wrap') for c in range(3)],2)/np.maximum(gaussian_filter(al[:,:,0],blur,mode='wrap'),1e-3)[:,:,None];a[:,:,:3]=q
                im=a
            else:im=np.array(b.default_value).reshape(1,1,4)
            s.im[key]=im
        return s.im[key]
    def look(s,t,p,blur):
        """color, normal, opacity where triangles t are touched at p"""
        w=s.bary(t,p);uv=(s.U[t]*w[:,:,None]).sum(1);n=(s.N[t]*w[:,:,None]).sum(1);c=(s.C[s.F[t]]*w[:,:,None]).sum(1);o=np.ones((len(t),4))
        for i in np.unique(s.M[t]):
            m=s.M[t]==i;im=s.picture(i,blur);h,x=im.shape[:2];q=uv[m]%1;o[m]=im[np.minimum((q[:,1]*h).astype(int),h-1),np.minimum((q[:,0]*x).astype(int),x-1)]
        o[:,:3]*=c[:,:3];return o,n
    def at(s,P):
        """nearest triangle and point of it"""
        t=np.empty(len(P),np.int64);q=np.empty((len(P),3))
        for i,p in enumerate(P):a,_,k,_d=s.T.find_nearest(Vector(p));t[i]=k;q[i]=a
        return t,q

have=lambda *n:[k for k in n if k in D.objects]
def mesh_of(name,V,F):
    m=D.meshes.new(name);m.from_pydata(np.asarray(V).tolist(),[],np.asarray(F).tolist());m.update();o=D.objects.new(name,m);bpy.context.scene.collection.objects.link(o);return o
def reduced(o,name,n):
    """a copy of o with about n triangles"""
    m=o.data;v=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',v);q=mesh_of(name,v.reshape(-1,3),[list(p.vertices) for p in m.polygons]);bpy.context.view_layer.objects.active=q
    for x in bpy.context.selected_objects:x.select_set(False)
    q.select_set(True);a=q.modifiers.new('w','WELD');a.merge_threshold=.0004;t=q.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='w');bpy.ops.object.modifier_apply(modifier='t');k=len(q.data.polygons)
    if k>n:d=q.modifiers.new('d','DECIMATE');d.ratio=n/k;d.use_collapse_triangulate=True;d.use_symmetry=False;bpy.ops.object.modifier_apply(modifier='d')
    q.data.shade_smooth();return q
def shell(cap,locks,name,reach,part,smooth):
    """the outside of a mass of hair: the scalp under it pushed out to the locks that lie over it"""
    h=High([cap]);dens=h.C[:,3];A=High(locks);f=h.F[dens[h.F].mean(1)>part];u,inv=np.unique(f,return_inverse=True);f=inv.reshape(-1,3);V=h.V[u];n=np.zeros_like(V);fn=np.cross(V[f[:,1]]-V[f[:,0]],V[f[:,2]]-V[f[:,0]])
    for i in range(3):np.add.at(n,f[:,i],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    if np.mean((n*(V-V.mean(0))).sum(1))<0:n=-n;f=f[:,::-1]
    d=np.zeros(len(V))
    for i in range(len(V)):
        o=Vector(V[i]-n[i]*.001);e=Vector(n[i]);far=0.;hits=[]
        for _ in range(14):
            q=A.T.ray_cast(o,e,reach-far)
            if q[0] is None:break
            far+=q[3]+.0002;hits.append(far);o=q[0]+e*.0002
        if hits:d[i]=hits[max(0,int(len(hits)*.85)-1)] if len(hits)>2 else hits[-1]
    E=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0,return_counts=True);rim=np.zeros(len(V),bool);rim[E[0][E[1]==1].ravel()]=True
    for _ in range(smooth):
        s=np.zeros(len(V));c=np.zeros(len(V));e=E[0];np.add.at(s,e[:,0],d[e[:,1]]);np.add.at(s,e[:,1],d[e[:,0]]);np.add.at(c,e[:,0],1);np.add.at(c,e[:,1],1);d=.4*d+.6*s/np.maximum(c,1);d[rim]=np.minimum(d[rim],.0016)
    return mesh_of(name,V+n*(d+.0008)[:,None],f)

parts={}                                                                         # name: (the light copy, what it is painted from, picked by ray or nearest)
hs=shell('HairCap',['Hair'],'HairShell0',.045,.30,3);parts['HairShell']=(hs,High(have('Hair')),True)
if have('Beard'):bs=shell('BeardCap',['Beard','Mustache'],'BeardShell0',.022,.35,4);parts['BeardShell']=(bs,High(['Beard','Mustache']),True)
for o in list(D.objects):
    if o.type=='MESH' and o.name in PLAN and o.name not in SKIP and o.name not in parts:parts[o.name]=(o,High([o.name]),False)
print('not in the light copies:',[o.name for o in D.objects if o.type=='MESH' and o.name not in parts and o.name not in SKIP and not o.name.endswith('0')]);tick('read')
near=[o for o in D.objects if o.type=='MESH']
slot=lambda k,H:(SLOTS.get(H.mats[0].name.split('.')[0],8) if k!='HairShell' else 6)+16*(1 if k in EXTRA else 2 if k=='BeardShell' else 0)
mid={k:reduced(o,'m_'+k,PLAN[k][0]) for k,(o,H,r) in parts.items()}
far={k:reduced(mid[k],'f_'+k,PLAN[k][1]) for k in parts if PLAN[k][1]};tick('mid',sum(len(o.data.polygons) for o in mid.values()),'far',sum(len(o.data.polygons) for o in far.values()))
# ---- one picture for all of them
for k,o in mid.items():
    o.data.uv_layers.new(name='UVMap')
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.45,island_margin=.0,area_weight=.6,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
    n=len(o.data.loops);uv=np.empty(n*2);o.data.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,3,2);V=np.array([v.co for v in o.data.vertices]);F=np.array([p.vertices for p in o.data.polygons]);a=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1).sum()/2;b=np.abs(cr(uv[:,1]-uv[:,0],uv[:,2]-uv[:,0])).sum()/2
    o.data.uv_layers[0].data.foreach_set('uv',(uv*np.sqrt(a/max(b,1e-9))*PLAN[k][2]*.2).ravel())
for x in bpy.context.selected_objects:x.select_set(False)
for o in mid.values():o.select_set(True)
bpy.context.view_layer.objects.active=mid['Head'];bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,margin=.0022,margin_method='FRACTION',shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT');tick('packed')
COL=np.zeros((SIZE,SIZE,3));NOR=np.zeros((SIZE,SIZE,3));cov=np.zeros((SIZE,SIZE),bool)
def raster(U,A):
    """texels covered by triangles U, with A (n,3,k) carried across"""
    ys=[];xs=[];vs=[]
    for u,a in zip(U*SIZE-.5,A):
        lo=np.maximum(np.floor(u.min(0)).astype(int),0);hi=np.minimum(np.ceil(u.max(0)).astype(int)+1,SIZE);
        if (hi<=lo).any():continue
        y,x=np.mgrid[lo[1]:hi[1],lo[0]:hi[0]];d=(u[1,0]-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(u[1,1]-u[0,1])
        if abs(d)<1e-9:continue
        b=((x-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(y-u[0,1]))/d;c=((u[1,0]-u[0,0])*(y-u[0,1])-(x-u[0,0])*(u[1,1]-u[0,1]))/d;m=(b>-.02)&(c>-.02)&(b+c<1.02);b,c=b[m],c[m];ys.append(y[m]);xs.append(x[m]);vs.append(a[0]*(1-b-c)[:,None]+a[1]*b[:,None]+a[2]*c[:,None])
    return np.concatenate(ys),np.concatenate(xs),np.concatenate(vs)
def low(o):
    m=o.data;V=np.array([v.co for v in m.vertices]);F=np.array([p.vertices for p in m.polygons]);uv=None
    if m.uv_layers:uv=np.empty(len(m.loops)*2);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,3,2)
    return V,F,uv,np.array([v.normal for v in m.vertices])
for k,o in mid.items():
    V,F,U,N=low(o);H,ray=parts[k][1:];y,x,A=raster(U,np.concatenate([V[F],N[F]],2));P,n=A[:,:3],A[:,3:];n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
    ua=np.abs(cr(U[:,1]-U[:,0],U[:,2]-U[:,0])).sum()/2;la=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1).sum()/2
    im=H.picture(0);blur=.45*(np.sqrt(H.uarea*im.shape[0]*im.shape[1]/H.area)/np.sqrt(ua*SIZE*SIZE/la)) if im.size>4 else 0.
    if not ray:t,q=H.at(P);c,nn=H.look(t,q,min(blur,12.));c=c[:,:3]
    else:
        # hair: look in from outside, through the gaps between strands
        c=np.zeros((len(P),3));nn=n.copy();done=np.zeros(len(P),bool);dep=np.full(len(P),-.012)
        for _ in range(7):
            i=np.where(~done)[0];t=np.full(len(i),-1);q=np.zeros((len(i),3))
            for j,a in enumerate(i):
                g=H.T.ray_cast(Vector(P[a]-n[a]*dep[a]),Vector(-n[a]),.03)
                if g[0] is not None:t[j]=g[2];q[j]=g[0];dep[a]+=g[3]+.0003
            i,t,q=i[t>=0],t[t>=0],q[t>=0]
            if not len(i):break
            a,b=H.look(t,q,0.);b*=np.sign((b*n[i]).sum(1,keepdims=True)+1e-9);h=a[:,3]>.42;c[i[h]]=a[h,:3]*(1-.10*_);nn[i[h]]=b[h]*.7+n[i[h]]*.5;done[i[h]]=True
        mean=c[done].mean(0);c[~done]=mean*.55
    nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9);bad=(nn*n).sum(1)<.05;nn[bad]=n[bad];COL[y,x]=c;NOR[y,x]=nn;cov[y,x]=True
tick('painted, picture used %.2f'%cov.mean())
iy,ix=distance_transform_edt(~cov,return_distances=False,return_indices=True);COL=COL[iy,ix];NOR=NOR[iy,ix]
NOR=np.stack([NOR[:,:,0],NOR[:,:,2],-NOR[:,:,1]],2)                                # as the game stands: y up
os.makedirs('w/tex',exist_ok=True);Image.fromarray((srgb(np.clip(COL,0,1))[::-1]*255+.5).astype(np.uint8)).save('w/tex/crowd.png');Image.fromarray(((NOR[::-1]*.5+.5)*255+.5).astype(np.uint8)).save('w/tex/crowd_n.png')
soft=np.stack([gaussian_filter(COL[:,:,c],5) for c in range(3)],2)
# ---- the two meshes
def assemble(name,objs,limit,keys):
    VV=[];FF=[];UU=[];PP=[];WW=[];KK=[];CC=[];NN=[];n=0
    for k,o in objs.items():
        V,F,U,N=low(o);H=parts[k][1] if k not in('HairShell',) else High(['HairCap']);H=High(['BeardCap']) if k=='BeardShell' else H;t,q=H.at(V);w=H.bary(t,q);f=H.F[t]
        VV.append(V);FF.append(F+n);NN.append(N);PP.append(np.full(len(V),float(slot(k,parts[k][1]))));W=(H.W[f]*w[:,:,None]).sum(1);WW.append(W);KK.append((H.K[f]*w[:,:,None,None]).sum(1));n+=len(V)
        if U is not None:UU.append(U)
        else:
            # far: a vertex takes the color round its place on the mid copy
            a,b,u,_=low(mid[k]);T=BVHTree.FromPolygons(a.tolist(),b.tolist());c=[]
            for p in V:
                z,_,i,_d=T.find_nearest(Vector(p));x,y,v=a[b[i]];g=np.linalg.lstsq(np.stack([x,y,v],1).tolist()+[[1,1,1]],[*z,1],rcond=None)[0];e=(u[i]*g[:,None]).sum(0)*SIZE;c.append(soft[int(np.clip(e[1],0,SIZE-1)),int(np.clip(e[0],0,SIZE-1))])
            CC.append(np.array(c))
    V,F,P,W,K,N=np.concatenate(VV),np.concatenate(FF),np.concatenate(PP),np.concatenate(WW),np.concatenate(KK),np.concatenate(NN)
    o=mesh_of(name,V,F);m=o.data;m.shade_smooth()
    if UU:m.uv_layers.new(name='UVMap').data.foreach_set('uv',np.concatenate(UU).astype(np.float32).ravel())
    if CC:
        c=np.ones((len(V),4),np.float32);c[:,:3]=np.concatenate(CC);m.color_attributes.new('col','FLOAT_COLOR','POINT').data.foreach_set('color',c.ravel())
    m.attributes.new('_part','FLOAT','POINT').data.foreach_set('value',P.astype(np.float32))
    i=np.argsort(-W,1)[:,limit:];np.put_along_axis(W,i,0,1);W/=np.maximum(W.sum(1,keepdims=True),1e-9)
    for j,b in enumerate(BN):
        ii=np.where(W[:,j]>.01)[0]
        if len(ii):
            g=o.vertex_groups.new(name=b)
            for a in ii:g.add([int(a)],float(W[a,j]),'REPLACE')
    if keys:
        o.shape_key_add(name='Basis')
        for j,a in enumerate(AXES):o.shape_key_add(name=a).data.foreach_set('co',(V+K[:,j]).ravel())
    m.normals_split_custom_set_from_vertices(N.tolist());o.parent=rig;o.modifiers.new('Rig','ARMATURE').object=rig;return o
M=assemble('Mid',mid,4,True);F_=assemble('Far',far,2,False)
def material(n,imgs=None):
    m=D.materials.new(n);m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Roughness'].default_value=.85
    if imgs:
        a=m.node_tree.nodes.new('ShaderNodeTexImage');a.image=D.images.load(os.path.abspath(imgs[0]));m.node_tree.links.new(a.outputs[0],b.inputs['Base Color'])
        a=m.node_tree.nodes.new('ShaderNodeTexImage');a.image=D.images.load(os.path.abspath(imgs[1]));a.image.colorspace_settings.name='Non-Color';q=m.node_tree.nodes.new('ShaderNodeNormalMap');m.node_tree.links.new(a.outputs[0],q.inputs['Color']);m.node_tree.links.new(q.outputs[0],b.inputs['Normal'])
    else:a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='col';m.node_tree.links.new(a.outputs[0],b.inputs['Base Color'])
    return m
M.data.materials.append(material('mid',('w/tex/crowd.png','w/tex/crowd_n.png')));F_.data.materials.append(material('far'))
for x in bpy.context.selected_objects:x.select_set(False)
for x in(M,F_,rig):x.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=OUT,use_selection=True,export_format='GLB',export_attributes=True,export_animations=False,export_morph_normal=False,export_tangents=False,export_yup=True,export_apply=False)
print('mid',len(M.data.polygons),'far',len(F_.data.polygons),'triangles;',round(os.path.getsize(OUT)/1e6,2),'MB');tick('done')
