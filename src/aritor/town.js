// What makes the city a town: district lookup, the market squares, guardhouses and district landmarks, the stores one can walk into,
// the spots where people stand (P.props 'spot') and the guards' beats. Pure, called by plan.js. See "Town life" in docs/aritor.md.
import {layoutCarriages} from './carriages.js';
import {valueNoise2,mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';
import {DISTRICT_SEEDS,PLACES,GATE,APEX} from './map.js';
import {mapX,mapZ,chunkAt} from './config.js';
import {nameStores,PLACE_SIGNS} from './signs.js';
import {openBarbers} from './barbers.js';
import {CIVIC} from './civic-sites.js';
import {hangStores,streetSigns} from './street-signs.js';

export function districtAt(seed,x,z){
  const wx=x+(valueNoise2(x/260,z/260,seed*131+11)-.5)*150,wz=z+(valueNoise2(x/260,z/260,seed*131+12)-.5)*150;let best=1e18,kind='common';
  for(const s of DISTRICT_SEEDS){const d=(wx-s.x)**2+(wz-s.z)**2;if(d<best){best=d;kind=s.kind}}return kind;
}

const toW=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
const yawTo=(x,z,tx,tz)=>Math.atan2(x-tx,z-tz);   // the turn that makes local -z look from the first point toward the second

// ---- what stands about on the harbor wall: cranes at the edge, goods, nets and boats behind them ----
export const HARBOR_GOODS={crane:[2.7,2.7,5.6],cargo:[4,2.4,1.3],netrack:[4.2,1.2,2],catch:[4,2.2,1]};   // width, depth, how high it stands in the way
export function harborGoods(P,push){
  const quays=P.places.filter(p=>p.id==='quay'),by=(o,q)=>{const r=(q.pier?q.d:q.w)/2+12;return o.x>q.x-r&&o.x<q.x+r&&o.z>q.z-r&&o.z<q.z+r},spots=[];
  for(const list of P.props)for(const p of list)if(p.kind==='spot')spots.push(p);
  for(const [n,q] of quays.entries()){
    const S=P.solids.filter(o=>by(o,q)),near=spots.filter(o=>by(o,q)),R=mulberry32(q.x*7+q.z*13|0),steps=mulberry32((Math.abs(Math.round(q.x*3+q.z))&2047)*9973+17),cut=!q.pier&&steps()<.6&&q.w>14?(steps()-.5)*(q.w-12):null;   // (the steps props.js cuts)
    const set=(mark,lx,lz,turn)=>{const [w,d,h]=HARBOR_GOODS[mark],r=Math.hypot(w,d)/2,[x,z]=toW(q,lx,lz),yaw=q.yaw+turn;
      if(q.wall&&lz-d/2<3.4)return;   // (the foot of the wall and its stair)
      if(cut!==null&&lz+d/2>q.d/2-2.6&&Math.abs(lx-cut)<4+w/2)return;
      for(const o of quays)if(o!==q){const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),t=Math.sin(o.yaw);if(Math.abs(dx*c-dz*t)<o.w/2+r+.6&&Math.abs(dx*t+dz*c)<o.d/2+r+.6)return}   // never where one wall or pier runs into the next
      if(S.some(o=>Math.hypot(o.x-x,o.z-z)<(o.r??Math.min(o.w,o.d)/2)+r+.8)||near.some(o=>Math.hypot(o.x-x,o.z-z)<r+1))return;
      if(P.props[chunkAt(x,z)]?.some(p=>p.kind!=='spot'&&Math.hypot(p.x-x,p.z-z)<r+.6))return;
      push('mark',x,z,yaw,{mark,y:q.y,seed:R()});const o={x,z,yaw,w:w-.5,d:d-.3,top:q.y+h};S.push(o);P.solids.push(o)};
    if(q.pier){for(let z=-q.d/2+26;z<q.d/2-8;z+=9+R()*6)set(R()<.6?'cargo':R()<.5?'netrack':'catch',(R()<.5?-1:1)*3.1,z,Math.PI/2);continue}
    // the edge is for boats and the back for the street: goods lie along both, the middle is walked
    if(n%3===0)set('crane',(R()-.5)*(q.w-14),q.d/2-2.1,0);
    for(let x=-q.w/2+6;x<q.w/2-5;x+=4.8+R()*3){const k=R();set(k<.42?'cargo':k<.74?'netrack':'catch',x,R()<.6?q.d/2-2.4:-q.d/2+2.4,(R()-.5)*.2+(R()<.5?0:Math.PI))}
  }
}

// a market a district: [district, trade, map pixel it wants to be near, width, depth]
export const MARKET_WANTS=[
  ['old','veg',[520,700],42,30],['market','cloth',[1150,690],50,36],['college','books',[935,470],36,30],['noble','jewels',[1045,1000],40,34],
  ['arena','arms',[1385,500],46,32],['smith','tools',[1275,1430],36,28],['shipyard','rope',[835,890],40,30],['slum','secondhand',[1570,1120],32,26],
  ['villa','flowers',[1630,790],36,30],['common','flowers',[600,450],40,32],
];
const LANDMARK={old:'bellpost',market:'dyeracks',college:'sphere',noble:'column',arena:'stable',smith:'forge',shipyard:'keel',slum:'vats',villa:'gazebo',common:'washhouse',harbor:'nets',south:'washhouse',gate:'bellpost'};
export const LANDMARK_SIZE={bellpost:[5,5],dyeracks:[9,6],sphere:[6,6],column:[6,6],stable:[11,7],forge:[8,6],keel:[14,8],vats:[10,7],gazebo:[7,7],washhouse:[9,7],nets:[10,6],guardhouse:[8,6]};
const GUARDHOUSES=[[GATE.x+40,GATE.z+30],[PLACES.square.x+PLACES.square.w/2+10,PLACES.square.z],[mapX(590),mapZ(835)],[PLACES.barbitseum.x-60,PLACES.barbitseum.z+135],[mapX(1180),mapZ(660)]];

