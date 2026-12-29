// The public gardens round the Grand Palace, as data in the palace's own frame (x right, z back toward the bay, meters; yaw turns a
// thing whose front is local -z, as in THREE). Pure: no THREE, no DOM, so plan.js can call it in the worker. It lays the whole design;
// plan.js clips it to the real coast and roads, stands it on the ground and puts the balustrade along the cliff.
// Formal near the palace (parterres, hedges, cypress rows, pools), looser and more wooded toward the outer edges.
//
// layoutGardens({seed}) -> {beds:[{kind:'path'|'lawn'|'plaza',poly}], items:[{kind,x,z,yaw,seed,r,w,d}], solids:[{x,z,yaw,w,d,h}|{x,z,r,h}]}
import {mulberry32} from '../lib/rng.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {HERBS} from './quest-ground.js';

// where the ground is still 20 m from the water, behind the palace: [x,z]
const COAST=[[-430,264],[-400,244],[-370,224],[-340,206],[-310,200],[-280,216],[-250,238],[-220,252],[-190,260],[-160,260],[-130,252],[-100,262],
  [-70,278],[-40,278],[-10,292],[20,306],[50,330],[80,334],[110,306],[140,294],[170,274],[200,268],[230,264],[260,260],[290,260],[320,264],[350,278],[380,294],[430,300]];
export function coastZ(x){
  if(x<=COAST[0][0])return COAST[0][1];
  for(let i=1;i<COAST.length;i++){const [b,zb]=COAST[i];if(x<=b){const [a,za]=COAST[i-1];return lerp(za,zb,(x-a)/(b-a))}}
  return COAST.at(-1)[1];
}
const prom=x=>coastZ(x)-5;   // the middle of the bay promenade
const HW=4.5,face=(dx,dz)=>Math.atan2(-dx,-dz);
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
const round=(x,z,r,n=16)=>Array.from({length:n},(_,i)=>{const a=TAU*(i+0.5)/n;return [x+Math.cos(a)*r,z+Math.sin(a)*r]});
// distance from a point to a convex polygon, 0 inside
function away(P,x,z){
  let sign=0,inside=true,best=Infinity;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],c=dx*(z-a[1])-dz*(x-a[0]);
    if(c){if(sign&&Math.sign(c)!==sign)inside=false;sign=Math.sign(c)}
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}
  return inside?0:best;
}

