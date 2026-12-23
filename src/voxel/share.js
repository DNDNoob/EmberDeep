// A voxel world shared by the players in one room (docs/voxel.md, "Playing together"). One of them, the LEADER, runs the sim, the support pass and the
// falling pieces; the others send what they do and apply what the leader sends back. Alone (or in a solo game) the same code is its own leader and
// nothing is sent. Pure data: no THREE, runs in Node (tools/voxel_share_test.mjs drives several of these in separate workers).
//
// Wire: every message is {op,sd,...}; game.js carries it as {k:'vox',...} (src/mp/voxel.js). Material ids differ from machine to machine (compounds
// register as they are first made), so only names travel: a name carries its composition, and an unknown one is made again on arrival.
//   follower -> leader   hi (send me the world) · ping · do (an action) · hold (what is in my hands; to everyone)
//   leader -> follower   snap (the difference from the seeded world, in parts) · w (a batch: changed cells, falling pieces, sounds) · ack
import {MATERIALS,MAT,AIR} from './materials.js';
import {LOOSE,THROWN,SETTLED} from './grid.js';
import {buildable,BLOCK,N,stats,cavity} from './objects.js';
import {breaker} from './tools.js';
import {combine} from './chem/combine.js';
import {solutionOf} from './chem/rules.js';
import {COMPOUNDS} from './chem/compounds.js';
import {ELEMENT} from './chem/elements.js';
import {createOps,flagsFor} from './ops.js';
import {sunStrength} from './daylight.js';
import {clamp} from '../lib/math.js';

export const BATCH_EVERY=0.125;          // seconds between batches
const TIME_EVERY=4;                      // at least this often a follower hears what time it is
export const BATCH_BYTES=2200;           // of packed cells in one batch; the rest waits for the next
export const LAND_BYTES=9000;            // ...except that what a landed piece left behind goes first, in up to this much at once
const PART_BYTES=9000,MAX_PACKED=60000;  // one part of a snapshot; the longest packed string that is read at all
const HELLO_EVERY=2,PING_EVERY=3,GIVE_UP=8,FORGET=12,SNAP_GAP=1.5,HOLD_EVERY=2;
const NEW_NAMES=600;                     // materials a visit will make because a message named them
const COMPOSITION=/^(?:x:|moltenX:)((?:[A-Z][a-z]?\d{1,4}){1,40})(?:Vapor)?$/;

/* ---------- materials by name ---------- */
let made=0;
const known=name=>Object.hasOwn(MAT,name)?MAT[name]:null;
// the id of the material another machine calls `name`, making it here if it is a compound or solution not met yet; null if there is no such thing
export function materialByName(name,deep=true){
  if(typeof name!=='string'||name.length>200)return null;
  const had=known(name);
  if(had!==null)return had;
  if(made>=NEW_NAMES)return null;
  if(name.startsWith('aq:')){
    const sub=name.slice(3);
    if(!deep||materialByName(sub,false)===null||!Object.hasOwn(COMPOUNDS,sub)||!COMPOUNDS[sub].comp)return null;
    made++;solutionOf(sub);
    return known(name);
  }
  const m=COMPOSITION.exec(name);
  if(!m)return null;
  const atoms={};
  for(const [,s,n] of m[1].matchAll(/([A-Z][a-z]?)(\d+)/g)){if(!Object.hasOwn(ELEMENT,s)||!+n)return null;atoms[s]=+n}
  made++;combine(atoms);
  return known(name);
}
// something a player may carry, pour or set down: never air, never the fixtures of the valley
const movable=id=>id!==null&&id!==AIR&&MATERIALS[id].hardness!==Infinity;

/* ---------- packing cells ---------- */
// cells: [[index,id,flags]] in rising index order -> runs of (gap, length, material<<3|flags) as variable-length integers, in base64, with the
// names of the materials used. Stops at `max` bytes; `used` says how many cells went in.
export function packCells(cells,max=Infinity){
  const names=[],at=new Map(),out=[];
  const put=v=>{while(v>127){out.push(v&127|128);v>>>=7}out.push(v)};
  let end=0,k=0;
  while(k<cells.length&&out.length<max){
    const [i,id,flags]=cells[k];
    let n=1;
    while(k+n<cells.length&&cells[k+n][0]===i+n&&cells[k+n][1]===id&&cells[k+n][2]===flags)n++;
    let d=at.get(id);
    if(d===undefined){d=names.length;at.set(id,d);names.push(MATERIALS[id].name)}
    put(i-end);put(n);put(d*8+(flags&7));
    end=i+n;k+=n;
  }
  let s='';
  for(let q=0;q<out.length;q+=0x2000)s+=String.fromCharCode.apply(null,out.slice(q,q+0x2000));
  return{d:names,c:btoa(s),used:k};
}
// calls visit(index,id,flags) for every cell of a packed list that makes sense in a world of `size` cells; false if the list is broken
export function unpackCells(msg,size,visit){
  if(!msg||!Array.isArray(msg.d)||msg.d.length>512||typeof msg.c!=='string'||msg.c.length>MAX_PACKED)return false;
  let s;
  try{s=atob(msg.c)}catch(e){return false}
  const ids=msg.d.map(n=>materialByName(n));
  let p=0;
  const get=()=>{
    let v=0;
    for(let shift=0;shift<32;shift+=7){
      if(p>=s.length)return -1;
      const b=s.charCodeAt(p++);v+=(b&127)*2**shift;
      if(!(b&128))return v;
    }
    return -1;
  };
  let end=0,count=0;
  while(p<s.length){
    const gap=get(),n=get(),code=get();
    if(gap<0||n<1||code<0)return false;
    const i=end+gap;
    end=i+n;count+=n;
    if(end>size||count>size)return false;
    const id=ids[code>>>3];
    if(id===undefined)return false;
    if(id===null)continue;   // something this game has no idea of: leave what is there
    for(let q=0;q<n;q++)visit(i+q,id,code&7&(LOOSE|THROWN|SETTLED));
  }
  return true;
}

