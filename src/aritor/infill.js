// Small civic buildings put into the finished city (civic-sites.js `infill`): a house or two come down for each, and nothing else moves. It
// draws no random numbers and grades no land, so every other house, job, island and tree of the plan stays exactly where a saved game knows it.
//   infillSites({P,sites,heightAt,occAt,bits,FLAG,place,pave})      called by plan.js once everything else stands; the ground is then cleared like any civic site's
// A site takes the front line and the yaw of a house whose street is level there, close to where it is wished for.
import {boxesOverlap,toWorld,LOT} from './plan.js';
import {CHUNKS,chunkAt} from './config.js';

const LEVEL=0.17,WAY=2.4;   // how far the ground may lie from level (m); the street before the front that has to be free
export function infillSites({P,sites,heightAt,occAt,bits,FLAG,place,pave}){
  const {ROAD,STREET,PLAZA,SHUT}=bits,L=P.lots,gone=new Set(),made=[],box=o=>({x:o.x,z:o.z,hw:o.w/2,hd:o.d/2,c:Math.cos(o.yaw),s:Math.sin(o.yaw)});
  const lot=i=>{const o=i*LOT;return {i,x:L[o],z:L[o+1],w:L[o+3],d:L[o+4],yaw:L[o+5],flags:L[o+11]}};
  // the lots with their middle within r of a point
  const about=(x,z,r)=>{const out=[],c=chunkAt(x,z),k=Math.ceil(r/128);for(let a=-k;a<=k;a++)for(let b=-k;b<=k;b++){const [n0,n]=P.lotsOf[c+a*CHUNKS+b]||[0,0];for(let i=n0;i<n0+n;i++){const o=i*LOT;if((L[o]-x)**2+(L[o+1]-z)**2<r*r)out.push(lot(i))}}return out};
  const flat=P.props.flat().filter(q=>q.kind==='spot'||q.kind==='stall'),every=[...P.solids,...P.decks,...P.stairs,...P.courts,...P.stores,...P.places.filter(p=>p.w)];
  for(const s of sites){
    const all=about(s.x,s.z,s.reach+40),near=(o,r)=>all.filter(l=>(l.x-o.x)**2+(l.z-o.z)**2<(r+Math.hypot(l.w,l.d)/2)**2);
    const things=every.filter(q=>Math.abs(q.x-s.x)<s.reach+60&&Math.abs(q.z-s.z)<s.reach+60);
    const spots=flat.filter(q=>Math.abs(q.x-s.x)<s.reach+60&&Math.abs(q.z-s.z)<s.reach+60);
    let best=null;
    // (nearest first: once the way alone costs more than the best found, with its one house at least, nothing farther can win)
    for(const [far,l] of all.map(l=>[Math.hypot(l.x-s.x,l.z-s.z),l]).sort((a,b)=>a[0]-b[0])){
      if(far>s.reach||best&&far*0.012+0.35>=best.cost)break;if(l.flags&(FLAG.store|FLAG.doorM))continue;
      for(let u=-6;u<=6;u++){
        const [x,z]=toWorld(l,u*1.2,(s.d-l.d)/2),o={x,z,yaw:l.yaw,w:s.w,d:s.d},c=Math.cos(l.yaw),n=Math.sin(l.yaw);
        // paved all along its front, and nothing public under it
        let ok=true,lo=1e9,hi=-1e9;
        for(let a=-4;a<=4&&ok;a++){const u=a/8*s.w,v=-s.d/2-1.6;if(!(occAt(x+u*c+v*n,z-u*n+v*c)&(ROAD|STREET|PLAZA)))ok=false}
        for(let a=-4;a<=4&&ok;a++)for(let b=-4;b<=4;b++){const u=a/8*(s.w-1.2),v=b/8*(s.d-1.6)+0.3;if(occAt(x+u*c+v*n,z-u*n+v*c)&SHUT){ok=false;break}const p=a/8*(s.w-1),q=b/8*(s.d-1),h=heightAt(x+p*c+q*n,z-p*n+q*c);if(h<lo)lo=h;if(h>hi)hi=h;if(hi-lo>LEVEL*2){ok=false;break}}
        if(!ok)continue;
        const me=box(o),hit=q=>q.r!==undefined?Math.abs((q.x-x)*c-(q.z-z)*n)<s.w/2+q.r&&Math.abs((q.x-x)*n+(q.z-z)*c)<s.d/2+q.r:boxesOverlap(me,box(q),0.05),R=Math.hypot(s.w,s.d)/2;
        const down=near(o,R).filter(l=>boxesOverlap(me,box(l),0.05));if(!down.length||down.some(l=>l.flags&(FLAG.store|FLAG.doorM)||gone.has(l.i)))continue;
        const way={x:x-n*(s.d/2+WAY/2),z:z-c*(s.d/2+WAY/2),yaw:l.yaw,w:s.w*0.7,d:WAY},wayBox=box(way);
        if(near(way,6).some(l=>boxesOverlap(wayBox,box(l),0.05))||things.some(q=>Math.abs(q.x-x)<60&&Math.abs(q.z-z)<60&&(hit(q)||q.r===undefined&&boxesOverlap(wayBox,box(q),0.05)))||spots.some(q=>Math.abs((q.x-x)*c-(q.z-z)*n)<s.w/2+1&&Math.abs((q.x-x)*n+(q.z-z)*c)<s.d/2+1.5))continue;
        const left=down.reduce((v,l)=>v+l.w*l.d,0)-s.w*s.d,cost=far*0.012+down.length*0.35+Math.max(0,left)*0.006+(hi-lo)*4;
        if(!best||cost<best.cost)best={cost,o,down:down.map(l=>l.i),y:(lo+hi)/2,lo,hi,far,left};
      }
    }
    if(!best)continue;
    for(const i of best.down)gone.add(i);made.push({site:s.id,...best});
    place('civic',{x:best.o.x,z:best.o.z},{site:s.id,name:s.name,y:best.y,yaw:best.o.yaw,w:s.w,d:s.d});
  }
  if(!gone.size)return made;
  // the houses that make room, and what hung between them and their neighbors
  const old=[...gone].map(lot),count=L.length/LOT,to=new Int32Array(count),kept=new Float32Array(L.length-gone.size*LOT),foot=new Float32Array(count-gone.size);let n=0;
  for(let i=0;i<count;i++){to[i]=gone.has(i)?-1:n;if(to[i]<0)continue;kept.set(L.subarray(i*LOT,(i+1)*LOT),n*LOT);foot[n++]=P.foot[i]}
  P.lots=kept;P.foot=foot;for(const c of P.lotsOf)c[1]=0;for(let i=0;i<n;i++){const c=P.lotsOf[kept[i*LOT+10]];if(!c[1])c[0]=i;c[1]++}
  for(const s of P.stores)s.lot=to[s.lot];
  const by=(x,z,m)=>old.some(l=>{const dx=x-l.x,dz=z-l.z,c=Math.cos(l.yaw),k=Math.sin(l.yaw);return Math.abs(dx*c-dz*k)<l.w/2+m&&Math.abs(dx*k+dz*c)<l.d/2+m});
  const loose=new Set(P.links.filter(q=>by(q.x,q.z,q.w/2+0.1)));P.links=P.links.filter(q=>!loose.has(q));
  P.solids=P.solids.filter(o=>o.r!==undefined||o.wall||![...loose].some(q=>Math.hypot(q.x-o.x,q.z-o.z)<q.w/2+0.1&&o.top===q.y1));
  for(let c=0;c<P.props.length;c++)if(P.props[c].some(p=>p.kind==='laundry'&&(by(p.x,p.z,0.8)||by(p.x1,p.z1,0.8))))P.props[c]=P.props[c].filter(p=>p.kind!=='laundry'||!by(p.x,p.z,0.8)&&!by(p.x1,p.z1,0.8));
  // paved, where they stood and all round the new walls
  for(const o of [...old,...made.map(m=>({...m.o,w:m.o.w+1,d:m.o.d+1}))])pave(o);
  return made;
}
