// The coin pusher, rules only (no THREE). Discs lie on two shelves: the upper one slides in and out under a fixed back wall, so whatever lands on it
// is scraped off its front onto the lower one, and its front face shoves the lower coins toward the edge. What goes over the front is yours; what
// goes over the open sides is the house's. Seen from above: x across, y from the front edge (0) to the back wall. The bed stays as you leave it.
import {clamp} from '../lib/math.js';

export const PUSH={hw:0.72,back:0.92,face:[0.36,0.6],period:3.4,side:0.4,tokens:10,cool:0.3,fall:0.34,r:0.045,settle:3.6,
  kinds:{token:{r:0.045,pts:1},gold:{r:0.052,pts:5},roll5:{r:0.075,pts:5},roll20:{r:0.09,pts:20},
    // the good stuff: heavy, so the coins mostly slide round it, and three of the five are in the case each visit. gems, coins and snack are handed over as such
    pig:{r:0.125,pts:100,heavy:28,name:'Solid gold pig'},moon:{r:0.115,pts:60,heavy:18,name:'Tiny moon'},pouch:{r:0.105,pts:0,gems:40,heavy:18,name:'Pouch of 40 gems'},watch:{r:0.09,pts:0,coins:5,heavy:12,name:'Pocket watch (worth 5 coins)'},slop:{r:0.095,pts:0,snack:'slop',heavy:12,name:'Can of rocket slop'}}};
export const TREASURE=Object.keys(PUSH.kinds).filter(k=>PUSH.kinds[k].heavy);
export const faceAt=t=>{const [a,b]=PUSH.face;return (a+b)/2+(b-a)/2*Math.cos(t/PUSH.period*Math.PI*2)};
const disc=(kind,x,y,up)=>({kind,r:PUSH.kinds[kind].r,m:PUSH.kinds[kind].r**2*(PUSH.kinds[kind].heavy||1),x,y,up});

/** One moment of the bed: B = {t, discs, id}. Returns what fell: [{d, won}]. */
export function pushBed(B,dt){
  const f0=faceAt(B.t);B.t+=dt;const f1=faceAt(B.t),slide=f1-f0,L=B.discs,out=[];
  for(const d of L)if(d.up){
    d.y+=slide;                                             // the shelf carries it
    if(d.y>PUSH.back-d.r)d.y=PUSH.back-d.r;                 // until the wall holds it back
    if(d.y<f1){d.up=false;d.y=Math.min(d.y,f1-d.r*0.4);d.tip=B.t}
  }
  for(let n=0;n<5;n++){
    for(let i=0;i<L.length;i++){const a=L[i];for(let j=i+1;j<L.length;j++){const b=L[j];if(a.up!==b.up)continue;
      const m=a.r+b.r,dx=b.x-a.x,dy=b.y-a.y;if(Math.abs(dx)>=m||Math.abs(dy)>=m)continue;const q=dx*dx+dy*dy;if(q>=m*m)continue;
      const d=Math.sqrt(q)||1e-4,k=(m-d)*0.5/d,wa=b.m/(a.m+b.m)*2,wb=2-wa;a.x-=dx*k*wa;a.y-=dy*k*wa;b.x+=dx*k*wb;b.y+=dy*k*wb}}
    for(const d of L){
      if(d.up){d.x=clamp(d.x,-PUSH.hw+d.r,PUSH.hw-d.r);d.y=Math.min(d.y,PUSH.back-d.r)}
      else{if(d.y>f1-d.r)d.y=f1-d.r;if(d.y>PUSH.side)d.x=clamp(d.x,-PUSH.hw+d.r,PUSH.hw-d.r)}   // the front half has no side walls
    }
  }
  B.discs=L.filter(d=>{if(d.up)return true;const front=d.y<-d.r*0.25,side=Math.abs(d.x)>PUSH.hw+d.r*0.2;if(front||side)out.push({d,won:front});return !front&&!side});
  return out;
}
/** A bed that has been played on for a while: full to the edge, with prizes lying about. */
export function newBed(rng){
  const B={t:rng()*9,discs:[]};
  for(let y=0.05;y<0.34;y+=0.084)for(let x=-0.66;x<=0.67;x+=0.094)if(rng()<0.94)B.discs.push(disc(rng()<0.05?'gold':'token',x+(rng()-0.5)*0.02+(Math.round(y/0.084)%2)*0.045,y,false));
  for(let i=0;i<46;i++)B.discs.push(disc('token',(rng()*2-1)*0.64,0.4+rng()*0.46,true));
  for(const [k,n] of [['roll5',2],['roll20',1]])for(let i=0;i<n;i++)B.discs.push(disc(k,(rng()*2-1)*0.45,0.16+rng()*0.12,false));
  [...TREASURE].sort(()=>rng()-0.5).slice(0,3).forEach((k,i)=>B.discs.push(disc(k,(i-1)*0.42+(rng()-0.5)*0.16,0.28,false)));
  for(let i=0;i<280;i++)pushBed(B,1/20);
  return B;
}
export const pusher={
  start:(rng,ctx={})=>({phase:'play',t:0,x:0,cool:0,left:PUSH.tokens,shots:PUSH.tokens,score:0,lost:0,bed:ctx.bed||newBed(rng),air:[],fell:[],quiet:0,gifts:[]}),
  step(G,dt,I,rng){
    G.t+=dt;G.cool-=dt;
    G.x=clamp(G.x+I.ax*0.9*dt+(I.mx||0)*1.5,-PUSH.hw+0.08,PUSH.hw-0.08);
    if(I.hit&&G.left&&G.cool<=0){G.cool=PUSH.cool;G.left--;G.air.push({x:G.x+(rng()-0.5)*0.05,ft:0});G.quiet=0}
    for(const a of G.air)if((a.ft+=dt)>=PUSH.fall){a.done=true;const y=PUSH.back-0.1-rng()*0.05;G.bed.discs.push(disc('token',a.x,y,true));G.landed=G.t}
    G.air=G.air.filter(a=>!a.done);
    for(const q of pushBed(G.bed,dt)){
      const pts=PUSH.kinds[q.d.kind].pts;G.fell.push({...q,at:G.t});G.quiet=0;
      if(q.won){G.score+=pts;G.gain=G.t;G.gained=pts;if(PUSH.kinds[q.d.kind].heavy){G.gifts.push(q.d.kind);G.prize=PUSH.kinds[q.d.kind].name}}else G.lost++;
      // a prize that has gone is put back on the shelf, a good way from the edge
      if(q.d.kind!=='token'&&!PUSH.kinds[q.d.kind].heavy)G.bed.discs.push(disc(q.d.kind,(rng()*2-1)*0.5,PUSH.back-0.12,true));
    }
    G.fell=G.fell.filter(q=>G.t-q.at<1.2);
    if(!G.left&&!G.air.length&&(G.quiet+=dt)>PUSH.settle){G.over=true;G.phase='done';G.tickets=G.score;G.line=G.gifts.length?G.gifts.map(k=>PUSH.kinds[k].name).join(' and ')+'!':G.score?'Paid out!':'Not one over the edge'}
  },
  settle:G=>G.score,
};
