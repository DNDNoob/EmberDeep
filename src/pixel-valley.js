// The Pixelated World Engine's first scene, the data half (src/door-rooms/pixelWorld.js draws it): a small seeded valley built into a voxel grid,
// the pack of supplies the player carries, and the workbench recipes. No THREE here, so tools/voxel_test.mjs runs it in Node.
import {createGrid,LOOSE} from './voxel/grid.js';
import {MATERIALS,MAT,AIR} from './voxel/materials.js';
import {combine,atomsOf,formulaOf} from './voxel/chem/combine.js';
import {mulberry32} from './lib/rng.js';
import {N,BLOCK,buildable,starter,starterHead,handleBlocks,turn,makeObject,ownDesign,stats,key,cellAt} from './voxel/objects.js';
import {wrapPattern,newMold,isMoldShape} from './voxel/mold.js';
import {smoothstep,TAU} from './lib/math.js';

export const SIZE={x:24,y:10,z:24};
export const GROUND=3;   // the height of the valley floor, meters
export const LAYOUT={
  spawn:{x:0,z:9},
  entrance:{x:0,z:10.4},
  exit:{x:0,z:-10.2},
  bench:{x:2.6,z:6.6},
  forge:{x:-2.7,z:7.1},
  table:{x:5.7,z:7.6},      // the periodic table wall, facing west
  crucible:{x:4,z:5.2},     // facing south, toward the arrival side
  shaper:{x:2,z:3.4},       // the shaping bench, facing south, a few steps past the workbench
  pond:{x:4.6,z:-3.6,r:2.3},
  sand:{x:-3.4,z:-5.8,r:2},
  dirt:{x:0.9,z:-2.8,r:1.5},
  outcrop:{x:-7.2,z:-0.6,r:2.6},
  salt:{x:-1.1,z:-6.9},
  trees:[{x:-3.6,z:3.6},{x:6.8,z:2.2},{x:-6.2,z:-6.6},{x:7.6,z:-8}],
};

export const STICKS=[[-1.9,6.4,-0.9,6.9],[-0.7,4.3,0.3,3.8],[-4.6,5.3,-3.7,5.8],[5.3,0.7,6.3,1.1],[-2.6,-1.9,-1.8,-2.6],[3.6,1.6,4.5,1.2]];
export const COBBLES=[[-1.3,5.1],[-2.1,2.3],[0.8,1.3],[-4.3,0.9],[-4.5,-1.1],[2.7,-0.1],[-3.2,-2.6],[1.3,7.9]];
// what the walker, thrown handfuls and falling pieces run into: the middle of each thing and half its size (the walker's own width included), and its height
export const SOLIDS=[{p:LAYOUT.bench,hw:1,hd:0.6,h:0.9},{p:LAYOUT.table,hw:0.36,hd:2.15,h:2.7},{p:LAYOUT.crucible,hw:0.82,hd:0.58,h:0.8},{p:LAYOUT.shaper,hw:0.62,hd:0.52,h:0.75}];
export const SHARED_VOXEL=0.125;   // everybody in a shared visit has the same grid, whatever their graphics setting
// the voxel size for the game's quality setting (rooms see it as low / ao), or a ?pixels=0.2 override from the address bar
export function voxelSize({low=false,high=false,search='',shared=false}={}){
  if(shared)return SHARED_VOXEL;
  const m=/[?&]pixels=([0-9.]+)/.exec(search),v=m?+m[1]:NaN;
  if(v>0)return Math.min(0.5,Math.max(0.08,v));
  return low?0.25:high?0.1:0.125;
}

