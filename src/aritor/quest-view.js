// Draws the places of the side quests (quest-places.js says where and in what state): the seven windows' inscriptions, the garden of the horror
// blossoms with its cloths, the stands of faddras, and what is particular to the small farm. The college's roof is part of the college
// (assets/aritor-college.js), the farm's ground is drawn with the other islands (isle-view.js).
//   createQuestView({P,materials,quest}) -> {group,shadowGroup,addTo(W),warm() (a generator),update(dt,eye,W),flush(eye,W),inscriptions,dispose()}
// Left alone, the gardeners' cloths go over the beds and the faddras burns while the dark hour lasts, and the gaton flowers shine by night.
import * as THREE from 'three';
import {Kit,MAT} from '../assets/aritor-kit.js';
import * as A from '../assets/aritor-quest.js';
import {ordusBasket} from '../assets/aritor-isles.js';
import {SIGN} from './signs.js';
import {isleOf,DECK} from './isles.js';
import {FARM,HERBS} from './quest-ground.js';
import {rootGrown} from './quest-places.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {hash2,mulberry32} from '../lib/rng.js';

const PX=[1024,112],HIDE=1e5;   // one inscription's share of the canvas
const near=(o,e,r)=>{const dx=o.x-e.x,dz=o.z-e.z;return dx*dx+dz*dz<r*r};

