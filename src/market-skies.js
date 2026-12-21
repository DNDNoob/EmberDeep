// The sky over an episode's place (src/market-places.js SKIES): one dome painted on a canvas (the gradient, stars, the sun or moon,
// clouds, aurora curtains or nebula clouds) and, for a storm, lightning flashes. Market only: src/bazaar.js shows it while you are in
// the place and hides the market's own sky. No lights are added; the market's sun is dimmed or tinted to match (light in SKIES).
import * as THREE from 'three';
import {SKIES} from './market-places.js';
import {mulberry32} from './lib/rng.js';

const hex=c=>'#'+(c>>>0).toString(16).padStart(6,'0');
const rgba=(c,a)=>'rgba('+(c>>16&255)+','+(c>>8&255)+','+(c&255)+','+a+')';

export function createSky(id,seed=1){
  const T=SKIES[id];
  if(!T||T.roof)return null;
  const W=1024,H=512,r=mulberry32(seed>>>0||1);
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  // the gradient: overhead, the horizon at the middle, the ground below
  const g=x.createLinearGradient(0,0,0,H);
  g.addColorStop(0,hex(T.top));g.addColorStop(0.42,hex(T.horizon));g.addColorStop(0.5,hex(T.horizon));g.addColorStop(0.56,hex(T.ground));g.addColorStop(1,hex(T.ground));
  x.fillStyle=g;x.fillRect(0,0,W,H);
  const yOf=elev=>H/2-elev/90*(H/2);
  // nebula: soft colored clouds across the upper sky
  for(const [i,col] of (T.nebula||[]).entries())for(let k=0;k<6;k++){
    const px=r()*W,py=40+r()*170,rr=80+r()*160,gr=x.createRadialGradient(px,py,0,px,py,rr);
    gr.addColorStop(0,rgba(col,0.28-i*0.04));gr.addColorStop(1,rgba(col,0));x.fillStyle=gr;x.fillRect(px-rr,py-rr,rr*2,rr*2);
  }
  // stars, thicker toward the top
  const n=Math.round((T.stars||0)*1400);
  for(let i=0;i<n;i++){const py=Math.pow(r(),1.6)*H*0.48,a=0.35+r()*0.65;x.fillStyle='rgba(255,255,255,'+a.toFixed(2)+')';const s=r()<0.06?2:1;x.fillRect(r()*W,py,s,s)}
  // aurora: wavy curtains of color
  for(const [i,col] of (T.aurora||[]).entries()){
    const base=90+i*28,amp=18+r()*14,f=2+r()*2,ph=r()*6;
    for(let px=0;px<W;px+=2){
      const top=base+Math.sin(px/W*Math.PI*2*f+ph)*amp,len=70+Math.sin(px/W*Math.PI*6+ph*2)*30;
      const gr=x.createLinearGradient(0,top,0,top+len);gr.addColorStop(0,rgba(col,0));gr.addColorStop(0.3,rgba(col,0.35));gr.addColorStop(1,rgba(col,0));
      x.fillStyle=gr;x.fillRect(px,top,2,len);
    }
  }
  // the sun or the moon, with a glow
  const disc=T.sun||T.moon;
  if(disc){
    const px=disc.az/360*W,py=yOf(disc.elev),rr=(T.sun?22:16)*disc.size;
    const gr=x.createRadialGradient(px,py,0,px,py,rr*5);gr.addColorStop(0,rgba(disc.color,0.55));gr.addColorStop(1,rgba(disc.color,0));
    x.fillStyle=gr;x.fillRect(px-rr*5,py-rr*5,rr*10,rr*10);
    x.fillStyle=hex(disc.color);x.beginPath();x.arc(px,py,rr,0,Math.PI*2);x.fill();
    if(T.moon){x.fillStyle=rgba(0x000000,0.12);for(let k=0;k<4;k++){x.beginPath();x.arc(px+(r()-0.5)*rr,py+(r()-0.5)*rr,rr*(0.12+r()*0.18),0,Math.PI*2);x.fill()}}
  }
  // clouds: soft puffs, heavier in a storm
  const m=Math.round((T.clouds||0)*90),cloud=T.lightning?0x3a3e46:T.top<0x202020?0x2a2a36:0xffffff;
  for(let i=0;i<m;i++){
    const px=r()*W,py=H*0.18+r()*H*0.3,rr=20+r()*50,gr=x.createRadialGradient(px,py,0,px,py,rr);
    gr.addColorStop(0,rgba(cloud,T.lightning?0.7:0.4));gr.addColorStop(1,rgba(cloud,0));x.fillStyle=gr;x.fillRect(px-rr,py-rr*0.6,rr*2,rr*1.2);
  }
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:tex,side:THREE.BackSide,fog:false,depthWrite:false});
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(220,40,20),mat);mesh.renderOrder=-1;
  let flash=0,next=3+r()*5;
  // returns how bright a lightning flash is right now (0 when there is none), for the caller to light the place with
  function update(t,dt){
    if(!T.lightning)return 0;
    next-=dt;if(next<=0){flash=1;next=2.5+r()*7}
    flash=Math.max(0,flash-dt*3.2);
    const v=1+flash*(flash>0.6||flash<0.3?2.2:0.6);mat.color.setScalar(v);
    return flash;
  }
  return {mesh,update,dispose(){mesh.geometry.dispose();mat.dispose();tex.dispose()},sky:T};
}
