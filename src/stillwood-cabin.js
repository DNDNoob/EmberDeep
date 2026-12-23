// The still wood's log cabin and the chase inside it. The wood (src/stillwood.js) decides where and when a cabin appears; this file owns the
// cabins it put up: building them in small slices, the walk in, the lock, the house, the hunt, the way out, and what is shared between players.
// The house plan, its walkable space and the hunt are pure (src/stillwood-cabin-plan.js); the models are in src/assets/cabin*.js.
// Cabins are rotated: the models and the plan are cabin-local (+z out of the front door, y=0 the floor); the walker is in world space.
import * as THREE from 'three';
import {CABIN,logCabinSteps} from './assets/cabin.js';
import {HATCH,cabinRoomSteps,warmCabinRooms,cabinPassageSteps,cabinDecoySteps,cabinPropSteps,cabinHatchSteps} from './assets/cabin-rooms.js';
import {rootwalkerModel} from './assets/creatures.js';
import {BODY,cabinPlan,roomOpenings,createCabinSpace,createCabinState,openLink,stepLinks,pickTrigger,createHunt,stepHunt,huntPose,
  validHuntPose,applyHuntPose,huntHits,HUNT_MODES,STRIKE} from './stillwood-cabin-plan.js';
import {clamp,lerp,smoothstep} from './lib/math.js';
import {mulberry32} from './lib/rng.js';
import {spotted} from './room-mobs.js';

const W=CABIN.w/2,DX=CABIN.doorX,PORCH=CABIN.porchD,FOOT=PORCH+CABIN.stepsD,BACK=-CABIN.d;
export const HERD=34,LOCK_AT=1.2,SHOWN=30;
const INNER_FRONT=-CABIN.wall-BODY,EYE=1.6;

/* ---------------------------------------------------------------- places (pure) */
export function cabinLocal(c,x,z){
  const dx=x-c.x,dz=z-c.z,cos=Math.cos(c.face),sin=Math.sin(c.face);
  return {x:dx*cos-dz*sin,z:dx*sin+dz*cos};
}
export function cabinWorld(c,x,z){
  const cos=Math.cos(c.face),sin=Math.sin(c.face);
  return {x:c.x+x*cos+z*sin,z:c.z-x*sin+z*cos};
}
// the ground kept clear for a cabin: walls, chimney, porch and steps; `pad` widens it (for a tree's crown)
// the worn way up to the front steps: trunks keep off it so the cabin is seen on the run in
export function onCabinWay(c,x,z){const l=cabinLocal(c,x,z);return l.z>5&&l.z<28&&Math.abs(l.x-DX)<2.6}
export function onCabinPad(c,x,z,pad=0){
  const p=cabinLocal(c,x,z);
  return Math.abs(p.x)<5.8+pad&&p.z>-9-pad&&p.z<6+pad;
}
export function cabinInside(c,x,z){
  const p=cabinLocal(c,x,z);
  return Math.abs(p.x)<W-CABIN.wall&&p.z<-CABIN.wall&&p.z>BACK+CABIN.wall;
}
export const cabinDoorWorld=(c,z=0)=>cabinWorld(c,DX,z);
// where a cabin would sit on this ground: floor just above the highest ground under it, how far the steps drop, and how uneven it is
export function cabinSite(c,ground){
  let lo=Infinity,hi=-Infinity;
  for(const x of [-5.4,-3,-1.3,0,2,4.6])for(const z of [-7.8,-5.3,-2.6,0,2.6,4.4]){
    const q=cabinWorld(c,x,z),h=ground(q.x,q.z);
    if(h<lo)lo=h;if(h>hi)hi=h;
  }
  const s=cabinWorld(c,DX,FOOT),foot=ground(s.x,s.z),y=Math.max(hi+0.12,foot+0.3),drop=y-foot;
  return {y,rise:clamp(drop,0.3,1.3),relief:hi-lo+Math.max(0,drop-1.3)*4};
}

// solids outside, cabin-local [minX,maxX,minZ,maxZ]
const WALLS=[
  [-W,DX-CABIN.doorW/2,-CABIN.wall,0],[DX+CABIN.doorW/2,W,-CABIN.wall,0],
  [-W,-W+CABIN.wall,BACK,0],[W-CABIN.wall,W,BACK,0],[-W,W,BACK,BACK+CABIN.wall],
  [-5.45,-W,-6.14,-4.46],                                              // chimney
  [-4.36,-2.58,2.41,2.51],[-0.02,4.36,2.41,2.51],                       // porch rails
  [-4.41,-4.31,0,2.46],[4.31,4.41,0,2.46],
  [-2.68,-2.48,2.36,2.56],[-0.12,0.08,2.36,2.56],[1.95,2.15,2.36,2.56],[4.26,4.46,2.36,2.56],[-4.46,-4.26,2.36,2.56],   // posts
  [0.55,1.45,0.9,1.8],[-4.08,-3.42,0.22,0.88],[2.5,4.15,0,0.55],        // rocking chair, rain barrel, woodpile
  [0.12,0.72,3.05,3.65],                                                 // chopping block
];
const DOOR=[DX-CABIN.doorW/2,DX+CABIN.doorW/2,-CABIN.wall,0];
function eject(p,[x0,x1,z0,z1],r){
  const a=x0-r,b=x1+r,c=z0-r,d=z1+r;
  if(p.x<=a||p.x>=b||p.z<=c||p.z>=d)return false;
  const l=p.x-a,rr=b-p.x,k=p.z-c,f=d-p.z,m=Math.min(l,rr,k,f);
  if(m===l)p.x=a;else if(m===rr)p.x=b;else if(m===k)p.z=c;else p.z=d;
  return true;
}
// walls, porch and furniture outside one cabin (shut: the front door too). body = {x,y,z} in world space.
export function cabinPush(body,c,shut,radius=BODY){
  const p=cabinLocal(c,body.x,body.z);
  if(Math.abs(p.x)>8||p.z>8||p.z<-11)return false;
  let moved=false;
  // too low to be on the porch: its sides are a wall (the steps are the way up)
  if((body.y??c.y)<c.y-0.45&&!(Math.abs(p.x-DX)<CABIN.stepsW/2&&p.z>PORCH-0.1))moved=eject(p,[-W,W,0,PORCH],radius)||moved;
  for(let pass=0;pass<2;pass++){
    for(const b of WALLS)moved=eject(p,b,radius)||moved;
    if(shut)moved=eject(p,DOOR,radius)||moved;
  }
  if(moved){const q=cabinWorld(c,p.x,p.z);body.x=q.x;body.z=q.z}
  return moved;
}
// the porch, steps and floor under a body outside (or null for the open ground)
export function cabinStand(c,x,z,y){
  const p=cabinLocal(c,x,z);
  if(Math.abs(p.x)<W&&p.z<=PORCH&&p.z>BACK){
    if(p.z<0||y===undefined||y>=c.y-0.5)return c.y;
    return null;
  }
  if(Math.abs(p.x-DX)<CABIN.stepsW/2&&p.z>PORCH&&p.z<FOOT)return c.y-c.rise*(p.z-PORCH)/CABIN.stepsD;
  return null;
}

