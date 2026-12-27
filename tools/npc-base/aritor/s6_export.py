# Stage 6 for a townsperson: the parts on the skeleton in the rest pose, with the face's expressions and the eight ways faces differ, as a GLB.
# s6_export.py OUT.glb. The far levels are made from what this leaves in w/NAME.blend (s7_crowd.py).
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import stage,json
OV=P_['over'];GAR=dict(carter=('tunic','tail','trousers2','jerkin','flaps'),merchant=('tunic','tail','trousers2','coat','flaps'),weaver=('gown','skirt','apron'),matron=('gown','skirt','shawl'))[ME]
AX=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'faces.json')))[ME]['axes']
S6=('SMALL=dict(gown_n=1024,',"SMALL=dict(gown_n=1024,skin=%s,skin_n=1024,gown=1024,tail=512,tail_n=512,jerkin_n=1024,coat_n=1024,flaps_n=1024,apron_n=1024,shawl_n=1024,trousers2=1024,beard=512,beard_n=512,bcap=256,bcap_n=256,lash=512,"%os.environ.get('SKINPX','2048'))
def run(**k):
    subs=k.pop('subs',[]);stage.run('s6_export.py',globals(),subs,**k)
run(subs=[("GAR=dict(aritea=('gown','skirt'),ezonai=('tunic','tail','trousers2'))['aritea' if GIRL else 'ezonai'];",""),S6],upto="if girl:mat('gown'")
# what is small, or mostly hidden, gets by with less: pictures are most of what a person costs a graphics card's memory
mat.__globals__['SMALL'].update(skin_r=512,flaps=512,flaps_n=512,flaps_r=512,trousers2=512,trousers2_n=512,trousers2_r=512,jerkin_r=512,tunic_n=1024)
if GIRL:mat('gown',tex='gown',nor='gown_n',rough=.90,spec=.25);mat('skirt',tex='skirt',nor='skirt_n',rough=.901,spec=.25)
mat('leather',tex='leather',nor='leather_n',rough=.50);mat('braid',tex='trim',nor='trim_n',rough=.62)
run(start="    for k in('tunic','tail'):mat(k",upto="mat('wool',tex=") if not GIRL else mat('linen2',(.62,.55,.42),rough=.92)
if OV=='jerkin':
    for k in('jerkin','flaps'):mat(k,tex=k,nor=k+'_n',rtex=k+'_r',spec=.4,two=True)
elif OV=='coat':
    for k in('coat','flaps'):mat(k,tex=k,nor=k+'_n',rough=.93,spec=.2,two=True)
    mat('sash',tex='wool',nor='wool_n',rough=.90,spec=.25)
else:mat(OV,tex=OV,nor=OV+'_n',rough=.93,spec=.2,two=True)
if not GIRL:mat('beard',tex='beard',nor='beard_n',rough=.62,spec=.3,clip=.42,two=True);mat('bcap',tex='bcap',nor='bcap_n',rough=.70,clip=.44,two=True)
run(start="mat('wool',tex=",upto="# ---- head skin: what the hair hides",subs=[("mild=%.2f\"%P_['smile']" if "mild=%.2f\"%P_['smile']" in stage.source('s6_export.py') else "mild=%.2f\"%(.16 if girl else .12)","mild=%.2f\"%P_['smile']")])
# ---- how faces differ: nothing moves inside the hair or below the neck, so hair and clothes stay as they are
eyeC=(gj[2]+gj[3])/2;NZ_=R0['neck_01'][2];hf=hair_field(gv-eyeC);ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1));ear=G('ears');M_=np.where(ear,1.,ss(.010,-.012,hf))*ss(NZ_+.03,NZ_+.085,gv[:,2])*np.where(G('eye_exteriors'),0,1)
FACE={k:S0*conv(np.einsum('i,ivk->vk',np.array(v),IB[:len(v)]))*M_[:,None] for k,v in AX.items()}
FACE['ears']=np.stack([(gv[:,0]-np.sign(gv[:,0])*.070)*.30,(gv[:,1]-eyeC[1]-.075)*.30,(gv[:,2]-eyeC[2]+.010)*.30],1)*lap(ear.astype(float)[:,None],Q[G('skin_exterior')[Q].all(1)],3)
for k,d in FACE.items():print(k,'moves up to mm',(np.linalg.norm(d,axis=1).max()*1e3).round(1));KEY[k]=d
run(start="# ---- head skin: what the hair hides",upto="for k in GAR:",subs=[("low_=NZ_-(.050 if girl else .150)","low_=NZ_-(.075 if OV=='apron' else .050 if girl else .150)")])
for k in GAR:
    q=gar[k];n=int(q['nl']);X,w=q['X'][:n],lim4(q['w'][:n]);F=q['Fl'];uv=UVS[k]
    if k=='trousers2':m=X[F][:,:,2].min(1)<.90;F,uv=F[m],uv[m]          # the shirt hides the rest for good
    if 'keepv' in q:m=q['keepv'][F].any(1);F,uv=F[m],uv[m]
    obj(k.capitalize().rstrip('2'),rest(X,w),F,uv,w,0,[k],N=rest_normals(vnormals(X,q['Fl']),w))
for k,o in S4.items():
    w=lim4(o['w']);V=o['V'] if w[:,bi['head']].min()>.999 else rest(o['V'],w);keys=None;ao=np.clip(.25+.80*A[k],0,1).astype(np.float32) if k in A else None;al=None;N_=None
    if k=='Lashes':src=o['src'];V=V+base[src];keys={q:KEY[q][src] for q in('blink','smile','browsUp')};ao=None
    if k in('Beard','Mustache','BeardCap'):src=o['src'];V=V+base[src];keys={q:KEY[q][src] for q in('mouthOpen','smile','pucker',*FACE)};ao=o['shade']*(.82+.18*np.clip(A['head'][src]*1.2,0,1)[:,None]);N_=o['N']
    if o['mat']=='gold':ao=np.maximum(ao,.8).astype(np.float32)
    if k in('HairCap','BeardCap'):al=o['dens']
    if k=='HairCap':ao=np.full(len(V),.60 if P_['hairdo']=='curls' else .86,np.float32)
    if k=='Hair':
        from scipy.spatial import cKDTree;cap=cKDTree(S4['HairCap']['V']);d=cap.query(o['V'])[0];r_=.030 if P_['hairdo']=='curls' else .012;ao=np.clip(.45+d/r_*.55,.45,1).astype(np.float32);N_=rest_normals(o['N'],w)
    obj(k,V,o['F'],o['UV'],w,0,[o['mat']],ao=ao,keys=keys,alpha=al,N=N_)
# the scalp under the hair is seen only between strands: a third of its triangles will do
import bpy;q=bpy.data.objects['HairCap'];d=q.modifiers.new('d','DECIMATE');d.ratio=.34;bpy.context.view_layer.objects.active=q;bpy.ops.object.modifier_move_to_index(modifier='d',index=0);bpy.ops.object.modifier_apply(modifier='d')
run(start="reuse.run('s6_export.py',g,[(\"'/w/'+NPC+'.blend'\"")