const num=v=>typeof v==='number'&&Number.isFinite(v);
const vec=(v,n=3,lim=200)=>Array.isArray(v)&&v.length===n&&v.every(q=>num(q)&&Math.abs(q)<=lim);
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const r3=v=>+v.toFixed(3);
const blocksOf=(cells,solid)=>[...cells].map(([k,name])=>solid?.has(k)?[k,name,1]:[k,name]);
const solidFrom=list=>new Set(list.filter(e=>e[2]===1).map(e=>e[0]));
// a list of blocks off the wire -> Map(cell -> name), or null
function cellsFrom(list){
  if(!Array.isArray(list)||!list.length||list.length>N*N*N)return null;
  const out=new Map();
  for(const e of list){
    if(!Array.isArray(e)||!int(e[0],0,N*N*N-1))return null;
    const id=materialByName(e[1]);
    if(id===null||!buildable(MATERIALS[id].name))return null;
    out.set(e[0],MATERIALS[id].name);
  }
  return out;
}
function fillFrom(f){
  if(!f)return null;
  const id=materialByName(f.name);
  return movable(id)&&num(f.amount)&&f.amount>0&&f.amount<=80?{name:MATERIALS[id].name,amount:f.amount}:null;
}

// what a held or set-down thing has in it, and whether that still glows
const heldFill=h=>({fill:fillFrom(h.l),glow:!!h.g});

/* ---------- a whole made thing, as it changes hands ---------- */
export function packObject(obj){
  const e={o:blocksOf(obj.cells,obj.solid),h:r3(obj.hits)};
  if(obj.part)e.pt=1;
  if(obj.broken)e.bk=1;
  if(obj.burning)e.bn=1;
  // (to hundredths: a leaking cup would otherwise be news every frame)
  const some=f=>({name:f.name,amount:Math.floor(f.amount*100)/100});
  if(obj.fill)e.fi=some(obj.fill);
  if(obj.seep)e.sp=some({name:obj.seep.name,amount:obj.seep.h});
  if(obj.soak)e.sk=Math.round(obj.soak);
  const m=obj.mold;
  if(m){
    e.md={f:m.fired?1:0,b:Math.round(m.baked),u:r3(m.uses),c:m.cavity,o:m.out};
    const f=m.fill;
    if(f)e.md.fl={mo:f.molten,n:f.name,a:f.amount,t:+f.t.toFixed(1),w:f.wet?1:0};
  }
  return e;
}
const spots=(list,n=N*N*N)=>Array.isArray(list)&&list.length<=n&&list.every(k=>int(k,0,n-1))?list.slice():null;
export function unpackObject(e){
  const cells=e&&cellsFrom(e.o);
  if(!cells||!num(e.h))return null;
  const solid=solidFrom(e.o);
  const obj={cells,hits:clamp(e.h,0,1000),fill:fillFrom(e.fi),burning:!!e.bn,...(solid.size?{solid}:{}),...(e.pt?{part:true}:{}),...(e.bk?{broken:true}:{})};
  const sp=fillFrom(e.sp);
  if(sp)obj.seep={name:sp.name,h:sp.amount};
  if(num(e.sk))obj.soak=clamp(e.sk,0,60);
  if(e.md){
    const d=e.md,cavity=spots(d.c),out=spots(d.o);
    if(!cavity||!out||cavity.length!==out.length||!num(d.u)||!num(d.b))return null;
    obj.mold={fired:!!d.f,baked:clamp(d.b,0,60),uses:clamp(d.u,0,8),cavity,out,fill:null};
    const f=d.fl;
    if(f){
      const molten=fillFrom({name:f.mo,amount:f.a}),set=fillFrom({name:f.n,amount:f.a});
      if(molten&&set&&num(f.t))obj.mold.fill={molten:molten.name,name:set.name,amount:f.a,t:clamp(f.t,0,1),wet:!!f.w};
    }
  }
  return obj;
}
// the things somebody has set down in the world (molds, castings, heads): each has a number of its owner's, so anyone may ask to pick it up
function downFrom(list){
  if(!Array.isArray(list))return[];
  return list.slice(0,6).map(e=>{
    const cells=e&&int(e.i,1,1e9)&&vec(e.p)&&num(e.y)&&cellsFrom(e.o);
    return cells?{i:e.i,cells,pos:e.p,yaw:e.y,raw:e,...heldFill(e)}:null;
  }).filter(Boolean);
}

