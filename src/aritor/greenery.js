// What grows close by in Aritor, from the island's plants: a carpet of grass that follows the player (island/plants.js's blades over a map
// of where grass may stand), and shrubs, ferns, flowers, reeds, ivy, weeds, pots and a few prized palms placed by what is there: stream
// banks, gardens, house fronts, slum walls, ruins, trees on paving. Drawn with the trees' materials; createTrees() owns and updates it.
// createGreenery({P,K,group,shadowGroup,quality}) -> {update(eye,cam),dispose,stats}
import * as THREE from 'three';
import {HEAD} from '../island/gpu.js';
import {BODY_DEFS} from '../island/light.js';
import {grassField,grassVS,grassFS} from '../island/plants.js';
import {islandPlant,reedGeometry,rootGeometry,vineGeometry,smallGeometry,setDense,shrubGeometry,SHRUBS} from '../assets/aritor-plants.js';
import {plantPot} from '../assets/aritor-gardens.js';
import {CHUNK,WORLD,PALETTE,chunkAt,chunkIJ} from './config.js';
import {LOT,FLAG,KIND_NAMES,TREE} from './plan.js';
import {hash2,valueNoise2} from '../lib/rng.js';
import {GROUND_GLSL,GLOW_OF} from './country/glsl.js';
import {CROP} from './country/plan.js';
import {TAU,clamp,smoothstep} from '../lib/math.js';

// the grass map: SIZE cells of RES meters a side round the player. r density, g length, b dryness, a 255 where nothing grows
const SIZE=256,RES=0.5,SPAN=SIZE*RES,ROWS=32;
const GLOW=`uniform sampler2D uGlow,uHeight;uniform float uGlowK;${GROUND_GLSL}${GLOW_OF}`;
const SITE=`vec2 u=(c-uWin.xy)/uWin.z;vec4 k=textureLod(uMask,u,0.0);if(any(greaterThan(abs(u-0.5),vec2(0.49))))k=vec4(0.0);
  g=groundH(c);
  float clump=in2(c*0.55),far2=smoothstep(14.0,40.0,d);
  H=mix(0.045,0.5,k.g*k.g)*mix(0.7,1.25,bl.w)*mix(0.75,1.3,clump)*step(r1,k.r*1.1-0.06)*live*(1.0-smoothstep(36.0,46.0,d));under=0.0;
  A=mix(vec3(0.070,0.130,0.020),vec3(0.135,0.200,0.034),r1);A*=mix(vec3(0.84,0.94,0.9),vec3(1.2,1.1,0.82),in2(c*0.11+3.0));
  A=mix(A,vec3(0.27,0.23,0.085),max(k.b*(0.55+0.45*r2),step(0.93,r2)*0.7*k.g));
  A=mix(A,vec3(0.46,0.40,0.17),smoothstep(0.75,0.85,k.b));
  // far off it takes the ground's own darker, evener green
  A=mix(A,mix(vec3(0.080,0.125,0.024),vec3(0.19,0.165,0.07),k.b),far2*0.75);`;