export function buildValley(vs,seed=7){
  const rng=mulberry32(seed>>>0||1);
  const G=createGrid({sx:Math.round(SIZE.x/vs),sy:Math.round(SIZE.y/vs),sz:Math.round(SIZE.z/vs),vs,ox:-SIZE.x/2,oy:0,oz:-SIZE.z/2});
  const {sx,sy,sz,ids}=G,L=LAYOUT;
  // smooth value noise for the lay of the land
  const lat=Array.from({length:17*17},()=>rng());
  const noise=(x,z)=>{
    const u=(x+12)/1.6,v=(z+12)/1.6,i=Math.max(0,Math.min(15,Math.floor(u))),j=Math.max(0,Math.min(15,Math.floor(v))),a=smoothstep(0,1,u-i),b=smoothstep(0,1,v-j);
    const n=(p,q)=>lat[p+17*q];
    return(n(i,j)*(1-a)+n(i+1,j)*a)*(1-b)+(n(i,j+1)*(1-a)+n(i+1,j+1)*a)*b;
  };
  const dist=(x,z,p)=>Math.hypot(x-p.x,z-p.z);
  const flat=(x,z)=>smoothstep(0.6,2.2,Math.min(dist(x,z,L.spawn),dist(x,z,L.entrance),dist(x,z,L.exit),dist(x,z,L.bench),dist(x,z,L.forge),dist(x,z,L.pond)-L.pond.r,
    dist(x,z,L.crucible),dist(x,z,L.shaper),Math.hypot(x-L.table.x,Math.max(0,Math.abs(z-L.table.z)-1.9))));
  const heightAt=(x,z)=>{
    const edge=Math.max(Math.abs(x),Math.abs(z)),rim=smoothstep(9.6,11.8,edge)*(1.6+noise(z,x)*1.4)*smoothstep(1.2,3,Math.min(dist(x,z,L.entrance),dist(x,z,L.exit)));
    return GROUND+(noise(x,z)-0.45)*0.7*flat(x,z)+rim;
  };
  G.heightAt=heightAt;
  const cellsUp=h=>Math.max(0,Math.min(sy,Math.round(h/vs)));
  const bedrock=Math.max(1,cellsUp(0.25)),level=cellsUp(GROUND-0.12);
  for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){
    const wx=G.ox+(x+0.5)*vs,wz=G.oz+(z+0.5)*vs,col=(y0,y1,id)=>{for(let y=Math.max(0,y0);y<y1;y++)ids[x+sx*(z+sz*y)]=id};
    const top=cellsUp(heightAt(wx,wz));
    col(0,bedrock,MAT.bedrock);
    const pd=dist(wx,wz,L.pond);
    if(pd<L.pond.r){   // a stone bowl full of water
      const bed=Math.min(level-1,cellsUp(GROUND-0.25-1.0*(1-(pd/L.pond.r)**2)));
      col(bedrock,bed,MAT.stone);col(bed,level,MAT.water);continue;
    }
    col(bedrock,top-cellsUp(0.75),MAT.stone);
    col(Math.max(bedrock,top-cellsUp(0.75)),top,MAT.dirt);
    col(top-1,top,MAT.grass);
    if(pd<L.pond.r+0.55)col(bedrock,top,MAT.stone);   // a stony shore keeps the water off the soil
    else if(dist(wx,wz,L.sand)<L.sand.r*(0.85+0.3*noise(wx*3,wz*3)))col(top-cellsUp(0.5),top,MAT.sand);
    else if(dist(wx,wz,L.dirt)<L.dirt.r*(0.8+0.4*noise(wx*2,wz*2)))col(top-1,top,MAT.dirt);
  }
  // the rim: every face that shows is turf or bare rock, so no brown seams run round the valley
  {const tops=[],at=(x,z)=>tops[x+sx*z];
    for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){let y=sy-1;while(y>0&&ids[x+sx*(z+sz*y)]===AIR)y--;tops[x+sx*z]=y}
    for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){
      const wx=G.ox+(x+0.5)*vs,wz=G.oz+(z+0.5)*vs;
      if(Math.max(Math.abs(wx),Math.abs(wz))<9.4)continue;
      const high=at(x,z),low=Math.min(x?at(x-1,z):high,x<sx-1?at(x+1,z):high,z?at(x,z-1):high,z<sz-1?at(x,z+1):high);
      for(let y=Math.max(bedrock,Math.min(low,high));y<=high;y++){
        // patches of bare rock that wander with height (noise() only covers the valley's own span, so keep inside it)
        const rocky=noise(wx*0.9+3*Math.sin(y*vs*2.6),wz*0.9+3*Math.cos(y*vs*1.9))>0.62;
        const i=x+sx*(z+sz*y);
        if(ids[i]===MAT.dirt||ids[i]===MAT.grass)ids[i]=rocky?MAT.stone:MAT.grass;
      }
    }
  }
  const stamped=[];
  const put=(x,y,z,id,over=false)=>{
    if(!G.inBounds(x,y,z))return;const i=x+sx*(z+sz*y);
    if(ids[i]===AIR||over&&MATERIALS[ids[i]].hardness!==Infinity){ids[i]=id;stamped.push(i)}
  };
  const block=(x0,y0,z0,x1,y1,z1,id,over=true)=>{   // world box
    const a=G.cellOf(x0,y0,z0),b=G.cellOf(x1-1e-6,y1-1e-6,z1-1e-6);
    for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++)for(let x=a[0];x<=b[0];x++){
      if(!G.inBounds(x,y,z))continue;const i=x+sx*(z+sz*y);if(over||ids[i]===AIR)ids[i]=id;
    }
  };
  // turn rock that is already there into another mineral
  const vein=(x,y,z,r,id,only)=>G.ball(x,y,z,r,(a,b,c)=>{const i=a+sx*(c+sz*b);if(only.includes(ids[i]))ids[i]=id});
  // the outcrop: a lumpy granite hill with a shelf jutting out of one side
  {const o=L.outcrop;
    G.ball(o.x,GROUND-0.3,o.z,o.r,(x,y,z,d)=>{const c=G.center(x,y,z);if(d<o.r*(0.78+0.34*noise(c[0]*2.3+c[1],c[2]*2.3-c[1])))put(x,y,z,MAT.granite,true)});
    block(o.x,GROUND+1.55,o.z-0.9,o.x+o.r+0.7,GROUND+1.95,o.z+0.9,MAT.granite);
    block(o.x-0.6,GROUND,o.z-0.6,o.x+0.6,GROUND+1.95,o.z+0.6,MAT.granite);
    // a rusty red seam of iron ore slanting across the face toward the path
    for(let k=0;k<=16;k++){const f=k/16;vein(o.x+o.r*0.95-f*0.5,GROUND+0.15+f*1.25,o.z+1.5-f*2.6,0.27,MAT.hematite,[MAT.granite])}
    for(let k=0;k<10;k++)G.ball(o.x+1+rng()*2.6,heightAt(o.x+2,o.z)+0.05,o.z+(rng()-0.5)*4,0.16+rng()*0.14,(x,y,z)=>put(x,y,z,MAT.gravel));
  }
  // a bank of clay on the near side of the pond, outside the stony shore so the water does not turn it to mud
  {const p=L.pond;
    for(let k=0;k<=18;k++){
      const a=0.8+k*0.055,r=p.r+0.8+0.12*Math.sin(k*1.7),x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
      G.ball(x,heightAt(x,z)-0.12,z,Math.max(0.36,vs*1.2)*(1-Math.abs(k-9)/26),(cx,cy,cz)=>{
        const c=G.center(cx,cy,cz);
        if(Math.hypot(c[0]-p.x,c[2]-p.z)<p.r+0.42)return;
        const i=cx+sx*(cz+sz*cy);if(ids[i]!==MAT.water&&cy>=bedrock)ids[i]=MAT.clay;
      });
    }
  }
  // a pale band of limestone in the pond's stony shore, and a crust of rock salt by the sand
  for(let k=0;k<=14;k++){const a=1.9+k*0.075,r=L.pond.r+0.25;vein(L.pond.x+Math.cos(a)*r,GROUND-0.1,L.pond.z+Math.sin(a)*r,0.3,MAT.limestone,[MAT.stone])}
  for(const [dx,dz,r] of [[0,0,0.42],[0.45,0.2,0.3],[-0.25,0.4,0.24]]){
    const x=L.salt.x+dx,z=L.salt.z+dz;
    G.ball(x,heightAt(x,z)-r*0.3,z,r,(a,b,c)=>put(a,b,c,MAT.salt,true));
  }
  // trees: a trunk, a few limbs and clumps of leaves, every piece joined face to face
  const limb=(a,b,r,id)=>{
    const rad=Math.max(r,vs*0.55),len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),n=Math.ceil(len/(vs*0.5))+1;
    let prev=null;
    for(let k=0;k<=n;k++){
      const p=a.map((v,q)=>v+(b[q]-v)*k/n),c=G.cellOf(...p);
      if(prev){const w=prev.slice();for(let q=0;q<3;q++)while(w[q]!==c[q]){w[q]+=Math.sign(c[q]-w[q]);put(w[0],w[1],w[2],id,true)}}else put(...c,id,true);
      prev=c;
      if(k%2===0)G.ball(p[0],p[1],p[2],rad,(x,y,z)=>put(x,y,z,id,true));
    }
  };
  const clump=(p,r)=>G.ball(p[0],p[1],p[2],r,(x,y,z,d)=>{if(d<r*0.6||rng()<0.72)put(x,y,z,MAT.leaf)});
  for(const t of L.trees){
    const g=heightAt(t.x,t.z),h=2.1+rng()*0.8,head=[t.x+(rng()-0.5)*0.3,g+h,t.z+(rng()-0.5)*0.3];
    const limbs=[];
    for(let k=0;k<3;k++){
      const f=0.55+k*0.13,from=[t.x+(head[0]-t.x)*f,g+h*f,t.z+(head[2]-t.z)*f],a=k*TAU/3+rng()*1.2,reach=0.8+rng()*0.6;
      const to=[from[0]+Math.cos(a)*reach,from[1]+0.25+rng()*0.45,from[2]+Math.sin(a)*reach];
      limbs.push(to);limb(from,to,0.09,MAT.wood);
    }
    limb([t.x,g-0.4,t.z],head,Math.max(0.23+rng()*0.04,vs*1.1),MAT.wood);   // thick enough that no hand gets through it (tools.js)
    for(const p of limbs)clump(p,0.55+rng()*0.25);
    clump([head[0],head[1]+0.3,head[2]],0.9+rng()*0.25);
  }
  // fallen branches by the paths, ready to pick up, and loose cobbles: what bare hands can start with (tools.js)
  for(const [x0,z0,x1,z1] of STICKS)limb([x0,heightAt(x0,z0)+0.1,z0],[x1,heightAt(x1,z1)+0.1,z1],0.1,MAT.wood);
  const cobbles=[];
  for(const [x,z] of COBBLES)G.ball(x,heightAt(x,z)+0.08,z,Math.max(0.26,vs*0.9),(a,b,c)=>{const i=a+sx*(c+sz*b);if(ids[i]===AIR){ids[i]=MAT.stone;cobbles.push(i)}});
  // the doorway you came in by, and the door out: nothing can break them
  const doorway=(p,closed)=>{
    const g=GROUND,t=Math.max(vs,0.25);
    for(const side of [-1,1])block(p.x+side*(0.6+t/2)-t/2,g-0.5,p.z-t/2,p.x+side*(0.6+t/2)+t/2,g+2.3,p.z+t/2,MAT.doorframe);
    block(p.x-0.6-t,g+2.3,p.z-t/2,p.x+0.6+t,g+2.3+t,p.z+t/2,MAT.doorframe);
    block(p.x-0.6,g-0.5,p.z-t/2,p.x+0.6,g,p.z+t/2,MAT.doorframe);
    if(!closed)return;
    block(p.x-0.6,g,p.z-t/2,p.x+0.6,g+2.3,p.z+t/2-vs*0.5,MAT.doorleaf);
    block(p.x+0.3,g+0.95,p.z+t/2-vs*0.5,p.x+0.3+vs,g+0.95+vs,p.z+t/2+vs*0.5,MAT.doorknob);
  };
  doorway(L.entrance,false);doorway(L.exit,true);
  // the workbench stands on a footing that cannot be dug out from under it
  block(L.bench.x-0.75,0,L.bench.z-0.4,L.bench.x+0.75,GROUND,L.bench.z+0.4,MAT.doorframe);
  // ...and so do the crucible and the posts of the chart
  block(L.crucible.x-0.45,0,L.crucible.z-0.45,L.crucible.x+0.45,GROUND,L.crucible.z+0.45,MAT.doorframe);
  for(const side of [-1.87,1.87])block(L.table.x-0.1,0,L.table.z+side-0.12,L.table.x+0.2,GROUND,L.table.z+side+0.12,MAT.doorframe);
  block(L.shaper.x-0.4,0,L.shaper.z-0.35,L.shaper.x+0.4,GROUND,L.shaper.z+0.35,MAT.doorframe);
  // the forge: a fire bed far hotter than burning wood, sunk in a firebrick surround that cannot be broken
  {const f=L.forge,w=0.55,t=Math.max(vs,0.25),g=GROUND;
    block(f.x-w-t,g-0.5,f.z-w-t,f.x+w+t,g+0.75,f.z+w+t,MAT.firebrick);
    block(f.x-w,g+0.25,f.z-w,f.x+w,g+0.75,f.z+w,AIR);
    block(f.x-w,g,f.z-w,f.x+w,g+0.25,f.z+w,MAT.forgeBed);
  }
  // whatever the seed left hanging in the air is taken away, so nothing falls until the player does something
  for(let loose=G.unsupported(stamped);loose.length;loose=G.unsupported(stamped))for(const i of loose)ids[i]=AIR;
  G.recount();
  for(const i of cobbles)if(ids[i]===MAT.stone)G.flags[i]=LOOSE;
  return G;
}

