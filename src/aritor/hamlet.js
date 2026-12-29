// The hamlet on the Old Island, laid out before the ground is (isles.js): huts on their own small levels round a green with the oldest tree and
// the fire, trodden paths from door to door, and what each household keeps by its walls. Pure, all in the island's frame.
//   planHamlet(L,{r,way}) -> H {x,z,r, green, tree, fire, huts:[{x,z,yaw,w,d,long,door}], pads, paths:[{w,pts}], gardens}   way(x,z): how far the plank ways are
//   furnishHamlet(L,H,{r,thing,solid,free})  the things, seats, lamps, trees and people, once the ground stands
import {TAU,clamp,lerp} from '../lib/math.js';

const hyp=Math.hypot;
const at=(o,u,v)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+u*c+v*s,o.z-u*s+v*c]};
export const pathGap=(H,x,z)=>{let d=9;for(const p of H.paths)for(let i=1;i<p.pts.length;i++){const a=p.pts[i-1],b=p.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);d=Math.min(d,hyp(x-a[0]-dx*t,z-a[1]-dz*t)-p.w)}return d};

export function planHamlet(L,{r,way}){
  const {x:cx,z:cz}=L.hamlet,H={x:cx,z:cz,r:L.hamlet.r,green:6.5,fire:{x:cx+3,z:cz-2},huts:[],pads:[],paths:[],gardens:[]};
  // the tree stands where no way comes in
  let best=-1;for(let i=0;i<24;i++){const a=i*TAU/24,x=cx+Math.cos(a)*10,z=cz+Math.sin(a)*10,q=Math.min(way(x,z),hyp(x-H.fire.x,z-H.fire.z)-4);if(q>best){best=q;H.tree={x,z,a}}}
  for(let i=0;i<400&&H.huts.length<14;i++){const a=i*2.4+r()*0.8,q=14.5+(i/70)*6+r()*6,x=cx+Math.cos(a)*q,z=cz+Math.sin(a)*q,long=H.huts.length%4===1,w=long?6.4:4.4,d=long?4.8:3.6;
    if(q>38||way(x,z)<w/2+2||hyp(x-H.tree.x,z-H.tree.z)<11||H.huts.some(h=>hyp(h.x-x,h.z-z)<(h.w+w)/2+5.2))continue;
    const h={x,z,yaw:Math.atan2(x-cx,z-cz)+(r()-0.5)*0.9,w,d,long,q};h.door=at(h,0,-d/2-1.5);H.huts.push(h);H.pads.push({x,z,r:w*0.62})}
  // a path from every door: to the green, or to a neighbor's door on the way there
  const line=(a,b,w,bend)=>{const n=Math.max(3,Math.round(hyp(b[0]-a[0],b[1]-a[1])/1.1)),nx=-(b[1]-a[1]),nz=b[0]-a[0],l=hyp(nx,nz)||1,pts=[];for(let i=0;i<=n;i++){const t=i/n,o=Math.sin(t*Math.PI)*bend*l+Math.sin(t*9+a[0])*0.14;pts.push([lerp(a[0],b[0],t)+nx/l*o,lerp(a[1],b[1],t)+nz/l*o])}H.paths.push({w,pts})};
  const byQ=H.huts.slice().sort((a,b)=>a.q-b.q);
  for(const [i,h] of byQ.entries()){const d=h.door,inner=byQ.slice(0,i).map(o=>[hyp(o.door[0]-d[0],o.door[1]-d[1]),o]).filter(o=>o[0]<h.q*0.62).sort((a,b)=>a[0]-b[0])[0],l=hyp(d[0]-cx,d[1]-cz)||1;
    if(inner)line(d,inner[1].door,0.5,(r()-0.5)*0.22);else line(d,[cx+(d[0]-cx)/l*4,cz+(d[1]-cz)/l*4],0.62,(r()-0.5)*0.18)}
  // where the planks leave off the feet take over
  for(const w of L.ways)for(const [a,b] of [[w[0],w[1]],[w.at(-1),w.at(-2)]])if(hyp(a[0]-cx,a[1]-cz)<16){const l=hyp(b[0]-a[0],b[1]-a[1])||1,far=Math.min(l,18),from=hyp(a[0]-cx,a[1]-cz)>4?[cx+(a[0]-cx)*0.2,cz+(a[1]-cz)*0.2]:a;line(from,[a[0]+(b[0]-a[0])/l*far,a[1]+(b[1]-a[1])/l*far],0.8,0)}
  // kitchen gardens by the walls, dug over before the ground is settled
  const clear=(x,z,q)=>way(x,z)>q+1.2&&pathGap(H,x,z)>q-0.4&&hyp(x-H.tree.x,z-H.tree.z)>q+6&&hyp(x-H.fire.x,z-H.fire.z)>q+3.5&&H.huts.every(h=>hyp(h.x-x,h.z-z)>q+h.w*0.5)&&H.gardens.every(g=>hyp(g.x-x,g.z-z)>q+3.2);
  for(const h of H.huts){if(H.gardens.length>9)break;for(const [u,v] of [[h.w/2+3,0],[-h.w/2-3,0],[0,h.d/2+3.3],[h.w/2+2.6,h.d/2+2.4],[-h.w/2-2.6,h.d/2+2.4]]){const [x,z]=at(h,u,v);if(clear(x,z,2.1)){H.gardens.push({x,z,yaw:h.yaw+(r()-0.5)*0.2,h});H.pads.push({x,z,r:2.6});break}}}
  return H;
}