// search outward from (px,pz) for a free turned rectangle; near a main road is better
function findSite(free,roadNear,px,pz,w,d,R,want){
  let best=null,cost=1e9;
  for(let r=0;r<=R;r+=12){
    if(r-40>cost)break;
    const n=r?Math.ceil(TAU*r/16):1;
    for(let a=0;a<n;a++){
      const x=px+Math.cos(a/n*TAU)*r,z=pz+Math.sin(a/n*TAU)*r,q=roadNear(x,z,110),c=r*.5+(q?Math.abs(q.dist-q.hw-d/2-2)*2.2:220);
      if(c>=cost||want&&!want(x,z))continue;
      const yaw=q?yawTo(x,z,q.x,q.z):(r*7+a)%TAU,o={x,z,yaw,w,d};
      if(free(o)){best=o;cost=c}
    }
  }
  return best;
}

// reserved before the streets are laid: market squares (irregular: a square and a nook off one side), guardhouses, a landmark a district
export function reserveTown({seed,rand,free,roadNear,take,place}){
  const at=(x,z)=>districtAt(seed,x,z),markets=[];
  for(const [kind,trade,[px,py],w,d] of MARKET_WANTS){
    let o=null;
    for(const [k,strict] of [[1,true],[.8,true],[.65,true],[.65,false]]){
      o=findSite(free,roadNear,mapX(px),mapZ(py),Math.round(w*k),Math.round(d*k),strict?330:520,strict?(x,z)=>at(x,z)===kind:null);if(o)break}
    if(!o)continue;
    const y=take(o,22,true);place('market',o,{y,yaw:o.yaw,w:o.w,d:o.d,kind:trade,trade});
    const m={x:o.x,z:o.z,y,yaw:o.yaw,w:o.w,d:o.d,trade,district:kind};markets.push(m);
    const first=rand()*4|0;
    for(let i=0;i<4;i++){const e=(first+i)%4,nw=10+rand()*9,nd=8+rand()*6,u=(rand()-.5)*.6,[x,z]=toW(m,e<2?(e?1:-1)*(m.w/2+nw/2-1):u*m.w,e<2?u*m.d:(e===2?1:-1)*(m.d/2+nd/2-1)),n={x,z,yaw:m.yaw,w:nw,d:nd};
      if(free(n,m)){take(n,8,true,y);place('market',n,{y,yaw:n.yaw,w:nw,d:nd,kind:trade,trade,annex:true});m.nook=n;break}}
  }
  const extra=(mark,px,pz,district)=>{
    const [w,d]=LANDMARK_SIZE[mark],o=findSite(free,roadNear,px,pz,w+3,d+3,260);if(!o)return;
    const y=take(o,10,false);place('townmark',{x:o.x,z:o.z},{y,yaw:o.yaw,w,d,mark,district});
  };
  for(const [x,z] of GUARDHOUSES)extra('guardhouse',x,z,'guard');
  for(const m of markets){const [x,z]=toW(m,(rand()<.5?-1:1)*(m.w/2+14),m.d*.3);extra(LANDMARK[m.district],x,z,m.district)}
  for(const [kind,px,py] of [['harbor',560,850],['gate',370,625],['south',1420,1300],['shipyard',800,915],['slum',1600,1140],['smith',1300,1470]])extra(LANDMARK[kind],mapX(px),mapZ(py),kind);
  return markets;
}

// the civic buildings' ground (civic-sites.js): level, near a street, its front turned to it, a lane to it where it stands back
export function reserveCivic({free,roadNear,take,place,heightAt}){
  const made=[];
  for(const c of CIVIC){
    if(c.infill)continue;   // (infill.js)
    let o=null;const near=c.id==='dungeon'&&made.find(m=>m.site==='barracks');
    const fit=at=>{for(const [k,R] of [[1,260],[.93,380],[.85,520],[.85,900]]){const q=findSite(free,roadNear,at[0],at[1],Math.round(c.w*k),Math.round(c.d*k),R);if(q)return q}return null};
    // the dungeon: beside the barracks, on the side where the ground before its gate is nearest its own level
    if(near){let best=1e9;for(const [dx,dz] of [[1,6],[-1,6],[1,-60],[-1,-60],[1,60],[-1,60],[0,-70],[0,70]]){const q=fit(toW(near,dx*(near.w/2+26),dz));if(!q)continue;
      const y=heightAt(q.x,q.z);let bad=Math.hypot(q.x-near.x,q.z-near.z)*.07;for(const k of [4,10,16,24])for(const u of [-.3,0,.3])bad=Math.max(bad,Math.abs(heightAt(...toW(q,u*q.w,-q.d/2-k))-y)+Math.hypot(q.x-near.x,q.z-near.z)*.07);
      if(bad<best){best=bad;o=q}}}
    else o=fit([c.x,c.z]);
    if(!o)continue;
    const q=roadNear(o.x,o.z,160);if(c.toward)o.yaw=yawTo(o.x,o.z,c.toward.x,c.toward.z);
    // its yard stands near the level of the street before it, not in a pit under it
    let level;if(q&&!near){const h=heightAt(o.x,o.z),r=heightAt(q.x,q.z),g=Math.max(0,q.dist-q.hw-o.d/2)*.1+.4;level=Math.max(1.9,Math.min(r+g,Math.max(r-g,h)));if(Math.abs(level-h)<1.5)level=undefined}
    const y=take(o,26,c.id!=='cemetery',level);place('civic',{x:o.x,z:o.z},{site:c.id,name:c.name,...(!c.built&&{hidden:true}),y,yaw:o.yaw,w:o.w,d:o.d});
    let lane=null;
    if(q&&q.dist-q.hw>o.d/2+1){const a=toW(o,0,-o.d/2),n=Math.max(2,Math.ceil(Math.hypot(q.x-a[0],q.z-a[1])/6));lane=Array.from({length:n+1},(_,i)=>[a[0]+(q.x-a[0])*i/n,a[1]+(q.z-a[1])*i/n])}
    made.push({site:c.id,x:o.x,z:o.z,y,yaw:o.yaw,w:o.w,d:o.d,lane});
  }
  return made;
}