/* ---------- supplies and the workbench ---------- */
export const HANDFUL=0.045;   // cubic meters in one handful, the same at every resolution
export const RECIPES=[
  {id:'club',name:'CLUB',needs:{wood:2},gives:{shape:'club'}},
  {id:'firewood',name:'FIREWOOD',needs:{wood:1},gives:{supply:'firewood',n:2}},
];
// Everything carried: supplies (in handfuls) and made objects (src/voxel/objects.js). `selected` is the supply that is thrown, built with and put in
// the crucible; `holding` is the object in your hand, if any.
export function createPack(){
  const amounts=new Map();   // supply name -> handfuls (firewood: pieces), in the order they were first picked up
  const P={amounts,selected:'',objects:[],holding:null,previous:'',nextId:1};
  P.have=name=>amounts.get(name)||0;
  P.list=()=>[...amounts.keys()].filter(k=>P.have(k)>0.001);
  const fix=()=>{const l=P.list();if(!l.includes(P.selected))P.selected=l[0]||''};
  P.add=(name,n)=>{if(n>0){amounts.set(name,P.have(name)+n);if(!P.selected)P.selected=name}};
  // `keep`: leave a used-up supply selected (the shaping bench, so the next block is never quietly something else)
  P.take=(name,n,keep=false)=>{const got=Math.min(n,P.have(name));amounts.set(name,P.have(name)-got);if(P.have(name)<=0.001)amounts.delete(name);if(!keep)fix();return got};
  // voxels broken, by material id, as supplies in handfuls
  P.gather=(counts,vs)=>{
    for(const [id,n] of Object.entries(counts)){const y=MATERIALS[id].yields;if(y)P.add(y,n*vs**3/HANDFUL)}
  };

  /* ---------- the pouch: one list of supplies, then objects ---------- */
  P.current=()=>P.holding?'o:'+P.holding.id:P.have(P.selected)>0.001?'m:'+P.selected:'';
  P.entries=()=>{
    const out=P.list().map(name=>({key:'m:'+name,name,amount:P.have(name)}));
    for(const o of P.objects)out.push({key:'o:'+o.id,object:o});
    if(P.objects.length&&!P.list().length)out.push({key:'',name:''});   // empty hands
    return out;
  };
  // take something from the pouch into your hands; remembers what was there before, for a quick swap back
  P.choose=key=>{
    const was=P.current();
    if(key.startsWith('m:')){const name=key.slice(2);if(P.have(name)<=0.001)return false;P.selected=name;P.holding=null}
    else if(key.startsWith('o:')){const o=P.objects.find(q=>q.id===+key.slice(2));if(!o)return false;P.holding=o}
    else P.holding=null;
    if(was!==P.current())P.previous=was;
    return true;
  };
  P.addObject=object=>{const o={...object,id:P.nextId++};P.objects.push(o);P.choose('o:'+o.id);return o};
  P.dropObject=o=>{P.objects=P.objects.filter(q=>q!==o);if(P.holding===o)P.holding=null;fix()};

  P.can=r=>Object.entries(r.needs).every(([k,n])=>P.have(k)>=n-1e-6);
  P.craft=r=>{
    if(!P.can(r))return false;
    for(const [k,n] of Object.entries(r.needs))P.take(k,n);
    if(r.gives.shape){const [mat]=Object.keys(r.needs);P.addObject(makeObject(starter(r.gives.shape,mat)).object)}   // (one material: no handle to tell apart)
    if(r.gives.supply){P.add(r.gives.supply,r.gives.n);P.selected=r.gives.supply;P.holding=null}
    return true;
  };
  return P;
}

