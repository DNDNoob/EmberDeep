// What makes the city a town: district lookup, the market squares, guardhouses and district landmarks, the stores one can walk into,
// the spots where people stand (P.props 'spot') and the guards' beats. Pure, called by plan.js. See "Town life" in docs/aritor.md.
import {valueNoise2,mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';
import {DISTRICT_SEEDS,PLACES,GATE,APEX} from './map.js';
import {mapX,mapZ} from './config.js';

export function districtAt(seed,x,z){
  const wx=x+(valueNoise2(x/260,z/260,seed*131+11)-.5)*150,wz=z+(valueNoise2(x/260,z/260,seed*131+12)-.5)*150;let best=1e18,kind='common';
  for(const s of DISTRICT_SEEDS){const d=(wx-s.x)**2+(wz-s.z)**2;if(d<best){best=d;kind=s.kind}}return kind;
}

const toW=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
const yawTo=(x,z,tx,tz)=>Math.atan2(x-tx,z-tz);   // the turn that makes local -z look from the first point toward the second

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

/* ---------- the stores one can walk into ---------- */
const TRADES={old:['baker','butcher','potter','apothecary','baker'],market:['cloth','lanterns','apothecary','cloth','baker'],college:['books','books','apothecary','lanterns'],noble:['jewels','wine','cloth','flowers','jewels'],
  arena:['armor','butcher','armor','baker','wine'],smith:['smith','smith','potter','armor'],shipyard:['rope','rope','fish'],harbor:['fish','rope','wine','fish'],slum:['secondhand','secondhand','potter','secondhand'],
  villa:['flowers','baker','wine','potter'],south:['flowers','baker','butcher','potter'],common:['baker','butcher','potter','cloth','flowers'],gate:['baker','lanterns','rope','smith']};

export function chooseStores({seed,lots,LOT,KIND_NAMES,markets,heightAt,paved,flag,shopFlag,topOf}){
  const n=lots.length/LOT,cand=[];
  for(let i=0;i<n;i++){
    const [x,z,y,w,d,yaw,floors,style]=lots.subarray(i*LOT,i*LOT+8);if(w<7||d<8||w>24||d>22||style===6)continue;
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
    for(let k=Math.max(1,best-16);k<Math.min(R.length/4-1,best+16);k++){const o=k*4,dx=R[o+4]-R[o-4],dz=R[o+6]-R[o-2],l=Math.hypot(dx,dz)||1,nx=-dz/l*2.4,nz=dx/l*2.4;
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
          prop('gateway',x,z,Math.atan2(dx,dz),{w:hw*2,arch:r.w<=12,district:k});for(const q of [-1,1])post(x+nx*hw*q,z+nz*hw*q,.55,5);done.push([x,z]);run=0}
      }
      was=k;
    }
  }
}
