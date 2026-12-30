// Where the animals of Setil and Aritor live: a haunt is a herd's field, a farmyard, an estate's paddock, a stretch of beach, a corner of the
// city or one tree, with who is there. Worked out as the player comes near and always the same (a haunt's seed is its place), so nothing of it
// is in the plan. Pure. minds.js moves them, index.js draws them. No birds: on Setil nothing flies but the dragons and the vine bugs (docs/aritor.md).
//   createHaunts({P,free,kindAt}) -> {around(x,z,out) -> [haunt], ok(x,z,r), pens}
//   haunt: {id,kind,seed,x,z,r | w,d,yaw,reach,beasts:[{kind,scale,tint,variant,young}],tree?,hive?,path?}
// Which animal belongs where, and what of it is in the books: docs/aritor.md "The animals".
import {hash2} from '../../lib/rng.js';
import {TAU,clamp} from '../../lib/math.js';
import {TREE,TREE_KINDS} from '../plan.js';
import {WORLD,CHUNK,inCity,chunkIJ} from '../config.js';
import {COAST} from '../country/map.js';
import {FIELD,CROP,fieldAt,fieldSpot,fieldKey,toWorld} from '../country/plan.js';
import {CELL} from '../country/growth.js';
import {TRUNK} from '../padayipm.js';
import {PELT,peltTint} from '../../assets/aritor-beasts.js';

// how far off each sort of haunt wakes (m)
export const WAKE={field:250,paddock:210,beach:270,pen:190,yard:120,village:120,street:95,wood:230,warren:75,roost:380,tree:75,stall:75};
const STALLS=[[25.3,-6.3],[25.3,-9.6],[25.3,-3.1]];
const BROAD=0,OAK=7,FARM_OF_SKOTTERS=0.075;
const h1=(x,z,s)=>hash2(Math.round(x*4),Math.round(z*4),s);