/* ---------- the stores one can walk into ---------- */
const TRADES={old:['baker','butcher','potter','apothecary','baker'],market:['cloth','lanterns','apothecary','cloth','baker'],college:['books','books','apothecary','lanterns'],noble:['jewels','wine','cloth','flowers','jewels'],
  arena:['armor','butcher','armor','baker','wine'],smith:['smith','smith','potter','armor'],shipyard:['rope','rope','fish'],harbor:['fish','rope','wine','fish'],slum:['secondhand','secondhand','potter','secondhand'],
  villa:['flowers','baker','wine','potter'],south:['flowers','baker','butcher','potter'],common:['baker','butcher','potter','cloth','flowers'],gate:['baker','lanterns','rope','smith']};

export function chooseStores({seed,lots,LOT,KIND_NAMES,markets,heightAt,paved,flag,shopFlag,topOf}){
  const n=lots.length/LOT,cand=[];
  for(let i=0;i<n;i++){
    const q=i*LOT,x=lots[q],z=lots[q+1],y=lots[q+2],w=lots[q+3],d=lots[q+4],yaw=lots[q+5],style=lots[q+7];if(w<7||d<8||w>24||d>22||style===6||lots[q+11]&128)continue;   // (128: FLAG.doorM, a house on a court)
    const o={x,z,yaw},[fx,fz]=toW(o,0,-d/2-1.8);if(!paved(fx,fz))continue;
    const door=heightAt(...toW(o,0,-d/2-.4));let lo=1e9,hi=-1e9,top=-1e9;
    for(let a=0;a<=4;a++){const h=heightAt(...toW(o,(a/4-.5)*w,-d/2-.4));lo=Math.min(lo,h);hi=Math.max(hi,h)}
    if(hi-lo>=.4)continue;
    // out past the doorstep too: its sides must stay a step anyone can take
    for(let a=0;a<=4;a++)lo=Math.min(lo,heightAt(...toW(o,(a/4-.5)*w,-d/2-1.3)));
    for(let a=0;a<=4&&top<=door+.4;a++)for(let b=0;b<=4;b++)top=Math.max(top,heightAt(...toW(o,(a/4-.5)*w,(b/4-.5)*d)));
    const floorY=clamp(top+.04,door+.12,door+.4);
    if(top>floorY||floorY-lo>.48||floorY-y>.8)continue;
    cand.push({i,x,z,y,w,d,yaw,floorY,main:!!(lots[i*LOT+11]&shopFlag),district:KIND_NAMES[lots[i*LOT+9]],r:valueNoise2(i*.37,i*.11,seed+91)});
  }
  cand.sort((a,b)=>a.r-b.r);
  const stores=[],used=new Set(),count={};
  const gap=(c,g)=>stores.every(s=>(s.x-c.x)**2+(s.z-c.z)**2>g*g);
  const open=(c,kind)=>{
    const L=TRADES[c.district],k=count[c.district]=(count[c.district]||0)+1,style=lots[c.i*LOT+7],floors=lots[c.i*LOT+6];
    used.add(c.i);lots[c.i*LOT+11]|=flag;
    stores.push({lot:c.i,kind,trade:kind==='tavern'?'wine':L[(k-1)%L.length],x:c.x,z:c.z,y:c.y,yaw:c.yaw,w:c.w,d:c.d,floors,style,district:c.district,seed:lots[c.i*LOT+8],chunk:lots[c.i*LOT+10],
      floorY:c.floorY});stores[stores.length-1].topY=topOf(stores[stores.length-1]);
  };
  const take=(list,kind,num,g)=>{for(const c of list){if(num<=0)break;if(!used.has(c.i)&&gap(c,g)){open(c,kind);num--}}};
  // thickest round the markets: a tavern or two and a row of shops each
  for(const m of markets){const near=cand.filter(c=>Math.hypot(c.x-m.x,c.z-m.z)<110).sort((a,b)=>Math.hypot(a.x-m.x,a.z-m.z)-Math.hypot(b.x-m.x,b.z-m.z));
    take(near.slice(2),'tavern',1,8);take(near,'shop',9,0)}
  // every district has its own
  for(const k of KIND_NAMES){const own=cand.filter(c=>c.district===k);take(own,'tavern',2-stores.filter(s=>s.district===k&&s.kind==='tavern').length,90);take(own.filter(c=>c.main).concat(own),'shop',7-stores.filter(s=>s.district===k&&s.kind==='shop').length,30)}
  // and along the main streets
  const main=cand.filter(c=>c.main);
  take(main,'tavern',8,320);take(main,'shop',60,70);
  take(main.concat(cand),'shop',209-stores.length,40);
  nameStores(stores);
  openBarbers(stores,markets);   // a few of them are barbers
  return stores;
}