/* ---------- the shaping bench ---------- */
// The piece being built: blocks cost supply and give it back. Every change goes through these, and `make` turns the blocks into an object.
// `solid` are the blocks that came onto the bench as one casting (or a broken-off head): no joints between them.
export function createShaper(){
  const H={cells:new Map(),solid:new Set(),handle:true};   // handle off: the starters give the head alone
  const empty=()=>{H.cells=new Map();H.solid=new Set()};
  H.put=(pack,k,name=pack.selected)=>{
    if(k==null||H.cells.has(k)||!buildable(name)||pack.have(name)<BLOCK.handfuls-1e-9)return false;
    pack.take(name,BLOCK.handfuls,true);H.cells.set(k,name);return true;
  };
  H.remove=(pack,k)=>{const name=H.cells.get(k);if(!name)return false;H.cells.delete(k);H.solid.delete(k);pack.add(name,BLOCK.handfuls);return true};
  H.clear=pack=>{const had=H.cells.size>0;for(const name of H.cells.values())pack.add(name,BLOCK.handfuls);empty();return had};
  // A starter shape in place of what is there: its head in the selected supply, its handle in wood when there is wood enough (else the same
  // stuff). Refused if there is not enough for it.
  H.fill=(pack,shape,name=pack.selected)=>{
    if(!buildable(name))return false;
    const back=m=>[...H.cells.values()].filter(q=>q===m).length*BLOCK.handfuls,spare=m=>pack.have(m)+back(m);
    const whole=H.handle||!handleBlocks(shape),handle=whole?handleBlocks(shape):0,head=starter(shape,name).size-handleBlocks(shape);
    const stick=handle&&name!=='wood'&&spare('wood')>=handle*BLOCK.handfuls-1e-9?'wood':name;
    const need=stick===name?head+handle:head;
    if(spare(name)<need*BLOCK.handfuls-1e-9)return false;
    H.clear(pack);
    const s=whole?starter(shape,name,stick):starterHead(shape,name);
    for(const m of s.values())pack.take(m,BLOCK.handfuls,true);
    H.cells=s;return true;
  };
  H.turn=way=>{
    if(!H.cells.size)return false;
    const t=turn(new Map([...H.cells].map(([k,m])=>[k,[m,H.solid.has(k)]])),way);
    H.cells=new Map([...t].map(([k,[m]])=>[k,m]));H.solid=new Set([...t].filter(([,v])=>v[1]).map(([k])=>k));
    return true;
  };
  // set a whole casting (or head) down on the bench as part of the piece, as high in the volume as it goes, so a handle can go under it
  H.place=(pack,obj)=>{
    const at=[...obj.cells.keys()].map(cellAt),dy=N-1-Math.max(...at.map(c=>c[1]));
    const moved=[...obj.cells].map(([k,m])=>{const [x,y,z]=cellAt(k);return[key(x,y+dy,z),m]});
    if(!at.length||moved.some(([k])=>H.cells.has(k)))return false;
    for(const [k,m] of moved){H.cells.set(k,m);H.solid.add(k)}
    pack.dropObject(obj);return true;
  };
  // wrap the piece in clay: the pattern comes back to the pouch and the mold goes into your hand. -> {why:'empty'|'big'|'clay'} or {object}
  H.mold=pack=>{
    if(!H.cells.size)return{why:'empty'};
    const w=wrapPattern(H.cells);
    if(!w)return{why:'big'};
    const own=[...H.cells.values()].filter(m=>m==='clay').length;
    if(pack.have('clay')+own*BLOCK.handfuls<w.shell.size*BLOCK.handfuls-1e-9)return{why:'clay'};
    H.clear(pack);pack.take('clay',w.shell.size*BLOCK.handfuls);
    return{object:pack.addObject({cells:w.shell,hits:1,fill:null,burning:false,mold:newMold(w.shell,w.cavity,w.out)})};
  };
  H.stats=()=>stats(H.cells,H.solid);
  // -> {why:'empty'|'pieces'} or {object,stats,own}; the object goes into the pouch and your hand. A hollow lump of clay is a mold.
  H.make=pack=>{
    const r=makeObject(H.cells,H.solid);
    if(!r.object)return r;
    if(isMoldShape(r.object.cells))r.object.mold=newMold(r.object.cells);
    const own=ownDesign(H.cells);
    empty();
    return{object:pack.addObject(r.object),stats:r.stats,own};
  };
  return H;
}

