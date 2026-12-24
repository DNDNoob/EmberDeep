// The journal's paper and leather, painted once on small canvases with fixed dice. No bitmaps ship.
import {mulberry32} from '../lib/rng.js';

function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
// a soft round patch, repeated across the edges so the sheet tiles without a seam
function blot(g,x,y,r,color){
  const W=g.canvas.width,H=g.canvas.height;
  for(const px of [x-W,x,x+W])for(const py of [y-H,y,y+H]){
    if(px+r<0||px-r>W||py+r<0||py-r>H)continue;
    const f=g.createRadialGradient(px,py,0,px,py,r);f.addColorStop(0,color);f.addColorStop(1,color.replace(/[\d.]+\)$/,'0)'));g.fillStyle=f;g.fillRect(px-r,py-r,r*2,r*2);
  }
}

// One page of cream paper: cloudy tone, short fibers, specks, the ghost of writing from the other side, foxing toward the corners and a
// deckled outer edge. side -1 is a left page, 1 a right one; each has its own dice, so the two never match.
export function paperCanvas(side=-1){
  const W=600,H=800,[c,g]=canvas(W,H),r=mulberry32(side<0?7:1009);
  g.fillStyle='#efe2c2';g.fillRect(0,0,W,H);
  for(let i=0;i<80;i++)blot(g,r()*W,r()*H,30+r()*100,r()<0.55?'rgba(255,249,230,0.26)':'rgba(176,138,82,0.08)');
  // show-through: faint broken lines, as if the leaf behind had been written on
  g.strokeStyle='rgba(110,80,44,0.026)';g.lineWidth=2.4;g.lineCap='round';
  for(let y=96+r()*30;y<H-90;y+=21){if(r()<0.4)continue;let x=70+r()*30;const end=W-70-r()*180;
    while(x<end){const l=10+r()*30;g.beginPath();g.moveTo(x,y+r()*3);g.quadraticCurveTo(x+l/2,y-3+r()*7,x+l,y+r()*3);g.stroke();x+=l+6+r()*5}}
  for(let i=0;i<2600;i++){
    const x=r()*W,y=r()*H,a=r()*Math.PI,l=2+r()*7;
    g.strokeStyle=r()<0.6?'rgba(120,92,52,0.13)':'rgba(255,252,238,0.35)';g.lineWidth=0.5+r()*0.6;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a)*l/2+r()*2-1,y+Math.sin(a)*l/2+r()*2-1,x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
  }
  for(let i=0;i<900;i++){g.fillStyle='rgba(92,64,30,'+(0.06+r()*0.18)+')';g.beginPath();g.arc(r()*W,r()*H,0.3+r()*0.9,0,7);g.fill()}
  // foxing: clusters of brown freckles in the outer corners
  const outer=side<0?0:W;
  for(const [cx,cy,n] of [[outer,0,46],[outer,H,70],[W-outer,H,22]]){
    blot(g,cx,cy,120+r()*60,'rgba(150,100,44,0.16)');
    for(let i=0;i<n;i++){const d=Math.pow(r(),1.6)*130,a=r()*6.283,x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d,s=0.5+Math.pow(r(),4)*5;
      const f=g.createRadialGradient(x,y,0,x,y,s*2);f.addColorStop(0,'rgba(146,88,34,'+(0.16+r()*0.24).toFixed(2)+')');f.addColorStop(1,'rgba(146,88,34,0)');g.fillStyle=f;g.fillRect(x-s*2,y-s*2,s*4,s*4)}
  }
  // the deckle: the outer edge torn by hand, browned a little along it
  g.globalCompositeOperation='destination-out';g.fillStyle='#000';
  g.beginPath();g.moveTo(outer,0);let x=3;
  for(let y=0;y<=H;y+=7){x=Math.max(0.5,Math.min(5.5,x+(r()-0.5)*3));g.lineTo(side<0?x:W-x,y)}
  g.lineTo(outer,H);g.closePath();g.fill();
  g.globalCompositeOperation='source-atop';g.fillStyle='rgba(140,98,48,0.22)';g.fillRect(side<0?0:W-11,0,11,H);g.globalCompositeOperation='source-over';
  return c;
}
// dark leather: pebbled grain and worn, paler patches
export function* leatherArt(seed=19){
  const S=256,[c,g]=canvas(S,S),r=mulberry32(seed);
  g.fillStyle='#3b2015';g.fillRect(0,0,S,S);
  for(let i=0;i<40;i++)blot(g,r()*S,r()*S,20+r()*60,r()<0.5?'rgba(120,70,40,0.2)':'rgba(10,4,2,0.3)');
  for(let i=0;i<5200;i++){
    if(i%1300===0)yield;
    const x=r()*S,y=r()*S,s=0.8+r()*2.2;
    g.fillStyle='rgba(8,3,1,0.3)';g.beginPath();g.ellipse(x,y,s,s*0.8,r()*3,0,7);g.fill();
    g.fillStyle='rgba(190,128,82,0.13)';g.beginPath();g.ellipse(x-0.7,y-0.7,s*0.7,s*0.5,r()*3,0,7);g.fill();
  }
  return c;
}
