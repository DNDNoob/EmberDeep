// What stands between two houses that do not quite meet: a filled slit, a buttress arch over an alley, a room over a covered passage, a yard
// wall with an open gateway. layLinks() finds them (called by plan.js once the lots have their heights); links-build.js draws them. Pure.
// partyOf(P,i) says how much of a house's side and back walls its neighbors hide.
import {hash2} from '../lib/rng.js';
import {chunkAt} from './config.js';

const LOT=12,FLOOR=3.3;   // (as plan.js and material.js have them)
// whether the upper floors of a house jut out over the street on the ends of their joists, as those of some older houses do (houses.js)
export const juts=(style,floors,seed,district)=>(style===0||style===1||style===3)&&floors>=3&&seed*37.9%1<(district===0||district===8?0.55:district===12||district===1?0.25:0.08);
// how far from (ox,oz) along (ux,uz) a box {x,z,hw,hd,c,s} begins, or Infinity
function hitBox(b,ox,oz,ux,uz){
  const dx=ox-b.x,dz=oz-b.z,px=dx*b.c-dz*b.s,pz=dx*b.s+dz*b.c,vx=ux*b.c-uz*b.s,vz=ux*b.s+uz*b.c;let a=-1e9,e=1e9;
  for(const [p,v,h] of [[px,vx,b.hw],[pz,vz,b.hd]]){if(Math.abs(v)<1e-6){if(Math.abs(p)>h)return Infinity;continue}const t0=(-h-p)/v,t1=(h-p)/v;a=Math.max(a,Math.min(t0,t1));e=Math.min(e,Math.max(t0,t1))}
  return a>e||e<0?Infinity:Math.max(0,a);
}
/* lots: arrays with .box (which knows its lot as .l); near(x,z,r,f) calls f(box) for all boxes about; busy(x,z): a street or water there */
let STAMP=0;
export function* layLinks({lots,near,heightAt,seed,tight,busy}){
  const out=[],seen=new Set();let id=0,done=0;for(const l of lots)l.box.n=id++;
  const pair=(a,b,t)=>{const k=Math.min(a.n,b.n)*65536*2+Math.max(a.n,b.n)*2+t;if(seen.has(k))return false;seen.add(k);return true};
  for(const l of lots){
    if((++done&511)===0)yield;
    const b=l.box,close=tight(l[9]),list=[];
    for(const e of [-1,1]){
      const ux=e*b.c,uz=-e*b.s,at=(lx,lz)=>[b.x+lx*b.c+lz*b.s,b.z-lx*b.s+lz*b.c];
      // (whoever stands within reach of this side)
      const [mx,mz]=at(e*(b.hw+2),0),stamp=++STAMP;list.length=0;b.seen=stamp;
      near(mx,mz,b.hd,o=>{if(o.seen===stamp||!o.l)return;o.seen=stamp;const dx=o.x-mx,dz=o.z-mz,r=b.hd+2+o.hw+o.hd;if(dx*dx+dz*dz<r*r&&Math.abs(dx*b.c-dz*b.s)<4+o.hw+o.hd)list.push(o)});
      if(!list.length)continue;
      let g=Infinity,who=null,lz=0;
      for(const t of [.35,1.1,2.4]){const [x,z]=at(e*b.hw,-b.hd+t);for(const o of list){const d=hitBox(o,x,z,ux,uz);if(d<g-.02){g=d;who=o;lz=-b.hd+t}}}
      if(who&&g>.05&&g<=3.7){
        const m=who.l,top=Math.min(l[2]+l[6]*FLOOR,m[2]+m[6]*FLOOR),low=Math.min(l[12],m[12]);
        if(g<1.25){if(pair(b,who,0)){const [x,z]=at(e*(b.hw+g/2),lz+.1);out.push({kind:'slit',x,z,yaw:l[5],w:g+.5,d:.36,gap:g,y0:low-.4,y1:top-.35,lot:l.box.n,look:[l[7],l[8],l[9]]})}}
        else if(g>1.45&&close&&pair(b,who,1)){
          const r=hash2(b.n,who.n,seed+77);if(r<.75){
            // how far the two run side by side, and the ground of the alley between
            let z0=1e9,z1=-1e9;for(let t=-b.hd+.2;t<b.hd-.2;t+=.5){const [x,z]=at(e*b.hw,t);if(hitBox(who,x,z,ux,uz)<g+.7){z0=Math.min(z0,t);z1=Math.max(z1,t)}}
            const span=z1-z0,d=r<.4&&span>4.5?Math.min(5.5,span*.55):.55,zc=z0+.35+d/2;if(span>1.4){
              let hi=-1e9,lo=1e9,wide=g;for(const q of [-d/2-.4,0,d/2+.4]){const [x,z]=at(e*(b.hw+g/2),zc+q),h=heightAt(x,z);hi=Math.max(hi,h);lo=Math.min(lo,h);const [ax,az]=at(e*b.hw,zc+q);for(const o of list){const D=hitBox(o,ax,az,ux,uz);if(D<4.5&&D>wide)wide=D}}
              const y=hi+3.05,[x,z]=at(e*(b.hw+wide/2),zc),sz=[x,z];
              if(top-y>2.4&&hi-lo<1.6)out.push({kind:d>1?'pass':'arch',x:sz[0],z:sz[1],yaw:l[5],w:wide+.06,d,y0:hi,y1:d>1?Math.min(top-.5,y+FLOOR*(top-y>7&&r<.2?2:1)):y+.5,lo,lot:l.box.n,look:[l[7],l[8],l[9]]})}}
        }
      }
    }
    // the open back of a corner house: a wall along the side street, with a gateway into the court
    if(b.court){const e=b.court,[ox,oz]=[b.x+e*(b.hw-.25)*b.c+b.hd*b.s,b.z-e*(b.hw-.25)*b.s+b.hd*b.c];let g=Infinity,who=null;
      near(ox,oz,8,o=>{if(o!==b&&o.l){const d=hitBox(o,ox,oz,b.s,b.c);if(d<g){g=d;who=o}}});
      if(who&&g>1.5&&g<7&&pair(b,who,0)){const x=ox+b.s*g/2,z=oz+b.c*g/2;if(!busy(x,z)){const h0=heightAt(ox,oz),h1=heightAt(ox+b.s*g,oz+b.c*g),m=heightAt(x,z);
        if(Math.max(h0,h1,m)-Math.min(h0,h1,m)<1.1)out.push({kind:'gate',x,z,yaw:l[5]+e*Math.PI/2*-1,w:g,d:.4,y0:m,lo:Math.min(h0,h1,m),y1:Math.max(h0,h1,m)+2.5+hash2(b.n,3,seed)*.7,lot:b.n,look:[l[7],l[8],l[9]]})}}}
  }
  return out;
}
// the width a yard wall's gateway leaves
export const gateWidth=q=>Math.min(1.5,q.w-.5);
// the solids of the links: nothing in an alley, all but the gateway in a yard wall
export function linkSolids(links){
  const out=[];for(const q of links){if(q.kind==='slit'&&q.gap>.4)out.push({x:q.x,z:q.z,yaw:q.yaw,w:q.w,d:q.d,top:q.y1});
    if(q.kind==='gate'){const g=gateWidth(q),s=(q.w-g)/2,c=Math.cos(q.yaw),n=Math.sin(q.yaw);for(const e of [-1,1]){const lx=e*(g+s)/2;out.push({x:q.x+lx*c,z:q.z-lx*n,yaw:q.yaw,w:s,d:q.d,top:q.y1})}}}
  return out;
}

