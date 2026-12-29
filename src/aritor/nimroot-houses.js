// Which houses of Aritor have nimroot down a wall to a tap in the street (docs/aritor.md "Nimroot"): from the gutter, or out of the wall from a
// cistern on the roof. Pure; houses.js draws it, wash.js lets one drink there. By dice of its own from the lot's seed: no lot, home, job or
// seed of the plan knows about it.
//   rootOf(P,i)      a house's run down an outside wall, or null: {side, at, use, x,z,y, g}   side 0 the front (at: from the viewer's left),
//       -1, 1 a side wall (at: from the front); use 'basin'|'bucket'; x,z,y the tap in the world; g the ground there. Kept in P.rootCache
//   tapsNear(P,x,z)  the taps of the houses round a point: [{x,y,z,r,h,tap}] as wash.js wants them (h: the water over the ground)
import {FLAG,LOT} from './plan.js';
import {lotAt,frontOf} from './homes.js';
import {partyOf} from './links.js';
import {lotLook} from './material.js';
import {chunkAt} from './config.js';
export const fract=v=>v-Math.floor(v);
const TAPAT=0.98,PLAIN=new Set(['window','blank']);
export function rootOf(P,i){
  const m=P.rootCache||=new Map();let q=m.get(i);if(q===undefined){if(m.size>4000)m.clear();m.set(i,q=find(P,i))}return q;
}
function find(P,i){
  const l=lotAt(P,i),{style,seed,flags,w,d,district}=l,a=fract(seed*91.37+0.13),b=fract(seed*57.91+0.29);
  if(a>0.27||flags&FLAG.store||style===2||style===6)return null;
  const f=frontOf(l),hw=w/2,hd=d/2,c=Math.cos(l.yaw),s=Math.sin(l.yaw),at=(lx,lz)=>[l.x+lx*c+lz*s,l.z-lx*s+lz*c],put=[];
  // up the front between two windows, away from the door and any shop; on a side wall between two windows, where nobody is built against it
  if(!f.stair&&style!==5&&style!==4&&style!==3)for(let j=1;j<f.nb;j++)if(PLAIN.has(f.types[j-1])&&PLAIN.has(f.types[j]))put.push({side:0,at:j*f.bw,lx:hw-j*f.bw,lz:-hd,ox:0,oz:-1});
  if(!put.length||b<0.5){const n=Math.max(1,Math.round(d/lotLook(style,seed,district).bay)),party=partyOf(P,i);
    if(style!==4&&!(style===1&&district===5))for(const q of [-1,1])if(party.shut[q<0?'left':'right']<0.35)for(let j=1;j<n&&j<4;j++){const t=j*d/n;if((q<0?party.left:party.right).every(([t0,t1,h])=>t1<t-0.7||t0>t+0.7||h<=0))put.push({side:q,at:t,lx:q*hw,lz:-hd+t,ox:q,oz:0})}}
  for(let k=0;k<put.length;k++){const o=put[(k+(b*97|0))%put.length],[x,z]=at(o.lx+o.ox*0.34,o.lz+o.oz*0.34),g=P.heightAt(x,z),y=l.y;
    if(g-y<-1.4||g-y>0.75||P.deckAt(x,z)!==null||P.shoreAt(x,z)<1.5)continue;
    // room to pass before it, on ground one can stand on
    const [ax,az]=at(o.lx+o.ox*1.7,o.lz+o.oz*1.7);if(Math.abs(P.heightAt(ax,az)-g)>0.6||taken(P,l,x,z,0.34)||taken(P,l,ax,az,0.3))continue;
    return {side:o.side,at:o.at,use:fract(seed*33.3)<0.62?'basin':'bucket',x,z,g,y:g+TAPAT,r:0.32}}
  return null;
}
// does anything but the house itself stand within r of a point?
function taken(P,l,x,z,r){
  const c=chunkAt(x,z);if(c<0)return true;
  return P.solidsOf(c).some(q=>{if(q.x===l.x&&q.z===l.z)return false;const dx=x-q.x,dz=z-q.z;if(q.r!==undefined)return Math.hypot(dx,dz)<q.r+r;const co=Math.cos(q.yaw),si=Math.sin(q.yaw);return Math.abs(dx*co-dz*si)<q.w/2+r&&Math.abs(dx*si+dz*co)<q.d/2+r});
}
export function tapsNear(P,x,z){
  const out=[],L=P.lots;for(const c of new Set([[-9,-9],[9,-9],[-9,9],[9,9]].map(([a,b])=>chunkAt(x+a,z+b)))){if(c<0)continue;const [s,n]=P.lotsOf[c]||[0,0];
    for(let i=s;i<s+n;i++){const o=i*LOT;if(Math.abs(L[o]-x)+Math.abs(L[o+1]-z)>L[o+3]+L[o+4]+6)continue;const q=rootOf(P,i);if(q)out.push({x:q.x,z:q.z,y:q.g+(q.use==='basin'?0.47:0.24),r:q.r,h:q.use==='basin'?0.47:0.24,tap:q.use})}}
  return out;
}
