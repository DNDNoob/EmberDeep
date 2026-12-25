// The journal's drawing engine: iron-gall ink and loose watercolor on a 2D canvas, all from seeded dice. No bitmaps ship.
// A sheet is a transparent canvas worked in its own design units; the page shows it with mix-blend-mode multiply, so bare canvas is bare
// paper. Ink strokes swell and taper, hatching follows a direction and fades with a density, washes are jittered shapes with a dark
// pooled edge and granulation. Nothing here knows the journal or the game.
import {mulberry32} from '../lib/rng.js';

export const INK='44,28,17';
export const PIGMENT={sienna:'176,108,46',umber:'104,68,42',indigo:'46,62,104',moss:'96,108,58',madder:'152,48,44',gold:'212,152,48',ochre:'196,150,84',violet:'104,78,112',teal:'58,104,112'};
const rgba=(c,a)=>'rgba('+(PIGMENT[c]||c)+','+Math.max(0,Math.min(1,a)).toFixed(3)+')';
export {rgba};

// ---- geometry (pure) ----
export const lerp=(a,b,t)=>a+(b-a)*t;
export const mix=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t)];
export function ellipse(cx,cy,rx,ry,{rot=0,from=0,to=Math.PI*2,n=40}={}){
  const out=[],c=Math.cos(rot),s=Math.sin(rot);
  for(let i=0;i<=n;i++){const a=from+(to-from)*i/n,x=Math.cos(a)*rx,y=Math.sin(a)*ry;out.push([cx+x*c-y*s,cy+x*s+y*c])}
  return out;
}
export const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
// Catmull-Rom through the points, sampled about every `step` units
export function spline(pts,step=4,closed=false){
  const n=pts.length;if(n<3&&!closed)return resample(pts,step);
  const at=i=>closed?pts[(i+n)%n]:pts[Math.max(0,Math.min(n-1,i))],out=[];
  for(let i=0;i<(closed?n:n-1);i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),len=Math.hypot(c[0]-b[0],c[1]-b[1]),k=Math.max(1,Math.ceil(len/step));
    for(let j=0;j<k;j++){
      const t=j/k,t2=t*t,t3=t2*t;
      out.push([0,1].map(q=>0.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(3*b[q]-a[q]-3*c[q]+d[q])*t3)));
    }
  }
  out.push(closed?out[0].slice():pts[n-1]);
  return out;
}
export function resample(pts,step){
  const out=[];
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1],k=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));
    for(let j=0;j<k;j++)out.push(mix(a,b,j/k));
  }
  if(pts.length)out.push(pts[pts.length-1]);
  return out;
}
export function bounds(pts){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const [x,y] of pts){if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y}
  return [x0,y0,x1,y1];
}
// midpoint displacement: the wandering edge of a wash
export function ragged(poly,r,amount=0.16,depth=3,cap=18){
  let pts=poly;
  for(let d=0;d<depth;d++){
    const out=[];
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),k=Math.min(cap,len*amount)*(r()-0.5)*2;
      out.push(a);
      if(len>5)out.push([(a[0]+b[0])/2-dy/(len||1)*k,(a[1]+b[1])/2+dx/(len||1)*k]);
    }
    pts=out;amount*=0.8;
  }
  return pts;
}

const trace=(g,pts,close=true)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(close)g.closePath()};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c};

// speckle that washes are eaten by, so pigment settles unevenly (made once)
let grain=null;
function grainTile(){
  if(grain)return grain;
  const S=256,c=canvas(S,S),g=c.getContext('2d'),im=g.createImageData(S,S),r=mulberry32(911);
  const lattice=(n)=>{const v=Array.from({length:n*n},()=>r());return (x,y)=>{const fx=x/S*n,fy=y/S*n,ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,at=(a,b)=>v[(a%n)+(b%n)*n];
    return lerp(lerp(at(ix,iy),at(ix+1,iy),tx),lerp(at(ix,iy+1),at(ix+1,iy+1),tx),ty)}};
  const big=lattice(6),mid=lattice(22),fine=lattice(96);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const v=big(x,y)*0.5+mid(x,y)*0.25+fine(x,y)*0.25,sp=r();
    im.data[(y*S+x)*4+3]=Math.max(0,Math.min(255,(v-0.42)*330+(sp>0.86?(sp-0.86)*560:0)));
  }
  g.putImageData(im,0,0);
  return grain=c;
}