/* ---------- market squares: stalls in clusters round a middle, crates behind, people about ---------- */
export function layMarkets({rand,markets,prop,post,spot}){
  const ra=(a,b)=>a+(b-a)*rand();
  const HEART={veg:'well',cloth:'fountain',books:'tree',jewels:'fountain',arms:'well',tools:'well',rope:'well',secondhand:'well',flowers:'fountain',food:'fountain',fish:'fountain'};
  const BEHIND={veg:['sacks','crate','sacks'],cloth:['dyevat','crate','dyevat'],books:['bookpile','crate'],jewels:['crate','amphorae'],arms:['weaponrack','armorstand','crate'],tools:['anvil','barrel','weaponrack'],
    rope:['coil','barrel','coil'],secondhand:['junk','junk','crate'],flowers:['blooms','blooms','crate'],food:['sacks','barrel','crate'],fish:['barrel','crate','nets']};
  const made=[];
  for(const m of markets){
    const heart=HEART[m.trade]||'well',[hx,hz]=toW(m,ra(-3,3),ra(-3,3));
    if(heart==='tree')prop('mark',hx,hz,m.yaw,{mark:'marketree'});else prop(heart,hx,hz,m.yaw);
    post(hx,hz,heart==='fountain'?2.6:heart==='well'?1.5:.7,1.4);
    spot('draw',hx+(heart==='fountain'?3.1:2),hz,hx,hz);
    const taken=[{x:hx,z:hz,r:4}],W=m.w/2-4.6,D=m.d/2-4.4,clear=(x,z,r)=>taken.every(t=>Math.hypot(t.x-x,t.z-z)>t.r+r);
    const want=Math.round(clamp(m.w*m.d/130,6,13));
    for(let c=0,tries=0;c<want&&tries<140;tries++){
      const lx=ra(-W,W),lz=ra(-D,D),[cx,cz]=toW(m,lx,lz),face=yawTo(cx,cz,hx,hz)+ra(-.35,.35),o={x:cx,z:cz,yaw:face},num=2+(rand()*2.2|0);
      let n=0;
      for(let k=0;k<num;k++){const [x,z]=toW(o,(k-(num-1)/2)*3.3,ra(-.5,.5)),[qx,qz]=toW({...m,x:0,z:0,yaw:-m.yaw},x-m.x,z-m.z);
        if(Math.abs(qx)>W+.6||Math.abs(qz)>D+.6||!clear(x,z,1.9))continue;
        const yaw=face+ra(-.12,.12),s={x,z,yaw};
        prop('stall',x,z,yaw,{trade:m.trade});post(x,z,1.25,2.4);taken.push({x,z,r:1.9});n++;
        spot('keep',...toW(s,ra(-.5,.5),.95),...toW(s,0,-3));
        if(rand()<.8)spot('browse',...toW(s,ra(-.8,.8),-1.75),x,z);
        if(rand()<.85){const [bx,bz]=toW(s,ra(-1.3,1.3),2.2);if(clear(bx,bz,.6)){const kind=BEHIND[m.trade][rand()*BEHIND[m.trade].length|0];prop('mark',bx,bz,yaw+ra(-.4,.4),{mark:kind});if(kind==='anvil')spot('hammer',...toW({x:bx,z:bz,yaw},0,.75),bx,bz)}}
      }
      if(n)c++;
    }
    // a nook off the side: food carts, or somebody playing to a ring of listeners
    const n=m.nook||{x:toW(m,W,D)[0],z:toW(m,W,D)[1],yaw:m.yaw};
    if(m.trade==='arms'){prop('stall',n.x,n.z,yawTo(n.x,n.z,hx,hz),{trade:'food'});post(n.x,n.z,1.25,2.4);spot('keep',...toW({x:n.x,z:n.z,yaw:yawTo(n.x,n.z,hx,hz)},0,.95),hx,hz);
      for(const s of [-1,1]){const [x,z]=toW(m,s*(m.w/2-4),m.d/2-4);if(clear(x,z,1.5)){prop('cart',x,z,m.yaw+s);post(x,z,1.3,2.4)}}}
    else{const a=rand()*TAU;spot('perform',n.x,n.z,n.x+Math.cos(a),n.z+Math.sin(a));for(let i=0;i<3;i++){const b=a+(i-1)*.6;spot('watch',n.x+Math.cos(b)*2.6,n.z+Math.sin(b)*2.6,n.x,n.z)}}
    for(let i=0,got=0;i<40&&got<2;i++){const [x,z]=toW(m,ra(-W,W),ra(-D,D));if(clear(x,z,3)){spot('play',x,z,hx,hz);taken.push({x,z,r:3});got++}}
    // a tree or two in odd corners
    for(const [a,b] of [[-1,-1],[1,1],[1,-1]])if(rand()<.55){const [x,z]=toW(m,a*(m.w/2-ra(.9,1.3)),b*(m.d/2-ra(.9,1.3)));prop('mark',x,z,rand()*TAU,{mark:'marketree'});post(x,z,.8,3)}
    for(const s of [-1,1]){const [x,z]=toW(m,s*(m.w/2-1.2),ra(-.3,.3)*m.d);prop('bench',x,z,m.yaw+s*Math.PI/2);if(m.trade==='books')spot('read',x,z,m.x,m.z)}
    made.push({m,beat:3.2});
  }
  return made;
}

// patrol walks: round each market and the square, and a stretch of the ring road
export function beats({markets,square,ring,pal,clearAt}){
  const out=[],round=(o,inset)=>{const pts=[],w=o.w/2-inset,d=o.d/2-inset,C=[[-w,-d],[w,-d],[w,d],[-w,d]];
    for(let i=0;i<4;i++){const a=C[i],b=C[(i+1)%4],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/9);for(let k=0;k<n;k++){const [x,z]=toW(o,a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n);pts.push(x,z)}}
    out.push({pts,kind:'city'})};
  for(const m of markets)round(m,3.2);
  if(square)round(square,2.2);
  // out along one side of the thoroughfare and back along the other, near the Public Square's end
  {const R=ring.pts;let best=0,bd=1e18;for(let i=0;i<R.length;i+=4){const d=(R[i]-PLACES.square.x)**2+(R[i+2]-PLACES.square.z)**2;if(d<bd){bd=d;best=i/4}}
    const go=[],back=[];
    for(let k=Math.max(1,best-16);k<Math.min(R.length/4-1,best+16);k++){const o=k*4,dx=R[o+4]-R[o-4],dz=R[o+6]-R[o-2],l=Math.hypot(dx,dz)||1,nx=-dz/l*0.45,nz=dx/l*0.45;   // (down the middle: the carriages have the sides)
     
      if(clearAt(R[o]+nx,R[o+2]+nz)&&clearAt(R[o]-nx,R[o+2]-nz)){go.push(R[o]+nx,R[o+2]+nz);back.unshift(R[o]-nx,R[o+2]-nz)}}
    if(go.length>6)out.push({pts:go.concat(back),kind:'city'})}
  {const pts=[];for(const [a,b] of [[-14,-205],[14,-205],[14,-292],[-14,-292]]){pts.push(...toW(pal,a,b))}out.push({pts,kind:'royal'})}
  return out;
}