/* ---------- the crucible ---------- */
export const CRUCIBLE_CAP=40;   // atoms
// Handfuls go in one at a time (an element is one atom, a compound its formula) and come out, fused, as the same number of handfuls.
export function createCrucible(){
  const C={atoms:{},held:[],result:null};
  const total=a=>Object.values(a).reduce((v,n)=>v+n,0);
  const clear=()=>{C.atoms={};C.held.length=0};
  C.formula=()=>formulaOf(Object.entries(C.atoms));
  C.add=pack=>{
    const name=pack.selected,a=name&&atomsOf(name);
    if(!a||pack.have(name)<0.999||total(C.atoms)+total(a)>CRUCIBLE_CAP)return false;
    pack.take(name,1);C.held.push(name);C.result=null;
    for(const [s,n] of Object.entries(a))C.atoms[s]=(C.atoms[s]||0)+n;
    return true;
  };
  C.fuse=pack=>{
    if(C.held.length<2)return null;
    const r=combine(C.atoms),n=C.held.length;
    clear();C.result=r;
    pack.add(r.name,n);pack.selected=r.name;
    return r;
  };
  C.empty=pack=>{
    for(const name of C.held)pack.add(name,1);
    const had=C.held.length>0||!!C.result;
    clear();C.result=null;
    return had;
  };
  return C;
}