export function createHaunts({P,free,kindAt=()=>'common'}){
  const K=P.country,G=P.growth,cv=[0,0,0,0],f=[0,0],q=[0,0];
  // a beast of these: how big, what color, and which make of it
  const beast=(kind,x,z,i,o={})=>({kind,scale:(o.young?0.60:1)*(0.93+0.13*h1(x+i,z,11)),tint:PELT[kind]?peltTint(kind,h1(x,z+i*3,13)):h1(x,z+i*3,13)*0.999,variant:0,young:false,...o});
  const herd=(kind,n,x,z,young=0)=>Array.from({length:n},(_,i)=>beast(kind,x,z,i,{young:i>=n-young}));

  /* ---------- ground an animal may stand on ---------- */
  const inYard=(x,z,m=3)=>{for(const L of [K.farms,K.estates])for(const s of L){const dx=x-s.x,dz=z-s.z;if(Math.abs(dx)>s.r+20||Math.abs(dz)>s.r+20)continue;const c=Math.cos(s.yaw),n=Math.sin(s.yaw);if(Math.abs(dx*c-dz*n)<s.w/2+m&&Math.abs(dx*n+dz*c)<s.d/2+m)return true}return false};
  const ok=(x,z,r=0.4)=>{
    if(P.shoreAt(x,z)<1&&P.deckAt(x,z)===null||!free(x,z,r))return false;let hit=false;   // (the lake is open to swimmers: not to these)
    G?.near(x,z,s=>{if(hit)return;const dx=x-s.x,dz=z-s.z;if(s.r!==undefined){hit=dx*dx+dz*dz<(s.r+r)**2;return}const c=Math.cos(s.yaw),n=Math.sin(s.yaw);hit=Math.abs(dx*c-dz*n)<s.w/2+r&&Math.abs(dx*n+dz*c)<s.d/2+r});return !hit};

  /* ---------- herds in the fields: horses thickest under the West Wall, bruskav and goats all over ---------- */
  const fields=new Map();
  function field(i,j){
    const k=fieldKey(i,j);if(fields.has(k))return fields.get(k);let H=null;fields.set(k,null);
    const kind=K.parcel[k*4];if(!K.parcel[k*4+3]||kind!==CROP.pasture&&kind!==CROP.park)return null;
    fieldSpot(i+.5,j+.5,q);const [x,z]=q;if(inCity(x,z)||inYard(x,z,26)||P.coverAt(x,z,cv)[2]>.3||P.shoreAt(x,z)<40)return null;
    const u=h1(x,z,3),v=h1(x,z,5),east=clamp((x+7600)/2200,0,1);if(u>(kind===CROP.park?.34:.74))return null;
    const horses=.24+.40*east,n=h1(x,z,7),r=Math.min(FIELD.w,FIELD.d)/2-7;
    const beasts=v<horses?herd('horse',4+n*4|0,x,z,n>.35?1:0):v<horses+(1-horses)*.46?herd('bruskav',4+n*4|0,x,z,n>.6?2:n>.25?1:0):v<horses+(1-horses)*.86?herd('goat',6+n*6|0,x,z,1+(n*3|0)):herd('donkey',2+n*3|0,x,z,n>.4?1:0);
    H={id:'field'+k,kind:'field',seed:u,x,z,r,reach:WAKE.field,beasts};fields.set(k,H);return H;
  }

  /* ---------- farms, estates and the village ---------- */
  const steads=[];
  for(const [i,o] of (K?.farms||[]).entries()){
    const f=o.f||1,n=h1(o.x,o.z,21),skotters=h1(o.x,o.z,23)<FARM_OF_SKOTTERS,at=(x,z)=>{const [u,v]=toWorld(o,x,z);return {x:u,z:v}},pen={...at(-f*16,17),yaw:o.yaw,w:16.5,d:11.5};
    steads.push({id:'pen'+i,kind:'pen',seed:n,...pen,reach:skotters?WAKE.field:WAKE.pen,skotters,
      beasts:skotters?herd('skotter',n<.5?2:3,pen.x,pen.z,1):n<.28?herd('goat',4+n*7|0,pen.x,pen.z,1):n<.60?herd('pig',4+n*7|0,pen.x,pen.z,3):n<.74?herd('bruskav',2,pen.x,pen.z,n<.67?1:0):n<.86?herd('donkey',2,pen.x,pen.z,0):herd('horse',2,pen.x,pen.z,0)});
    const yard={...at(f*2,-7),r:12},m=h1(o.x,o.z,25),B=m<.40?herd('pig',2+m*6|0,yard.x,yard.z,m>.2?1:0):m<.75?[beast('donkey',yard.x,yard.z,30)]:[];
    if(m<.72)B.push(beast('dog',yard.x,yard.z,40));if(h1(o.x,o.z,29)<.6)B.push(beast('cat',yard.x,yard.z,50));
    steads.push({id:'yard'+i,kind:'yard',seed:m,...yard,reach:WAKE.yard,beasts:B});
  }
  for(const [i,o] of (K?.estates||[]).entries()){const f=o.flip||1,[x,z]=toWorld(o,f*47,48),n=h1(x,z,31);
    steads.push({id:'paddock'+i,kind:'paddock',seed:n,x,z,yaw:o.yaw,w:20,d:32,reach:WAKE.paddock,beasts:herd('horse',2+n*3|0,x,z,n>.5?1:0)});
    const [u,v]=toWorld(o,f*36,6);steads.push({id:'court'+i,kind:'yard',seed:n,x:u,z:v,r:11,reach:WAKE.yard,beasts:[beast('dog',u,v,1),...(n>.4?[beast('cat',u,v,2)]:[])]})}
  if(K?.village){const V=K.village,on=(id,x,z,r,beasts)=>{const [u,v]=toWorld(V,x,z);steads.push({id:'village-'+id,kind:'village',seed:h1(u,v,33),x:u,z:v,r,reach:WAKE.village,beasts:beasts(u,v)})};
    on('green',0,2,18,(u,v)=>[beast('dog',u,v,1),beast('dog',u,v,2),beast('donkey',u,v,3)]);
    on('goats',-62,-40,15,(u,v)=>herd('goat',5,u,v,1));on('cats',44,42,14,(u,v)=>herd('cat',3,u,v));on('pigs',-90,20,13,(u,v)=>herd('pig',5,u,v,2));on('dog',96,24,14,(u,v)=>[beast('dog',u,v,3)])}

  // the skizats of the Tega School, each in its own pen (civic/tegaschool.js): the stable is theirs, and nobody walks off
  const tega=P.civic?.find(b=>b.id==='tegaschool'&&b.world);
  if(tega){const [x,z]=tega.world(STALLS[0][0],STALLS[0][1]);steads.push({id:'tega-stalls',kind:'stall',seed:0.5,x,z,y:tega.F+0.02,r:12,reach:WAKE.stall,beasts:STALLS.map(([u,v],i)=>{const [a,b]=tega.world(u,v);return {...beast('skizat',a,b,i),scale:[0.86,0.94,0.83][i],variant:i===1?1:0,stall:[a,b,tega.yaw+Math.PI/2]}})})}

  /* ---------- the shore: bands of horses that race along the beach ---------- */
  // stations along the coast, [x,z], and where the beach lies at `s` meters from the water there
  const inland=(x,z,want,out)=>{for(let n=0;n<14;n++){const s=P.shoreAt(x,z);if(Math.abs(s-want)<.8)break;const gx=P.shoreAt(x+4,z)-P.shoreAt(x-4,z),gz=P.shoreAt(x,z+4)-P.shoreAt(x,z-4),l=Math.hypot(gx,gz)||1,m=clamp(want-s,-9,9);x+=gx/l*m;z+=gz/l*m}out[0]=x;out[1]=z;return Math.abs(P.shoreAt(x,z)-want)<2.5};
  const flat=(x,z,most)=>{const h=P.heightAt(x,z);return h>.02&&h<most&&Math.hypot(P.heightAt(x+3,z)-P.heightAt(x-3,z),P.heightAt(x,z+3)-P.heightAt(x,z-3))/6<.30};
  const line=[];let far=0;if(K)COAST.forEach(([x,z],i)=>{const [a,b]=COAST[(i+1)%COAST.length];line.push([x,z,far]);far+=Math.hypot(a-x,b-z)});
  const onLine=s=>{s=((s%far)+far)%far;let lo=0,hi=line.length;while(hi-lo>1){const m=(lo+hi)>>1;if(line[m][2]<=s)lo=m;else hi=m}const A=line[lo],B=line[(lo+1)%line.length],l=(lo+1<line.length?B[2]:far)-A[2]||1,k=(s-A[2])/l;return [A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k]};
  const STEP=430,stations=[];for(let s=0;s<far-STEP/2;s+=STEP){const [x,z]=onLine(s);stations.push({s,x,z,made:undefined})}
  // (worked out when somebody first comes near)
  function shore(S){
    if(S.made)return S.made;const out=S.made=[],{x,z,s}=S;
    if(h1(x,z,45)<.30&&!inCity(x,z)){const path=[];
      for(let a=-250;a<=250;a+=20){const [px,pz]=onLine(s+a);if(!inland(px,pz,13,q)||!flat(q[0],q[1],3.4)||!ok(q[0],q[1],1.4)){if(path.length&&a>0)break;path.length=0;continue}path.push([q[0],q[1]])}
      if(path.length>=11){const m=path[path.length>>1],n=h1(x,z,47);out.push({id:'beach'+s,kind:'beach',seed:n,x:m[0],z:m[1],r:16,reach:WAKE.beach,path,beasts:herd('horse',5+n*4|0,m[0],m[1],n>.6?1:0)})}}
    return out;
  }

  /* ---------- the woods: who clings to which tree ---------- */
  // t: {x,y,z,s (scale),a (turn),k (how much taller than its scale),kind}. A climber holds on at `h` meters up, its back outward at `yaw`
  const tree=(t,what,seed)=>{
    const kind=t.kind===OAK?'oak':'broad',[r0,,lean]=TRUNK[kind],yaw=seed*TAU*5;
    const at=h=>{const u=h/(t.s*t.k),[lx,lz]=lean(u),c=Math.cos(t.a),s=Math.sin(t.a),r=r0*t.s*(1-.05*u)*(kind==='oak'?.95:.93);return [t.x+(c*lx+s*lz)*t.s+Math.sin(yaw)*r,t.y+h,t.z+(c*lz-s*lx)*t.s+Math.cos(yaw)*r]};
    const h=what==='hive'?2.7+.5*seed:kind==='oak'?2.7+.9*seed:Math.min(2.5,1.75*t.s*t.k)+.25*seed,[x,,z]=at(h),id=what+'@'+t.x.toFixed(1)+','+t.z.toFixed(1);
    return {id,kind:'tree',seed,x,z,r:3,reach:WAKE.tree,tree:{at,h,yaw},hive:what==='hive',beasts:what==='hive'?Array.from({length:9+seed*7|0},(_,i)=>beast('vinebug',x,z,i)):[beast(what,x,z,0)]}};
  const holds=(x,z)=>{const u=h1(x,z,51);return u<.0125?'flomgogem':u<.0165?'treeosk':u<.0285?'hive':null};
  const cells=new Map();
  function woods(i,j){
    const k=i*8192+j;let L=cells.get(k);if(L)return L;if(cells.size>400)cells.clear();cells.set(k,L=[]);
    const T=G.trees(i,j);for(let n=0;n<T.length;n+=6){const kind=T[n+4],r=T[n+5];if(kind!==OAK&&(kind!==BROAD||(r*31|0)%2)||T[n+3]<.85)continue;
      const w=holds(T[n],T[n+2]);if(!w||P.coverAt(T[n],T[n+2],cv)[2]<.35)continue;L.push(tree({x:T[n],y:T[n+1]-.06,z:T[n+2],s:T[n+3],a:r*TAU*7,k:kind===OAK?.92+.16*((r*5.3)%1):.85+.3*((r*5.3)%1),kind},w,h1(T[n],T[n+2],53)))}
    return L;
  }
  // the tree osk that sits over each pen of skotters: its bite is what keeps them quiet at the milking
  for(const H of steads.filter(s=>s.skotters)){let best=null,b=60;const i0=Math.floor(H.x/CELL),j0=Math.floor(H.z/CELL);
    for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){const T=G.trees(i,j);for(let n=0;n<T.length;n+=6){const kind=T[n+4],r=T[n+5];if(kind!==OAK&&(kind!==BROAD||(r*31|0)%2)||T[n+3]<.85)continue;const d=Math.hypot(T[n]-H.x,T[n+2]-H.z);if(d<b){b=d;best={x:T[n],y:T[n+1]-.06,z:T[n+2],s:T[n+3],a:r*TAU*7,k:kind===OAK?.92+.16*((r*5.3)%1):.85+.3*((r*5.3)%1),kind}}}}
    if(best)steads.push({...tree(best,'treeosk',h1(best.x,best.z,55)),reach:110})}
  // the city's own woods, by the north beach
  let grove=null;
  function groves(){
    if(grove)return grove;grove=[];const T=P.trees||[];
    for(let i=0,n=0;i<T.length;i+=TREE,n++){const name=TREE_KINDS[T[i+4]],oak=name==='oak';if(!oak&&(name!=='broad'||hash2(n,17)>=.5)||T[i+3]<.85)continue;const w=holds(T[i],T[i+2]);if(!w||P.coverAt(T[i],T[i+2],cv)[2]<.45)continue;
      grove.push(tree({x:T[i],y:T[i+1]-.05,z:T[i+2],s:T[i+3],a:T[i+5]*TAU,k:oak?.92+.16*hash2(n,9):.85+.3*hash2(n,9),kind:oak?OAK:BROAD},w,h1(T[i],T[i+2],53)))}
    return grove;
  }

  /* ---------- the city's back streets ---------- */
  const RATE={dog:{slum:.85,south:.75,harbor:.7,shipyard:.7,common:.5,gate:.55,market:.5,smith:.5,villa:.35,old:.45},cat:{harbor:.95,shipyard:.7,slum:.75,old:.75,common:.6,market:.6,college:.5,south:.5,noble:.35,villa:.5},
    pig:{south:.55,slum:.60,common:.16,smith:.12,gate:.2},donkey:{harbor:.55,market:.45,gate:.55,shipyard:.45,common:.35,smith:.4,south:.35,slum:.3,villa:.25},goat:{south:.42,slum:.30,gate:.25,common:.08}};
  const blocks=new Map(),walks=(x,z)=>free(x,z,.5)&&!P.storeAt?.(x,z)&&!P.civicAt?.(x,z)&&P.deckAt(x,z)===null;
  function block(i,j){
    const c=chunkIJ(i,j);if(blocks.has(c))return blocks.get(c);const L=[];if(blocks.size>300)blocks.clear();blocks.set(c,L);
    const x0=WORLD.x0+i*CHUNK,z0=WORLD.z0+j*CHUNK,what=kindAt(x0+64,z0+64);
    for(const [n,kind] of ['dog','cat','pig','goat','donkey'].entries()){const rate=RATE[kind][what]||0,times=rate>.6?2:1;
      for(let t=0;t<times;t++){if(hash2(i*7+t,j*5+n,61)>rate)continue;
        for(let a=0;a<18;a++){const x=x0+6+116*hash2(i*31+a,j*17+n*5+t,63),z=z0+6+116*hash2(i*13+a,j*29+n*7+t,65);
          // (beasts that are kept stand off the great roads; and there must be somewhere to go)
          if(!walks(x,z)||kind!=='dog'&&kind!=='cat'&&P.roadAt(x,z)>90)continue;let open=0;for(let k=0;k<8;k++)if(walks(x+Math.sin(k*TAU/8)*4,z+Math.cos(k*TAU/8)*4))open++;if(open<4)continue;
          const u=h1(x,z,67);L.push({id:`${kind}${i},${j}.${t}`,kind:'street',seed:u,x,z,r:kind==='dog'?20:kind==='cat'?9:6,reach:WAKE.street,
            beasts:kind==='pig'?herd('pig',1+u*3|0,x,z,u>.7?1:0):kind==='goat'?herd('goat',2+u*3|0,x,z,u>.5?1:0):herd(kind,kind==='dog'&&u>.72?2:1,x,z)});break}}}
    return L;
  }

  /* ---------- what is nobody's: deer in the glades and at the edge of the woods, rabbits by the hedges, dragons on the open heights ---------- */
  // each on a grid of its own, a spot tried in every square of it and thrown away where the ground is wrong
  const wild=(name,step,salt,make)=>{const seen=new Map();return (x,z,reach,add)=>{for(let i=Math.floor((x-reach)/step),i1=Math.floor((x+reach)/step);i<=i1;i++)for(let j=Math.floor((z-reach)/step),j1=Math.floor((z+reach)/step);j<=j1;j++){const k=i*8192+j;let H=seen.get(k);if(H===undefined){if(seen.size>900)seen.clear();seen.set(k,H=null);
      for(let n=0;n<3&&!H;n++){const u=(i+.12+.76*hash2(i*3+n,j,salt))*step,v=(j+.12+.76*hash2(i,j*3+n,salt+1))*step,made=inCity(u,v)||P.shoreAt(u,v)<30?null:make(u,v,hash2(i,j,salt+2),n);if(made)H={id:name+i+','+j,seed:hash2(i,j,salt+3),x:u,z:v,...made}}seen.set(k,H)}add(H)}}};
  const tame=(x,z,m)=>{for(const L of [K.farms,K.estates,[K.village]])for(const s of L)if(Math.hypot(s.x-x,s.z-z)<s.r+m)return true;return false},crop=(x,z)=>P.fieldAt(x,z)?.kind||0;
  const glades=wild('deer',210,71,(x,z,u)=>{if(u>.46||tame(x,z,70)||K.offRoad(x,z)<12)return null;const w=P.coverAt(x,z,cv)[2],k=crop(x,z);if(cv[3]>.5||w<.12&&k&&k!==CROP.park||w>.9&&u>.2)return null;
    // (some woods within a run of it, or they would not be there)
    if(w<.3){let near=0;for(let a=0;a<8;a++)if(P.coverAt(x+Math.sin(a*TAU/8)*70,z+Math.cos(a*TAU/8)*70,cv)[2]>.4)near++;if(near<2)return null}
    const n=3+u*9|0,B=herd('deer',n,x,z,u>.18?1:0);if(u>.09)Object.assign(B[0],{variant:1,scale:1.10});return {kind:'wood',r:42,reach:WAKE.wood,beasts:B}});
  const warrens=wild('rabbit',88,81,(x,z,u)=>{if(u>.50||P.coverAt(x,z,cv)[2]>.5||cv[0]>.1||cv[3]>.4||K.offRoad(x,z)<4||inYard(x,z,1))return null;const k=crop(x,z);if(k&&k!==CROP.pasture&&k!==CROP.park&&k!==CROP.stubble&&k!==CROP.apples)return null;return {kind:'warren',r:13,reach:WAKE.warren,beasts:herd('rabbit',2+u*9|0,x,z,u>.25?1:0)}});
  // (your own dragon apart, nobody keeps these: strays of every color, one to three of them to a hill)
  const roosts=wild('dragon',560,91,(x,z,u,n)=>{if(u>.5||tame(x,z,60)||P.coverAt(x,z,cv)[2]>.35||P.shoreAt(x,z)<45||n<2&&P.heightAt(x,z)<14)return null;return {kind:'roost',r:22,reach:WAKE.roost,beasts:herd('dragon',1+u*5|0,x,z).map((b,i)=>({...b,scale:.85+.6*h1(x+i*9,z,93)}))}});

  /* ---------- everything whose haunt is within its own reach of (x,z) ---------- */
  function around(x,z,out=[]){
    out.length=0;const add=H=>{if(H&&H.beasts.length&&Math.hypot(H.x-x,H.z-z)<H.reach)out.push(H)};
    if(K){
      if(!inCity(x,z)||x<WORLD.x0+WAKE.field){fieldAt(x,z,f);const a=Math.ceil(WAKE.field/FIELD.w)+1,b=Math.ceil(WAKE.field/FIELD.d)+1,i0=Math.floor(f[0]),j0=Math.floor(f[1]);for(let j=-b;j<=b;j++)for(let i=-a;i<=a;i++)add(field(i0+i,j0+j))}
      for(const H of steads)add(H);
      glades(x,z,WAKE.wood,add);warrens(x,z,WAKE.warren,add);roosts(x,z,WAKE.roost,add);
      for(const S of stations)if(Math.abs(S.x-x)<560&&Math.abs(S.z-z)<560)for(const H of shore(S))add(H);
      const i0=Math.floor((x-WAKE.tree)/CELL),i1=Math.floor((x+WAKE.tree)/CELL),j1=Math.floor((z+WAKE.tree)/CELL);for(let i=i0;i<=i1;i++)for(let j=Math.floor((z-WAKE.tree)/CELL);j<=j1;j++)for(const H of woods(i,j))add(H);
    }
    if(inCity(x,z)){for(const H of groves())add(H);
      const i0=Math.floor((x-WAKE.street-WORLD.x0)/CHUNK),i1=Math.floor((x+WAKE.street-WORLD.x0)/CHUNK),j0=Math.floor((z-WAKE.street-WORLD.z0)/CHUNK),j1=Math.floor((z+WAKE.street-WORLD.z0)/CHUNK);
      for(let i=Math.max(0,i0);i<=i1;i++)for(let j=Math.max(0,j0);j<=j1;j++)if(inCity(WORLD.x0+i*CHUNK+1,WORLD.z0+j*CHUNK+1))for(const H of block(i,j))add(H)}
    return out;
  }
  return {around,ok,steads,stations,shore,field};
}