// guards at their posts, the King's Guard on the palace steps, and the small work of the streets
export function postSpots({rand,places,props,lots,LOT,KIND_NAMES,flag,spot,prop,post,paved,pal,lib}){
  const ra=(a,b)=>a+(b-a)*rand();
  for(const p of places)if(p.id==='townmark'){
    const [w,d]=[p.w,p.d];prop(p.mark==='guardhouse'?'guardhouse':'mark',p.x,p.z,p.yaw,{mark:p.mark});
    const s={x:p.x,z:p.z,yaw:p.yaw},go=(act,lx,lz,tx=lx,tz=lz-3,who)=>spot(act,...toW(s,lx,lz),...toW(s,tx,tz),who);
    if(p.mark==='guardhouse'){for(const q of [-1,1])go('guard',q*1.3,-d/2-.7);go('lean',w/2+.5,0,w/2+4,0,'guard')}
    else if(p.mark==='nets'){go('mend',-2,-d/2-.3,-2,0);go('mend',2.4,-d/2-.3,2.4,0)}
    else if(p.mark==='keel'){go('mend',-4,-d/2-.4,-4,0);go('mend',3,-d/2-.4,3,0);go('load',w/2+1,0,0,0)}
    else if(p.mark==='forge')go('hammer',-1,-d/2+1.2,-1,-d/2);
    else if(p.mark==='washhouse'){go('draw',-2,-d/2-.6,-2,0);go('draw',2,-d/2-.6,2,0)}
    else if(p.mark==='sphere'){go('read',-w/2-.3,0,0,0);go('read',w/2+.3,1,0,0)}
    else if(p.mark==='column'){go('pray',0,-d/2-.6,0,0);go('watch',2,-d/2-1,0,0)}
    else if(p.mark==='stable'){go('load',-w/2-.8,-1,0,-1);go('lean',w/2+.6,0,w/2+4,0)}
    else{go('lean',w/2+.5,0,w/2+4,0);go('sweep',-1,-d/2-.6)}
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])post(...toW(s,a*(w/2-.9),b*(d/2-.9)),.8,3);
    post(p.x,p.z,Math.min(w,d)*.32,3);
  }
  // the palace: flanking the stairs, at their head and before the doors
  for(const q of [-1,1]){for(const [a,b] of [[22,-200.5],[44.5,-200.5],[13,-146],[40,-146],[6,-128]])spot('royal',...toW(pal,q*a,b),...toW(pal,q*a,b-20),'royal')}
  if(lib)for(const q of [-1,1]){const d=lib.d/2+18;spot('read',...toW(lib,q*30,-d),...toW(lib,q*30,-d-9))}
  for(const p of places){
    if(p.id==='square'){for(const [a,b] of [[-1,-1],[1,1],[1,-1]])spot('guard',...toW(p,a*p.w*.22,b*(p.d/2-3)),p.x,p.z);
      for(let i=0;i<3;i++)spot('play',...toW(p,ra(-.3,.3)*p.w,ra(.55,.8)*p.d/2*(i&1?1:-1)),p.x,p.z)}
    else if(p.id==='quay'&&rand()<.7){const q={x:p.x,z:p.z,yaw:p.yaw};spot(rand()<.75?'load':'mend',...toW(q,ra(-.3,.3)*p.w,ra(-.2,.2)*Math.min(p.d,20)),...toW(q,0,p.d))}
    else if(p.id==='gate'){for(const s of [-1,1])spot('guard',p.x+14,p.z+s*5,p.x+30,p.z+s*5)}
    else if(p.id==='well'||p.id==='fountain'){spot('draw',p.x+(p.id==='well'?2.1:3.2),p.z,p.x,p.z);spot('play',p.x-5,p.z+4,p.x,p.z)}
    else if(p.id==='tega'){for(const s of [-1,1])spot('lean',...toW(p,s*(p.w/2+.6),-p.d/2),...toW(p,s*(p.w/2+.6),-p.d/2-8))}
  }
  // at the house doors: sweeping, leaning, a street shrine
  const L=lots,near={sweep:.0042,lean:.003,pray:.0012};
  for(let i=0;i<L.length/LOT;i++){
    if(L[i*LOT+11]&flag)continue;const r=rand();if(r>.0084)continue;
    const o={x:L[i*LOT],z:L[i*LOT+1],yaw:L[i*LOT+5]},w=L[i*LOT+3],d=L[i*LOT+4],a=ra(-.3,.3)*w,[x,z]=toW(o,a,-d/2-.75);if(!paved(x,z))continue;
    if(r<near.sweep)spot('sweep',x,z,...toW(o,a,-d/2-4));
    else if(r<near.sweep+near.lean)spot('lean',...toW(o,a,-d/2-.4),...toW(o,a,-d/2-4));
    else{prop('mark',...toW(o,a,-d/2-.28),o.yaw,{mark:'shrine'});spot('pray',...toW(o,a,-d/2-1.3),x,z+0*d)}
  }
}

