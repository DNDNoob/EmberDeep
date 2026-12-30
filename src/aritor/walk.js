// Where one may stand and walk in Aritor, and the ring-road tally. Pure (plan + map data only), so node can walk the city.
// The one rule that keeps nobody trapped: every step is reversible. Ground may change by at most STEP between two spots, off a deck it
// must be gentle and no deeper than WADE, and nothing solid may hold you. So whatever way you came is always open again.
import {WORLD,LAND,CHUNK,chunkAt,chunkIJ} from './config.js';
import {toWorld} from './plan.js';
import {RING_W} from './map.js';

export const WADE=0.9,RADIUS=0.3,STEP=0.55,SLOPE=1.1;

export function createWalk(P){
  // the whole island: the city's square and the country round it (its walls are solid, and its West Gate stands open)
  const X1=WORLD.x0+WORLD.size+10,Z0=Math.min(WORLD.z0,LAND.z0)-10,Z1=Math.max(WORLD.z0+WORLD.size,LAND.z1)+10;
  const inside=(x,z)=>x>LAND.x0+4&&x<X1&&z>Z0&&z<Z1;

  // solid things the plan draws but does not list: the door's jambs, the dial, the statue and what stands round it, the beach's boulders
  const extra=new Map(),file=(x,z,r)=>{const o={x,z,r,top:P.heightAt(x,z)+4},k=chunkAt(x,z);if(k>=0)(extra.get(k)||extra.set(k,[]).get(k)).push(o)};
  const door=P.place('door'),dial=P.place('dial'),square=P.place('square');
  for(const s of [-1,1])file(...toWorld(door,s*0.72,0),0.14);
  file(dial.x,dial.z,0.5);
  if(square){file(square.x,square.z,5.3);for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;file(square.x+Math.cos(a)*9,square.z+Math.sin(a)*9,0.5)}
    for(let i=0;i<8;i++){const a=i*Math.PI/4;file(square.x+Math.cos(a)*14,square.z+Math.sin(a)*14,0.95)}}
  for(const list of P.props)for(const p of list)if(p.kind==='rock'&&p.r>0.6)file(p.x,p.z,p.r*0.8);

  // foot: the height one stands at now, which picks the floor where one is over another (civic/)
  const ground=(x,z,foot)=>{const u=P.under?.(x,z,foot);if(u)return u.y;const s=P.arena?.ground(x,z,foot);if(s!=null)return s;const o=P.float?.at(x,z);if(o!=null&&!(P.deckAt(x,z)>o+0.3))return o;const d=P.deckAt(x,z,foot),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  // the land itself, without the things on it
  const land=(x,z,foot,steep=SLOPE)=>{
    if(P.under?.(x,z,foot)||P.float&&P.float.at(x,z)!==null||P.arena&&P.arena.ground(x,z,foot)!==null)return true;
    const d=P.deckAt(x,z,foot),h=P.heightAt(x,z);if(d!==null&&d>=h-0.05)return true;
    if(h<-WADE)return false;
    return Math.hypot(P.heightAt(x+1.5,z)-P.heightAt(x-1.5,z),P.heightAt(x,z+1.5)-P.heightAt(x,z-1.5))/3<steep;
  };
  // every solid near (x,z): the chunk underfoot and any other within a pace of it
  const near=(x,z,f,foot)=>{
    const u=P.under?.(x,z,foot);if(u&&foot<u.b.top.F-0.6){for(const s of u.b.solids)f(s);return}   // down there only its own walls count
    P.arena?.near(x,z,f);   // (inside the Barbitseum: arena/shape.js)
    P.float?.near(x,z,f);   // (what floats: afloat.js)
    P.growth?.near(x,z,f);   // (trees, hedges and field walls out in the country: country/growth.js)
    P.coaches?.near(x,z,f);   // (the carriages on the road: carriages.js)
    P.herd?.near(x,z,f);   // (carts, horses and hitching rails: herd.js)
    P.fauna?.near(x,z,f);   // (loose horses, cattle, goats and dogs: fauna/)
    P.mounts?.near(x,z,f);   // (a mount left standing: mounts/)
    const i0=Math.floor((x-1-WORLD.x0)/CHUNK),i1=Math.floor((x+1-WORLD.x0)/CHUNK),j0=Math.floor((z-1-WORLD.z0)/CHUNK),j1=Math.floor((z+1-WORLD.z0)/CHUNK);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=chunkIJ(i,j);if(c<0)continue;
      for(const s of P.solidsOf(c))f(s);const e=extra.get(c);if(e)for(const s of e)f(s)}
  };
  // how far a solid pushes a walker at p, or nothing. Low things underfoot do not count.
  const out=[0,0];
  const push=(s,x,z,foot,R)=>{
    if(s.off||s.top<=foot+0.25||s.bot>foot+1.6)return false;const dx=x-s.x,dz=z-s.z;
    if(s.r!==undefined){const q=dx*dx+dz*dz,m=s.r+R;if(q>=m*m)return false;const l=Math.sqrt(q)||1e-3;out[0]=(q?dx/l:1)*(m-l);out[1]=(dz/l)*(m-l);return true}
    const lim=(s.w+s.d)*0.5+R;if(dx>lim||dx<-lim||dz>lim||dz<-lim)return false;
    const co=Math.cos(s.yaw),si=Math.sin(s.yaw),lx=dx*co-dz*si,lz=dx*si+dz*co,px=s.w/2+R-Math.abs(lx),pz=s.d/2+R-Math.abs(lz);
    if(px<=0||pz<=0)return false;
    // corners are round, so a walker who clips the end of a wall slides round it and does not stick on it
    const cx=R-px,cz=R-pz;
    if(cx>0&&cz>0){const q=cx*cx+cz*cz;if(q>=R*R)return false;const l=Math.sqrt(q),m=(R-l)/l,ex=(lx<0?-cx:cx)*m,ez=(lz<0?-cz:cz)*m;out[0]=ex*co+ez*si;out[1]=-ex*si+ez*co;return true}
    const ex=px<pz?(lx<0?-px:px):0,ez=px<pz?0:(lz<0?-pz:pz);out[0]=ex*co+ez*si;out[1]=-ex*si+ez*co;return true;
  };
  const blocked=(x,z,foot=ground(x,z),R=RADIUS-0.02)=>{let hit=false;near(x,z,s=>{if(!hit&&push(s,x,z,foot,R))hit=true},foot);return hit};
  // may a walker step from (ax,az) to (x,z)?
  const allowed=(x,z,ax,az,foot,steep)=>{const a=ground(ax,az,foot),b=ground(x,z,a);return (inside(x,z)||!!P.float?.isleAt(x,z))&&land(x,z,a,steep)&&Math.abs(b-a)<=STEP&&!blocked(x,z,b)};
  // settle a body that has just moved from `from`: out of walls, along them, and never anywhere it could not come back from
  // (on a bank just at the limit he is let through a hair steeper than a way is planned, so a path along it never catches him)
  const EASE=SLOPE+0.12;
  const collide=(b,from)=>{
    const foot=ground(from.x,from.z,b.y),push3=()=>{for(let n=0;n<3;n++){let hit=false;near(b.x,b.z,s=>{if(push(s,b.x,b.z,foot,RADIUS)){b.x+=out[0];b.z+=out[1];hit=true}},foot);if(!hit)break}};
    const wx=b.x,wz=b.z;push3();
    if(!allowed(b.x,b.z,from.x,from.z,foot,EASE)){
      if(allowed(wx,from.z,from.x,from.z,foot,EASE)){b.x=wx;b.z=from.z}
      else if(allowed(from.x,wz,from.x,from.z,foot,EASE)){b.x=from.x;b.z=wz}
      else{b.x=from.x;b.z=from.z}
    }
    from.x=b.x;from.z=b.z;
  };
  // (on a boat under way one may stand, but nobody sets down there from the air)
  return {ground,land,blocked,allowed,collide,inside:(x,z)=>inside(x,z)||!!P.float?.isleAt(x,z),
    // no place to be set down at: a boat under way, or an island too small to go anywhere on or that no ferry calls at
    adrift:(x,z)=>{const F=P.float,I=F?.isleAt(x,z);return !!F&&(!!F.boatAt(x,z)||!!I&&(!I.stop||I.r<60)||F.stage(x,z)!==null)}};
}

// Gado's Thoroughfare in 50 m stretches: walk every one within its width in one visit
export function createRing(P,bin=50){
  const R=P.ring.pts,road=P.roads.find(r=>r.id==='ring'),n=Math.ceil(P.ring.length/bin),seen=new Uint8Array(n);let left=n;
  return {
    bins:n,seen,get left(){return left},get done(){return !left},
    visit(x,z){
      for(let i=1;i<R.length/4;i++){
        const a=i*4-4,b=i*4,dx=R[b]-R[a],dz=R[b+2]-R[a+2],t=Math.max(0,Math.min(1,((x-R[a])*dx+(z-R[a+2])*dz)/(dx*dx+dz*dz||1)));
        if(Math.hypot(x-R[a]-dx*t,z-R[a+2]-dz*t)>(road?road.hw[i]:RING_W/2)+0.5)continue;
        const k=Math.min(n-1,(R[a+3]+(R[b+3]-R[a+3])*t)/bin|0);if(!seen[k]){seen[k]=1;left--}
      }
      return !left;
    },
  };
}