// G, bodies, sim: the world. handful: m3 in a handful. me(): my id. send(msg,to). people(): [[x,y,z] feet] of everyone here (nothing is set down
// inside them). own.give(name,handfuls): my pouch. own.lost(obj): a thrown object of mine comes back to me. own.yield(i)/own.where(i): the thing I
// set down with that number (taken up and gone from the ground) / where it lies.
export function createShare({G,sim,bodies,handful,sd,rng,rnd,solids,ground,me=()=>'me',send=()=>{},people=()=>[],own={}}){
  const base=G.ids.slice(),vs=G.vs;
  // clock: seconds since this valley's morning (daylight.js); whoever leads the visit owns it
  const S={mode:'solo',lead:null,synced:false,alone:false,holds:new Map(),listeners:new Map(),sent:{bytes:0,messages:0},time:0,clock:0};
  let toldAt=0;
  const hearTime=m=>{if(num(m.tm)&&m.tm>=0&&m.tm<1e8)S.clock=m.tm};
  const mail=new Map();   // player -> {give:[[name,handfuls]],ach:[id]} owed to someone else
  const mailFor=who=>{let m=mail.get(who);if(!m)mail.set(who,m={give:[],ach:[]});return m};
  const give=(who,name,h)=>{
    if(who===me()){own.give?.(name,h);return}
    const list=mailFor(who).give,had=list.find(e=>e[0]===name);
    if(had)had[1]+=h;else list.push([name,h]);
  };
  const ops=createOps(G,{bodies,handful,rng,rnd,solids,ground,people,give,me});
  const taken=new Set();   // set-down things already picked up ("owner:number"), so two people never both get one
  S.ops=ops;
  bodies.avoid=ops.inside;
  let info={lead:null,members:new Set(),poses:new Map(),watching:false};
  let out=[];              // what the room should show and sound this frame
  let batchAt=0,helloAt=0,pingAt=0,waited=0,holdAt=0,holding=null,holdSig='',seq=0;
  const pending=new Map(),predicted=new Map();   // my actions not yet answered; cells I have guessed at -> how many actions guess at them
  let mine=null;           // my thrown object in the air: {obj,bid,undo}
  const announced=new Map(),limits=new Map();   // announced: id -> falling piece the listeners have been told of
  let parts=null,removed=[];
  const emit=(msg,to)=>{const m={...msg,sd};S.sent.bytes+=JSON.stringify(m).length+10;S.sent.messages++;send(m,to)};
  S.simulates=()=>S.mode!=='follow'||S.alone;
  S.myThrown=()=>mine?mine.obj:null;

  /* ---------- actions ---------- */
  // what a carve takes: `pow` swings on this spot with what is in the hand (a.tool; none: bare hands)
  const bitesFor=a=>breaker(G,a.tool?stats(a.tool.cells,a.tool.solid):null,a.pow);
  // carry one out on this world. `a` is in the local form: a.obj is an object, a.m a material name.
  const exec=(who,a)=>{
    const feet=who===me()?people()[0]:info.poses.get(who)?.pose;
    if(a.t==='carve'){
      const got=ops.carve(who,a.p,a.r,bitesFor(a),a.c,feet);
      return{ok:true,got};
    }
    if(a.t==='fling'){ops.fling(who,a.from,a.v,MAT[a.m],a.n,a.fl,a.sp,a.parts);return{ok:true}}
    if(a.t==='spark'){ops.spark(a.c);return{ok:true}}
    if(a.t==='scoop'){
      const n=ops.scoop(a.p,MAT[a.m],a.n);
      return{ok:n>0,n};
    }
    if(a.t==='lay')return{ok:ops.setDown(who,a.obj,a.base,a.yaw,a.at)};
    if(a.t==='throw'){const b=ops.throwObject(who,a.obj,a.from,a.v,a.yaw);return{ok:!!b,bid:b?.id}}
    if(a.t==='take')return take(who,a.owner,a.i);
    return{ok:false};
  };
  // somebody picks up a thing set down: whoever leads says who gets it, and its owner (who keeps it warm and counting) lets go of it
  const lying=(owner,i)=>S.holds.get(owner)?.down?.find(d=>d.i===i);
  const take=(who,owner,i)=>{
    const key=owner+':'+i;
    if(taken.has(key))return{ok:false};
    let item=null;
    if(owner!==who){
      if(owner===me())item=own.yield?.(i);
      else{
        const d=lying(owner,i);
        item=d&&unpackObject(d.raw);
        if(item){emit({op:'took',i},owner);S.holds.get(owner).down=S.holds.get(owner).down.filter(q=>q!==d)}
      }
      if(!item)return{ok:false};
    }
    taken.add(key);
    return{ok:true,item};
  };
  const wire=a=>{
    if(a.t==='carve'){const {tool,...rest}=a;return tool?{...rest,tool:blocksOf(tool.cells,tool.solid)}:rest}
    if(a.t!=='lay'&&a.t!=='throw')return a;
    const {obj,...rest}=a;
    return{...rest,cells:blocksOf(obj.cells,obj.solid),fill:obj.fill,burning:!!obj.burning};
  };
  // what others should see and hear of an action
  const witness=(who,a,r)=>{
    if(a.t==='carve'&&r.got){
      const id=+Object.keys(r.got.counts)[0]||G.get(...a.c);
      if(id)ops.note('dig',a.p.map(r3),MATERIALS[id].name,Math.min(12,3+r.got.total),who);
    }else if(a.t==='fling')ops.note('toss',a.from.map(r3),a.v.map(r3),a.m,Math.min(14,a.n),who);
  };
  // What I do. ctl.done(reply) when it has happened; ctl.undo() if it did not. A carve returns what it (may have) broke.
  S.act=(a,ctl={})=>{
    if(S.simulates()){
      const r=exec(me(),a);
      if(a.t==='throw'&&r.ok)mine={obj:a.obj,bid:r.bid,undo:ctl.undo};
      if(r.ok){if(S.listeners.size)witness(me(),a,r);ctl.done?.(r)}else ctl.undo?.();
      return a.t==='carve'?r.got:r.ok;
    }
    const n=++seq,p={a,ctl,cells:[]};
    pending.set(n,p);
    if(a.t==='throw')mine={obj:a.obj,bid:null,undo:ctl.undo};
    emit({op:'do',a:n,q:wire(a)},S.lead);
    if(a.t!=='carve')return true;
    // show my own digging at once; the leader's answer puts it right
    const got=G.carve(a.p[0],a.p[1],a.p[2],a.r,bitesFor(a),a.c);
    G.loosened.length=0;
    p.cells=got.removed;
    for(const i of got.removed)predicted.set(i,(predicted.get(i)||0)+1);
    return got;
  };
  const release=p=>{for(const i of p.cells){const n=(predicted.get(i)||1)-1;if(n)predicted.set(i,n);else predicted.delete(i)}};
  // the leader changed, or the world is being replaced: nothing unanswered will be answered now
  const forget=()=>{
    for(const p of pending.values())if(p.a.t!=='carve'&&p.a.t!=='throw')p.ctl.undo?.();
    pending.clear();predicted.clear();
    if(mine){const m=mine;mine=null;m.undo?.()}
  };

  /* ---------- reading another's action (the leader) ---------- */
  const bucket=(from,name,cap,per,cost)=>{
    const k=from+'|'+name,b=limits.get(k)||{v:cap,at:S.time};
    b.v=Math.min(cap,b.v+(S.time-b.at)*per);b.at=S.time;limits.set(k,b);
    if(b.v<cost)return false;
    b.v-=cost;return true;
  };
  const read=(from,q)=>{
    const pose=info.poses.get(from)?.pose;
    if(!pose||!q||typeof q!=='object'||!vec(q.e))return null;
    // where they say their eyes are must be where they were last seen, and what they touch within their reach of it
    if(Math.hypot(q.e[0]-pose[0],q.e[2]-pose[2])>2.5||Math.abs(q.e[1]-pose[1]-1.4)>2.5)return null;
    const near=(p,r)=>Math.hypot(p[0]-q.e[0],p[1]-q.e[1],p[2]-q.e[2])<=r;
    const cell=c=>Array.isArray(c)&&c.length===3&&int(c[0],0,G.sx-1)&&int(c[1],0,G.sy-1)&&int(c[2],0,G.sz-1)&&near(G.center(...c),6);
    if(q.t==='carve'){
      if(!vec(q.p)||!near(q.p,5.5)||!cell(q.c)||!near(q.p,6)||!num(q.r)||q.r<=0||q.r>0.4||!num(q.pow)||q.pow<=0||q.pow>1e4)return null;
      const cells=q.tool==null?null:cellsFrom(q.tool);
      if(q.tool!=null&&!cells)return null;
      return bucket(from,'swing',12,7,1)?{t:'carve',p:q.p,c:q.c,r:q.r,pow:q.pow,...(cells?{tool:{cells,solid:solidFrom(q.tool)}}:{})}:null;
    }
    if(q.t==='take'){
      if(typeof q.owner!=='string'||q.owner.length>80||!int(q.i,1,1e9))return null;
      // (their own they may always take up; another's, only from beside it)
      const at=q.owner===from?q.e:q.owner===me()?own.where?.(q.i):lying(q.owner,q.i)?.pos;
      return at&&near(at,4)?{t:'take',owner:q.owner,i:q.i}:null;
    }
    if(q.t==='spark')return cell(q.c)&&bucket(from,'spark',6,4,1)?{t:'spark',c:q.c}:null;
    if(q.t==='scoop'){
      const id=materialByName(q.m);
      if(!vec(q.p)||!near(q.p,6)||!movable(id)||MATERIALS[id].phase!=='liquid'||!int(q.n,1,2000))return null;
      return bucket(from,'scoop',6,3,1)?{t:'scoop',p:q.p,m:MATERIALS[id].name,n:q.n}:null;
    }
    if(q.t==='fling'){
      const id=materialByName(q.m);
      if(!vec(q.from)||!near(q.from,4)||!vec(q.v,3,15)||!movable(id)||!int(q.n,1,1600)||!int(q.parts,1,14)||!num(q.sp)||q.sp<0||q.sp>4||![0,THROWN,flagsFor(id)].includes(q.fl))return null;
      return bucket(from,'matter',4000,400,q.n)?{t:'fling',from:q.from,v:q.v,m:MATERIALS[id].name,n:q.n,fl:q.fl,sp:q.sp,parts:q.parts}:null;
    }
    if(q.t==='lay'||q.t==='throw'){
      const cells=cellsFrom(q.cells);
      if(!cells||!bucket(from,'matter',4000,400,Math.ceil(cells.size*BLOCK.handfuls*handful/vs**3))||!num(q.yaw))return null;
      const obj={cells,solid:solidFrom(q.cells),fill:fillFrom(q.fill),burning:!!q.burning};
      if(q.t==='lay'){
        if(!cell(q.base)||!vec(q.at)||!near(q.at,6))return null;
        return{t:'lay',obj,base:q.base,yaw:q.yaw,at:q.at};
      }
      return vec(q.from)&&near(q.from,2.5)&&vec(q.v,3,15)?{t:'throw',obj,from:q.from,v:q.v,yaw:q.yaw}:null;
    }
    return null;
  };
  // sorts `list` in place, so entry k of what comes back (and of packCells' `used`) is list[k]
  const cellsAt=list=>list.sort((a,b)=>a-b).map(i=>[i,G.ids[i],G.flags[i]]);
  const takeMail=who=>{const m=mail.get(who);mail.delete(who);return m};
  const onDo=(from,m)=>{
    if(!int(m.a,1,1e9))return;
    const a=read(from,m.q),r=a?exec(from,a):{ok:false};
    if(r.ok)witness(from,a,r);
    const reply={op:'ack',a:m.a,ok:!!r.ok,...takeMail(from)};
    if(r.n!=null){reply.n=r.n;reply.m=a.m}
    if(r.bid!=null)reply.bid=r.bid;
    if(r.item)reply.item=packObject(r.item);
    // what is really there now where they may have guessed
    const q=m.q;
    if(q?.t==='carve'&&vec(q.p)&&num(q.r)&&q.r<=0.4){
      const touched=new Set();
      G.ball(q.p[0],q.p[1],q.p[2],q.r,(x,y,z)=>touched.add(G.idx(x,y,z)));
      if(Array.isArray(q.c)&&G.inBounds(...q.c))touched.add(G.idx(...q.c));
      const {d,c}=packCells(cellsAt([...touched]));
      reply.cells={d,c};
    }
    emit(reply,from);
  };

  /* ---------- the world going out ---------- */
  const bodyStart=b=>{
    const s={i:b.id,p:b.pos.map(r3),q:b.q.map(r3)};
    if(b.kind==='object'){s.o=blocksOf(b.obj.cells);s.f=!!b.obj.burning;s.by=b.by;return s}
    const {d,c}=packCells(b.voxels.map(v=>[G.idx(v.x,v.y,v.z),v.id,v.flags&7]).sort((a,z)=>a[0]-z[0]));
    s.cells={d,c};
    return s;
  };
  // the changed cells of this batch, taken off the list: those of pieces that have just ended (`first`) ahead of any backlog
  const takeCells=first=>{
    let take=[...first],max=LAND_BYTES,packed=take.length?packCells(cellsAt(take),max):null;
    if(!packed||packed.used===take.length){
      // fill up with the rest; a lone cell packs into 6 bytes at the very most
      const room=packed?Math.floor((BATCH_BYTES-packed.c.length*0.75)/6):BATCH_BYTES;
      let n=0;
      if(room>0)for(const i of G.changed){
        if(first.has(i))continue;
        take.push(i);
        if(++n>=room)break;
      }
      max=packed?Infinity:BATCH_BYTES;
      if(n||!packed)packed=packCells(cellsAt(take),max);
    }
    for(let k=0;k<packed.used;k++)G.changed.delete(take[k]);
    return packed;
  };
  // one batch to everyone listening; false when there was nothing to say
  const flush=(fx=[])=>{
    const msg={op:'w'},live=new Set(bodies.list.map(b=>b.id)),ended=[],first=new Set();
    for(const [id,b] of announced){
      if(live.has(id))continue;
      ended.push([id,b.laid]);
      for(const i of b.laid??[])if(G.changed?.has(i))first.add(i);
    }
    if(G.changed?.size){
      const {d,c}=takeCells(first);
      msg.d=d;msg.c=c;
    }
    for(const b of bodies.list){
      if(!announced.has(b.id)){announced.set(b.id,b);(msg.bs??=[]).push(bodyStart(b))}
      else(msg.b??=[]).push([b.id,...b.pos.map(r3),...b.q.map(r3)]);
    }
    // a piece is gone once the cells it left have been sent, so it never blinks out; the rest of the world need not be quiet
    for(const [id,laid] of ended){
      for(const i of laid??[])if(!G.changed?.has(i))laid.delete(i);
      if(!laid?.size){announced.delete(id);(msg.be??=[]).push(id)}
    }
    if(fx.length)msg.fx=fx.slice(0,60);
    if(sim.burning>0)msg.bn=sim.burning;
    // the time of day goes with whatever is said, and by itself every few seconds
    if(msg.c===undefined&&!msg.bs&&!msg.b&&!msg.be&&!msg.fx&&(msg.bn||0)===lastBurn&&S.time-toldAt<TIME_EVERY)return false;
    lastBurn=msg.bn||0;msg.tm=+S.clock.toFixed(2);toldAt=S.time;
    for(const id of S.listeners.keys())emit(msg,id);
    return true;
  };
  let lastBurn=0,fxWait=[];
  const snapshot=to=>{
    // bring everyone already listening up to date first, so no change is left half told
    for(let k=0;k<4000&&G.changed?.size;k++)flush();
    const diff=[];
    for(let i=0;i<G.n;i++)if(G.ids[i]!==base[i]||G.flags[i])diff.push([i,G.ids[i],G.flags[i]]);
    const list=[];
    for(let at=0;at<diff.length||!list.length;){
      const p=packCells(diff.slice(at,at+PART_BYTES),PART_BYTES);
      list.push({d:p.d,c:p.c,tm:+S.clock.toFixed(2)});at+=p.used;
      if(!p.used)break;
    }
    for(const b of bodies.list)announced.set(b.id,b);
    list.forEach((p,n)=>emit({op:'snap',n,of:list.length,...p,...(n===list.length-1?{bs:bodies.list.map(bodyStart),bn:sim.burning}:{})},to));
    return list.length;
  };

  /* ---------- the world coming in (a follower) ---------- */
  const write=(i,id,flags)=>{
    const [x,y,z]=G.xyz(i),m=MATERIALS[id];
    if(G.ids[i]!==AIR&&id===AIR&&removed.push(i)>3000)removed.splice(0,1000);
    G.write(x,y,z,id,flags,m.life?Math.round((m.life[0]+m.life[1])*5):0);
    G.temp[i]=m.temp;
  };
  const dropBody=id=>{bodies.list=bodies.list.filter(b=>!(b.remote&&b.hostId===id))};
  // the leader says a piece is gone: if it was my thrown thing, it has landed or burst
  const endBody=id=>{dropBody(id);if(mine&&mine.bid===id)mine=null};
  const addBody=s=>{
    if(!s||!int(s.i,1,1e9)||!vec(s.p)||!vec(s.q,4,2)||bodies.list.length>=24)return;
    dropBody(s.i);
    let b;
    if(s.o){
      const cells=cellsFrom(s.o);
      if(!cells)return;
      const blocks=[...cells].map(([k,name])=>({x:k%N,y:k/(N*N)|0,z:(k/N|0)%N,id:MAT[name]}));
      b=bodies.ghost(blocks,{size:BLOCK.size,origin:[0,0,0],kind:'object'});
      b.obj={cells,burning:!!s.f};b.by=s.by;
    }else{
      const voxels=[];
      if(!unpackCells(s.cells,G.n,(i,id,flags)=>{if(voxels.length<60000&&id!==AIR){const [x,y,z]=G.xyz(i);voxels.push({x,y,z,id,flags,temp:MATERIALS[id].temp,timer:0})}})||!voxels.length)return;
      b=bodies.ghost(voxels);
    }
    b.hostId=s.i;b.pos=s.p.slice();b.q=s.q.slice();b.to=[s.p.slice(),s.q.slice()];
  };
  const moveBody=e=>{
    if(!Array.isArray(e)||e.length!==8||!e.every(v=>num(v)&&Math.abs(v)<200))return;
    const b=bodies.list.find(q=>q.remote&&q.hostId===e[0]);
    if(b)b.to=[e.slice(1,4),e.slice(4,8)];
  };
  const FX={dig:e=>vec(e[1])&&materialByName(e[2])!==null&&int(e[3],0,40),
    toss:e=>vec(e[1])&&vec(e[2],3,20)&&materialByName(e[3])!==null&&int(e[4],0,14),
    chip:e=>vec(e[1])&&materialByName(e[2])!==null&&int(e[3],0,40)&&num(e[4])&&e[4]>=0&&e[4]<8,
    land:e=>materialByName(e[1])!==null,
    break:e=>(e[1]===''||e[1]==='voxelShatter')&&materialByName(e[2])!==null,
    hiss:()=>true,
    body:e=>['fall','impact','shatter','rest'].includes(e[1])&&num(e[2])&&materialByName(e[3])!==null&&num(e[4])&&vec(e[5])};
  const present=list=>{
    if(!Array.isArray(list))return;
    for(const e of list.slice(0,60)){
      if(!Array.isArray(e)||!Object.hasOwn(FX,e[0])||!FX[e[0]](e))continue;
      // my own digging and throwing I have already shown
      if((e[0]==='dig'||e[0]==='toss')&&e[4+(e[0]==='toss')]===me())continue;
      out.push(e);
    }
  };
  const pouch=m=>{
    if(Array.isArray(m.give))for(const e of m.give.slice(0,200)){
      if(!Array.isArray(e)||!num(e[1])||e[1]<=0||e[1]>2000)continue;
      if(e[0]==='firewood')own.give?.('firewood',e[1]);
      else{const id=materialByName(e[0]);if(movable(id))own.give?.(MATERIALS[id].name,e[1])}
    }
    if(Array.isArray(m.ach))for(const id of m.ach.slice(0,8))if(typeof id==='string')out.push(['ach',id]);
  };
  const synced=()=>{S.synced=true;S.alone=false;waited=0};
  const onSnap=m=>{
    if(!int(m.n,0,999)||!int(m.of,1,1000)||m.n>=m.of)return;
    if(m.n===0)parts=[];
    if(!parts||m.n!==parts.length)return;
    parts.push(m);
    if(parts.length<m.of)return;
    // a broken one is thrown away whole (the next hello asks again)
    if(!parts.every(p=>unpackCells(p,G.n,()=>{}))){parts=null;return}
    forget();
    for(let i=0;i<G.n;i++)if(G.ids[i]!==base[i]||G.flags[i])write(i,base[i],0);
    for(const p of parts)unpackCells(p,G.n,write);
    bodies.list=[];ops.flying.length=0;G.loosened.length=0;removed=[];
    for(const s of Array.isArray(m.bs)?m.bs.slice(0,24):[])addBody(s);
    if(int(m.bn,0,1e7))sim.burning=m.bn;
    parts=null;hearTime(m);synced();
  };
  const onBatch=m=>{
    if(!S.synced)return;
    if(m.c!==undefined)unpackCells(m,G.n,(i,id,flags)=>{if(!predicted.has(i))write(i,id,flags)});
    if(Array.isArray(m.bs))for(const s of m.bs.slice(0,24))addBody(s);
    if(Array.isArray(m.b))for(const e of m.b.slice(0,24))moveBody(e);
    if(Array.isArray(m.be))for(const id of m.be.slice(0,48))endBody(id);
    sim.burning=int(m.bn,0,1e7)?m.bn:0;
    hearTime(m);present(m.fx);pouch(m);
  };
  const onAck=m=>{
    const p=pending.get(m.a);
    pouch(m);
    if(!p)return;
    pending.delete(m.a);release(p);
    if(m.cells)unpackCells(m.cells,G.n,(i,id,flags)=>{if(!predicted.has(i))write(i,id,flags)});
    if(m.ok){
      if(p.a.t==='throw'&&mine&&mine.obj===p.a.obj)mine.bid=m.bid;
      p.ctl.done?.({ok:true,n:int(m.n,0,2000)?m.n:0,m:p.a.m,item:unpackObject(m.item)});
    }else{
      if(p.a.t==='throw'&&mine&&mine.obj===p.a.obj)mine=null;
      p.ctl.undo?.();
    }
  };

  /* ---------- messages ---------- */
  S.receive=(m,from)=>{
    if(!m||typeof m!=='object'||m.sd!==sd||typeof from!=='string'||from===me())return;
    if(m.op==='hold'){
      if(!info.members.has(from))return;
      const h=m.h,id=h&&materialByName(h.m),cells=h&&h.o&&cellsFrom(h.o),down=h&&downFrom(h.down);
      if(cells)S.holds.set(from,{cells,burning:!!h.f,...heldFill(h),down});
      else if(movable(id??null))S.holds.set(from,{name:MATERIALS[id].name,part:clamp(+h.part||0,0,1),down});
      else if(down?.length)S.holds.set(from,{down});
      else S.holds.delete(from);
      return;
    }
    if(S.mode==='lead'){
      if(m.op==='hi'){
        let l=S.listeners.get(from);
        if(!l){if(S.listeners.size>=12)return;S.listeners.set(from,l={seen:S.time,snapAt:-99})}
        l.seen=S.time;
        if(S.time-l.snapAt<SNAP_GAP)return;
        G.changed??=new Set();
        S.listeners.delete(from);
        snapshot(from);
        l.snapAt=S.time;S.listeners.set(from,l);
      }else if(m.op==='ping'){const l=S.listeners.get(from);if(l)l.seen=S.time}
      else if(m.op==='do'&&info.members.has(from))onDo(from,m);
      return;
    }
    if(S.mode!=='follow'||from!==S.lead)return;
    if(m.op==='took'){if(int(m.i,1,1e9))own.yield?.(m.i);return}
    if(m.op==='snap')onSnap(m);else if(m.op==='w')onBatch(m);else if(m.op==='ack')onAck(m);
  };

  /* ---------- taking over ---------- */
  // carry on from this copy: wake whatever can move, and temperatures start again from the materials' own
  const takeOver=()=>{
    forget();
    for(const i of G.active)G.mark[i]=0;
    G.active.length=0;
    for(let i=0;i<G.n;i++){
      const id=G.ids[i];
      if(!id)continue;
      const m=MATERIALS[id];
      G.temp[i]=m.temp;
      if(m.life&&!G.timer[i])G.timer[i]=Math.min(255,Math.round((m.life[0]+rng()*(m.life[1]-m.life[0]))*10));
      if(m.life||m.heat!=null||m.phase!=='solid'||(G.flags[i]&LOOSE))G.push(i);
    }
    // what was broken just before may not have been looked at yet
    G.loosened.length=0;G.loosened.push(...removed);removed=[];
    bodies.list=bodies.list.filter(b=>!b.remote||b.kind==='piece');
    for(const b of bodies.list)if(b.remote){b.remote=false;b.age=0}
  };

  /* ---------- a frame ---------- */
  const role=()=>{
    const lead=info.lead,mode=!lead?'solo':lead===me()&&!info.watching?'lead':'follow';
    if(mode===S.mode&&lead===S.lead)return;
    const was=S.mode;
    if(mode!=='follow'&&was==='follow'&&!S.alone)takeOver();
    if(mode!=='lead'){S.listeners.clear();G.changed=null;mail.clear()}
    announced.clear();taken.clear();
    if(mode==='follow'){
      forget();parts=null;
      // whoever was simulating here stops; what is in the air is the new leader's to tell
      ops.landAll();
      S.synced=false;helloAt=0;waited=0;S.alone=false;
    }
    S.mode=mode;S.lead=lead;
  };
  const events=()=>{
    for(const e of sim.events){
      const at=()=>G.center(...G.xyz(e.i)),alone=S.listeners.size?null:me();
      if((e.rule==='mud'||e.rule==='mudGrass')&&(e.aFlags&THROWN))credit(ops.ownerNear(at(),alone),'pixelMud');
      else if((e.rule==='douse'||e.rule==='quench'||e.rule==='chill')&&ops.soundT<=0){ops.note('hiss');ops.soundT=0.3}
      else if(e.rule==='phase'){
        const from=MATERIALS[e.from],to=MATERIALS[e.to];
        if(from.bondType==='metallic'&&from.phase!=='liquid'&&to.phase==='liquid')credit(ops.ownerNear(at(),alone),'pixelMelt');
        if(ops.soundT<=0&&(to.phase==='gas'||from.glow!==to.glow)){ops.note('hiss');ops.soundT=0.5}
      }
    }
    sim.events.length=0;
    for(const e of bodies.events.splice(0)){
      const b=e.body,thrown=b.kind==='object';
      if(e.type==='fall')b.by=ops.felledBy();
      else if(e.type==='rest'&&!thrown&&ops.isTimber(b,e.mass))credit(b.by,'pixelTimber');
      if(e.type!=='rest'||!thrown&&e.broken)ops.note('body',e.type,Math.round(e.mass),e.material.name,r3(e.speed||0),e.point.map(r3),thrown);
    }
  };
  const credit=(who,id)=>{
    if(!who)return;
    if(who===me())out.push(['ach',id]);else mailFor(who).ach.push(id);
  };
  // info: {lead: id of who runs the world (null: just me), members: Set of ids, poses: Map(id->{pose:[x,y,z,...]}), watching}
  // Returns what to show and hear: ['dig'|'toss'|'chip'|'land'|'break'|'hiss'|'body'|'ach', ...]
  S.update=(dt,next)=>{
    info={members:new Set(),poses:new Map(),...next};
    S.time+=dt;S.clock+=dt;
    role();
    for(const id of S.holds.keys())if(!info.members.has(id))S.holds.delete(id);
    if(S.mode==='follow'){
      if(!S.synced){
        waited+=dt;
        if((helloAt-=dt)<=0){helloAt=HELLO_EVERY;emit({op:'hi'},S.lead)}
        // no answer (they may be on an older game): get on with it alone
        if(waited>GIVE_UP&&!S.alone){S.alone=true;forget()}
      }else if((pingAt-=dt)<=0){pingAt=PING_EVERY;emit({op:'ping'},S.lead)}
    }
    if(S.simulates()){
      sim.sun=sunStrength(S.clock);
      sim.update(dt);
      if(!ops.felledBy())bodies.cutter=null;   // a tree felled a moment ago falls away from whoever cut it
      bodies.step(dt);
      events();
      ops.step(dt);
      if(mine&&!ops.thrown.has(me()))mine=null;
    }else{
      // glide the falling pieces toward where the leader last had them
      const k=Math.min(1,dt*12);
      for(const b of bodies.list){
        if(!b.remote||!b.to)continue;
        const [p,q]=b.to,flip=b.q.reduce((t,v,a)=>t+v*q[a],0)<0?-1:1;
        b.pos=b.pos.map((v,a)=>v+(p[a]-v)*k);
        const r=b.q.map((v,a)=>v+(q[a]*flip-v)*k),l=Math.hypot(...r)||1;
        b.q=r.map(v=>v/l);
      }
      ops.step(dt);
      G.loosened.length=0;sim.events.length=0;bodies.events.length=0;
    }
    const fresh=ops.fx.splice(0);
    out.push(...fresh.filter(e=>!((e[0]==='dig'||e[0]==='toss')&&e[4+(e[0]==='toss')]===me())));
    if(S.mode==='lead'){
      for(const [id,l] of S.listeners)if(!info.members.has(id)&&S.time-l.seen>FORGET)S.listeners.delete(id);
      if(!S.listeners.size){G.changed=null;mail.clear();announced.clear();fxWait=[]}
      else{
        fxWait.push(...fresh);
        if((batchAt-=dt)<=0){
          batchAt=BATCH_EVERY;
          flush(fxWait);fxWait=[];
          for(const [id] of mail)if(S.listeners.has(id))emit({op:'w',...takeMail(id)},id);
        }
      }
    }
    const list=out;out=[];
    return list;
  };
  // what is in my hands (and what I have set down), for the others to see: {o:[[cell,name]],f,l,g,down} | {m:name,part,down} | null
  S.hold=(dt,h)=>{
    if(S.mode==='solo'||info.watching)return;
    holdAt-=dt;
    const sig=JSON.stringify(h);
    if(sig===holdSig&&holdAt>0)return;
    holdSig=sig;holding=h;holdAt=HOLD_EVERY;
    for(const id of info.members)if(id!==me())emit({op:'hold',h:holding},id);
  };
  // before walking out: let what is in flight land, and tell everyone
  S.leave=()=>{
    if(S.mode!=='lead'||!S.listeners.size)return;
    ops.landAll();
    for(let k=0;k<400&&(G.changed?.size||mail.size);k++){
      flush();
      for(const [id] of mail){const m=takeMail(id);if(S.listeners.has(id))emit({op:'w',...m},id)}
    }
  };
  return S;
}