// by crop: how thick it stands, how tall, how dry
const SOWN={[CROP.wheat]:[1,1,0.98],[CROP.barley]:[1,1,0.42],[CROP.chedam]:[0.95,1,0.72],[CROP.stubble]:[0.75,0.42,0.95],[CROP.plowed]:[0.03,0.3,0.2],[CROP.vines]:[0.12,0.3,0.45]};
export function createGreenery({P,K,group,shadowGroup,quality='medium'}){
  const Q={low:{blades:0.55,reach:30},medium:{blades:1,reach:46},high:{blades:1.6,reach:60}}[quality]||{blades:1,reach:46};
  const {U,mat,depth,geos,batch}=K,mats=[];
  const root=new THREE.Group();root.name='greenery';root.matrixAutoUpdate=false;group.add(root);

  /* ---------- where things are ---------- */
  const pal=P.places?.find(p=>p.id==='palace'),pc=Math.cos(pal?.yaw||0),ps=Math.sin(pal?.yaw||0);
  const inGardens=(x,z)=>{if(!pal)return false;const dx=x-pal.x,dz=z-pal.z,lx=dx*pc-dz*ps,lz=dx*ps+dz*pc;return Math.abs(lx)<430&&lz>-150&&lz<330};
  const S=P.stream||[],nS=S.length/4;
  const half=i=>S[i*4+3]*0.5+2.6;   // as wide as places.js draws the water
  // meters beyond the stream's edge (99: none near)
  const bank=(x,z)=>{let best=99;for(let i=1;i<nS;i++){const ax=S[i*4-4],az=S[i*4-2],dx=S[i*4]-ax,dz=S[i*4+2]-az;if(Math.abs(x-ax)>60||Math.abs(z-az)>60)continue;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t)-half(i))}return best};
  const path=P.path||[],onPath=(x,z)=>{for(let i=2;i<path.length;i+=2){const ax=path[i-2],az=path[i-1];if(Math.abs(x-ax)>40||Math.abs(z-az)>40)continue;const dx=path[i]-ax,dz=path[i+1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);if(Math.hypot(x-ax-dx*t,z-az-dz*t)<1.6)return true}return false};
  const road=(x,z)=>P.roadAt(x,z);

  /* ---------- the grass map ---------- */
  const front=new Uint8Array(SIZE*SIZE*4),back=new Uint8Array(SIZE*SIZE*4),tex=new THREE.DataTexture(front,SIZE,SIZE);tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const win={value:new THREE.Vector4(1e9,1e9,SPAN,0)},cv=[0,0,0,0];
  // one sample of the land: [density, length 0..1, dryness]
  const land=(x,z,out)=>{
    out[0]=out[1]=out[2]=0;const y=P.heightAt(x,z),shore=P.shoreAt(x,z);if(y<0.75||shore<3)return out;
    const c=P.coverAt(x,z,cv),slope=Math.hypot(P.heightAt(x+2,z)-P.heightAt(x-2,z),P.heightAt(x,z+2)-P.heightAt(x,z-2))/4;
    const open=smoothstep(0.16,0.02,c[0])*smoothstep(0.55,0.2,c[3])*smoothstep(1.0,0.6,slope);if(open<=0||road(x,z)>90||onPath(x,z))return out;
    // a field of grain is a field of tall grass; a plowed one, or one of vines, has next to none (country/plan.js)
    const sown=P.sownAt?.(x,z);if(sown){const [d,l,b]=SOWN[sown]||[0,0,0];out[0]=open*d;out[1]=l;out[2]=b;return out}
    const patch=valueNoise2(x/9,z/9,77),wood=smoothstep(0.35,0.75,c[2]),mown=inGardens(x,z)&&c[1]>0.5&&wood<0.5;
    // white sand by the water carries only tufts along its back edge
    const sand=c[1]<0.25&&c[2]<0.45&&shore<42&&y<4.5;
    if(sand){const edge=smoothstep(20,32,shore);out[0]=open*edge*smoothstep(0.42,0.68,valueNoise2(x/3.2,z/3.2,5))*0.85;out[1]=0.7+patch*0.3;out[2]=0.85;return out}
    if(mown){out[0]=open;out[1]=0.24+patch*0.12;return out}
    const rough=Math.max(wood*0.6,smoothstep(50,18,shore),smoothstep(0.25,0.6,slope));
    out[0]=open*clamp(0.3+c[1]*0.8,0,1)*(1-wood*0.55);out[1]=0.2+patch*patch*0.35+rough*(0.15+patch*0.5);out[2]=clamp((1-c[1])*0.5-wood+smoothstep(50,20,shore)*(y>6?0.3:0),0,0.7);return out;
  };
  // zero the map (and mark it blocked) under a turned box or a disc
  const stamp=(x0,z0,x,z,yaw,hw,hd,round)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw),r=round?hw:Math.hypot(hw,hd);
    const i0=Math.max(0,Math.floor((x-r-x0)/RES)),i1=Math.min(SIZE-1,Math.floor((x+r-x0)/RES)),j0=Math.max(0,Math.floor((z-r-z0)/RES)),j1=Math.min(SIZE-1,Math.floor((z+r-z0)/RES));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=x0+(i+0.5)*RES-x,dz=z0+(j+0.5)*RES-z;
      if(round?dx*dx+dz*dz>r*r:Math.abs(dx*c-dz*s)>hw||Math.abs(dx*s+dz*c)>hd)continue;const k=(j*SIZE+i)*4;back[k]=0;back[k+3]=255}
  };
  const chunksIn=(x0,z0,x1,z1,fn)=>{for(let j=Math.floor((z0-WORLD.z0)/CHUNK);j<=Math.floor((z1-WORLD.z0)/CHUNK);j++)for(let i=Math.floor((x0-WORLD.x0)/CHUNK);i<=Math.floor((x1-WORLD.x0)/CHUNK);i++){const c=chunkIJ(i,j);if(c>=0)fn(c)}};
  function*paint(cx,cz){
    const x0=Math.round((cx-SPAN/2)/4)*4,z0=Math.round((cz-SPAN/2)/4)*4,STEP=4,N=SIZE/STEP+1,G=new Float32Array(N*N*3),t=[0,0,0];
    for(let j=0;j<N;j++){for(let i=0;i<N;i++)G.set(land(x0+i*STEP*RES,z0+j*STEP*RES,t),(j*N+i)*3);if(j%8===7)yield}
    for(let j=0;j<SIZE;j++){const v=(j+0.5)/STEP,b=v|0,fv=v-b;for(let i=0;i<SIZE;i++){const u=(i+0.5)/STEP,a=u|0,fu=u-a,q=(b*N+a)*3,k=(j*SIZE+i)*4;
      for(let m=0;m<3;m++)back[k+m]=((G[q+m]*(1-fu)+G[q+3+m]*fu)*(1-fv)+(G[q+N*3+m]*(1-fu)+G[q+N*3+3+m]*fu)*fv)*255;back[k+3]=0}
      if(j%ROWS===ROWS-1)yield}
    const x1=x0+SPAN,z1=z0+SPAN,done=new Set(),about=[];chunksIn(x0,z0,x1,z1,c=>about.push(c));
    for(const c of about){
      for(const o of P.solidsOf(c)){if(done.has(o))continue;done.add(o);if(o.r!==undefined)stamp(x0,z0,o.x,o.z,0,o.r+0.1,0,true);else stamp(x0,z0,o.x,o.z,o.yaw,o.w/2+0.2,o.d/2+0.2)}
      const L=P.lotsIn(c);for(let i=0;i<L.length;i+=LOT)stamp(x0,z0,L[i],L[i+1],L[i+5],L[i+3]/2+0.25,L[i+4]/2+0.25);
      for(const p of P.props[c]||[])if(p.kind!=='spot'&&p.kind!=='flock'&&p.kind!=='laundry')stamp(x0,z0,p.x,p.z,0,p.kind==='stall'?1.8:0.7,0,true);yield}
    for(const d of P.decks)if(Math.abs(d.x-cx)<SPAN&&Math.abs(d.z-cz)<SPAN)stamp(x0,z0,d.x,d.z,d.yaw,d.w/2+0.2,d.d/2+0.2);
    for(const b of P.civic||[])if(b.def.yard&&Math.abs(b.x-cx)<SPAN&&Math.abs(b.z-cz)<SPAN)for(const q of b.def.items)if(q.k==='dirt'){const [x,z]=b.world(q.x,q.z);stamp(x0,z0,x,z,b.yaw,q.w/2,q.d/2)}   // (trodden bare)
    for(const g of P.garden||[])if((g.kind==='flowerbed'||g.kind==='pool'||g.kind==='pavilion'||g.kind==='hedge')&&Math.abs(g.x-cx)<SPAN&&Math.abs(g.z-cz)<SPAN){const r=g.kind==='pavilion';stamp(x0,z0,g.x,g.z,g.yaw,r?(g.r||4.4)+0.5:g.w/2+0.15,g.d/2+0.15,r)}
    for(let i=0;i<nS;i++)if(Math.abs(S[i*4]-cx)<SPAN&&Math.abs(S[i*4+2]-cz)<SPAN)stamp(x0,z0,S[i*4],S[i*4+2],0,half(i),0,true);
    yield;
    // which 4 m tiles have any grass at all
    const tiles=new Set();for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++)if(back[(j*SIZE+i)*4]>20)tiles.add((Math.floor((z0+j*RES)/4)+4096)*8192+Math.floor((x0+i*RES)/4)+4096);
    front.set(back);tex.needsUpdate=true;win.value.set(x0,z0,SPAN,0);has=tiles;center.set(cx,cz);yield;
    place(cx,cz);
  }
  let has=new Set(),job=null;const center=new THREE.Vector2(1e9,1e9),was=new THREE.Vector2(1e9,1e9);

  /* ---------- the grass ---------- */
  const mk=(vs,fs,u,D)=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+vs,fragmentShader:HEAD+'layout(location=0) out vec4 o;\n'+fs,uniforms:u,defines:D,side:THREE.DoubleSide});mats.push(m);return m};
  const B=Q.blades,grass=grassField({base:{...U,uMask:{value:tex},uWin:win},mk,scene:root,quality:1,geos,defines:{...BODY_DEFS,SHTAPS:5},cap:700,
    vs:grassVS('uniform sampler2D uHeight,uMask;uniform vec4 uWin;'+GROUND_GLSL,SITE),
    fs:grassFS(GLOW,`c+=vC*vec3(${PALETTE.faddras.map(v=>v.toFixed(3))})*glowOf(uGlow,vP.xz)*uGlowK*0.9;`),
    has:(i,j)=>has.has((j+4096)*8192+i+4096),
    rings:[{n:Math.round(1700*B),seg:2,w:0.0095,r:10,f:[-1,0.01,11,3]},{n:Math.round(650*B),seg:1,w:0.02,r:23,f:[8,3,24,6]},{n:Math.round(230*B),seg:1,w:0.05,r:Q.reach,f:[19,6,Q.reach,12]}]});

  /* ---------- the plants ---------- */
  // reach: how far one is drawn; cast: throws a shadow
  const KIND={fern:{g:()=>islandPlant('fern',{lod:1}),reach:34,cap:300},shrub:{g:()=>islandPlant('shrub',{seed:2,lod:1}),reach:55,cap:220,cast:1},
    hibiscus:{g:()=>islandPlant('hibiscus',{lod:1}),reach:55,cap:140,cast:1},bougain:{g:()=>islandPlant('bougain',{seed:3,lod:1}),reach:55,cap:90,cast:1},
    taro:{g:()=>islandPlant('taro',{lod:1}),reach:40,cap:90},heliconia:{g:()=>islandPlant('heliconia',{lod:1}),reach:40,cap:60},wild:{g:()=>islandPlant('wild',{seed:1}),reach:18,cap:50},
    reed:{g:reedGeometry,reach:50,cap:300},rock:{g:()=>islandPlant('rock',{seed:2,lod:2,moss:true}),reach:55,cap:90,cast:1},
    palm:{g:()=>islandPlant('palm',{seed:3,lod:1}),reach:220,cap:24,cast:1},ivy:{g:()=>vineGeometry(0,0),reach:46,cap:130},ivy2:{g:()=>vineGeometry(1,0),reach:46,cap:130},
    ...Object.fromEntries(SHRUBS.map(k=>[k,{g:()=>shrubGeometry(k),reach:52,cap:k==='box'||k==='hedge'?220:150,cast:k==='oleander'||k==='lilac'||k==='laurel'}])),
    weed:{g:()=>smallGeometry(2),reach:30,cap:500},pot:{g:plantPot,reach:45,cap:200,cast:1},roots:{g:rootGeometry,reach:40,cap:80}};
  const names=Object.keys(KIND);
  for(const k of names){const d=KIND[k];setDense(1);const g=d.g();geos.push(g);d.b=batch(g,mat,d.cap,root);d.sh=d.cast?batch(g,depth,d.cap,shadowGroup):null;if(d.sh&&k!=='palm')d.sh.m.layers.set(2);d.list=[]}   // a low plant's shadow: the nearest map only
  const rec=(kind,x,y,z,s,yaw,tint,stretch=1)=>{const d=KIND[kind],q=Math.hypot(x-center.x,z-center.y);if(q<d.reach)d.list.push([x,y,z,s,yaw,tint,stretch,d.reach>100?0:d.reach])};
  const blocked=(x,z)=>{const i=Math.floor((x-win.value.x)/RES),j=Math.floor((z-win.value.y)/RES);return i<0||j<0||i>=SIZE||j>=SIZE||front[(j*SIZE+i)*4+3]>0};
  // in a walled yard (the cemetery's) bushes keep off the paths and the graves, and off whoever comes to them
  const BUSH=new Set([...SHRUBS,'shrub','hibiscus','bougain']),yards=(P.civic||[]).filter(b=>b.def.yard).map(b=>({b,r:Math.hypot(b.w,b.d)/2,
    list:[...b.def.items.filter(i=>i.out).map(i=>{const z=b.def.furniture[i.k]?.size||[1,1];return {x:i.x,z:i.z,w:(i.w||z[0])/2+1,d:(i.d||z[1])/2+(i.k==='headstone'||i.k==='marker'?1.9:1)}}),...(b.def.spots||[]).filter(q=>q.out).map(q=>({x:q.x,z:q.z,w:1.4,d:1.4}))]}));
  const tended=(x,z)=>yards.some(({b,r,list})=>{if(Math.abs(x-b.x)>r||Math.abs(z-b.z)>r)return false;const [u,v]=b.local(x,z);return list.some(q=>Math.abs(u-q.x)<q.w&&Math.abs(v-q.z)<q.d)});
  // set a thing down where the ground is free
  const grow=(kind,x,z,s,h,sink=0.04,stretch=1)=>{if(blocked(x,z)||BUSH.has(kind)&&tended(x,z)||P.sownAt?.(x,z))return;const y=P.heightAt(x,z);if(y<0.35||road(x,z)>190)return;rec(kind,x,y-sink,z,s,h*40,(h*7.3)%1,stretch)};

  // the prized palms of the palace gardens, in the palace's own frame
  const PALMS=[[-318,36],[-258,36],[-318,-24],[-258,-24],[258,36],[318,36],[-24,150],[24,150],[-96,204],[96,204]];
  const free=(x,z,c)=>{const L=P.lotsIn(c);for(let i=0;i<L.length;i+=LOT)if(Math.hypot(L[i]-x,L[i+1]-z)<Math.min(L[i+3],L[i+4])/2)return false;return true};

  function place(cx,cz){
    for(const k of names)KIND[k].list.length=0;
    const R=48;
    // wild ground, gardens and water's edges, a cell at a time
    const size=2.4;
    for(let i=Math.floor((cx-R)/size);i<=(cx+R)/size;i++)for(let j=Math.floor((cz-R)/size);j<=(cz+R)/size;j++){
      const h=hash2(i*3+1,j*5+2),a=hash2(i,j+19),x=(i+hash2(i,j+7))*size,z=(j+hash2(i+13,j))*size;if(Math.hypot(x-cx,z-cz)>R||blocked(x,z))continue;
      const y=P.heightAt(x,z),shore=P.shoreAt(x,z),c=P.coverAt(x,z,cv);if(y<0.35||c[3]>0.4)continue;
      const d=nS?bank(x,z):99,patch=valueNoise2(x/11,z/11,31);
      if(d<4.5&&c[0]<0.35){
        if(d<1.2&&patch>0.35&&h<0.5){const x2=x,z2=z;rec('reed',x2,P.heightAt(x2,z2)-0.15,z2,0.55+a*0.5,h*40,a);continue}if(h<0.3)grow('fern',x,z,0.6+a*0.6,h);else if(h<0.38)grow('taro',x,z,0.55+a*0.4,h);else if(h<0.45)grow('rock',x,z,0.2+a*a*0.5,h,0.12);else if(h<0.5)grow('wild',x,z,0.8+a*0.4,h,0.02);continue}
      if(c[0]>0.12||road(x,z)>90||onPath(x,z))continue;
      if(shore<8&&y<2.2&&(c[1]>0.3||c[2]>0.3)){if(patch>0.55&&h<0.5)grow('reed',x,z,0.6+a*0.6,h,0.1);continue}
      if(inGardens(x,z)){
        // flowering shrubs in clumps, away from the walks
        if(patch>0.68&&h<0.4&&c[1]>0.5&&[[3,0],[-3,0],[0,3],[0,-3]].every(o=>P.coverAt(x+o[0],z+o[1],cv)[0]<0.2))grow(patch>0.78?'bougain':h<0.2?'hibiscus':'shrub',x,z,0.6+a*0.5,h);
        else if(h>0.985&&c[1]>0.5)grow('wild',x,z,0.9,h,0.02);continue}
      if(c[2]>0.55){if(h<0.05+patch*0.1)grow('fern',x,z,0.5+a*0.6,h);else if(h>0.965)grow('shrub',x,z,0.5+a*0.6,h);continue}
      if(c[1]>0.3){if(patch>0.7&&h<0.12)grow('shrub',x,z,0.45+a*0.6,h);else if(patch<0.28&&h<0.08)grow('wild',x,z,0.8+a*0.5,h,0.02);else if(shore<40&&y>6&&h<0.06)grow('shrub',x,z,0.4+a*0.4,h)}
    }
    shrubs(cx,cz);
    // the palms
    if(pal)for(const [i,[lx,lz]] of PALMS.entries()){const x=pal.x+lx*pc+lz*ps,z=pal.z-lx*ps+lz*pc,q=Math.hypot(x-cx,z-cz);if(q<KIND.palm.reach&&P.heightAt(x,z)>1&&free(x,z,chunkAt(x,z))&&road(x,z)<190)rec('palm',x,P.heightAt(x,z)-0.1,z,0.62+0.16*hash2(i,3),i*2.4,hash2(i,8))}
    // house fronts and walls
    const seenLots=new Set();
    chunksIn(cx-R-20,cz-R-20,cx+R+20,cz+R+20,c=>{
      const L=P.lotsIn(c);
      for(let i=0;i<L.length;i+=LOT){
        const X=L[i],Z=L[i+1];if(Math.abs(X-cx)>R+8||Math.abs(Z-cz)>R+8||seenLots.has(X*7919+Z))continue;seenLots.add(X*7919+Z);
        if(L[i+11]&FLAG.store)continue;
        const w=L[i+3],d=L[i+4],yaw=L[i+5],seed=L[i+8],dk=KIND_NAMES[L[i+9]],co=Math.cos(yaw),si=Math.sin(yaw),at=(x,z)=>[X+x*co+z*si,Z-x*si+z*co],r=k=>(seed*k)%1;
        const put=(kind,x,z,s,ry,h,dy=0,stretch=1)=>{const [a,b]=at(x,z),y=P.heightAt(a,b);if(y>0.5&&road(a,b)<235)rec(kind,a,y+dy,b,s,ry,h,stretch)};
        // ivy on some old houses: up a front corner and along that side
        const ivied={old:0.22,villa:0.2,noble:0.1,college:0.18,common:0.1,south:0.14,slum:0.08}[dk]||0;
        if(r(131.7)<ivied){const s=r(17.3)<0.5?-1:1,tall=1+r(53.9)*0.9,ivy=r(9.1)<0.5?'ivy':'ivy2';
          put(ivy,s*(w/2-0.65),-d/2-0.07,0.75,yaw,r(3.3),-0.1,tall);put(ivy==='ivy'?'ivy2':'ivy',s*(w/2-1.3),-d/2-0.09,0.55,yaw,r(5.7),-0.1,tall*0.7);
          for(let k=0;k<Math.min(4,d/2.6|0);k++)put(k%2?'ivy':'ivy2',s*(w/2+0.07),-d/2+1+k*1.9,0.85+0.2*r(7+k),yaw-s*Math.PI/2,r(11+k),-0.1,tall*(1-k*0.14))}
        // pots by the door wall
        const potted={villa:0.5,noble:0.3,old:0.3,south:0.45,common:0.18,market:0.25,college:0.2,harbor:0.15,gate:0.15}[dk]||0;
        if(r(77.7)<potted)for(const s of [-1,1])if(r(s*13.1+29)<0.7){const x=s*(w/2-0.45-r(19)*0.3),z=-d/2-0.34,sz=1.05+r(23+s)*0.5;put('pot',x,z,sz,yaw,r(31));
          const [a,b]=at(x,z),kind=r(41+s)<0.4?'hibiscus':r(41+s)<0.55?'bougain':'fern';rec(kind,a,P.heightAt(a,b)+0.42*sz,b,(kind==='fern'?0.55:0.42)*sz,r(43)*6,r(47))}
        // a flowering bush against a villa's or a noble house's corner
        if((dk==='villa'||dk==='noble'||dk==='south')&&r(61.3)<0.14){const s=r(67)<0.5?-1:1;put('bougain',s*(w/2+0.15),-d/2+0.3,0.85,r(71)*6,r(73),-0.1,1.5)}
        // a rare palm before a great house
        if(dk==='noble'&&r(89.3)<0.03){const [a,b]=at(w/2+0.9,-d/2-0.8);if(!blocked(a,b)&&road(a,b)<120)rec('palm',a,P.heightAt(a,b)-0.1,b,0.5,r(91)*6,r(93))}
        // weeds where paving meets the foot of a poor wall
        const weedy={slum:0.9,south:0.3,smith:0.35,shipyard:0.45,harbor:0.2,common:0.2,old:0.15}[dk]||0;
        if(weedy)for(let k=0;k<14;k++){const q=hash2(seed*9999|0,k);if(q>weedy*0.6)continue;const side=k%3,t=hash2(k,seed*777|0)-0.5,x=side===0?t*w:(side===1?-1:1)*(w/2+0.14),z=side===0?-d/2-0.14:t*d;put('weed',x,z,1.2+q*1.8,q*40,q,-0.03)}
      }
      for(const p of P.props[c]||[])if(p.mark==='ruin'&&Math.hypot(p.x-cx,p.z-cz)<R)for(let k=0;k<22;k++){const a=hash2(k,p.seed*999|0)*TAU,q=0.6+hash2(k+31,p.seed*999|0)*2.6,x=p.x+Math.cos(a)*q,z=p.z+Math.sin(a)*q,h=hash2(k,57);if(P.heightAt(x,z)>0.5&&road(x,z)<190)rec(k<3?'shrub':k<9?'fern':'weed',x,P.heightAt(x,z)-0.03,z,k<3?0.55:k<9?0.55+h*0.3:0.8,h*40,h)}
    });
    // roots breaking the paving round street trees
    const T=P.trees;for(let i=0;i<T.length;i+=TREE){const x=T[i],z=T[i+2];if(Math.abs(x-cx)>40||Math.abs(z-cz)>40||T[i+4]===4||T[i+3]<0.55)continue;if(P.coverAt(x,z,cv)[0]>0.3&&road(x,z)<190)rec('roots',x,T[i+1],z,T[i+3],hash2(i,3)*6,0.3)}
  }

  // shrubs and bushes in natural clumps: under the tall trees, on banks and slopes, in yards, at the foot of walls, along house sides
  const OPEN=['laurel','broom','berry','juniper','rose','lilac','oleander','pampas'],FINE=['rose','lavender','lilac','oleander','box','juniper'];
  const clump=(x,z,list,n,spread,seed)=>{const main=list[hash2(seed,3)*list.length|0];for(let k=0;k<n;k++){const a=hash2(seed,k*7+1)*TAU,q=k?0.5+hash2(seed,k*11+2)*spread:0,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q,h=hash2(seed,k*13+5),kind=h<0.72?main:list[h*97%list.length|0];
      if(!blocked(px,pz)&&P.coverAt(px,pz,cv)[0]<0.4&&!onPath(px,pz))grow(kind,px,pz,(k?0.6:0.95)+hash2(seed,k*17)*0.4,h,0.06)}};
  function shrubs(cx,cz){
    const R=54,size=7;
    for(let i=Math.floor((cx-R)/size);i<=(cx+R)/size;i++)for(let j=Math.floor((cz-R)/size);j<=(cz+R)/size;j++){
      const h=hash2(i*7+3,j*11+1),x=(i+hash2(i,j+41))*size,z=(j+hash2(i+43,j))*size;if(Math.hypot(x-cx,z-cz)>R||blocked(x,z))continue;
      const c=P.coverAt(x,z,cv);if(c[0]>0.15||c[3]>0.4||road(x,z)>90||inGardens(x,z)||P.shoreAt(x,z)<8)continue;
      const slope=Math.hypot(P.heightAt(x+4,z)-P.heightAt(x-4,z),P.heightAt(x,z+4)-P.heightAt(x,z-4))/8,patch=valueNoise2(x/21,z/21,53),d=nS?bank(x,z):99;
      const chance=(d<12?0.5:0)+(slope>0.1?0.35:0)+(c[1]>0.5?0.14:0)+(c[2]>0.5?0.16:0)+(patch>0.62?0.25:patch<0.35?-0.12:0);
      if(h<chance)clump(x,z,c[1]>0.5&&patch>0.5&&slope<0.1?FINE:OPEN,2+(hash2(i,j+53)*5|0),2.6,i*8191+j);
    }
    const T=P.trees;for(let i=0;i<T.length;i+=TREE){const x=T[i],z=T[i+2];if(Math.abs(x-cx)>R||Math.abs(z-cz)>R||T[i+4]<5||hash2(i,61)>0.65)continue;
      clump(x+(hash2(i,62)-0.5)*5,z+(hash2(i,63)-0.5)*5,['laurel','berry','box','juniper','lavender','broom'],3,2,i)}
    for(const w of P.places||[])if(w.id==='wall'&&Math.abs(w.x-cx)<R&&Math.abs(w.z-cz)<R){const c=Math.cos(w.yaw),s=Math.sin(w.yaw);
      for(let k=0;k<6;k++){const u=(hash2(k,w.x|0)-0.5)*w.len,v=(k&1?1:-1)*(3.2+hash2(k,w.z|0)*2);clump(w.x+u*c+v*s,w.z-u*s+v*c,OPEN,3,1.6,(w.x*13+k)|0)}}
    const seen=new Set();chunksIn(cx-R,cz-R,cx+R,cz+R,c=>{const L=P.lotsIn(c);for(let i=0;i<L.length;i+=LOT){const X=L[i],Z=L[i+1],sd=L[i+8];if(Math.hypot(X-cx,Z-cz)>R||seen.has(X*7919+Z)||L[i+11]&FLAG.store)continue;seen.add(X*7919+Z);
      const w=L[i+3],d=L[i+4],co=Math.cos(L[i+5]),si=Math.sin(L[i+5]),at=(x,z)=>[X+x*co+z*si,Z-x*si+z*co],dk=KIND_NAMES[L[i+9]],fine=dk==='villa'||dk==='noble'||dk==='south'||dk==='college';
      // one side or the back of the house
      const side=(sd*29.3)%1;if((sd*83.7)%1>(fine?0.6:0.28))continue;
      const list=fine?FINE:OPEN,n=fine?4:3,hedge=fine&&(sd*47.1)%1<0.4;
      for(let k=0;k<n;k++){const t=(k+0.5)/n-0.5,[x,z]=side<0.36?at(-w/2-0.65,t*d*0.8):side<0.72?at(w/2+0.65,t*d*0.8):at(t*w*0.85,d/2+0.7);
        if(!blocked(x,z)&&P.coverAt(x,z,cv)[0]<0.35&&road(x,z)<120)grow(hedge?'hedge':list[(sd*1013+k*(hash2(k,sd*999|0)>0.6?1:0))%list.length|0],x,z,0.6+hash2(k,sd*777|0)*0.45,(sd*7+k*0.3)%1,0.05)}}});
  }

  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere(),data=new Float32Array(8),stats={plants:0,tris:0};
  const update=(eye,cam)=>{
    const far=Math.hypot(eye.x-center.x,eye.z-center.y),jump=Math.hypot(eye.x-was.x,eye.z-was.y)>24;was.set(eye.x,eye.z);
    // a jump builds the map at once; walking builds it a few rows a frame, and flying a few more, never all of it. Up high and far out over the
    // water there is no grass to see, so nothing is built until the ground is near again
    const bare=eye.y-Math.max(0,P.heightAt(eye.x,eye.z))>70||P.shoreAt(eye.x,eye.z)<-SPAN*0.75;
    if(jump&&far>24&&!bare){job=null;for(const _ of paint(eye.x,eye.z));}else if(far>6&&!job&&!bare)job=paint(eye.x,eye.z);
    for(let n=far>16?3:1;job&&n>0;n--)if(job.next().done)job=null;
    if(cam){pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm);grass.view(cam,eye,fr.planes)}
    stats.plants=stats.tris=0;
    for(const k of names){const d=KIND[k],b=d.b;b.n=0;if(d.sh)d.sh.n=0;
      for(const r of d.list){data.set(r);const s=r[3],near=Math.abs(r[0]-eye.x)+Math.abs(r[2]-eye.z);
        if(d.sh&&near<d.reach*0.8)d.sh.push(data,0);
        if(cam){sp.center.set(r[0],r[1]+(k==='palm'?5:1.2)*s,r[2]);sp.radius=(k==='palm'?8:2.8)*Math.max(s,0.6)*Math.max(1,r[6]);if(!fr.intersectsSphere(sp))continue}
        b.push(data,0)}
      b.end();d.sh?.end();stats.plants+=b.n;stats.tris+=b.n*b.tris}
  };
  return {update,stats,placed:kind=>KIND[kind]?.list,dispose(){for(const m of mats)m.dispose();tex.dispose();root.removeFromParent()}};
}