export function createQuestView({P,materials,quest:T,document:doc=globalThis.document}){
  const group=new THREE.Group(),shadowGroup=new THREE.Group(),own=[],sets=[];group.name='quest-places';
  const still=o=>{o.matrixAutoUpdate=false;return o},keep=g=>{own.push(g);return g},base=materials.solid,pair=materials.instanced(2);
  // the city's own program with one uniform of our own
  const like=(b,u)=>{const m=new THREE.ShaderMaterial({glslVersion:b.glslVersion,vertexShader:b.vertexShader,fragmentShader:b.fragmentShader,defines:{...b.defines},side:b.side,uniforms:{...b.uniforms,...u}});own.push(m);return m};
  const add=(geo,{mat=base,at=group,cast=null,where=null,r0=0,r1=1e9}={})=>{const m=still(new THREE.Mesh(keep(geo),mat));at.add(m);let s=null;if(cast){s=still(new THREE.Mesh(cast===true?geo:keep(cast),materials.shadow));s.layers.set(3);shadowGroup.add(s)}if(where)sets.push({m,s,where,r0,r1});return m};

  /* ---------- the windows' inscriptions: a marble strip under each, the letters cut in and gilded ---------- */
  let tex=null,canvas=null,seen='';
  function letter(){
    if(!canvas||!T.windows.length)return;const text=T.windows.map(w=>w.text).join('\n');if(text===seen)return;seen=text;
    const g=canvas.getContext('2d'),[W,H]=PX;g.fillStyle='#d8cfb8';g.fillRect(0,0,canvas.width,canvas.height);
    for(const [i,w] of T.windows.entries()){const y=i*H,words=w.text.split(/\s+/),ratio=w.strip.w/w.strip.h,wide=Math.min(W-40,Math.round(H*ratio)*1.0);
      // one line if it can be read so, else two of about the same length
      let lines=[w.text],size=0;const fit=l=>{for(let s=74;s>18;s-=2){g.font=`600 ${s}px Georgia, "Times New Roman", serif`;if(Math.max(...l.map(q=>g.measureText(q).width))<=wide&&s*l.length*1.12<=H-16)return s}return 18};
      size=fit(lines);let best=null;for(let c=1;c<words.length;c++){const l=[words.slice(0,c).join(' '),words.slice(c).join(' ')],s=fit(l);if(!best||s>best.s||s===best.s&&Math.abs(l[0].length-l[1].length)<Math.abs(best.l[0].length-best.l[1].length))best={l,s}}
      if(best&&best.s>size){lines=best.l;size=best.s}
      // (the strip's shape is squeezed into the cell across, so the letters are drawn wide or narrow to come out true)
      g.save();g.translate(W/2,y+H/2);g.scale(W/(H*ratio),1);g.font=`600 ${size}px Georgia, "Times New Roman", serif`;g.textAlign='center';g.textBaseline='middle';
      for(const [j,l] of lines.entries()){const v=(j-(lines.length-1)/2)*size*1.1+2;g.fillStyle='rgba(255,250,235,0.9)';g.fillText(l,1.5,v+1.8);g.fillStyle='#4a2f0c';g.fillText(l,0,v);g.fillStyle='rgba(150,98,28,0.55)';g.fillText(l,0.4,v+0.7)}g.restore();
      g.strokeStyle='rgba(120,80,25,0.8)';g.lineWidth=3;g.strokeRect(8,y+7,W-16,H-14)}
    tex.needsUpdate=true}
  function*windows(){
    if(!T.windows.length||!doc)return;
    canvas=doc.createElement('canvas');canvas.width=PX[0];canvas.height=PX[1]*T.windows.length;tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;own.push(tex);
    const mat=like(base,{uSign:{value:tex}}),n=T.windows.length;
    for(const site of new Set(T.windows.map(w=>w.temple))){const k=new Kit(),s=new Kit(),b=P.civic?.find(b=>b.id===site);let at=null;
      for(const [i,w] of T.windows.entries()){if(w.temple!==site)continue;at=w;const {w:L,h:H}=w.strip,X=L/2,[lx,lz]=b?b.local(w.stand.x,w.stand.z):[0,0],q=b?b.def.rooms.findIndex(r=>lx>r.x0&&lx<r.x1&&lz>r.z0&&lz<r.z1&&(r.y||0)<2):-1,ao=q<0?0.8:2*b.roomId(q)+0.8;
        for(const o of [k,s])o.push({x:w.x,y:w.y-0.16-H,z:w.z,yaw:w.yaw});
        k.mat(MAT.MARBLE,{color:[0.62,0.55,0.42],ao,seed:0.3});k.box(-X-0.07,-0.05,-0.075,X+0.07,H+0.05,0.02,{bevel:0.012});k.box(-X-0.13,H+0.05,-0.12,X+0.13,H+0.11,0.02,{bevel:0.012});k.box(-X-0.10,-0.10,-0.095,X+0.10,-0.05,0.02,{bevel:0.01});
        k.mat(MAT.GADINIUM,{color:[0.80,0.60,0.26],ao});for(const e of [-1,1])for(const y of [0.03,H-0.03])k.sphere(e*(X+0.035),y,-0.08,0.02,0.02,0.012,{seg:8,rings:4});
        s.mat(SIGN,{color:[0.62,0.55,0.42],y:0,ao,seed:0.4});const v0=1-(i+1)/n+0.002,v1=1-i/n-0.002;s.quad([X,0,-0.079],[-X,0,-0.079],[-X,H,-0.079],[X,H,-0.079],{uv:[[0,v0],[1,v0],[1,v1],[0,v1]]});k.pop();s.pop();yield}
      add(k.build(),{where:at,r1:42});add(s.build(),{mat,where:at,r1:42});yield}
    letter();
  }

  /* ---------- the garden ---------- */
  const lamp={uGlowK:{value:0}},ember={uGlowK:{value:0}};let cloth=null,laid=[];
  const world=(k,o,g)=>k.add(g,{x:o.x,y:o.y,z:o.z,yaw:o.yaw});
  function*garden(){
    const B=T.blossoms;if(!B)return;const G=like(base,lamp);
    for(const lod of [0,1]){const k=new Kit(),r=lod?[26,170]:[0,26];for(const [i,b] of B.beds.entries()){k.push({x:b.x,y:b.y,z:b.z,yaw:b.yaw});yield*A.horrorBedSteps(k,{seed:i+1,w:b.w,d:b.d,sections:HERBS.sections,lod});k.pop();yield}const g0=yield*k.buildSteps();yield;const shade=lod?null:bedShade(B);yield;add(g0,{where:B,r0:r[0],r1:r[1],cast:shade});yield;
      const g=new Kit();for(const [i,q] of B.gaton.entries()){const patch=A.gatonPatch({seed:i+3,r:q.r,lod});yield;world(g,q,patch);yield}add(yield*g.buildSteps(),{mat:G,where:B,r0:r[0],r1:r[1]});yield}
    add(A.clothPile({}).applyMatrix4(new THREE.Matrix4().makeRotationY(B.cloths.yaw).setPosition(B.cloths.x,B.cloths.y,B.cloths.z)),{where:B,r1:90,cast:true});yield;
    // the six cloths, one mesh: their points are laid again only while one moves
    const n=B.covers.length,V=A.COVER.points,g=new THREE.BufferGeometry(),pos=new Float32Array(n*V*3),col=new Float32Array(n*V*3),uv=new Float32Array(n*V*2),mt=new Float32Array(n*V*4),idx=[];
    for(let i=0;i<n;i++){const c=[[0.66,0.60,0.47],[0.60,0.53,0.40],[0.68,0.63,0.52]][i%3];for(let v=0;v<V;v++){const o=i*V+v;col.set(c,o*3);uv.set([(v%(A.COVER.M+1))/A.COVER.M*2.4,(v/(A.COVER.M+1)|0)*0.17],o*2);mt.set([MAT.CLOTH,0,(i*0.37)%1,1],o*4)}for(const q of A.coverIndex(i*V))idx.push(q)}
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*V*3),3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('mt',new THREE.BufferAttribute(mt,4));g.setAttribute('fc',new THREE.BufferAttribute(new Float32Array(n*V*4),4));g.setIndex(idx);
    cloth=add(g,{where:B,r1:170,cast:true});cloth.frustumCulled=false;for(const s of sets)if(s.m===cloth)s.s.frustumCulled=false;laid=B.covers.map(()=>-1);
  }
  const bedShade=B=>{const k=new Kit();k.mat(MAT.LEAVES);for(const b of B.beds){k.push({x:b.x,y:b.y,z:b.z,yaw:b.yaw});k.box(-b.w/2-0.1,0,-b.d/2-0.1,b.w/2+0.1,0.36,b.d/2+0.1,{faces:'nswet'});const r=mulberry32(5);for(let i=0;i<150;i++){const x=(r()-0.5)*(b.w-0.4),z=(r()-0.5)*(b.d-0.4),y=0.55+r()*0.22,s=0.11;k.quad([x-s,y,z-s],[x-s,y,z+s],[x+s,y,z+s],[x+s,y,z-s])}k.pop()}return k.build()};
  const tmp=new THREE.Vector3();
  function lay(i,v){
    const B=T.blossoms,c=B.covers[i],a=cloth.geometry.attributes,V=A.COVER.points,o=i*V,p=a.position.array,nr=a.normal.array,W=A.COVER.M+1,co=Math.cos(c.yaw),si=Math.sin(c.yaw);
    A.layCover(p,o*3,{v,w:c.w,d:c.d,flip:c.bed?-1:1,seed:i+1,end:i%HERBS.sections===0?-1:i%HERBS.sections===HERBS.sections-1?1:0});
    // normals from the grid's own neighbors, turned up and out from the bed's middle line
    const rows=p.length/3>=o+V?V/W:0,first=A.COVER.N+1;for(let r=0;r<rows;r++)for(let j=0;j<W;j++){const lo=r<first?0:first,hi=r<first?first-1:rows-1,e=(o+r*W+j)*3,u=(o+Math.max(lo,r-1)*W+j)*3,d=(o+Math.min(hi,r+1)*W+j)*3,l=(o+r*W+Math.max(0,j-1))*3,m=(o+r*W+Math.min(W-1,j+1))*3;
      const ax=p[d]-p[u],ay=p[d+1]-p[u+1],az=p[d+2]-p[u+2],bx=p[m]-p[l],by=p[m+1]-p[l+1],bz=p[m+2]-p[l+2];tmp.set(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx);if(tmp.lengthSq()<1e-12)tmp.set(0,1,0);tmp.normalize();const out=r<first?p[e]*tmp.x+(p[e+1]-0.3)*tmp.y:tmp.y;if(out<0)tmp.negate();nr[e]=tmp.x*co+tmp.z*si;nr[e+1]=tmp.y;nr[e+2]=-tmp.x*si+tmp.z*co}
    for(let q=o;q<o+V;q++){const x=p[q*3],z=p[q*3+2];p[q*3]=c.x+x*co+z*si;p[q*3+1]+=c.y;p[q*3+2]=c.z-x*si+z*co}
    a.position.needsUpdate=a.normal.needsUpdate=true;
  }

  /* ---------- faddras: every stand whole and as stubs, the one not wanted sunk out of sight ---------- */
  let stalks=null,ranges=[],gone=[];
  function*faddras(){
    if(!T.faddras.length)return;const E=like(base,ember),k=new Kit();
    for(const f of T.faddras){const a=k.count,i0=k.ni,whole=A.faddrasStand({seed:f.seed,lod:f.seed>4?1:0});yield;world(k,f,whole);const b=k.count;world(k,f,A.faddrasStand({seed:f.seed,cut:true}));ranges.push([a,b,k.count,i0,k.ni]);yield}
    yield;const g=yield*k.buildSteps();yield;stalks={g,y:g.attributes.position.array.slice()};gone=T.faddras.map(()=>null);
    const m=add(g,{mat:E});m.frustumCulled=false;stalks.m=m;
  }
  function reap(){const p=stalks.g.attributes.position;let any=false;for(const [i,f] of T.faddras.entries()){if(gone[i]===f.gathered)continue;gone[i]=f.gathered;any=true;const [a,b,c]=ranges[i];for(let v=a;v<c;v++)p.array[v*3+1]=stalks.y[v*3+1]-((v<b)===f.gathered?HIDE:0)}if(any)p.needsUpdate=true}

  /* ---------- sparks over the burning heads, ash from beds left open, and motes round the gaton flowers: one draw ---------- */
  let motes=null;const MU={uTime:{value:0},uPx:{value:700},uFire:{value:0},uAsh:{value:new Array(6).fill(0)},uGlow:{value:0},uDay:{value:1}};
  function points(){
    const pos=[],dat=[],r=mulberry32(4711),put=(x,y,z,kind,size,rate)=>{pos.push(x,y,z);dat.push(kind,size,rate,r())};
    for(const [i,f] of T.faddras.entries())for(const o of A.STAND.tops(f.seed)){const c=Math.cos(f.yaw),s=Math.sin(f.yaw),x=f.x+o.tx*c+o.tz*s,z=f.z-o.tx*s+o.tz*c;for(let j=0;j<4;j++)put(x+(r()-0.5)*0.03,f.y+o.h*(0.86+j*0.045),z+(r()-0.5)*0.03,100+i,0.19-j*0.022,1.1+r()*0.8);put(x,f.y+o.h*0.96,z,200+i,0.018,0.35+r()*0.3)}
    for(const c of T.blossoms?.covers||[]){const co=Math.cos(c.yaw),si=Math.sin(c.yaw);for(let j=0;j<70;j++){const x=(r()-0.5)*c.w*0.8,z=(r()-0.5)*c.d*0.9;put(c.x+x*co+z*si,c.y+0.66,c.z-x*si+z*co,c.i,0.022+r()*0.05,0.10+r()*0.12)}}
    for(const q of T.blossoms?.gaton||[])for(let j=0;j<16;j++){const a=r()*TAU,d=q.r*Math.sqrt(r());put(q.x+Math.cos(a)*d,q.y+0.3,q.z+Math.sin(a)*d,50,0.012+r()*0.014,0.05+r()*0.06)}
    if(!pos.length)return;const g=keep(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('dat',new THREE.Float32BufferAttribute(dat,4));
    const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:MU,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      vertexShader:`uniform float uTime,uPx,uFire,uGlow,uDay;uniform float uAsh[6];in vec4 dat;out vec4 vC;
void main(){float k=dat.x,t=fract(uTime*dat.z+dat.w),q=dat.w*40.0,s=dat.y,on=0.0;vec3 p=position,c=vec3(1.0);float solid=0.0;
  if(k>=200.0){p.y+=t*(0.8+dat.w);p.x+=sin(t*7.0+q)*0.16*t;p.z+=cos(t*6.0+q)*0.16*t;on=uFire*(1.0-t)*step(0.02,t);c=vec3(3.2,1.1,0.22);}
  else if(k>=100.0){p.y+=t*0.15;p.x+=sin(uTime*3.1+q)*0.015*t;s*=1.0-0.75*t;on=uFire*smoothstep(0.0,0.15,t)*(1.0-t)*(0.75+0.25*sin(uTime*9.0+q));c=mix(vec3(2.4,1.35,0.42),vec3(1.7,0.34,0.05),t);}
  else if(k>=50.0){p.y+=t*1.3;p.x+=sin(uTime*0.6+q)*0.25;p.z+=cos(uTime*0.5+q*1.7)*0.25;on=uGlow*sin(t*3.1416)*0.8;c=vec3(0.75,0.95,1.5);}
  else{float e=1.0-exp(-t*3.0);p.y+=e*(1.5+dat.w*1.5);p.x+=sin(q)*e*1.1+t*t*1.4;p.z+=cos(q*1.3)*e*1.1-t*t*0.8;on=uAsh[int(k+0.5)]*smoothstep(0.0,0.05,t)*(1.0-smoothstep(0.55,1.0,t))*0.75;c=vec3(0.60,0.53,0.62)*(0.55+0.45*uDay);solid=1.0;}
  vec4 v=viewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*v;float z=max(-v.z,0.3),px=projectionMatrix[1][1]*uPx*s/z;gl_PointSize=clamp(px,1.0,64.0);on*=min(1.0,px)*(1.0-smoothstep(70.0,120.0,z));
  vC=vec4(c*on,on*solid);if(on<0.004)gl_Position=vec4(2.0,2.0,2.0,1.0);}`,
      fragmentShader:`layout(location=0) out vec4 o;in vec4 vC;void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=1.0-r*r;o=vec4(vC.rgb*a*a,vC.a*a);}`});own.push(m);
    motes=still(new THREE.Points(g,m));motes.frustumCulled=false;group.add(motes)}

  /* ---------- the small farm ---------- */
  const I=T.island?.isle,farm=I?{node:still(new THREE.Group()),shade:still(new THREE.Group())}:null;let piles=null,roots=null,pods=null,young=null,bridge=null,plank=null;
  // a kind of thing in a handful of places: put(i,x,y,z,size,yaw)
  function some(geo,n,at,shade){const ig=new THREE.InstancedBufferGeometry();for(const k in geo.attributes)ig.setAttribute(k,geo.attributes[k]);ig.setIndex(geo.index);own.push(geo,ig);const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4),b=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);ig.setAttribute('iA',a);ig.setAttribute('iB',b);ig.instanceCount=n;
    const m=still(new THREE.Mesh(ig,pair.mat));m.frustumCulled=false;at.add(m);if(shade){const s=still(new THREE.Mesh(ig,pair.shadow));s.frustumCulled=false;s.layers.set(3);shade.add(s)}
    return {m,ig,put(i,x,y,z,s,yaw){a.array.set([x,y,z,s],i*4);b.array[i*4]=yaw;b.array[i*4+1]=(i*0.37)%1;a.needsUpdate=b.needsUpdate=true},show(k){ig.instanceCount=k;m.visible=k>0}}}
  function*island(){
    if(!I)return;const L=isleOf(I),D=T.island;group.add(farm.node);shadowGroup.add(farm.shade);
    piles=some(ordusBasket({seed:2}),FARM.baskets,farm.node,farm.shade);piles.at=D.baskets.map(()=>null);yield;
    const spots=[];for(let i=0;i<30;i++){const a=i/30*TAU+0.05,off=q=>Math.abs(Math.atan2(Math.sin(a-q),Math.cos(a-q)));if(off(I.farm.a)<0.2||off(D.youngAt.a)<0.16)continue;const e=L.edge(a);spots.push([Math.cos(a)*(e-1.0),0.02,Math.sin(a)*(e-1.0),0.8+hash2(i,9)*0.5,-Math.PI/2-a])}
    roots=[0,1].map(v=>{const list=spots.filter((_,i)=>i%2===v);return {list,s:some(A.newRoot({seed:v+2}),list.length,farm.node,null)}});roots.n=spots.length;yield;
    {const [x,z]=D.layout.pods,y=L.ground(x,z).h-0.03;const bed=new THREE.Mesh(keep(A.podBed({})),base);still(bed);bed.matrix.makeTranslation(x,y,z);farm.node.add(bed);pods=some(A.setPod({}),6,farm.node,null);for(const [i,[u,v]] of A.PODS.entries())pods.put(i,x+u,y+0.17,z+v,1,i*1.3);pods.show(0)}yield;
    const F=P.float.farm;const plain=A.ropeBridge({d:F.bridge.d,w:F.bridge.w,lod:1});yield;bridge=add(A.ropeBridge({d:F.bridge.d,w:F.bridge.w}),{cast:plain});bridge.shade=shadowGroup.children.at(-1);yield;
    const g=keep(yield*A.youngIslandSteps({r:FARM.young.r}));young=still(new THREE.Mesh(g,base));young.matrix.makeTranslation(0,0,0);young.visible=false;group.add(young);yield;
    {const k=new Kit(),n=F.islet.to-F.islet.from,r=mulberry32(8);for(const s of [-0.34,0,0.34]){k.mat(MAT.TIMBER,{color:[0.27*(0.8+r()*0.4),0.2,0.13],seed:r(),y:1});k.box(-n/2,-0.03,s-0.16,n/2,0.03,s+0.16,{bevel:0.01})}for(const x of [-n*0.32,n*0.3]){k.mat(MAT.TIMBER,{color:[0.12,0.08,0.05],seed:r()});k.box(x-0.06,-0.09,-0.52,x+0.06,-0.03,0.52)}plank=still(new THREE.Mesh(keep(k.build()),base));plank.visible=false;group.add(plank)}
  }
  let growing=0,rooted=-1,podded=-1;
  // a matrix that lies along a->b: x or z of the thing goes along it, and it leans instead of turning (as the islands do)
  function along(m,a,b,axis){const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1,e=m.elements,c=dx/d,s=dz/d;const X=axis==='x'?[c,s]:[s,-c],Z=axis==='x'?[-s,c]:[c,s],k=(b.y-a.y)/d;e[0]=X[0];e[2]=X[1];e[8]=Z[0];e[10]=Z[1];e[axis==='x'?1:9]=k;e[12]=(a.x+b.x)/2;e[13]=(a.y+b.y)/2;e[14]=(a.z+b.z)/2}
  function float(dt,eye,snap){
    const S=T.island.state,F=P.float,on=near(I,eye,260);farm.node.visible=farm.shade.visible=on;bridge.visible=bridge.shade.visible=near(I,eye,420);young.visible=S.young>0.01&&near(I,eye,900);plank.visible=S.young>0.5&&on;if(!near(I,eye,900))return;
    const y=F.lift(I),[sx,sz]=F.tilt(I);for(const g of [farm.node,farm.shade]){const e=g.matrix.elements;e[1]=sx;e[9]=sz;e[12]=I.x;e[13]=y;e[14]=I.z;g.matrixWorldNeedsUpdate=true}
    const Q=F.farm,L=isleOf(I),[a,b]=Q.ends.map(o=>({x:o.x,z:o.z,y:F.rides(o.I,o.x,o.z,DECK)}));for(const m of [bridge,bridge.shade]){along(m.matrix,a,b,'z');m.matrixWorldNeedsUpdate=true}
    if(young.visible){const s=smoothstep(0,1,S.young),e=young.matrix.elements,o=Q.islet;e[0]=Math.cos(-o.a)*s;e[2]=-Math.sin(-o.a)*s;e[8]=Math.sin(-o.a)*s;e[10]=Math.cos(-o.a)*s;e[5]=lerp(0.35,1,s);e[12]=o.x;e[13]=F.isletY()-0.60*e[5]-(1-s)*0.25;e[14]=o.z;young.matrixWorldNeedsUpdate=true;
      if(plank.visible){const c=Math.cos(o.a),q=Math.sin(o.a),p=[I.x+c*o.from,I.z+q*o.from];along(plank.matrix,{x:p[0],z:p[1],y:F.rides(I,p[0],p[1],L.ground(p[0]-I.x,p[1]-I.z).h+0.12)-0.03},{x:I.x+c*o.to,z:I.z+q*o.to,y:F.isletY()+0.05},'x');plank.matrixWorldNeedsUpdate=true}}
    if(!on)return;
    // a basket that has been told to go elsewhere sinks here and stands there
    let k=0;for(const [i,o] of T.island.baskets.entries()){const x=o.x-I.x,z=o.z-I.z,w=piles.at[i];if(!w){piles.at[i]={x,z,h:o.lift,t:1};k=1}else if(w.x!==x||w.z!==z){w.t-=snap?9:dt*3.2;if(w.t<=0){w.x=x;w.z=z;w.h=o.lift;w.t=0.001}k=1}else if(w.t<1){w.t=Math.min(1,snap?1:w.t+dt*3.2);k=1}}
    if(k)for(const [i,w] of piles.at.entries())piles.put(i,w.x,L.ground(w.x,w.z).h-0.02+w.h,w.z,Math.max(0.001,(0.94+hash2(i,4)*0.12)*smoothstep(0,1,w.t)),i*2.4);
    growing=snap?S.roots:growing+clamp(S.roots-growing,-dt*0.25,dt*0.25);
    if(growing!==rooted){rooted=growing;let n=0;for(const r of roots){for(const [i,p] of r.list.entries())r.s.put(i,p[0],p[1]-0.3*(1-rootGrown(growing,n,roots.n)),p[2],Math.max(0.001,p[3]*rootGrown(growing,n++,roots.n)),p[4]);r.s.m.visible=growing>0.001}}
    if(podded!==S.pods){podded=S.pods;pods.show(podded)}
  }

  let ready=false,ver=-1,fire=0,out=[];
  function*warm(){yield*windows();yield;yield*garden();yield*faddras();points();yield;yield*island();for(const q of [group,shadowGroup])q.updateMatrixWorld(true);ready=true}
  // k: 0..1 how dark the dark hour is
  function update(dt,eye,W,snap=false){
    if(!ready)return;const ecl=W.eclipse||0,dark=clamp(ecl*1.25-0.15,0,1);
    for(const s of sets){const d=Math.hypot(s.where.x-eye.x,s.where.z-eye.z),v=d>=s.r0&&d<s.r1;s.m.visible=v;if(s.s)s.s.visible=v&&d<70}
    if(ver!==T.version){ver=T.version;letter();if(stalks)reap()}
    const B=T.blossoms,here=B&&near(B,eye,170);
    lamp.uGlowK.value=Math.max(dark,(W.lampK??0)*0.5)*0.62;
    fire=snap?(T.lit??dark):fire+clamp((T.lit??dark)-fire,-dt*0.5,dt*0.5);ember.uGlowK.value=fire*2.6;
    if(cloth&&here)for(const [i,c] of B.covers.entries()){const to=c.want??(dark>0.02?1:0),was=out[i]??to,v=out[i]=snap?to:was+clamp(to-was,-dt*0.7,dt*0.7);if(v!==laid[i]){laid[i]=v;lay(i,v)}MU.uAsh.value[i]=dark*clamp(1-v*1.6,0,1)}
    if(stalks){   // from the first stand in reach to the last: those of one place follow each other
      let a=1e9,b=0;for(const [i,f] of T.faddras.entries())if(near(f,eye,130)){a=Math.min(a,ranges[i][3]);b=Math.max(b,ranges[i][4])}
      if(stalks.m.visible=b>0)stalks.g.setDrawRange(a,b-a)}
    if(motes){MU.uTime.value=W.time%1000;MU.uPx.value=(globalThis.innerHeight||720)*0.5*(W.pixel??1);MU.uFire.value=fire;MU.uGlow.value=Math.max(dark,(W.night??0)*0.35);MU.uDay.value=1-Math.max(W.night??0,ecl*0.8);
      motes.visible=(fire>0.01||dark>0.01||MU.uGlow.value>0.01)&&(here||fire>0.01&&stalks.m.visible)}
    if(farm&&piles)float(dt,eye,snap);
  }
  return {group,shadowGroup,warm,update,get canvas(){return canvas},
    addTo(W){W.scene.add(group);W.shadowScene.add(shadowGroup)},
    flush(eye,W){if(!ready)for(const q of warm())void q;update(0,eye,W,true)},
    dispose(){group.removeFromParent();shadowGroup.removeFromParent();for(const o of own)o.dispose?.()}};
}