// ---- a sheet ----
// sheet(W,H,px,seed): W×H design units drawn on a canvas px pixels wide
export function sheet(W,H,px,seed=1){
  const k=px/W,c=canvas(Math.round(px),Math.round(H*k)),g=c.getContext('2d'),r=mulberry32(seed);
  g.setTransform(k,0,0,k,0,0);g.lineJoin='round';g.lineCap='round';
  const rnd=(a,b)=>a+(b-a)*r();
  const noise=()=>{const v=Array.from({length:32},()=>r()*2-1),o=r()*32;return t=>{const x=t+o,i=Math.floor(x),f=x-i,s=f*f*(3-2*f);return lerp(v[i&31],v[(i+1)&31],s)}};
  const A={canvas:c,g,r,rnd,W,H,k};

  // one stroke of the pen along points: width swells and tapers, the path trembles a little, ends run on past
  A.line=(pts,{w=2.4,a=0.9,color=INK,taper=0.22,jitter=0.8,over=0,smooth=true,breaks=0,press=0.55,closed=false,echo=true}={})=>{
    if(pts.length<2)return;
    let p=smooth?spline(pts,3.5,closed):resample(closed?[...pts,pts[0]]:pts,3.5);
    if(over){
      const ext=(a0,b0)=>{const d=Math.hypot(a0[0]-b0[0],a0[1]-b0[1])||1,n=rnd(over*0.3,over);return [a0[0]+(a0[0]-b0[0])/d*n,a0[1]+(a0[1]-b0[1])/d*n]};
      p=[ext(p[0],p[Math.min(3,p.length-1)]),...p,ext(p[p.length-1],p[Math.max(0,p.length-4)])];
    }
    const n=p.length,wob=noise(),swell=noise(),L=[],R=[];
    for(let i=0;i<n;i++){
      const q=p[i],prev=p[Math.max(0,i-1)],next=p[Math.min(n-1,i+1)],dx=next[0]-prev[0],dy=next[1]-prev[1],d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
      const t=n>1?i/(n-1):0,end=Math.min(1,Math.min(t,1-t)/(taper||1e-3)),wd=w*(0.28+0.72*Math.sqrt(end))*(1+press*swell(i*0.11))*0.5,j=wob(i*0.09)*jitter;
      L.push([q[0]+nx*(j+wd),q[1]+ny*(j+wd)]);R.push([q[0]+nx*(j-wd),q[1]+ny*(j-wd)]);
    }
    g.fillStyle=rgba(color,a);
    let from=0;
    while(from<n-1){
      const to=breaks&&r()<breaks?Math.min(n-1,from+6+(r()*22|0)):breaks?Math.min(n-1,from+14+(r()*30|0)):n-1;
      trace(g,[...L.slice(from,to+1),...R.slice(from,to+1).reverse()]);g.fill();
      from=to+(breaks&&r()<breaks*2?2:0);
    }
    // the pen goes over a heavy line twice, never quite in the same place
    if(echo&&w>=1.9&&a>0.6)A.line(pts,{w:w*0.3,a:a*0.55,color,taper:0.4,jitter:2.4,over,smooth,breaks:0.45,press:0.3,closed,echo:false});
  };
  // every edge of a shape as its own stroke, crossing at the corners the way a quick pen does
  A.edges=(poly,o={})=>{for(let i=0;i<poly.length;i++){if(i===poly.length-1&&o.open)break;A.line([poly[i],poly[(i+1)%poly.length]],{over:6,smooth:false,...o})}};

  // paint over what is behind with bare paper (before drawing something in front)
  A.reserve=(poly,a=1)=>{g.save();g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,'+a+')';trace(g,poly);g.fill();g.restore()};

  // watercolor: a few loose passes of a shape, pigment pooled at its edge, eaten by grain, with the odd bloom
  // grad [x0,y0,x1,y1,a0,a1]: the strength runs from a0 to a1 of `a` along that line
  A.wash=(poly,color,{a=0.4,loose=0.1,edge=0.7,gran=0.55,bloom=1,grad=null,cap=14,layers=3}={})=>{
    const base=ragged(loose>=0.09?spline(poly,40,true).slice(0,-1):poly,r,loose,3,cap),b=bounds(base),pad=30;
    const x0=Math.max(-40,b[0]-pad),y0=Math.max(-40,b[1]-pad),x1=Math.min(W+40,b[2]+pad),y1=Math.min(H+40,b[3]+pad);
    if(x1<=x0||y1<=y0)return;
    const off=canvas((x1-x0)*k+2,(y1-y0)*k+2),o=off.getContext('2d');
    o.setTransform(k,0,0,k,-x0*k,-y0*k);o.lineJoin='round';
    let fill=al=>rgba(color,al);
    if(grad){const [gx0,gy0,gx1,gy1,a0,a1]=grad;fill=al=>{const f=o.createLinearGradient(gx0,gy0,gx1,gy1);f.addColorStop(0,rgba(color,al*a0));f.addColorStop(1,rgba(color,al*a1));return f}}
    for(let i=0;i<layers;i++){o.fillStyle=fill(a*(i?0.7/layers:0.72));trace(o,i?ragged(base,r,loose*0.7,1,cap*0.6):base);o.fill()}
    o.globalCompositeOperation='source-atop';
    if(edge){
      trace(o,base);
      for(const [wd,al] of [[12,0.1],[6,0.14],[2.2,0.3]]){o.lineWidth=wd;o.strokeStyle=fill(a*al*edge*2);o.stroke()}
    }
    for(let i=0;i<bloom*3;i++){
      const x=rnd(x0,x1),y=rnd(y0,y1),rad=rnd(14,70),f=o.createRadialGradient(x,y,0,x,y,rad);
      f.addColorStop(0,rgba(color,0));f.addColorStop(0.72,rgba(color,a*0.22));f.addColorStop(1,rgba(color,0));o.fillStyle=f;o.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    o.globalCompositeOperation='destination-out';
    if(gran){
      o.setTransform(1,0,0,1,-(r()*200|0),-(r()*200|0));o.globalAlpha=gran*0.6;o.fillStyle=o.createPattern(grainTile(),'repeat');o.fillRect(0,0,off.width+200,off.height+200);o.globalAlpha=1;
      o.setTransform(k,0,0,k,-x0*k,-y0*k);
    }
    // soft lights where the brush held less
    for(let i=0;i<bloom*2;i++){
      const x=rnd(x0,x1),y=rnd(y0,y1),rad=rnd(20,80),f=o.createRadialGradient(x,y,0,x,y,rad);
      f.addColorStop(0,'rgba(0,0,0,'+rnd(0.2,0.45).toFixed(2)+')');f.addColorStop(1,'rgba(0,0,0,0)');o.fillStyle=f;o.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='multiply';g.drawImage(off,x0*k,y0*k);g.restore();
  };
  // wet-in-wet: a soft cloud of color with no edge
  A.cloud=(x,y,rx,ry,color,a=0.3,mode='source-over')=>{
    g.save();g.globalCompositeOperation=mode;g.translate(x,y);g.scale(1,ry/rx);
    const f=g.createRadialGradient(0,0,0,0,0,rx);f.addColorStop(0,rgba(color,a));f.addColorStop(0.55,rgba(color,a*0.55));f.addColorStop(1,rgba(color,0));
    g.fillStyle=f;g.fillRect(-rx,-rx,rx*2,rx*2);g.restore();
  };
  // lift pigment back off (light falling on something)
  A.lift=(x,y,rx,ry,a=0.8)=>A.cloud(x,y,rx,ry,'0,0,0',a,'destination-out');

  // hatching inside a shape. angle (radians) or field(x,y) giving one, so strokes can follow form; dens(x,y) 0..1 thins them out
  A.hatch=(poly,{angle=-0.9,field=null,gap=9,len=46,w=1.3,a=0.62,color=INK,dens=null,bow=0.08,clip=true}={})=>{
    const b=bounds(poly);g.save();if(clip){trace(g,poly);g.clip()}
    const stroke=(x,y,ang,l)=>{
      const dx=Math.cos(ang)*l/2,dy=Math.sin(ang)*l/2,m=rnd(-bow,bow)*l;
      A.line([[x-dx,y-dy],[x-Math.sin(ang)*m,y+Math.cos(ang)*m],[x+dx,y+dy]],{w:w*rnd(0.7,1.25),a:a*rnd(0.7,1),color,taper:0.45,jitter:0.5,press:0.25});
    };
    if(field){
      for(let y=b[1];y<b[3];y+=gap*1.5)for(let x=b[0];x<b[2];x+=gap*1.5){
        const px=x+rnd(-gap,gap)*0.6,py=y+rnd(-gap,gap)*0.6;
        if(dens&&r()>dens(px,py))continue;
        stroke(px,py,field(px,py)+rnd(-0.07,0.07),len*rnd(0.6,1.1));
      }
    }else{
      const c0=Math.cos(angle),s0=Math.sin(angle),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,R=Math.hypot(b[2]-b[0],b[3]-b[1])/2+gap;
      for(let v=-R;v<R;v+=gap*rnd(0.82,1.18)){
        for(let u=-R+rnd(-len,0);u<R;){
          const l=len*rnd(0.55,1.25),m=u+l/2,px=cx+c0*m-s0*v,py=cy+s0*m+c0*v;
          u+=l+rnd(1,gap*0.9);
          if(px<b[0]-l/2||px>b[2]+l/2||py<b[1]-l/2||py>b[3]+l/2)continue;
          if(dens&&r()>dens(px,py))continue;
          stroke(px,py,angle+rnd(-0.035,0.035),l);
        }
      }
    }
    g.restore();
  };
  A.splat=(x,y,rad,n,color=INK,a=0.5,size=3)=>{
    g.fillStyle=rgba(color,a);
    for(let i=0;i<n;i++){const t=r()*6.283,d=Math.sqrt(r())*rad,s=Math.pow(r(),3)*size+0.6;g.beginPath();g.ellipse(x+Math.cos(t)*d,y+Math.sin(t)*d,s,s*rnd(0.7,1),r()*3,0,7);g.fill()}
  };
  A.fill=(poly,color,a=1)=>{g.fillStyle=rgba(color,a);trace(g,poly);g.fill()};
  A.clip=(poly,fn)=>{g.save();trace(g,poly);g.clip();fn();g.restore()};

  // the picture dies away into the paper with a soft, uneven wet edge on every side, and is gone before the sheet's own edge: a rounded
  // shape wandering only inward from the largest that fits. (The mask is painted small and stretched, which blurs it.)
  A.fade=({cx=W/2,cy=H/2,rx=W*0.5,ry=H*0.5,soft=0.14,pow=2.8,rag=0.15}={})=>{
    rx=Math.min(rx,cx-W*0.008,W*0.992-cx);ry=Math.min(ry,cy-H*0.012,H*0.988-cy);
    const q=0.11,m=canvas(c.width*q,c.height*q),o=m.getContext('2d'),im=o.createImageData(m.width,m.height);
    // wobble round the rim: a few waves of different sizes, 0..1
    const waves=[[3,0.3],[7,0.3],[17,0.22],[37,0.18]].map(([f,a])=>[f,a,rnd(0,6.283)]);
    const wobble=t=>waves.reduce((v,[f,a,p])=>v+a*(0.5+0.5*Math.sin(t*f+p)),0);
    const edge=t=>1-rag*wobble(t),ramp=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
    for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
      const u=((x+0.5)/(k*q)-cx)/rx,v=((y+0.5)/(k*q)-cy)/ry,d=Math.pow(Math.abs(u)**pow+Math.abs(v)**pow,1/pow),e=edge(Math.atan2(v,u));
      im.data[(y*m.width+x)*4+3]=255*ramp((e-d)/(soft*0.85));
    }
    o.putImageData(im,0,0);
    const full=canvas(c.width,c.height),f=full.getContext('2d');f.imageSmoothingQuality='high';f.drawImage(m,0,0,c.width,c.height);
    // a crisper inner tide line keeps it looking like water, not blur
    const tide=Array.from({length:110},(_,i)=>{const t=i/110*6.283,co=Math.cos(t),si=Math.sin(t),
      r0=(edge(Math.atan2(si,co))-soft*0.55)*Math.pow(Math.abs(co)**pow+Math.abs(si)**pow,-1/pow);return [cx+co*r0*rx,cy+si*r0*ry]});
    f.setTransform(k,0,0,k,0,0);f.fillStyle='rgba(0,0,0,0.45)';trace(f,ragged(tide,r,0.34,3,Math.min(rx,ry)*0.08));f.fill();
    g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in';g.drawImage(full,0,0);g.restore();
  };
  return A;
}

// Run a painting's steps (a generator) in idle time, never more than `budget` ms of them at once. Returns a promise of the generator's value.
export function idle(gen,{budget=24,now=()=>performance.now()}={}){
  const later=fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:120}):setTimeout(fn,16);
  return new Promise((ok,fail)=>{
    const run=()=>{
      try{
        const start=now();
        for(;;){const s=gen.next();if(s.done){ok(s.value);return}if(now()-start>budget)break}
        later(run);
      }catch(e){fail(e)}
    };
    later(run);
  });
}