/* ---------------------------------------------------------------- shared state (validated by the door-room host) */
const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
export function cabinHostEvent(m,id,shared,leader){
  const d=m.data;
  if(!Array.isArray(d)||!int(d[0],1e6))return false;
  if(m.kind==='ci'&&d.length===3&&int(d[1],1)&&int(d[2],1)){          // I am locked in cabin i / I am not (and whether I got out)
    const ci={...shared.ci};
    if(d[1])ci[id]=d[0];else delete ci[id];
    shared.ci=ci;
    if(d[2]&&!shared.out?.includes(d[0]))shared.out=[...shared.out??[],d[0]].slice(-8);
  }else if(m.kind==='cl'&&d.length===2&&int(d[1],15)){                  // I opened a passage
    const list=shared.cl??[];
    shared.cl=[...list,[d[0],d[1],(list.at(-1)?.[2]??0)+1]].slice(-6);
  }else if(m.kind==='ch'&&id===leader&&d.length===11&&int(d[1],65535)&&int(d[2],65535)&&validHuntPose(d.slice(3))){
    shared.ch={...shared.ch,[d[0]]:d};
    const keys=Object.keys(shared.ch);
    if(keys.length>4)delete shared.ch[keys.find(k=>+k!==d[0])];
  }else return false;
  return true;
}

const bits=set=>{let m=0;for(const i of set)m|=1<<i;return m};
const setOf=m=>{const s=new Set();for(let i=0;i<16;i++)if(m>>i&1)s.add(i);return s};

/* ---------------------------------------------------------------- the encounter */
// what shows past the broken front door: a foggy wood painted small, so that stretching it softens it
function foggyWood(){
  const w=128,h=200,cv=document.createElement('canvas'),R=mulberry32(5);cv.width=w;cv.height=h;
  const g=cv.getContext('2d'),sky=g.createLinearGradient(0,0,0,h);
  for(const [at,c] of [[0,'#8fa69c'],[0.34,'#cddacb'],[0.5,'#b4c3b0'],[0.57,'#66745a'],[0.75,'#3c452e'],[1,'#20261a']])sky.addColorStop(at,c);
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  // three ranks of trunks, each nearer one darker and wider, with fog between
  for(const [n,width,foot,color] of [[16,2,0.52,'rgba(120,142,126,0.55)'],[9,4,0.57,'rgba(78,96,80,0.75)'],[4,8,0.64,'rgba(36,44,32,0.92)']]){
    g.fillStyle=color;
    for(let i=0;i<n;i++){
      const x=(i+0.2+R()*0.6)/n*w,t=width*(0.6+R()*0.8),lean=(R()-0.5)*8,y=h*(foot+R()*0.04);
      g.beginPath();g.moveTo(x-t/2+lean,0);g.lineTo(x+t/2+lean,0);g.lineTo(x+t*0.8,y);g.lineTo(x-t*0.8,y);g.fill();
      for(let k=0;k<3;k++){const by=R()*h*0.38,dir=R()<0.5?-1:1;g.beginPath();g.moveTo(x+lean*0.5,by+t);g.lineTo(x+dir*(8+R()*14),by-6-R()*8);g.lineTo(x+lean*0.5,by+t*1.5);g.fill()}
    }
    const fog=g.createLinearGradient(0,h*0.27,0,h*0.62);
    fog.addColorStop(0,'rgba(205,218,203,0)');fog.addColorStop(0.75,'rgba(205,218,203,0.3)');fog.addColorStop(1,'rgba(205,218,203,0)');
    g.fillStyle=fog;g.fillRect(0,0,w,h);
  }
  for(let i=0;i<260;i++){const x=R()*w,y=h*(0.6+R()*0.4);g.fillStyle=R()<0.5?'rgba(20,28,14,0.6)':'rgba(96,112,68,0.5)';g.fillRect(x,y,1+R()*3,1+R()*2)}
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.6,4.2),new THREE.MeshBasicMaterial({map,fog:false,toneMapped:false,side:THREE.DoubleSide}));
  mesh.userData.dispose=()=>{map.dispose();mesh.geometry.dispose();mesh.material.dispose()};
  return mesh;
}