const DAY=[.8,.5,0,.45,1,1],EVE=[1,1,.25,.7,.4,.6],WORK=[.7,.3,0,.4,1,1];
export function furnishHamlet(L,H,{r,thing,solid,tree}){
  const taken=[],near=(x,z,q)=>L.toWay(x,z)<q+1.2||pathGap(H,x,z)<q-0.1||taken.some(t=>hyp(t[0]-x,t[1]-z)<t[2]+q)||L.solids.some(s=>Math.abs(s.x-x)<8&&hyp(s.x-x,s.z-z)<(s.r??Math.max(s.w,s.d)/2)+q)||L.domes.some(d=>Math.abs(hyp(d.x-x,d.z-z)-d.r)<q+0.5);
  const spot=(act,x,z,yaw,who,chance,o)=>L.spots.push({act,x,z,yaw,who,chance,...o});
  const put=(kind,x,z,yaw,w,d,top,o)=>{const h=thing(kind,x,z,yaw,o);taken.push([x,z,Math.max(w,d)/2]);if(top)solid({x,z,yaw,w,d,top:h+top});return h};
  // a place on the grass, tried near (x,z)
  const some=(x,z,from,to,q,fn)=>{for(let i=0;i<40;i++){const a=r()*TAU,l=from+r()*(to-from),u=x+Math.cos(a)*l,v=z+Math.sin(a)*l;if(!near(u,v,q)){fn(u,v,Math.atan2(u-H.x,v-H.z));return true}}return false};
  const F=H.fire,T=H.tree;
  taken.push([F.x,F.z,3.4],[H.x,H.z,3]);solid({x:T.x,z:T.z,r:2.9,top:L.ground(T.x,T.z).h+9});
  {const h=thing('fire',F.x,F.z,0);solid({x:F.x,z:F.z,r:0.7,top:h+0.8});L.lamps.push([F.x,h+0.9,F.z,1.1]);thing('oldtree',T.x,T.z,0);
    for(let i=0;i<5;i++){const a=i*TAU/6+0.5,x=F.x+Math.cos(a)*2.3,z=F.z+Math.sin(a)*2.3,yaw=Math.atan2(x-F.x,z-F.z);thing('stool',x,z,yaw);L.seat.push({x,z,yaw,h:0.46});if(i!==2)spot(i===3?'knit':'sit',x,z,yaw,['elder','farmhand','','elder','townswoman'][i],[1,1,.25,.8,.3,.5])}
    const a=5*TAU/6+0.5,x=F.x+Math.cos(a)*1.5,z=F.z+Math.sin(a)*1.5;spot('keep',x,z,Math.atan2(x-F.x,z-F.z),'townswoman',[1,.9,0,.8,.3,.4])}
  // under the tree: a bench against the roots, an old one with something to tell and the children listening
  {const a=Math.atan2(F.z-T.z,F.x-T.x)+0.75,x=T.x+Math.cos(a)*4.6,z=T.z+Math.sin(a)*4.6,yaw=Math.atan2(-Math.cos(a),-Math.sin(a));put('bench',x,z,yaw,1.7,0.5,0.45);for(const [u,who] of [[-0.42,'elder'],[0.42,'elder']]){const [sx,sz]=at({x,z,yaw},u,0);L.seat.push({x:sx,z:sz,yaw,h:0.46});spot('sit',sx,sz,yaw,who,EVE)}
    for(const [u,v,who] of [[-0.7,-1.7,'girl'],[0.25,-1.9,'boy'],[1.05,-1.55,'girl']]){const [kx,kz]=at({x,z,yaw},u,v);taken.push([kx,kz,0.5]);spot('floor',kx,kz,Math.atan2(kx-x,kz-z),who,[1,.8,0,.2,.5,.9])}}
  for(const h of H.gardens){put('garden',h.x,h.z,h.yaw,3.7,3.1,0.55);const [x,z]=at(h,0.3,-2.05);if(L.toWay(x,z)>1)spot(r()<0.5?'crouch':'mend',x,z,h.yaw+Math.PI,r()<0.5?'townswoman':'farmhand',DAY)}
  for(const [i,h] of H.huts.entries()){const wall=(u,v,q)=>{const [x,z]=at(h,u,v);return near(x,z,q)?null:[x,z]};let p;
    const [lx,lz]=at(h,h.w/2-0.3,-h.d/2-0.45);L.lamps.push([lx,h.y+2,lz,0.8]);
    const [sx,sz]=at(h,-h.w/2+0.7,-h.d/2-1.25);if(L.toWay(sx,sz)>1.4){thing('stool',sx,sz,h.yaw);L.seat.push({x:sx,z:sz,yaw:h.yaw,h:0.46});if(i%3!==1)spot(i%3?'sit':'knit',sx,sz,h.yaw,['townswoman','sailor','elder','farmhand'][i%4],EVE)}
    for(const u of i%2?[-1,1]:[1,-1]){p=at(h,u*(h.w/2+0.75),0.4);if(taken.some(t=>hyp(t[0]-p[0],t[1]-p[1])<t[2]+0.6)||L.toWay(...p)<1.6)continue;put(i%3?'wood':'jars',p[0],p[1],h.yaw+(u>0?-1:1)*Math.PI/2,i%3?2.2:1.5,0.75,0.9);break}
    if(i%4===2){const [x,z]=at(h,0.9,-h.d/2-1.7);spot('sweep',x,z,h.yaw+Math.PI,'townswoman',[.6,.1,0,.2,1,.8])}
    // washing out behind, or between two houses
    if(i%2===0)for(const [u,v] of [[0,h.d/2+2.4],[h.w/2+3.2,1],[-h.w/2-3.2,1]]){p=wall(u,v,2.3);if(!p)continue;const yaw=h.yaw+(u?Math.PI/2:0)+(r()-0.5)*0.3;put('wash',p[0],p[1],yaw,5,0.3,0);const o={x:p[0],z:p[1],yaw};for(const e of [-2.5,2.5]){const [x,z]=at(o,e,0);solid({x,z,r:0.1,top:h.y+2})}const [x,z]=at(o,0.6,-0.75);spot('browse',x,z,yaw+Math.PI,'townswoman',WORK);break}}
  // about the green and between the houses
  const face=(x,z)=>Math.atan2(x-H.x,z-H.z);
  some(H.x,H.z,8,13,1.5,(x,z)=>{const yaw=face(x,z);put('oven',x,z,yaw,1.9,1.7,1.4);const [u,v]=at({x,z,yaw},0,-1.75);spot('keep',u,v,yaw+Math.PI,'keeper',WORK)});
  for(let i=0;i<4;i++)some(H.x,H.z,8,30,2.4,(x,z)=>{const yaw=face(x,z)+(r()-0.5);put('nets',x,z,yaw,4.4,0.5,1.8);const [u,v]=at({x,z,yaw},0.7,-0.8);spot('mend',u,v,yaw+Math.PI,'sailor',DAY)});
  for(let i=0;i<3;i++)some(H.x,H.z,12,34,3,(x,z,a)=>{const yaw=a+Math.PI/2+(r()-0.5)*0.6;put('skiff',x,z,yaw,2.2,6.6,1.2);const [u,v]=at({x,z,yaw},1.75,0.5);if(i<2)spot('hammer',u,v,yaw+Math.PI/2,'sailor',WORK)});
  for(const [kind,n,q,w,d,top] of [['rack',4,2.1,3.6,1.1,1.9],['baskets',4,1,1.7,1.7,0.9],['shed',2,3,4.6,3.4,2.6],['fishbasket',2,0.8,1.1,1.1,0.4],['crates',2,0.9,1.4,1.2,1]])
    for(let i=0;i<n;i++)some(H.x,H.z,7,33,q,(x,z)=>{const yaw=face(x,z)+(r()-0.5)*0.8;put(kind,x,z,yaw,w,d,top);const [u,v]=at({x,z,yaw},0,-d/2-0.6);spot(kind==='rack'?'browse':kind==='shed'?'keep':'load',u,v,yaw+Math.PI,kind==='fishbasket'?'sailor':'farmhand',WORK)});
  // roots of the old mat come up through the ground and go down again
  for(let i=0;i<9;i++)some(H.x,H.z,11,44,2,(x,z)=>{const yaw=r()*TAU;put('root',x,z,yaw,1,1,0);for(const e of [-1,1]){const [u,v]=at({x,z,yaw},e*2.3,0);solid({x:u,z:v,r:0.5,top:L.ground(u,v).h+2})}});
  for(const p of H.paths){if(p.pts.length<7)continue;const m=p.pts.length>>1,[a,b]=[p.pts[m-1],p.pts[m]],l=hyp(b[0]-a[0],b[1]-a[1])||1,x=b[0]-(b[1]-a[1])/l*(p.w+0.55),z=b[1]+(b[0]-a[0])/l*(p.w+0.55);if(taken.some(t=>hyp(t[0]-x,t[1]-z)<t[2]+0.4)||L.toWay(x,z)<1.2||L.solids.some(s=>hyp(s.x-x,s.z-z)<(s.r??Math.max(s.w,s.d)/2)+0.4)||L.lamps.some(q=>hyp(q[0]-x,q[2]-z)<4))continue;
    const h=put('lamp',x,z,r()*TAU,0.3,0.3,0);solid({x,z,r:0.15,top:h+2.4});L.lamps.push([x,h+2.1,z,0.9])}
  // trees between the houses and behind them
  for(let i=0,n=0;i<260&&n<26;i++){const a=r()*TAU,q=15+r()*32,x=H.x+Math.cos(a)*q,z=H.z+Math.sin(a)*q,s=0.72+r()*0.5;if(near(x,z,1.9*s)||hyp(x-T.x,z-T.z)<11||L.trees.some(t=>hyp(t.x-x,t.z-z)<4.4))continue;tree(x,z,s);n++}
  // children about, neighbors in talk on the green
  spot('talk',H.x-1.6,H.z+2.2,0.7,'townsman',EVE);spot('talk',H.x-2.5,H.z+1.2,0.7+Math.PI,'townswoman',EVE);
  spot('play',H.x+1,H.z+4.2,0,'boy',[1,.7,0,.2,.8,1]);
  for(const h of H.huts.slice(3,6)){const [x,z]=h.door;spot('talk',x+0.5,z+0.4,2.2,'farmhand',DAY);spot('talk',x-0.35,z-0.35,2.2+Math.PI,'townswoman',DAY)}
}