export function layoutGardens({seed=1}={}){
  const R=mulberry32((seed|0)*31+977),ra=(a,b)=>a+(b-a)*R();
  const beds=[],items=[],solids=[],ways=[],taken=[];
  const way=(poly,kind='path')=>{beds.push({kind,poly});ways.push({poly,x0:Math.min(...poly.map(p=>p[0])),x1:Math.max(...poly.map(p=>p[0])),z0:Math.min(...poly.map(p=>p[1])),z1:Math.max(...poly.map(p=>p[1]))})};
  const plaza=(x,z,r)=>way(round(x,z,r),'plaza');
  // a walk along points, round at the joints
  const walk=(pts,w,kind='path')=>{for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i],l=Math.hypot(c-a,d-b)||1,nx=-(d-b)/l*w/2,nz=(c-a)/l*w/2;
    way([[a+nx,b+nz],[c+nx,d+nz],[c-nx,d-nz],[a-nx,b-nz]],kind);if(i<pts.length-1)way(round(c,d,w/2,8),kind)}};

  /* ---------- the walks ---------- */
  const SIDES=[-1,1],both=fn=>SIDES.forEach(fn);
  // the terrace walk under the palace's bay front, and the promenade along the cliffs
  way(rect(-300,157,300,169));
  const bay=[];for(let x=-408;x<=408;x+=24)bay.push([x,prom(x)]);
  walk(bay,HW*2,'plaza');
  both(s=>{
    walk([[s*232,-132],[s*232,prom(s*232)]],8);
    walk([[s*340,-130],[s*340,prom(s*340)]],6);
    way(rect(s<0?-420:196,-132,s<0?-196:420,-125));
    way(rect(Math.min(s*208,s*420),-43,Math.max(s*208,s*420),-37));
    way(rect(Math.min(s*208,s*420),49,Math.max(s*208,s*420),55));
    way(rect(Math.min(s*232,s*420),141,Math.max(s*232,s*420),147));
    walk([[s*110,168],[s*110,prom(s*110)]],6);
    // the great axis, a walk either side of the water
    walk([[s*13,168],[s*13,prom(s*13)]],7);
    for(const z of [-40,52])plaza(s*340,z,9);
    plaza(s*232,-40,11);plaza(s*232,52,11);plaza(s*232,163,12);plaza(s*110,216,13);
  });
  way(rect(-236,213,236,219));
  plaza(0,216,24);plaza(0,163,15);
  const PLAZAS=[[0,216,24,10],[0,163,15,6],[-232,52,11,4],[232,52,11,4],[-110,216,13,4],[110,216,13,4],[-232,-40,11,4],[232,-40,11,4]];
  const BELV=[-290,-170,-60,0,72,170,290];
  for(const x of BELV)plaza(x,coastZ(x)-4,x?9.5:13);

  /* ---------- putting things down ---------- */
  const clear=(x,z,r)=>{for(const w of ways)if(x>w.x0-r&&x<w.x1+r&&z>w.z0-r&&z<w.z1+r&&away(w.poly,x,z)<r)return false;return true};
  const open=(x,z,r)=>{for(const t of taken)if((x-t[0])**2+(z-t[1])**2<(r+t[2])**2)return false;return true};
  const put=(kind,x,z,o={})=>{const it={kind,x:+x.toFixed(2),z:+z.toFixed(2),yaw:o.yaw||0,seed:o.seed??(R()*997|0),r:o.r||0,w:o.w||0,d:o.d||0};items.push(it);return it};
  const post=(x,z,r,h)=>solids.push({x,z,r,h});
  const slab=(x,z,w,d,h,yaw=0)=>solids.push({x,z,yaw,w,d,h});
  const tree=(kind,x,z,s=1,force=false)=>{const room=kind==='froughter'?4.6*s:kind==='tree'?3.2*s:1.3;
    if(!force&&!(clear(x,z,kind==='froughter'?2.6:1.6)&&open(x,z,room*0.7)))return false;
    put(kind,x,z,{r:+s.toFixed(2),yaw:ra(0,TAU)});post(x,z,kind==='cypress'?0.5:0.6*s,4);taken.push([x,z,room*0.7]);return true};
  const lantern=(x,z)=>{if(!clear(x,z,0.5)||!open(x,z,0.6))return;put('lantern',x,z,{yaw:ra(0,TAU)});post(x,z,0.2,3.3);taken.push([x,z,0.6])};
  const bench=(x,z,yaw)=>{put('bench',x,z,{yaw});slab(x,z,2.1,0.7,0.7,yaw);taken.push([x,z,1.3])};
  const urn=(x,z)=>{if(!clear(x,z,0.55)||!open(x,z,0.7))return;put('urn',x,z);post(x,z,0.5,1.4);taken.push([x,z,0.7])};
  const statue=(x,z,yaw)=>{put('statue',x,z,{yaw});post(x,z,0.9,4);taken.push([x,z,1.4])};
  const pool=(x,z,w,d)=>{put('pool',x,z,{w,d});slab(x,z,w,d,0.5);for(let a=-w/2;a<=w/2;a+=4)for(let b=-d/2;b<=d/2;b+=4)taken.push([x+a,z+b,3])};
  const hedge=(x,z,w,d,h=1)=>{if(!clear(x,z,Math.min(w,d)/2+0.1))return;put('hedge',x,z,{w,d,r:h});slab(x,z,w,d,h)};
  const bed=(x,z,w,d)=>{put('flowerbed',x,z,{w,d});const n=Math.max(1,Math.round(Math.max(w,d)/4));for(let i=0;i<n;i++)taken.push([x+(w>d?(i+0.5)/n*w-w/2:0),z+(w>d?0:(i+0.5)/n*d-d/2),Math.min(w,d)/2+0.8])};
  // a parterre: a clipped border with gaps at the middle of each side, beds inside, an urn or cypresses at the heart
  const parterre=(x,z,w,d,cyp)=>{
    for(const s of SIDES){for(const t of SIDES){const lx=(w/2-2.2)/2,lz=(d/2-2.2)/2;hedge(x+t*(2.2+lx),z+s*d/2,lx*2,0.8);hedge(x+s*w/2,z+t*(2.2+lz),0.8,lz*2);bed(x+s*w*0.24,z+t*d*0.24,w*0.3,d*0.3)}}
    if(cyp)tree('cypress',x,z,1.15);else urn(x,z);
  };

  // wiverwells in the round plazas, with benches looking in
  const well=(x,z,r,n=4,turn=Math.PI/4)=>{put('wiverwell',x,z,{yaw:ra(0,TAU)});post(x,z,2.2,1.1);taken.push([x,z,3]);
    for(let i=0;i<n;i++){const a=turn+TAU*i/n,bx=x+Math.cos(a)*(r-1.6),bz=z+Math.sin(a)*(r-1.6);bench(bx,bz,face(x-bx,z-bz))}};
  well(0,216,24,8,Math.PI/8);
  both(s=>{well(s*232,52,11);well(s*110,216,13);
    statue(s*232,-40,face(-s,0));statue(s*340,52,face(-s,0));well(s*340,-40,9);});
  statue(0,163,face(0,1));for(const s of SIDES){urn(s*8,163);urn(s*11,156.6)}

  // the long water on the axis
  pool(0,190,12,30);pool(0,(244+prom(0)-14)/2,12,prom(0)-14-244);
  for(let z=180;z<prom(13)-12;z+=13){if(Math.abs(z-216)<30)continue;for(const s of SIDES)tree('cypress',s*19,z,1+0.12*Math.sin(z))}

  /* ---------- on the east side, a round of froughter trees about a wiverwell ---------- */
  // (the Palace Garden itself is private and lies inside the building: ARITEA_COURT in assets/aritor-palace.js)
  {
    const cx=288,cz=6;
    way(rect(236,cz-2.5,cx-8,cz+2.5));way(rect(cx-2.5,cz+8,cx+2.5,50));plaza(cx,cz,9);
    well(cx,cz,9);
    for(const [r,n,s,o] of [[15,9,1.15,0.2],[24,14,0.95,0]])for(let i=0;i<n;i++){const a=o+TAU*i/n;tree('froughter',cx+Math.cos(a)*r,cz+Math.sin(a)*r,s)}
    for(let i=0;i<4;i++){const a=TAU*i/4+0.3;lantern(cx+Math.cos(a)*9.6,cz+Math.sin(a)*9.6)}
  }
  /* ---------- its counterpart on the west: the pool garden ---------- */
  {
    const cx=-288,cz=6;
    way(rect(cx-30,cz-26,cx+30,cz+26),'plaza');way(rect(-236,cz-3,cx+30,cz+3));
    // the ground falls to the west here: three basins, each level, stepping down
    for(const i of [-1,0,1])pool(cx+i*13,cz,9,26);
    for(const s of SIDES){for(let i=-2;i<=2;i++){urn(cx+i*11,cz+s*16);}for(const t of [-13,13])bench(cx+t,cz+s*22,face(0,-s));
      for(let i=-3;i<=3;i++)tree('cypress',cx+i*10.5,cz+s*34,1.05);statue(cx+s*26,cz,face(-s,0))}
  }

  /* ---------- formal ground near the palace ---------- */
  both(s=>{
    // clipped hedges and cypresses between the building and the first long walk
    for(let z=-112;z<=132;z+=14){tree('cypress',s*221,z,0.9+0.1*Math.sin(z*7));hedge(s*213,z,1,9)}
    for(const x of [262,310])for(const z of [-104,-66])parterre(s*x,z,34,30,x>300);
    // behind: parterres by the axis
    for(const x of [40,74])parterre(s*x,191,28,34,x>50);
    parterre(s*150,191,56,32,true);parterre(s*205,191,30,32,false);
  });

  /* ---------- groves of froughter trees in bloom ---------- */
  const grove=(x0,z0,x1,z1,step,share=1)=>{for(let x=x0;x<=x1;x+=step)for(let z=z0;z<=z1;z+=step){
    const px=x+ra(-0.28,0.28)*step,pz=z+ra(-0.28,0.28)*step;if(pz>coastZ(px)-13)continue;tree(R()<share?'froughter':'tree',px,pz,ra(0.85,1.25))}};
  both(s=>{
    const g=(a,b,c,d,st,sh)=>grove(Math.min(s*a,s*c),b,Math.max(s*a,s*c),d,st,sh);
    g(246,64,328,134,13,0.95);
    g(26,232,98,292,13.5,0.9);g(124,232,220,262,13.5,0.85);g(246,154,328,250,13,0.75);
    // the outer woods
    g(350,-122,424,296,10.5,0.22);
    for(const z of [92,116])bench(s*238.5,z,face(-s,0));
  });
  // odd trees wherever there is still room
  for(let i=0;i<260;i++){const s=R()<0.5?-1:1,x=s*ra(240,426),z=ra(-140,240);if(z<coastZ(x)-12)tree(R()<0.3?'froughter':'tree',x,z,ra(0.7,1))}

  /* ---------- the promenade ---------- */
  for(const x of BELV){const z=coastZ(x)-4,r=x?9.5:13;
    for(const a of x?[-0.5,0.5]:[-0.75,-0.25,0.25,0.75]){const bx=x+Math.sin(a)*(r-2.2),bz=z+Math.cos(a)*(r-2.2);bench(bx,bz,face(Math.sin(a),Math.cos(a)))}
    for(const s of SIDES){lantern(x+s*(r+0.7),z-2);urn(x+s*(r-1),z-r*0.72)}
  }
  for(let x=-396;x<=396;x+=23){if(BELV.some(b=>Math.abs(b-x)<13))continue;bench(x,prom(x)+HW-0.9,face(0,1))}
  // a domed belvedere looks back along the cliffs from either side of the axis
  for(const x of [-126,128,-375,376]){const z=coastZ(x)-17;if(!clear(x,z,4.6))continue;put('pavilion',x,z,{r:4.4});for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8;post(x+Math.cos(a)*3.8,z+Math.sin(a)*3.8,0.3,4)}taken.push([x,z,6])}
  {
    let at=0;for(let i=1;i<bay.length;i++){const [a,b]=bay[i-1],[c,d]=bay[i],l=Math.hypot(c-a,d-b),nx=-(d-b)/l,nz=(c-a)/l;
      for(;at<l;at+=18){const t=at/l;lantern(a+(c-a)*t-nx*(HW+0.7),b+(d-b)*t-nz*(HW+0.7))}at-=l}
  }

  /* ---------- lanterns along the walks ---------- */
  const line=(ax,az,bx,bz,off,gap=22)=>{const L=Math.hypot(bx-ax,bz-az),nx=-(bz-az)/L,nz=(bx-ax)/L;let s=1;for(let a=gap/2;a<L;a+=gap,s=-s){const t=a/L;lantern(ax+(bx-ax)*t+nx*off*s,az+(bz-az)*t+nz*off*s)}};
  line(-300,163,300,163,7,19);line(-236,216,236,216,4,24);
  both(s=>{line(s*232,-132,s*232,250,4.8,19);line(s*340,-130,s*340,200,3.8,26);line(s*13,168,s*13,prom(s*13)-6,4.2,17);line(s*110,172,s*110,prom(s*110)-8,3.8,21);
    for(const z of [-128.5,-40,52,144])line(s*240,z,s*416,z,3.8,27)});
  for(const [x,z,r,n] of PLAZAS)for(let i=0;i<n;i++){const a=TAU*(i+0.5)/n+0.3,lx=x+Math.cos(a)*(r-0.7),lz=z+Math.sin(a)*(r-0.7);if(open(lx,lz,0.6)){put('lantern',lx,lz,{yaw:a});post(lx,lz,0.2,3.3);taken.push([lx,lz,0.6])}}
  // flowers at the corners of the plazas and beside the terrace walk
  both(s=>{for(let x=30;x<290;x+=26)if(Math.abs(x-110)>12&&Math.abs(x-232)>14){bed(s*x,171.8,14,2.6);urn(s*(x+9),171)}
    for(let z=-112;z<140;z+=24)if(clear(s*239,z,1.3))bed(s*239,z,2.2,8)});

  // a round cleared in the western grove for the gardener's beds (quest-ground.js), with a walk in from either side. All the rest is laid
  // by now, so nothing else moves: what stood here goes, and what belongs here comes last
  {const H=HERBS,W=1.5,near=o=>Math.hypot(o.x-H.x,o.z-H.z)<H.r+1.6||Math.abs(o.x-H.x)<W+1.8&&o.z>57&&o.z<140,off=list=>{for(let i=list.length;i--;)if(near(list[i]))list.splice(i,1)};off(items);off(solids);
    plaza(H.x,H.z,H.r);way(rect(H.x-W,54,H.x+W,H.z-H.r+0.6));way(rect(H.x-W,H.z+H.r-0.6,H.x+W,142));
    for(const [x,z] of H.beds)slab(H.x+x,H.z+z,H.bed.w,H.bed.d,0.5);slab(H.x+H.cloths[0],H.z+H.cloths[1],2.2,0.8,0.9);
    const set=(kind,x,z,yaw,n)=>put(kind,H.x+x,H.z+z,{yaw,seed:n});set('bench',H.bench[0]-1.4,H.bench[1],0,71);set('bench',H.bench[0]+1.4,H.bench[1],0,72);for(const s of SIDES)slab(H.x+H.bench[0]+s*1.4,H.z+H.bench[1],2.1,0.7,0.7);
    for(const s of SIDES){set('lantern',s*2.6,-10.6,s,73+s);post(H.x+s*2.6,H.z-10.6,0.2,3.3);set('urn',s*2.4,10.7,0,75+s);post(H.x+s*2.4,H.z+10.7,0.5,1.4)}}

  // nothing inside the palace's own ground
  const out=o=>Math.abs(o.x)<206&&o.z<156&&o.z>-156;
  // no bench stands across a flower bed: it and its solid go
  const flowers=items.filter(o=>o.kind==='flowerbed'),across=b=>b.kind==='bench'&&flowers.some(f=>{const c=Math.abs(Math.cos(b.yaw)),s=Math.abs(Math.sin(b.yaw));return Math.abs(b.x-f.x)<f.w/2+c*1.05+s*0.35+0.15&&Math.abs(b.z-f.z)<f.d/2+s*1.05+c*0.35+0.15});
  const gone=items.filter(across),there=o=>gone.some(b=>Math.abs(o.x-b.x)<0.02&&Math.abs(o.z-b.z)<0.02);
  return {beds,items:items.filter(o=>!across(o)&&!out(o)&&o.z>-139),solids:solids.filter(o=>!(o.w===2.1&&there(o))&&!out(o)&&o.z>-139)};
}
