// The journal's paper and leather, painted once on small canvases with fixed dice. No bitmaps ship.
import {mulberry32} from '../lib/rng.js';

function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
// a soft round patch, repeated across the edges so the sheet tiles without a seam
function blot(g,x,y,r,color){
  const S=g.canvas.width;
  for(const px of [x-S,x,x+S])for(const py of [y-S,y,y+S]){
    if(px+r<0||px-r>S||py+r<0||py-r>S)continue;
    const f=g.createRadialGradient(px,py,0,px,py,r);f.addColorStop(0,color);f.addColorStop(1,color.replace(/[\d.]+\)$/,'0)'));g.fillStyle=f;g.fillRect(px-r,py-r,r*2,r*2);
  }
}

// cream paper: cloudy tone, short fibers, specks, a few stains and one ring where a mug once stood
export function paperArt(seed=7){
  const S=640,[c,g]=canvas(S,S),r=mulberry32(seed);
  g.fillStyle='#efe2c2';g.fillRect(0,0,S,S);
  for(let i=0;i<90;i++)blot(g,r()*S,r()*S,30+r()*90,r()<0.55?'rgba(255,249,230,0.28)':'rgba(176,138,82,0.09)');
  for(let i=0;i<2600;i++){
    const x=r()*S,y=r()*S,a=r()*Math.PI,l=2+r()*7;
    g.strokeStyle=r()<0.6?'rgba(120,92,52,0.13)':'rgba(255,252,238,0.35)';g.lineWidth=0.5+r()*0.6;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a)*l/2+r()*2-1,y+Math.sin(a)*l/2+r()*2-1,x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
  }
  for(let i=0;i<900;i++){g.fillStyle='rgba(92,64,30,'+(0.06+r()*0.18)+')';g.beginPath();g.arc(r()*S,r()*S,0.3+r()*0.9,0,7);g.fill()}
  for(let i=0;i<7;i++)blot(g,r()*S,r()*S,8+r()*30,'rgba(140,92,40,'+(0.08+r()*0.07).toFixed(2)+')');
  g.strokeStyle='rgba(128,82,34,0.075)';g.lineWidth=5;g.beginPath();g.arc(S*0.78,S*0.8,54,0.4,5.3);g.stroke();
  return c.toDataURL('image/png');
}
// dark leather: pebbled grain and worn, paler patches
export function leatherArt(seed=19){
  const S=256,[c,g]=canvas(S,S),r=mulberry32(seed);
  g.fillStyle='#3b2015';g.fillRect(0,0,S,S);
  for(let i=0;i<40;i++)blot(g,r()*S,r()*S,20+r()*60,r()<0.5?'rgba(120,70,40,0.2)':'rgba(10,4,2,0.3)');
  for(let i=0;i<5200;i++){
    const x=r()*S,y=r()*S,s=0.8+r()*2.2;
    g.fillStyle='rgba(8,3,1,0.3)';g.beginPath();g.ellipse(x,y,s,s*0.8,r()*3,0,7);g.fill();
    g.fillStyle='rgba(190,128,82,0.13)';g.beginPath();g.ellipse(x-0.7,y-0.7,s*0.7,s*0.5,r()*3,0,7);g.fill();
  }
  return c.toDataURL('image/png');
}