export function createCabins({group,scene,cam,renderer,o,A,finish,seed,low,ground,hemi,sun,trapped,report,clearAt=()=>true}){
  const list=[];                  // the specs the wood put up (shared with it): {x,z,face,i,y,rise,open}
  const homes=new Map();          // i -> the built cabin
  const calm=()=>!!o.fieldworkSurvey?.();
  const lead=()=>!A.party()||A.party().isLead;
  // a fixed set of lights: adding one later would recompile every shader in the wood
  const lights=[0,1,2].map(()=>{const l=new THREE.PointLight(0xffa85a,0,13,1.5);group.add(l);return {light:l,key:'',k:0}});
  group.traverse(x=>{if(x.isLight)x.layers.enable(2)});
  // the white-green of daylight at the top of the steps
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({color:0xe4f4d6,transparent:true,opacity:0,depthTest:false,depthWrite:false,fog:false,toneMapped:false}));
  veil.renderOrder=999;veil.frustumCulled=false;veil.visible=false;veil.layers.enable(2);group.add(veil);
  // splinters and dust: one instanced mesh, thrown about when something gives way
  const BITS=low?70:150;
  const debris=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0xffffff}),BITS);
  debris.frustumCulled=false;debris.layers.enable(2);group.add(debris);
  const bit=Array.from({length:BITS},()=>({life:0,p:new THREE.Vector3(),v:new THREE.Vector3(),r:new THREE.Euler(),w:new THREE.Vector3(),s:new THREE.Vector3(),floor:0}));
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),ZERO=new THREE.Matrix4().makeScale(0,0,0),tint=new THREE.Color();
  for(let i=0;i<BITS;i++){debris.setMatrixAt(i,ZERO);debris.setColorAt(i,tint.set(0x6a4a2c))}
  let nextBit=0;const R=mulberry32(seed^0x5eed);
  function burst(C,x,y,z,n,{spread=2.4,up=1.6,dx=0,dz=0,color=0x8a6a44,size=1,floor=0,life=2.6}={}){
    for(let k=0;k<n;k++){
      const i=nextBit++%BITS,b=bit[i],w=cabinWorld(C.spec,x,z),q=cabinWorld(C.spec,x+dx,z+dz);
      b.life=life*(0.6+R()*0.6);b.floor=C.spec.y+floor;
      b.p.set(w.x+(R()-0.5)*0.9,C.spec.y+y+(R()-0.5)*0.9,w.z+(R()-0.5)*0.9);
      b.v.set((q.x-w.x)+(R()-0.5)*spread,R()*up,(q.z-w.z)+(R()-0.5)*spread);
      b.r.set(R()*6,R()*6,R()*6);b.w.set((R()-0.5)*12,(R()-0.5)*12,(R()-0.5)*12);
      b.s.set(0.03+R()*0.05,0.015+R()*0.03,0.08+R()*R()*0.5).multiplyScalar(size);
      debris.setColorAt(i,tint.set(color).multiplyScalar(0.7+R()*0.6));
    }
    debris.instanceColor.needsUpdate=true;
  }
  function stepDebris(dt){
    let dirty=false;
    bit.forEach((b,i)=>{
      if(b.life<=0)return;
      dirty=true;b.life-=dt;
      if(b.life<=0){debris.setMatrixAt(i,ZERO);return}
      if(b.p.y>b.floor+0.02){
        b.v.y-=9*dt;b.p.addScaledVector(b.v,dt);
        b.r.x+=b.w.x*dt;b.r.y+=b.w.y*dt;b.r.z+=b.w.z*dt;
      }else{b.p.y=b.floor+0.02;b.r.x=b.r.z=0}
      debris.setMatrixAt(i,M.compose(b.p,Q.setFromEuler(b.r),b.s));
    });
    if(dirty)debris.instanceMatrix.needsUpdate=true;
  }

  // one monster serves every cabin, since only the house you are in ever shows one. It is built as the room opens (behind the
  // fade), because its largest piece is far too slow to build in a frame of play.
  const beast=rootwalkerModel();beast.scale.setScalar(BEAST_SCALE);beast.visible=false;beast.traverse(x=>x.layers.enable(2));
  // Likewise the painted atlas, the largest texture a cabin draws with: painted and uploaded now. Its shaders and the monster's are
  // then compiled one a frame on tiny hidden meshes, long before any cabin is in sight.
  const warm=[],warming=[],samples=[],speck=new THREE.BoxGeometry(0.01,0.01,0.01);
  {
    const steps=warmCabinRooms(),n=speck.attributes.position.count;let r;while(!(r=steps.next()).done);
    speck.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3),3));
    speck.setAttribute('aPat',new THREE.BufferAttribute(new Float32Array(n),1));
    const seen=new Set();
    beast.traverse(x=>{if(x.isMesh&&!x.isInstancedMesh&&!seen.has(x.material)){seen.add(x.material);warm.push(x)}});
    for(const material of Object.values(r.value)){
      const m=new THREE.Mesh(speck,material);m.visible=false;m.layers.enable(2);group.add(m);samples.push(m);warm.push(m);seen.add(material);
    }
    for(const material of seen)for(const k of ['map','bumpMap'])if(material[k])renderer.initTexture(material[k]);
  }

  /* ---------- building, a few milliseconds at a time ---------- */
  const stats={longest:0,longestName:'',built:0};
  const layer=obj=>{obj.traverse(x=>x.layers.enable(2));return obj};
  const compiling=(C,obj)=>{const p=o.compile?.(obj,cam,scene);if(p)C.pending.push(p);return p};
  function createHome(spec){
    const root=new THREE.Group();root.position.set(spec.x,spec.y,spec.z);root.rotation.y=spec.face;group.add(root);
    const C={spec,root,plan:null,space:null,state:createCabinState(),solid:{open:new Set(),broken:new Set()},hunt:null,model:null,beast:null,
      rooms:[],passages:[],hatch:null,queue:[],made:new Set(),ready:false,shut:0,door:1,glow:0.75,seen:{mode:'outside',broken:0,open:0,x:0,z:0,walked:0,beat:0,age:0},
      empty:0,publish:0,fresh:true,pending:[],gait:0,breached:false,summoned:false,lowK:1};
    const seedC=(Math.imul(seed|0,31)+spec.i*977)>>>0;
    const task=(name,fn)=>C.queue.push({name,fn});
    const objs=id=>(C.rooms[id]??={objs:[]}).objs;
    const add=(obj,to,at,ry=0)=>{
      if(at)obj.position.set(at[0],at[1],at[2]);obj.rotation.y=ry;obj.visible=false;layer(obj);root.add(obj);to?.push(obj);return obj;
    };
    const room=id=>{
      const r=C.plan.rooms[id];
      task('room '+r.kind,function*(){
        const m=add(yield* cabinRoomSteps(r,{openings:roomOpenings(C.plan,id),low}),objs(id));C.rooms[id].model=m;
      });
      r.decoys.forEach((k,n)=>task('decoy '+k.type,function*(){
        const m=yield* cabinDecoySteps(k.type,{seed:seedC+id*7+n,kind:r.kind});
        (C.rooms[id].decoys??=[])[n]=add(m,objs(id),[k.x,r.y,k.z],k.ry);
      }));
      r.props.forEach((p,n)=>task('prop '+p.id,function*(){add(yield* cabinPropSteps(p.id,{seed:seedC+id*11+n}),objs(id),[p.x,r.y,p.z],p.ry)}));
    };
    const passage=l=>task('passage '+l.type,function*(){
      const r=C.plan.rooms[l.a],m=yield* cabinPassageSteps(l.type,{len:l.len,width:l.width,seed:seedC+l.id,low:l.low,kind:r.kind});
      C.passages[l.id]={obj:add(m,null,[l.x,r.y,l.z],l.ry),open:0,broken:0,link:l};
    });
    // one material at a time: each may mean a new shader program
    const compile=()=>task('compile',function*(){
      const first=[];
      for(const part of [root,beast])part.traverse(x=>{const key=x.isMesh&&x.material.uuid+!!x.isInstancedMesh;if(key&&!C.made.has(key)){C.made.add(key);first.push(x)}});
      for(const mesh of first){compiling(C,mesh);yield}
    });
    // it shows once its shader is ready (or after a moment, whatever the driver says), so it never arrives with a stall
    task('exterior',function*(){
      C.model=layer(yield* logCabinSteps({low,seed:spec.i,rise:spec.rise}));C.model.visible=false;root.add(C.model);C.showAt=time+1.5;
      compiling(C,C.model)?.then(()=>{C.showAt=0});
    });
    task('plan',function*(){
      const plan=cabinPlan(seedC);yield;
      const space=createCabinSpace(plan);yield;
      C.plan=plan;C.space=space;C.hunt=createHunt(plan,seedC);
      room(0);
      for(const l of C.plan.links)if(l.a===0||l.b===0)passage(l);
      task('parlor ready',()=>{C.ready=true});
      compile();
      for(let id=1;id<C.plan.rooms.length;id++)room(id);
      for(const l of C.plan.links)if(l.a!==0&&l.b!==0)passage(l);
      task('hatch',function*(){const e=C.plan.exit;C.hatch=add(yield* cabinHatchSteps(),objs(e.room),[e.x,C.plan.rooms[e.room].y,e.z],e.ry)});
      task('daylight',()=>{
        // daylight behind the broken front door (the wood itself is not drawn from indoors)
        C.sky=add(foggyWood(),null,[DX,0.9,1.7]);
      });
      compile();
      task('done',()=>{C.all=true});
    });
    return C;
  }
  // a task is one builder call; a generator one is taken a step at a time, staying at the head of the queue until it ends
  function runTask(C){
    const t=C.queue[0],t0=performance.now();
    if(!t.steps){const r=t.fn();if(r?.next)t.steps=r}
    if(!t.steps||t.steps.next().done)C.queue.splice(C.queue.indexOf(t),1);
    const ms=performance.now()-t0;stats.built++;
    if(ms>stats.longest){stats.longest=ms;stats.longestName=t.name}
  }
  // at least one builder call, then more while there is time in this frame
  function pump(ms,first){
    const t0=performance.now();
    const order=first?[first,...[...homes.values()].filter(C=>C!==first)]:[...homes.values()];
    let ran=0;
    for(const C of order){
      // the frame a cabin is put up already pays for the ground being cleared round it: building starts on the next
      if(C.fresh){C.fresh=false;continue}
      while(C.queue.length){
        // a compile step can be a long one, so it gets a frame to itself
        if(ran&&C.queue[0].name==='compile')return;
        runTask(C);ran++;
        if(performance.now()-t0>=ms)return;
      }
    }
  }
  const until=(C,done)=>{while(!done()&&C.queue.length)runTask(C)};
  const parlorNow=C=>until(C,()=>C.ready);
  const allNow=C=>until(C,()=>C.all);
  function disposeHome(C){
    C.queue.length=0;
    const all=[...C.rooms.flatMap(r=>r?.objs??[]),...C.passages.map(p=>p?.obj),C.model,C.sky].filter(Boolean);
    if(beast.parent===C.root)C.root.remove(beast);
    group.remove(C.root);
    // a material may not be freed while its shader is still compiling in the background (three.js trips over it)
    Promise.all(C.pending).then(()=>{
      for(const obj of all){
        obj.removeFromParent();
        if(obj.userData.dispose)obj.userData.dispose();else{obj.geometry?.dispose();obj.material?.dispose?.()}
      }
    });
  }

  /* ---------- where the player is ---------- */
  let me=null;      // locked in: {C,t,hit,swing,exit,bar,roomId,press,rage}
  let watch=null;   // a watcher's copy of the other player's house
  let near=null;    // the nearest cabin outside
  const out=new Set();          // cabins someone has got out of
  let ci={};                    // who is locked in which cabin (shared)
  let seenAsk=0,sharedHunts={},forgetAt=0;
  const warned=new Set();       // friends already counted as locked in (the Rootwalker goes in with them)
  let rage=null,shakeK=0,fadeOut=0,veilK=0,time=0,view=null,aimed=false;
  const peersIn=i=>{
    const found=[],peers=o.roomPeers?.();
    for(const [id,{pose,at}] of peers||[])if(ci[id]===i&&performance.now()-at<2000&&id!==o.roomMe?.())found.push({id,pose});
    return found;
  };
  const occupied=i=>me?.C.spec.i===i||peersIn(i).length>0;
  const spent=i=>out.has(i)&&!occupied(i);
  const house=()=>me&&me.t>0.25?me.C:watch?.locked?watch.C:null;

  /* ---------- in and out of the house's own look: the wood is simply not drawn (another camera layer, so no light count ever changes) ---------- */
  function setView(C){
    if((view?.C??null)===C)return;
    if(view){
      cam.layers.mask=view.mask;scene.background.copy(view.bg);scene.fog.color.copy(view.fog);scene.fog.density=view.density;
      hemi.color.copy(view.hc);hemi.groundColor.copy(view.hg);hemi.intensity=view.hi;sun.intensity=view.si;
      view=null;
    }
    if(!C)return;
    view={C,mask:cam.layers.mask,bg:scene.background.clone(),fog:scene.fog.color.clone(),density:scene.fog.density,
      hc:hemi.color.clone(),hg:hemi.groundColor.clone(),hi:hemi.intensity,si:sun.intensity};
    group.traverse(x=>{if(x.isLight)x.layers.enable(2)});
    cam.layers.set(2);
    scene.background.set(0x070605);scene.fog.color.set(0x0b0a0b);scene.fog.density=0.018;
    hemi.color.set(0xaab6cc);hemi.groundColor.set(0x4a3c34);hemi.intensity=1.8;sun.intensity=0.05;
  }

  /* ---------- sounds ---------- */
  const listener=()=>({x:cam.position.x,y:cam.position.y,z:cam.position.z});
  function loud(C,x,y,z,reach=26){
    const w=cabinWorld(C.spec,x,z),e=listener();
    return clamp(1-Math.hypot(w.x-e.x,C.spec.y+y+1-e.y,w.z-e.z)/reach,0,1);
  }
  const heavy=(C,x,y,z,k)=>{const v=loud(C,x,y,z,18);shakeK=Math.max(shakeK,k*v)};
  // everything heard and seen of the monster comes from its pose, so the leader, a follower and a watcher all get the same
  function cues(C,dt){
    const h=C.hunt,s=C.seen,broken=bits(C.state.broken);
    const at=(name,x=h.x,y=h.y,z=h.z,min=0.14)=>o.snd(name,{v:Math.max(min,loud(C,x,y,z))});
    if(h.mode!==s.mode){
      s.beat=0;
      if(h.mode==='breach'){
        o.snd('cabinBreach');shakeK=Math.max(shakeK,1);C.breached=true;
        burst(C,DX,1.4,-0.4,BITS*0.6|0,{spread:3.5,up:3.5,dz:-3.2,color:0x8a6a44,size:1.3});
      }else if(h.mode==='hunt'&&s.mode==='breach'){at('cabinRoar',h.x,h.y,h.z,0.6);heavy(C,h.x,h.y,h.z,0.7)}
      else if(h.mode==='strike')at('cabinSwipe');
      else if(h.mode==='recoil')at('cabinRoar');
      else if(h.mode==='smash')at('cabinRoar',h.x,h.y,h.z,0.3);
      s.mode=h.mode;
    }
    if(h.mode==='outside'&&h.age>0){
      if((s.beat-=dt)<=0){
        s.beat=lerp(1.9,0.55,clamp(h.age/11,0,1));
        at('cabinPound',DX,1,0,0.45);heavy(C,DX,1,0,0.55);C.pounded=0.5;
        burst(C,DX,2.6,-0.5,5,{spread:0.5,up:0,color:0x776650,size:0.35,life:1.4});
      }
    }else if(h.mode==='smash'&&h.link>=0){
      const l=C.plan.links[h.link],room=C.plan.rooms[h.node]??C.plan.rooms[l.b];
      if((s.beat-=dt)<=0){
        s.beat=0.62;
        const end=Math.hypot(h.x-l.x,h.z-l.z)<Math.hypot(h.x-l.far.x,h.z-l.far.z)?l:l.far;
        at('cabinSmash',end.x,room.y,end.z,0.18);heavy(C,end.x,room.y,end.z,0.5);
        burst(C,end.x,room.y+2.5,end.z,7,{spread:1,up:0.2,color:0x8a7a60,size:0.4,floor:room.y,life:1.6});
        burst(C,l.x,C.plan.rooms[l.a].y+1.1,l.z,4,{spread:2,up:1.2,floor:C.plan.rooms[l.a].y,size:0.6,life:1.4});
      }
    }
    for(const l of C.plan.links){
      const bit=1<<l.id;
      if(broken&bit&&!(s.broken&bit)){
        const y=C.plan.rooms[l.a].y;
        at('cabinSplinter',l.x,y,l.z,0.3);heavy(C,l.x,y,l.z,0.9);
        const inX=Math.sin(l.ry),inZ=Math.cos(l.ry);
        burst(C,l.x+inX*0.4,y+1.2,l.z+inZ*0.4,BITS*0.45|0,{spread:3,up:2.6,dx:inX*2,dz:inZ*2,floor:y,size:1.2});
      }
    }
    const openNow=bits(C.state.open);
    for(const l of C.plan.links){
      const bit=1<<l.id;
      if(!(openNow&bit)===!(s.open&bit)||broken&bit)continue;
      const y=C.plan.rooms[l.a].y,name=l.type==='bookcase'||l.type==='fireplace'?'cabinGrind':'cabinCreak';
      if(openNow&bit)o.snd(name,{v:Math.max(0.1,loud(C,l.x,y,l.z,16))});
      else{const v=loud(C,l.x,y,l.z,14);if(v>0.05)o.snd('cabinThud')}
    }
    s.broken=broken;s.open=openNow;
    const d=Math.hypot(h.x-s.x,h.z-s.z);
    if(d<3&&h.mode!=='outside'&&(s.walked+=d)>1.35){s.walked=0;at('cabinStep',h.x,h.y,h.z,0.08);heavy(C,h.x,h.y,h.z,0.18)}
    s.x=h.x;s.z=h.z;
  }

  /* ---------- the shared simulation of one occupied cabin ---------- */
  function localPlayer(C,body){const p=cabinLocal(C.spec,body.x,body.z);return {x:p.x,y:body.y-C.spec.y,z:p.z,crouched:body.crouched}}
  function simulate(C,dt,body){
    const others=peersIn(C.spec.i),mine=me?.C===C&&!me.exit;
    if(!mine&&!others.length&&me?.C!==C){
      if((C.empty+=dt)>6&&(C.hunt.mode!=='outside'||C.hunt.age))reset(C);
      return false;
    }
    // nobody had been in for a while: whatever the thing was doing then, it starts again from outside
    if(C.empty>3&&C.hunt.mode!=='outside'&&lead())reset(C);
    C.empty=0;
    if(lead()){
      if(C.follower){C.follower=false;C.hunt.node=Math.max(0,C.space.room(C.hunt.x,C.hunt.z))}
      const players=others.map(({id,pose})=>({id,...localPlayer(C,{x:pose[0],y:pose[1],z:pose[2]})}));
      if(mine)players.push({id:o.roomMe?.()??'me',...localPlayer(C,body)});
      // small slices: the monster must not step through a doorway on a long frame
      const n=Math.max(1,Math.ceil(dt/0.05));
      for(let k=0;k<n;k++){
        stepLinks(C.plan,C.state,dt/n,players,C.hunt);
        C.space.state=C.state;
        stepHunt(C.hunt,dt/n,{players,space:C.space,state:C.state});
      }
      if(A.party()&&(C.publish-=dt)<=0){
        C.publish=0.15;
        o.roomEvent('ch',[C.spec.i,bits(C.state.open),bits(C.state.broken),...huntPose(C.hunt)]);
      }
    }else{
      C.follower=true;
      const d=sharedHunts[C.spec.i];
      // what the leader last said before I went in may be from an earlier chase: wait for something newer
      if(C.stale&&JSON.stringify(d)!==C.stale)C.stale=null;
      if(d&&!C.stale){
        C.state.broken=setOf(d[2]);
        const open=setOf(d[1]);
        // what I just opened stays open until the leader has heard of it
        for(const [id,t] of C.asked??[])if(time-t<1.2)open.add(id);else C.asked.delete(id);
        C.state.open=open;for(const id of open)C.state.used.add(id);
        applyHuntPose(C.hunt,d.slice(3),dt);
      }
    }
    return true;
  }
  function reset(C){
    C.state=createCabinState();C.space.state=C.state;C.hunt=createHunt(C.plan,C.hunt.seed);C.breached=false;C.empty=0;
    C.seen={mode:'outside',broken:0,open:0,x:0,z:0,walked:0,beat:0,age:0};
    if(A.party()&&lead())o.roomEvent('ch',[C.spec.i,0,0,...huntPose(C.hunt)]);
  }

  /* ---------- posing what is built ---------- */
  function visibleRooms(C,p){
    const rooms=new Set(),id=C.space.room(p.x,p.z),here=C.space.link(p.x,p.z,p.y);
    if(here>=0){rooms.add(C.plan.links[here].a);rooms.add(C.plan.links[here].b)}
    if(id>=0)rooms.add(id);
    if(!rooms.size)rooms.add(0);
    const base=new Set(rooms);
    for(const l of C.plan.links){
      if(!C.state.open.has(l.id)&&!C.state.broken.has(l.id)&&!(C.passages[l.id]?.open>0.01))continue;
      if(base.has(l.a))rooms.add(l.b);if(base.has(l.b))rooms.add(l.a);
    }
    return rooms;
  }
  function poseHome(C,dt,body,inHouse,shown){
    if(!C.model)return;
    const h=C.hunt,locked=inHouse;
    if(!C.model.visible&&!(time<C.showAt))C.model.visible=true;
    const isSpent=spent(C.spec.i);
    // the door: open while the place is waiting; shut behind whoever is inside (but it still opens for a friend on the step)
    let door=isSpent?0:1;
    if(!isSpent&&!calm()&&!locked){
      const d=body&&(()=>{const q=cabinDoorWorld(C.spec,1);return Math.hypot(body.x-q.x,body.z-q.z)})();
      if(peersIn(C.spec.i).length&&!(d<3.2))door=0;
    }
    if(me?.C===C)door=0;
    if(watch?.C===C&&watch.locked)door=0;
    // it never swings shut on somebody who is standing in the way
    const at=body&&!me&&!A.watching&&cabinLocal(C.spec,body.x,body.z);
    C.doorway=!!at&&Math.abs(at.x)<W-CABIN.wall&&at.z<0.15&&at.z>BACK;
    if(C.doorway)door=1;
    if(h&&C.breached&&(locked||me?.C===C))door=1;
    C.door+=(door-C.door)*Math.min(1,dt*(door?9:22));
    const inside=me?.C===C||watch?.C===C&&watch.locked;
    C.shut=clamp(C.shut+((inside||occupied(C.spec.i)||isSpent)?dt:-dt)/0.25,0,1);
    C.pounded=Math.max(0,(C.pounded||0)-dt);
    C.model.userData.pose(time,{open:C.door,shut:C.shut,glow:isSpent?0:inside?0.45:0.8,
      shake:C.pounded?C.pounded*2:0,smoke:isSpent||inHouse?0:1,inside:locked});
    if(!C.plan)return;
    let rooms=null;
    if(locked)rooms=visibleRooms(C,shown);
    else if(!isSpent&&body&&Math.hypot(body.x-C.spec.x,body.z-C.spec.z)<SHOWN)rooms=new Set([0]);
    C.visible=rooms;
    C.rooms.forEach((r,id)=>{
      if(!r)return;
      const on=!!rooms?.has(id);
      for(const x of r.objs)x.visible=on;
      if(on&&r.model)r.model.userData.pose(time,{shake:locked?clamp(shakeK*1.5,0,1):0});
    });
    for(const p of C.passages){
      if(!p)continue;
      const l=p.link,on=!!rooms&&(rooms.has(l.a)||locked&&rooms.has(l.b));
      const broken=C.state.broken.has(l.id);
      p.open=clamp(p.open+(C.state.open.has(l.id)||broken?dt:-dt)/0.6,0,1);
      p.broken=broken?1:0;
      p.obj.visible=on;
      if(on)p.obj.userData.pose(time,{open:p.open,broken:p.broken});
    }
    C.solid.open=new Set(C.passages.filter(p=>p&&p.open>=0.6).map(p=>p.link.id));C.solid.broken=C.state.broken;
    if(C.hatch?.visible)C.hatch.userData.pose(time,{bar:me?.C===C?me.barShown:watch?.C===C?watch.bar/3:out.has(C.spec.i)?1:0,open:me?.C===C?me.openShown:watch?.C===C&&watch.bar>=3?1:0});
    for(const [n,use] of C.rattles??[]){
      const k=Math.max(0,use-dt*1.5);n.userData.pose(time,{use:k});
      if(k)C.rattles.set(n,k);else C.rattles.delete(n);
    }
    if(locked&&beast.parent!==C.root)C.root.add(beast);
    C.beast=locked?beast:null;
    poseBeast(C,dt,locked);
  }
  function poseBeast(C,dt,locked){
    const b=C.beast,h=C.hunt;
    if(C.sky)C.sky.visible=locked&&C.breached;
    if(!b)return;
    b.visible=locked&&h.mode!=='outside'&&h.mode!=='gone';
    if(!b.visible)return;
    const pace=clamp(h.speed/5,0,1);
    C.gait+=dt*(0.25+pace*1.5);
    // one clear wind-up and sweep for a strike, both arms up and down for a smash, thrown back after a blow
    let strike=0,smash=0,rear=0;
    const ease=v=>{const k=clamp(v,0,1);return k*k*(3-2*k)},swing=k=>k<0.55?-ease(k/0.55):k<0.72?-1+2*(k-0.55)/0.17:1-ease((k-0.72)/0.28);
    if(h.mode==='strike')strike=h.age<STRIKE.from?-ease(h.age/STRIKE.from):h.age<STRIKE.to?2*ease((h.age-STRIKE.from)/(STRIKE.to-STRIKE.from))-1:1-ease((h.age-STRIKE.to)/(STRIKE.time-STRIKE.to));
    else if(h.mode==='smash')smash=swing(((h.age+0.42)%0.62)/0.62);
    else if(h.mode==='recoil')rear=ease(h.age/0.2)*(1-ease((h.age-1)/0.4));
    b.userData.pose(C.gait,{pace:h.mode==='smash'?0:pace,strike,awake:1,stoop:1,smash,rear});
    // under a low lintel it goes down nearly flat
    const id=C.space.link(h.x,h.z,h.y),lowK=id<0?1:C.plan.links[id].low?0.5:0.82;
    C.lowK+=(lowK-C.lowK)*Math.min(1,dt*7);
    // and it draws its arms in to get through a passage
    const slim=BEAST_SCALE*Math.min(1,0.45+0.55*C.lowK);
    b.position.set(h.x,h.y,h.z);b.rotation.y=h.yaw;
    b.scale.set(slim,BEAST_SCALE*C.lowK,BEAST_SCALE);
  }

  /* ---------- lamps ---------- */
  const want=[];
  const lamp=(key,C,x,y,z,intensity,color=0xffca94,distance=13)=>{const q=cabinWorld(C.spec,x,z);want.push({key:C.spec.i+':'+key,x:q.x,y:C.spec.y+y,z:q.z,intensity,color,distance})};
  function light(dt,inHouse,shown){
    want.length=0;
    if(inHouse&&inHouse.plan){
      const C=inHouse,here=C.space.room(shown.x,shown.z),link=C.space.link(shown.x,shown.z,shown.y);
      const lampsOf=id=>C.rooms[id]?.model?.userData.lamps??C.plan.rooms[id].lights;
      const id=here>=0?here:link>=0?C.plan.links[link].a:0;
      const add=(r,n,k)=>{const p=lampsOf(r)[n];if(p)lamp(r+'.'+n,C,p[0],p[1]-0.3,p[2],k)};
      add(id,0,14);
      // the way out, the broken front door, a room seen through an open passage, the hearth
      if(C.plan.exit.room===id&&me?.openShown>0){const e=C.plan.exit;lamp('sky',C,e.x+Math.sin(e.ry)*1.3,C.plan.rooms[id].y+2.3,e.z+Math.cos(e.ry)*1.3,16*me.openShown,0xcfe4ff)}
      if(C.breached&&id===0)lamp('door',C,DX,1.9,-0.5,14,0xd6ecd8);
      const next=C.plan.links.filter(l=>(l.a===id||l.b===id)&&(C.state.open.has(l.id)||C.state.broken.has(l.id)||link===l.id))
        .sort((a,b)=>Math.hypot(a.x-shown.x,a.z-shown.z)-Math.hypot(b.x-shown.x,b.z-shown.z)).map(l=>l.a===id?l.b:l.a);
      // the room through the nearest open way comes before this room's second lamp
      if(next.length)add(next[0],0,12);
      add(id,1,11);
      for(const n of next.slice(1))add(n,0,11);
      if(id===0&&!C.breached)lamp('hearth',C,-3.4,0.9,-5.3,7,0xff7a2a,9);
      if(want.length<3){const r=C.plan.rooms[id];lamp('fill'+id,C,(r.x0+r.x1)/2,r.y+1.7,r.z1-1.1,5,0xffd6b0,10)}
    }else if(near&&!spent(near.spec.i)){
      const C=near;
      lamp('lantern',C,DX+1.15,2,0.55,5,0xffb060,9);
      lamp('hearth',C,-3.4,0.9,-5.3,8,0xff8a35,10);
      lamp('parlor',C,0.5,2.2,-3.6,9,0xffa85a,11);
    }
    const chosen=want.slice(0,3),free=[];
    for(const L of lights){const w=chosen.find(w=>w.key===L.key);if(w){chosen.splice(chosen.indexOf(w),1);L.want=w}else{L.want=null;free.push(L)}}
    for(const w of chosen){const L=free.shift();L.key=w.key;L.want=w;L.k=0.25}
    for(const L of lights){
      const w=L.want;
      if(!w){L.light.intensity=0;L.key='';continue}
      L.k=Math.min(1,L.k+dt*4);
      L.light.position.set(w.x,w.y,w.z);L.light.color.set(w.color);L.light.distance=w.distance;
      L.light.intensity=w.intensity*L.k*(1+0.05*Math.sin(time*9+w.x)+0.03*Math.sin(time*23+w.z));
    }
  }

  /* ---------- the lock, the hands and the way out ---------- */
  function lock(C,body){
    parlorNow(C);
    if(C.hunt.mode==='gone'||C.hunt.mode!=='outside'&&!peersIn(C.spec.i).length)reset(C);
    C.stale=lead()?null:JSON.stringify(sharedHunts[C.spec.i]);
    me={C,t:0,hit:0,swing:false,exit:null,bar:0,barShown:0,openShown:0,press:true,seen:false,hud:''};
    o.snd('cabinSlam');shakeK=0.6;C.stage=0;
    o.actPrompt?.(false);
    if(A.party())o.roomEvent('ci',[C.spec.i,1,0]);
    trapped();
  }
  function use(hit){
    const C=me.C;
    if(hit.kind==='link'){
      openLink(C.state,hit.id);
      o.snd('cabinLatch');
      if(A.party()&&!lead()){(C.asked??=new Map()).set(hit.id,time);o.roomEvent('cl',[C.spec.i,hit.id])}
    }else if(hit.kind==='decoy'){
      const id=C.space.room(me.at.x,me.at.z),k=C.plan.rooms[id].decoys[hit.id],model=C.rooms[id].decoys?.[hit.id];
      if(model)(C.rattles??=new Map()).set(model,1);
      o.snd(k.type==='clock'?'cabinChime':k.type==='door'||k.type==='fireplace'?'cabinThud':'cabinRattle');
    }else if(me.bar<3){
      me.bar++;o.snd(me.bar<3?'cabinHatchBar':'cabinHatch');
      shakeK=Math.max(shakeK,0.15);
    }
  }
  function leave(walker,S){
    const C=me.C,i=C.spec.i;
    me=null;out.add(i);
    if(A.party())o.roomEvent('ci',[i,0,1]);
    // out behind the cabin, on the first spot with no trunk or stone on it
    const spots=[[0,-3.2],[-1.8,-3],[1.8,-3],[0,-2.3],[-3.6,-2.6],[3.6,-2.6],[0,-1.4]].map(([x,z])=>cabinWorld(C.spec,x,BACK+z));
    const p=spots.find(q=>clearAt(q.x,q.z))??spots[0],b=walker.b;
    Object.assign(b,{x:p.x,z:p.z,y:ground(p.x,p.z),vx:0,vy:0,vz:0,crouchBlend:0,crouched:false});
    S.yaw=-C.spec.face;S.pitch=0;
    setView(null);
    for(const home of homes.values())home.root.visible=true;
    fadeOut=1;o.hud('');o.actPrompt?.(false);
    o.achieve?.('cabinEscape');
    rage={C,t:0,n:0};
  }
  function stepMe(dt,input,{walker,S,eye,dir,live}){
    const C=me.C,body=walker.b,p=localPlayer(C,body);
    me.t+=dt;me.hit=Math.max(0,me.hit-dt);me.at=p;
    if(me.t>0.12&&!C.stage){C.stage=1;o.snd('cabinShutters')}
    if(me.t>0.5&&C.stage===1){C.stage=2;o.snd('cabinBar')}
    me.barShown+=(me.bar/3-me.barShown)*Math.min(1,dt*9);
    me.openShown=clamp(me.openShown+(me.bar>=3&&me.barShown>0.97?dt/0.8:0),0,1);
    const press=!!input.press,fresh=press&&!me.press;me.press=press;
    aimed=false;
    if(!me.exit){
      const eyeL={...cabinLocal(C.spec,eye[0],eye[2]),y:eye[1]-C.spec.y};
      const yaw=S.yaw+C.spec.face,dirL=[Math.sin(yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(yaw)*Math.cos(S.pitch)];
      const hit=live?pickTrigger(C.plan,C.state,[eyeL.x,eyeL.y,eyeL.z],dirL,C.space.room(p.x,p.z)):null;
      if(hit&&!(hit.kind==='exit'&&me.bar>=3)){aimed=true;if(fresh){allNow(C);use(hit)}}
      // up the storm steps once the doors stand open
      const e=C.plan.exit;
      if(me.openShown>0.6&&C.space.room(p.x,p.z)===e.room){
        const ix=Math.sin(e.ry),iz=Math.cos(e.ry),dx=p.x-e.x,dz=p.z-e.z,along=dx*ix+dz*iz,across=dx*iz-dz*ix;
        const v=cabinLocal({x:0,z:0,face:C.spec.face},body.vx,body.vz);
        if(Math.abs(across)<HATCH.width/2+0.15&&along<HATCH.front+0.5&&(v.x*ix+v.z*iz<-1||input.my<-0.4&&dirL[0]*ix+dirL[2]*iz<-0.5))
          me.exit={t:0,from:{x:p.x,z:p.z,y:p.y},to:{x:e.x+ix*(HATCH.top-0.3),z:e.z+iz*(HATCH.top-0.3),y:C.plan.rooms[e.room].y+HATCH.rise+0.25}};
      }
      // the monster's swing
      if(C.hunt.mode!=='strike')me.swing=false;
      if(!me.swing&&me.hit===0&&huntHits(C.hunt,p)){
        me.swing=true;me.hit=2.6;shakeK=1;o.hurtFx?.();o.rumble?.(170,0.7,0.35);
        if(o.damage?.()){finish({k:'dead',why:'stillwood'});return true}
      }
      if(live&&!me.seen&&C.beast?.visible&&spotted(eye,dir,[C.beast.getWorldPosition(tmp).x,tmp.y+1.6,tmp.z],14)&&
        C.space.sight(C.hunt,p,C.state,0.15)){me.seen=true;report('rootwalker')}
    }else{
      const x=me.exit;x.t+=dt/1.25;
      const k=clamp(x.t,0,1),q=cabinWorld(C.spec,lerp(x.from.x,x.to.x,k),lerp(x.from.z,x.to.z,k));
      body.x=q.x;body.z=q.z;body.y=C.spec.y+lerp(x.from.y,x.to.y,k);body.vx=body.vz=body.vy=0;
      veilK=smoothstep(0.2,1,x.t);
      if(x.t>=1.12){leave(walker,S);return false}
    }
    const key=o.control?.('press')??'Use';
    o.hud((aimed?'<div class="honey-room-hint">'+key+'</div>':'')+'<small>'+o.hearts()+'</small>');
    o.actPrompt?.(aimed);
    return false;
  }
  const tmp=new THREE.Vector3();

  /* ---------- the public side ---------- */
  const api={
    list,stats,
    herdTarget(players){
      if(calm())return null;
      for(const C of homes.values()){
        if(C.summoned||!C.model||spent(C.spec.i)||occupied(C.spec.i))continue;
        const door=cabinDoorWorld(C.spec,0.4);
        for(const p of players){
          const d=Math.hypot(p.x-door.x,p.z-door.z);
          if(d<HERD&&d>3&&!cabinInside(C.spec,p.x,p.z))return {player:p,door,done:()=>{C.summoned=true}};
        }
      }
      return null;
    },
    mount(spec){
      const site=cabinSite(spec,ground);
      spec.y=site.y;spec.rise=site.rise;
      list.push(spec);homes.set(spec.i,createHome(spec));
    },
    drop(spec){
      const C=homes.get(spec.i);
      if(C){
        disposeHome(C);homes.delete(spec.i);
        if(near===C)near=null;
        if(watch?.C===C)watch=null;
      }
      const k=list.indexOf(spec);if(k>=0)list.splice(k,1);
    },
    busy:spec=>occupied(spec.i)||watch?.C.spec.i===spec.i,
    pad:(x,z,pad)=>list.some(c=>onCabinPad(c,x,z,pad)),
    way:(x,z)=>list.some(c=>onCabinWay(c,x,z)),
    peerIn:id=>ci[id]!==undefined,
    locked:()=>!!me,
    inHouse:()=>!!house(),
    holding:()=>!!me?.exit,
    ground(x,z,y){
      const C=me?.C??(watch?.locked?watch.C:null);
      if(C){const p=cabinLocal(C.spec,x,z);return C.spec.y+C.space.ground(p.x,p.z,y-C.spec.y,C.solid)}
      for(const c of list){const g=cabinStand(c,x,z,y);if(g!==null)return g}
      return null;
    },
    ceiling(x,z,y){
      if(!me)return Infinity;
      const p=cabinLocal(me.C.spec,x,z);
      return me.C.spec.y+me.C.space.ceiling(p.x,p.z,y-me.C.spec.y)-EYE-0.12;
    },
    canStand(body){
      if(!me)return true;
      return me.C.space.canStand(cabinLocal(me.C.spec,body.x,body.z));
    },
    collide(b){
      if(me){
        const C=me.C,p=localPlayer(C,b);
        if(C.space.push(p,C.solid)){const q=cabinWorld(C.spec,p.x,p.z);b.x=q.x;b.z=q.z}
        return true;
      }
      for(const C of homes.values()){
        const shut=!C.doorway&&(spent(C.spec.i)||C.door<0.45);
        cabinPush(b,C.spec,shut);
        // a long, fast frame can carry a body clean past the middle of a wall: the only way in is through the open door
        const now=cabinLocal(C.spec,b.x,b.z),within=Math.abs(now.x)<W&&now.z<0&&now.z>BACK,was=C.last;
        if(within&&was&&!was.within&&Math.hypot(now.x-was.x,now.z-was.z)<1.5&&(shut||Math.abs(was.x-DX)>CABIN.doorW/2)){
          const q=cabinWorld(C.spec,was.x,was.z);b.x=q.x;b.z=q.z;
        }else C.last={x:now.x,z:now.z,within};
        // the parlor itself, seen and walked into through the open door
        const p=cabinLocal(C.spec,b.x,b.z);
        if(Math.abs(p.x)<W-CABIN.wall&&p.z<=INNER_FRONT&&p.z>BACK){
          parlorNow(C);
          const q={x:p.x,z:p.z,crouched:b.crouched};
          if(C.space.push(q,C.solid)){const w=cabinWorld(C.spec,q.x,q.z);b.x=w.x;b.z=w.z}
        }
      }
      return false;
    },
    shake:()=>shakeK,
    // called each frame after the walker has moved and the camera is posed. Returns true when the room has ended.
    update(dt,input,ctx){
      const {walker,S,live}=ctx,body=walker.b;
      time+=dt;shakeK=Math.max(0,shakeK-dt*2.2);
      near=null;
      let best=42;
      for(const C of homes.values()){const d=Math.hypot(body.x-C.spec.x,body.z-C.spec.z);if(d<best){best=d;near=C}}
      if(warm.length){const p=o.compile?.(warm.pop(),cam,scene);if(p)warming.push(p)}
      pump(2,me?.C??watch?.C??near);
      if(A.party()&&!A.watching){
        const mine=o.roomMe?.();
        // I am not locked in anything, so an entry under my name is from a visit that ended inside (I died, or left)
        if(!me&&ci[mine]!==undefined&&time>forgetAt){forgetAt=time+1;o.roomEvent('ci',[ci[mine],0,0])}
        // a friend has gone in: the thing outside is in there now. Only someone really here counts.
        for(const id of warned)if(ci[id]===undefined)warned.delete(id);
        for(const [id,{at}] of o.roomPeers?.()||[])if(ci[id]!==undefined&&!warned.has(id)&&performance.now()-at<2000){warned.add(id);trapped()}
      }
      // over the threshold: the door goes
      if(!me&&!A.watching&&live&&!calm()&&near&&!spent(near.spec.i)){
        const p=localPlayer(near,body);
        if(Math.abs(p.x)<W-CABIN.wall&&p.z<-LOCK_AT&&p.z>-LOCK_AT-3&&Math.abs(p.y)<1)lock(near,body);
      }
      for(const C of homes.values())if(C.plan&&(occupied(C.spec.i)||C.hunt.age>0||C.state.open.size||C.state.broken.size))simulate(C,dt,body);
      if(me&&stepMe(dt,input,ctx))return true;
      const C=house();
      setView(C);
      for(const home of homes.values())home.root.visible=!C||home===C;
      const shown=C?localPlayer(C,body):null;
      if(C&&C.ready){
        const id=C.space.room(shown.x,shown.z);
        if(id>0&&!C.rooms[id]?.model||C.space.link(shown.x,shown.z,shown.y)>=0&&!C.all)allNow(C);
        cues(C,dt);
      }
      beast.visible=false;
      for(const home of homes.values())poseHome(home,dt,body,home===C,home===C?shown:null);
      stepDebris(dt);
      light(dt,C,shown);
      // the thing still raging in the house you got out of
      if(rage){
        rage.t+=dt;
        if(rage.t>0.8+rage.n*2.1){
          const v=Math.max(0,1-Math.hypot(body.x-rage.C.spec.x,body.z-rage.C.spec.z)/55);
          if(v>0.05){o.snd(rage.n%2?'cabinSmash':'cabinRoar',{v:v*0.8});shakeK=Math.max(shakeK,v*0.3)}
          if(++rage.n>4)rage=null;
        }
      }
      if(!me?.exit)veilK=Math.max(0,fadeOut=Math.max(0,fadeOut-dt));
      veil.visible=veilK>0.005;
      if(veil.visible){
        veil.material.opacity=Math.min(1,veilK);
        cam.getWorldDirection(tmp);veil.position.copy(cam.position).addScaledVector(tmp,0.2);veil.quaternion.copy(cam.quaternion);
        veil.scale.setScalar(0.2*Math.tan(cam.fov*Math.PI/360)*2.4*Math.max(1,cam.aspect));
      }
      return false;
    },
    // the other players drawn in this room: only those in the same place as you
    peerShown(id,avatar){
      const C=house(),there=ci[id];
      if(C){
        if(there!==C.spec.i)return false;
        if(!avatar.userData.indoors){layer(avatar);avatar.userData.indoors=true}
        return true;
      }
      return there===undefined;
    },
    snap(){
      const C=me?.C??near;
      if(!C?.plan)return 0;
      return [C.spec.i,me?1:0,bits(C.state.open),bits(C.state.broken),me?.bar??0,...huntPose(C.hunt)];
    },
    // a watcher follows the other player's cabin
    watch(q){
      const s=q.cb;
      if(!Array.isArray(s)||s.length!==13||!s.every(Number.isFinite)||!validHuntPose(s.slice(5))){watch=null;return}
      const C=homes.get(s[0]);
      if(!C){watch=null;return}
      parlorNow(C);
      const locked=!!s[1];
      if(locked)allNow(C);
      watch={C,locked,bar:clamp(s[4]|0,0,3)};
      C.state.open=setOf(s[2]);C.state.broken=setOf(s[3]);
      applyHuntPose(C.hunt,s.slice(5));
      C.breached=!['outside','gone'].includes(C.hunt.mode);
    },
    shared(q){
      if(q.ci&&typeof q.ci==='object')ci=q.ci;
      if(Array.isArray(q.out))for(const i of q.out)if(Number.isInteger(i))out.add(i);
      if(q.ch&&typeof q.ch==='object'){
        sharedHunts={};
        for(const d of Object.values(q.ch))if(Array.isArray(d)&&d.length===11&&validHuntPose(d.slice(3)))sharedHunts[d[0]]=d;
      }
      if(Array.isArray(q.cl))for(const [i,link,n] of q.cl){
        if(!(n>seenAsk))continue;
        seenAsk=n;
        const C=homes.get(i);
        // only for someone who is in there now: a late arrival is handed the old requests too
        if(lead()&&C?.plan?.links[link]&&peersIn(i).length)openLink(C.state,link);
      }
    },
    spent:i=>spent(i),
    // for tests and tools
    peek(i){const C=i===undefined?me?.C??near:homes.get(i);return C&&{C,me,near,view:!!view,lights:lights.map(l=>l.light.intensity)}},
    finishBuild(){for(const C of homes.values())allNow(C)},
    dispose(){
      setView(null);
      o.actPrompt?.(false);
      const compiled=[...warming,...[...homes.values()].flatMap(C=>C.pending)];
      speck.dispose();
      for(const m of samples)group.remove(m);   // their materials are shared by every visit: the room must not free them with the group
      for(const C of homes.values())disposeHome(C);
      homes.clear();list.length=0;
      Promise.all(compiled).then(()=>{beast.removeFromParent();beast.userData.dispose()});
      debris.geometry.dispose();debris.material.dispose();debris.dispose();veil.geometry.dispose();veil.material.dispose();
      me=null;watch=null;
    },
  };
  return api;
}
const BEAST_SCALE=0.7;