// where a main road passes from one quarter into another: an arch over a narrow road, a pair of pillars by a broad one
export function gateways({seed,roads,prop,post,clearAt}){
  const done=[];
  for(const r of roads){
    if(r.id==='west'||r.id==='palace')continue;let was=null,s=0,run=0;
    for(let i=1;i<r.hw.length;i++){
      const x=r.pts[2*i],z=r.pts[2*i+1],px=r.pts[2*i-2],pz=r.pts[2*i-1];s+=Math.hypot(x-px,z-pz);run+=Math.hypot(x-px,z-pz);
      if(s<24)continue;s=0;const k=districtAt(seed,x,z);
      if(was&&k!==was&&run>110&&!done.some(q=>Math.hypot(q[0]-x,q[1]-z)<170)&&Math.hypot(x-APEX.x,z-APEX.z)>120){
        const dx=x-px,dz=z-pz,l=Math.hypot(dx,dz),nx=-dz/l,nz=dx/l,hw=r.hw[i]-.55;
        if(clearAt(x+nx*hw,z+nz*hw,x,z)&&clearAt(x-nx*hw,z-nz*hw,x,z)){
          // the face met walking on shows the quarter entered, the other face the one left
          const name=q=>PLACE_SIGNS['d.'+q]?'d.'+q:null;
          prop('gateway',x,z,Math.atan2(dx,dz),{w:hw*2,arch:r.w<=12,district:k,name:name(k),back:name(was)});for(const q of [-1,1])post(x+nx*hw*q,z+nz*hw*q,.55,5);done.push([x,z]);run=0}
      }
      was=k;
    }
  }
}