/* ---------- party walls ---------- */
// for the left (-x), right (+x) and back walls of lot i: runs [t0,t1,top] along each, t from the front (or from -x), top how high over the lot's
// own y the neighbor stands there (0: open to the air)
export function partyOf(P,i){
  const L=P.lots,o=i*LOT,x=L[o],z=L[o+1],y=L[o+2],hw=L[o+3]/2,hd=L[o+4]/2,c=Math.cos(L[o+5]),s=Math.sin(L[o+5]),near=[],R=hw+hd+1;
  const seen=new Set();for(const a of [-1,0,1])for(const b of [-1,0,1]){const ch=chunkAt(x+a*R*1.5,z+b*R*1.5);if(ch<0||seen.has(ch))continue;seen.add(ch);const [n0,n]=P.lotsOf[ch]||[0,0];
    for(let j=n0;j<n0+n;j++){if(j===i)continue;const e=j*LOT,dx=L[e]-x,dz=L[e+1]-z,r=R+(L[e+3]+L[e+4])/2;if(dx<r&&dx>-r&&dz<r&&dz>-r)near.push(e)}}
  const top=(lx,lz)=>{const px=x+lx*c+lz*s,pz=z-lx*s+lz*c;for(const e of near){const dx=px-L[e],dz=pz-L[e+1],cc=Math.cos(L[e+5]),ss=Math.sin(L[e+5]);if(Math.abs(dx*cc-dz*ss)<L[e+3]/2-.02&&Math.abs(dx*ss+dz*cc)<L[e+4]/2-.02)return Math.max(0,L[e+2]+L[e+6]*FLOOR-y)}return 0};
  const runs=(len,at)=>{const n=Math.max(4,Math.round(len/.8)),out=[];for(let j=0;j<n;j++){const t0=len*j/n,t1=len*(j+1)/n,h=Math.min(top(...at(t0+.03)),top(...at((t0+t1)/2)),top(...at(t1-.03))),p=out[out.length-1];if(p&&Math.abs(p[2]-h)<.01)p[1]=t1;else out.push([t0,t1,h])}return out};
  const O=.2,left=runs(hd*2,t=>[-hw-O,-hd+t]),right=runs(hd*2,t=>[hw+O,-hd+t]),back=runs(hw*2,t=>[-hw+t,hd+O]);
  const share=(r,len)=>r.reduce((q,[a,b,h])=>q+(h>2?b-a:0),0)/len;
  return {left,right,back,shut:{left:share(left,hd*2),right:share(right,hd*2),back:share(back,hw*2)}};
}