/* ---------- the written signs, the notice boards and the curiosities ---------- */
// P.boards [{id,x,y,z,yaw,w,h}]: blank notice boards, (x,y,z) the middle of the panel's face, looking -z turned by yaw.
// P.curios [{id,kind,x,y,z,yaw}]: things to find, standing at (x,y,z) and fronting -z turned by yaw.
export function signsAndCurios({P,props,prop,post,heightAt,taken,lots,LOT,FLAG,KIND_NAMES,flat,skip}){
  const hash=new Map(),G=8,key=(i,j)=>i*65536+j;
  const file=(x,z,r)=>{for(let i=Math.floor((x-r)/G);i<=Math.floor((x+r)/G);i++)for(let j=Math.floor((z-r)/G);j<=Math.floor((z+r)/G);j++){const k=key(i,j);(hash.get(k)||hash.set(k,[]).get(k)).push([x,z,r])}};
  for(const s of P.solids)file(s.x,s.z,s.r??Math.hypot(s.w,s.d)/2);
  for(const L of props)for(const p of L)if(p.kind!=='laundry'&&p.kind!=='gateway')file(p.x,p.z,p.kind==='spot'?0.8:p.kind==='stall'||p.kind==='cart'?1.6:0.7);
  for(const s of P.stores){const [x,z]=toW(s,0,-s.d/2-1.5);file(x,z,2.5)}
  for(let i=0;i<P.lanterns.length;i+=4)file(P.lanterns[i],P.lanterns[i+2],0.9);
  const near=(x,z,r)=>{for(let i=Math.floor((x-r)/G);i<=Math.floor((x+r)/G);i++)for(let j=Math.floor((z-r)/G);j<=Math.floor((z+r)/G);j++)for(const [a,b,q] of hash.get(key(i,j))||[])if(Math.hypot(a-x,b-z)<r+q)return true;return false};
  // clear ground for a disc of radius r, level enough
  const clear=(x,z,r,road)=>{if(near(x,z,r))return false;const h=heightAt(x,z);
    for(let i=0;i<9;i++){const a=i*TAU/8,q=i<8?r:0,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;if(taken(px,pz,road)||Math.abs(heightAt(px,pz)-h)>0.2+r*0.12)return false}
    return !P.decks.some(d=>Math.hypot(d.x-x,d.z-z)<Math.min(d.w,d.d)/2+r)};
  // the nearest clear spot to (x,z), spiraling out
  const site=(x,z,r,{reach=30,road=false,also=null}={})=>{for(let q=0;q<=reach;q+=1.5){const n=q?Math.ceil(TAU*q/2):1;for(let i=0;i<n;i++){const a=i/n*TAU,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;if(clear(px,pz,r,road)&&(!also||also(px,pz)))return [px,pz]}}return null};
  const hold=(x,z,r,h=2.4)=>{post(x,z,r,h);file(x,z,r)};
  // a sign or thing fronting the point it is read from; posts: [local x, local z, radius] colliders
  const stand=(kind,at,face,r,extra,posts,opt)=>{const s=site(at[0],at[1],r,opt);if(!s)return null;const [x,z]=s,yaw=yawTo(x,z,face[0],face[1]),p=prop(kind,x,z,yaw,extra);if(!p)return null;
    for(const [a,b,q] of posts){const [px,pz]=toW({x,z,yaw},a,b);post(px,pz,q,2.4)}file(x,z,r);return p};
  const sign=(key,form,at,face,opt)=>stand('sign',at,face,form==='plate'?0.9:1.9,{key,form},form==='stele'?[[-1.1,0,.45],[0,0,.45],[1.1,0,.45]]:form==='post'?[[-1.6,0,.15],[1.6,0,.15]]:[[0,0,.15]],opt);
  const place=id=>P.places.find(p=>p.id===id),front=(o,d,side=0)=>[toW(o,side,-d),toW(o,side,-d-12)];

  /* important places */
  const lib=place('library'),bar=place('barbitseum'),tega=place('tega'),gate=place('gate'),sq=place('square');
  if(lib)for(const q of [-1,1])sign('library','stele',...front(lib,lib.d/2+21,q*54));
  if(bar)for(const q of [-1,1])sign('barbitseum','stele',...front(bar,bar.r+7,q*14),{reach:40});
  if(tega)sign('tega','stele',...front(tega,tega.d/2+5,9));
  for(const s of P.places)if(s.id==='school')sign('k.'+s.key,'stele',...front(s,s.d/2+5,9));
  if(gate)sign('westgate','stele',toW(gate,11,gate.d/2+5),toW(gate,11,gate.d/2+30),{reach:40});
  if(sq)for(const q of [-1,1])sign('square','stele',toW(sq,q*13,-sq.d/2+2.5),toW(sq,q*13,-sq.d));
  for(const m of P.markets){const k=m.trade==='fish'?'fishmarket':'m.'+(m.trade);for(const q of [-1,1])sign(k,'post',toW(m,q*m.w*0.22,q*(m.d/2-1.6)),toW(m,q*m.w*0.22,q*m.d),{reach:14})}
  {const fm=P.markets.find(m=>m.trade==='fish');if(fm){sign('harbor','post',[fm.x+34,fm.z+44],[fm.x+60,fm.z],{reach:60});sign('harbor','post',[fm.x+120,fm.z+150],[fm.x+120,fm.z+90],{reach:60})}}

  /* where the carriages call: the stop's name on a plate beside the road */
  for(const s of layoutCarriages({ring:P.ring}).stops)for(const side of [1,-1]){const x=s.x-s.tz*7.4*side,z=s.z+s.tx*7.4*side;if(sign(s.key,'plate',[x,z],[s.x,s.z],{reach:9,road:true}))break}

  /* Gado's Thoroughfare: a plate at the corners along the ring */
  {const R=P.ring.pts,n=R.length/4|0;let last=[1e9,1e9],side=1,got=0;
    for(let i=2;i<n-2&&got<18;i+=3){const o=i*4,x=R[o],z=R[o+2];if(Math.hypot(x-last[0],z-last[1])<170)continue;
      const dx=R[o+4]-R[o-4],dz=R[o+6]-R[o-2],l=Math.hypot(dx,dz)||1,nx=-dz/l*side,nz=dx/l*side,px=x+nx*8.4,pz=z+nz*8.4;
      if(sign('ring','plate',[px,pz],[px-dx/l*8+0,pz-dz/l*8],{reach:4,road:true})){last=[x,z];side=-side;got++}}}

  /* notice boards */
  const boards=P.boards=[];
  const board=(at,face,reach=24)=>{if(boards.length>=13)return;const p=stand('board',at,face,1.3,{},[[-0.93,0.05,.13],[-0.47,0.05,.25],[0,0.05,.3],[0.47,0.05,.25],[0.93,0.05,.13]],{reach});if(p)boards.push({id:'board'+boards.length,x:p.x,y:p.y+1.45,z:p.z,yaw:p.yaw,w:1.7,h:1.2})};
  if(gate){board(toW(gate,-12,gate.d/2+7),toW(gate,-12,gate.d/2+30),40)}
  for(const t of ['food','fish','veg','cloth','books','arms']){const m=P.markets.find(m=>m.trade===t);if(m)board(toW(m,-m.w/2+2,m.d*0.12),[m.x,m.z],18)}
  for(const g of P.places.filter(p=>p.id==='townmark'&&p.mark==='guardhouse').slice(0,4))board(toW(g,-g.w/2-2.2,-g.d/2+0.5),toW(g,-g.w/2-2.2,-g.d/2-10));
  if(sq)for(const q of [-1,1])board(toW(sq,q*sq.w*0.3,sq.d/2-3),[sq.x,sq.z]);

  /* curiosities */
  const curios=P.curios=[];
  const curio=(id,kind,at,face,r,posts,opt={})=>{const p=stand('curio',at,face,r,{curio:kind},posts,opt);if(p)curios.push({id,kind,x:p.x,y:p.y,z:p.z,yaw:p.yaw});return p};
  // the gadoscope beside the head of the library steps, looking out over the city
  if(lib){const [x,z]=toW(lib,58,-lib.d/2-9),[fx,fz]=toW(lib,70,-lib.d/2-40),p=prop('curio',x,z,yawTo(x,z,fx,fz),{curio:'gadoscope'});if(p){hold(x,z,0.8,1.6);curios.push({id:'gadoscope',kind:'gadoscope',x,y:p.y,z,yaw:p.yaw})}}
  for(const [i,t] of ['books','cloth'].entries()){const m=P.markets.find(m=>m.trade===t);if(m)curio('flipbooks'+i,'flipstall',toW(m,m.w*0.2,m.d*0.2),[m.x,m.z],1.6,[[-0.7,0,.65],[0.7,0,.65]])}
  if(sq){curio('moondial','moondial',toW(sq,-sq.w*0.16,-sq.d*0.16),[sq.x,sq.z],2,[[0,0,1.25]]);curio('gametable','gametable',toW(sq,sq.w*0.3,sq.d*0.22),[sq.x,sq.z],1.8,[[0,0,.65],[0,-1.05,.3],[0,1.05,.3]]);
    curio('memorial','memorial',toW(sq,-sq.w*0.3,sq.d/2-4),[sq.x,sq.z],2.8,[[-1.9,.1,.6],[-.65,.1,.65],[.65,.1,.65],[1.9,.1,.6]])}
  {const f=P.places.filter(p=>p.id==='fountain').sort((a,b)=>Math.hypot(a.x-(sq?.x||0),a.z-(sq?.z||0))-Math.hypot(b.x-(sq?.x||0),b.z-(sq?.z||0)));
    for(const o of f){if(curio('wishbasin','wishbasin',[o.x-4.4,o.z],[o.x-20,o.z],1.2,[[0,0,.95]],{reach:6}))break}}
  const mk=P.markets.find(m=>m.trade==='cloth');
  if(mk)curio('puppets','puppets',toW(mk,-mk.w/2-7,0),[mk.x,mk.z],3.9,[[-1.5,0.2,1.25],[0,0.2,1.3],[1.5,0.2,1.25]],{reach:60});
  {const m=P.markets.find(m=>m.trade==='secondhand');if(m)curio('washnest','washnest',toW(m,m.w/2+5,0),[m.x,m.z],2.9,[[-2.1,-1.5,.12],[2.1,-1.5,.12],[2.1,1.5,.12],[-2.1,1.5,.12],[1.4,.9,.4]],{reach:60})}
  {const m=P.markets.find(m=>m.trade==='veg');if(m)curio('halfstatue','halfstatue',toW(m,-m.w/2-6,4),[m.x,m.z],2.4,[[0,0.2,1.0],[1.75,-.5,.4],[-1.8,.4,.5],[1.1,-.8,.45]],{reach:60})}
  // a loft up on a flat roof by the old market
  {const m=P.markets.find(m=>m.trade==='veg')||P.markets[0];let best=null,bd=1e9;
    for(let i=0;i<lots.length/LOT;i++){const o=i*LOT,f=lots[o+11];if(!(f&flat)||(f&skip)||lots[o+6]>3||Math.min(lots[o+3],lots[o+4])<6)continue;const d=Math.hypot(lots[o]-m.x,lots[o+1]-m.z);if(d<bd&&d>25){bd=d;best=o}}
    if(best!==null){const l={x:lots[best],z:lots[best+1],yaw:lots[best+5]},[x,z]=toW(l,0,-lots[best+4]/2+2),y=lots[best+2]+lots[best+6]*3.3,p=prop('curio',x,z,l.yaw,{curio:'loft',y:y+0.02});
      if(p)curios.push({id:'loft',kind:'loft',x,y:p.y,z,yaw:p.yaw})}}

  // a big price board in every market square (aritor/trade), near its edge and facing the middle. Handed back to plan.js to call once
  // everything else stands (adorn.js's monuments, the walls), so that nothing is placed by where a board's posts are: it keeps off them,
  // and draws nothing from the random stream (so not through prop())
  const filed=P.solids.length;
  return function layPriceBoards(){
    // what was built since: a long box (a wall) as a row of discs, not one great circle
    for(const s of P.solids.slice(filed)){if(s.r!==undefined){file(s.x,s.z,s.r);continue}
      const long=Math.max(s.w,s.d),thin=Math.min(s.w,s.d),n=Math.ceil(long/Math.max(thin,1));
      for(let i=0;i<n;i++){const u=((i+0.5)/n-0.5)*long,[x,z]=toW(s,s.w>s.d?u:0,s.w>s.d?0:u);file(x,z,Math.hypot(thin,long/n)/2)}}
    for(const L of props)for(const p of L)if(p.kind==='bench'||p.kind==='spot'||p.kind==='adorn'||p.kind==='rock')file(p.x,p.z,p.kind==='spot'?0.8:0.9);
  const priced=P.priceBoards=[];
    // and it wants to be read from 5 m: no stall, tree or post in the strip before it
  const open=(x,z,m)=>{const b={x,z,yaw:yawTo(x,z,m.x,m.z)};for(let d=2;d<=5.5;d+=0.7)for(const a of [-0.7,0,0.7])if(near(...toW(b,a,-d),0.15))return false;return true};
  for(const m of P.markets){const s=site(...toW(m,0,-m.d/2+1.4),1.7,{reach:45,also:(x,z)=>open(x,z,m)});if(!s)continue;const [x,z]=s,yaw=yawTo(x,z,m.x,m.z),c=chunkAt(x,z),y=heightAt(x,z);if(c<0)continue;
    props[c].push({kind:'priceboard',x,y,z,yaw,seed:0.37});
    for(const a of [-1.2,-0.6,0,0.6,1.2]){const [px,pz]=toW({x,z,yaw},a,0.03);post(px,pz,Math.abs(a)>1?0.18:0.3,2.7)}
    file(x,z,1.7);priced.push({id:'prices'+priced.length,trade:m.trade,x,y,z,yaw})}

  // beside it the board of what is being shipped to the city (P.shipBoards), facing the same middle, placed after all the price boards so
  // that none of them moves. It keeps out of the strip its neighbor is read from; a square with no room does without
  const ships=P.shipBoards=[];
  const before=(x,z)=>priced.some(b=>{const c=Math.cos(b.yaw),n=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z,lx=dx*c-dz*n,lz=dx*n+dz*c;return lz<0.3&&lz>-5.8&&Math.abs(lx)<2.9});
  for(const b of priced){const m=P.markets.find(m=>m.trade===b.trade&&Math.hypot(b.x-m.x,b.z-m.z)<60);if(!m)continue;
    let s=null;for(const side of [3.6,-3.6]){s=site(...toW(b,side,0),1.9,{reach:9,also:(x,z)=>!before(x,z)&&open(x,z,m)});if(s)break}
    if(!s)continue;const [x,z]=s,yaw=yawTo(x,z,m.x,m.z),c=chunkAt(x,z),y=heightAt(x,z);if(c<0)continue;
    props[c].push({kind:'shipboard',x,y,z,yaw,seed:0.61});
    for(const a of [-1.4,-0.7,0,0.7,1.4]){const [px,pz]=toW({x,z,yaw},a,0.03);post(px,pz,Math.abs(a)>1.1?0.18:0.33,2.9)}
    file(x,z,1.9);ships.push({id:'ships'+ships.length,trade:m.trade,x,y,z,yaw})}
  // and the signs hung out over the streets
  hangStores(P,P.stores,{LOT});
  streetSigns(P,{heightAt,LOT,FLAG,KIND_NAMES,put:p=>{const c=chunkAt(p.x,p.z);if(c>=0)props[c].push(p)}});
  };
}
