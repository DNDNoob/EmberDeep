// Cloud Peak, the rock wall: a five-minute climb. Rules only (no THREE). Holds are scattered over the rock; W/A/S/D (any mix) reaches for the best
// one that way, sideways and down as well as up. Nothing happens to you up here that you did not do:
//   jug     a big hold: your grip comes back while you hang on it        crimp   a small one: your grip drains, faster the higher you are
//   ledge   every 15 m or so: stand, shake out, get everything back
// Higher up the jugs thin out and the holds get farther apart. Where the next one is out of reach, leap for it: hold E and a direction, watch the
// mark swing out, and let go when it is on the hold. Miss, or run out of grip, and the rope catches you at the last ledge, four times.
import {clamp,lerp} from '../lib/math.js';

export const WALL={height:120,half:2,reach:1.12,ropes:4,ledges:8,leap:[1.0,2.1],charge:0.85,catch:0.27,secs:900};
export const LEDGE=WALL.height/WALL.ledges;
const high=y=>clamp(y/WALL.height,0,1);

/** The holds, bottom to top: [{x, y, type, way}]. A line of `way` holds always leads up; `leap` marks one that has to be jumped for. */
export function wallHolds(rng){
  const H=[],ledge=y=>{for(let i=0;i<5;i++)H.push({x:(i-2)*0.8,y,type:'ledge',way:true})};ledge(0);
  let x=0;const bare=[];   // bare: [y0, y1] bands of blank rock over a traverse
  for(let k=0;k<WALL.ledges;k++){
    const y0=k*LEDGE,y1=y0+LEDGE;let y=y0,since=0,side=rng()<0.5?-1:1;
    while(true){
      const h=high(y),left=y1-y;if(left<1.0)break;
      let nx,ny,leap=false;
      since++;
      if(k>=2&&since>6-2.5*h&&left>3&&rng()<0.18+0.22*h){                             // a gap: 1.45 to 1.9 m, mostly up
        const d=1.45+0.4*rng()*(0.5+0.5*h),a=(rng()-0.5)*1.5;nx=x+Math.sin(a)*d;ny=y+Math.cos(a)*d;leap=true;since=0;
        if(Math.abs(nx)>WALL.half-0.25)nx=x-Math.sin(a)*d;
      }else if(left>2.4&&since>2&&rng()<0.12+0.1*h){   // a traverse: two or three holds straight across, with blank rock above
        side=x>0?-1:1;const m=2+(rng()<0.4?1:0);for(let i=0;i<m-1;i++){x+=side*(0.74+0.14*rng());H.push({x,y:y+(rng()-0.5)*0.08,type:rng()<0.4?'jug':'crimp',way:true})}
        bare.push([y+0.2,y+1.0]);nx=x+side*0.8;ny=y+(rng()-0.5)*0.08;since=0;
      }
      else{nx=x+(rng()-0.5)*(0.9+0.5*h);ny=y+0.62+0.2*rng()+0.12*h}
      nx=clamp(nx,-WALL.half+0.2,WALL.half-0.2);ny=Math.min(ny,y1-0.7);
      const d=Math.hypot(nx-x,ny-y);if(!leap&&d>WALL.reach*0.97){nx=x+(nx-x)/d*WALL.reach*0.95;ny=y+(ny-y)/d*WALL.reach*0.95}
      if(ny<y0+0.55)ny=y0+0.55+0.2*rng();
      const jug=leap||since===1||rng()<lerp(0.62,0.24,h);
      H.push({x:nx,y:ny,type:jug?'jug':'crimp',way:true,leap});x=nx;y=ny;
    }
    ledge(y1);x=clamp(Math.round(x/0.8),-2,2)*0.8;
  }
  // spare holds to choose from, kept away from the gaps so a leap cannot be walked round
  const gaps=[];H.forEach((q,i)=>{if(q.leap)gaps.push({a:H[i-1],b:q})});
  const n=Math.round(WALL.height*1.5);
  for(let i=0;i<n;i++){
    const y=0.8+rng()*(WALL.height-1.8),q={x:(rng()*2-1)*(WALL.half-0.2),y,type:rng()<0.4?'jug':'crimp'};if(rng()<high(y)*0.55)continue;
    if(H.some(o=>Math.hypot(o.x-q.x,o.y-q.y)<0.42||o.type==='ledge'&&Math.abs(o.y-q.y)<0.45))continue;
    if(bare.some(([a,b])=>q.y>a&&q.y<b))continue;
    if(gaps.some(g=>q.y>Math.min(g.a.y,g.b.y)-0.9&&q.y<Math.max(g.a.y,g.b.y)+0.9))continue;
    H.push(q);
  }
  // eight directions must be enough to get from every ledge to the next: where a spare hides the way, it goes; where the way hides itself, add a jug
  let out=H;
  for(let k=0;k<WALL.ledges;k++){
    const y0=k*LEDGE,y1=y0+LEDGE,inside=q=>q.y>y0+0.01&&q.y<y1-0.01;
    if(routeUp(out,y0))continue;
    out=out.filter(q=>q.way||!inside(q));
    for(let n=0;n<14&&!routeUp(out,y0);n++){const top=Math.max(...reached(out,y0).map(q=>q.y));out=out.concat({x:clamp((rng()*2-1)*0.9,-1.7,1.7),y:Math.min(y1-0.6,top+0.55+0.3*rng()),type:'jug',way:true})}
  }
  return out;
}
export const DIRS=[[0,1],[0.7071,0.7071],[-0.7071,0.7071],[1,0],[-1,0],[0.7071,-0.7071],[-0.7071,-0.7071],[0,-1]];
const pick=(near,from,dir,lo,hi,cone,pull)=>{
  let best=null,top=-9;
  for(const q of near){if(q===from)continue;const dx=q.x-from.x,dy=q.y-from.y,d=Math.hypot(dx,dy);if(d>hi||d<lo)continue;
    const line=(dx*dir[0]+dy*dir[1])/d;if(line<cone)continue;const s=line*1.6-d*pull+(q.type==='jug'?0.08:0);if(s>top){top=s;best=q}}
  return best;
};
/** The hold a push that way would go for: well lined up, then near. */
export const bestHold=(G,dir)=>pick(G.near,G.at,dir,0.1,WALL.reach,0.5,0.25);
/** The hold a leap that way would aim at. */
export const leapHold=(G,dir)=>pick(G.near,G.at,dir,WALL.reach,WALL.leap[1],0.8,0.12);
function explore(holds,y0){   // cheapest way from the ledge at y0; a leap counts as four moves, so routes climb where they can
  const all=holds.filter(q=>q.y>y0-1.3&&q.y<y0+LEDGE+1.3),start=all.find(q=>q.type==='ledge'&&Math.abs(q.y-y0)<0.01&&Math.abs(q.x)<0.01),from=new Map([[start,null]]),cost=new Map([[start,0]]),open=[start],line=[];
  while(open.length){
    let k=0;for(let i=1;i<open.length;i++)if(cost.get(open[i])<cost.get(open[k]))k=i;const at=open.splice(k,1)[0];line.push(at);const G={at,near:all};
    for(const dir of DIRS)for(const leap of [false,true]){const q=(leap?leapHold:bestHold)(G,dir),c=cost.get(at)+(leap?4:1);if(q&&!(cost.get(q)<=c)){if(cost.has(q)&&open.includes(q))open.splice(open.indexOf(q),1);cost.set(q,c);from.set(q,{prev:at,dir,leap});open.push(q)}}
  }
  return {from,line,goal:line.find(q=>q.type==='ledge'&&q.y>y0+1&&q.y<y0+LEDGE+0.01)};
}
const reached=(holds,y0)=>explore(holds,y0).line;
/** The moves from the ledge at y0 to the next: [{from, to, dir, leap}], or null when there is no way. */
export function routeUp(holds,y0){
  const {from,goal}=explore(holds,y0);if(!goal)return null;
  const out=[];for(let q=goal;from.get(q);q=from.get(q).prev)out.unshift({to:q,...from.get(q),from:from.get(q).prev});return out;
}
const dirOf=I=>{const x=Math.abs(I.ax)>0.35?I.ax:0,y=Math.abs(I.ay)>0.35?I.ay:0,d=Math.hypot(x,y);return d?[x/d,y/d]:null};
const around=G=>{G.near=G.holds.filter(q=>Math.abs(q.y-G.at.y)<3.2)};
export const reachTime=y=>lerp(0.5,0.78,high(y));
export function startClimb(rng){
  const holds=wallHolds(rng),at=holds[2],G={phase:'hold',t:0,at,x:at.x,y:at.y,best:0,grip:100,ropes:WALL.ropes,holds,rest:at,aim:null,charge:0,falls:0};around(G);return G;
}
function drop(G,why){G.ropes--;G.falls++;G.why=why;G.phase='fall';G.ft=0;G.from=[G.x,G.y];G.move=null;G.charge=0}
/** Where a leap of this charge would come down: along the line to the hold it is aimed at, or straight on when there is none. */
export const leapMark=(G,dir)=>{
  const q=leapHold(G,dir),at=G.at,d=lerp(...WALL.leap,Math.min(1,G.charge)),k=q?Math.hypot(q.x-at.x,q.y-at.y):1,v=q?[(q.x-at.x)/k,(q.y-at.y)/k]:dir;
  return {x:at.x+v[0]*d,y:at.y+v[1]*d,to:q,on:!!q&&Math.abs(d-k)<WALL.catch};
};
export function stepClimb(G,dt,I){
  G.t+=dt;const h=high(G.y),end=line=>{G.over=true;G.phase='done';G.tickets=settleClimb(G);G.line=line};
  if(G.t>WALL.secs){end('The park is closing!');return}
  const land=q=>{G.at=q;G.x=q.x;G.y=q.y;G.phase='hold';G.move=null;around(G);G.best=Math.max(G.best,q.y);if(q.type==='ledge'){G.rest=q;if(q.y>=WALL.height-0.01)end('You are above the clouds')}};
  if(G.phase==='fall'){
    G.ft+=dt;if(G.ft>1.5){if(G.ropes<=0){end('You made it '+Math.round(G.best)+' meters up');return}G.grip=85;land(G.rest)}
    return;
  }
  const dir=dirOf(I);
  if(G.phase==='reach'||G.phase==='leap'){
    G.ft+=dt;const u=Math.min(1,G.ft/G.need),m=G.move;
    const k=u*u*(3-2*u);G.x=lerp(m.x0,m.x1,k);G.y=lerp(m.y0,m.y1,k)+(G.phase==='leap'?Math.sin(Math.PI*u)*0.16:0);
    if(u>=1){if(m.to)land(m.to);else drop(G,'miss')}
    return;
  }
  const at=G.at,firm=at.type==='ledge';
  G.aim=dir?bestHold(G,dir):null;
  if(G.phase==='charge'){
    if(dir)G.dir=dir;G.charge=Math.min(1.25,G.charge+dt/WALL.charge);
    if(!I.hold){
      const q=leapMark(G,G.dir);let to=q.on?q.to:null,d0=WALL.catch;if(!to)for(const o of G.near){const d=Math.hypot(o.x-q.x,o.y-q.y);if(o!==at&&d<d0){d0=d;to=o}}
      G.move={x0:at.x,y0:at.y,x1:to?to.x:q.x,y1:to?to.y:q.y,to};G.phase='leap';G.ft=0;G.need=0.34+0.1*G.charge;G.grip-=14;G.charge=0;
    }
  }else if(I.hold&&I.hit){G.phase='charge';G.charge=0;G.dir=dir||[0,1]}
  else if(G.aim&&!I.hold){
    const to=G.aim;G.hand=Math.abs(to.x-at.x)>0.12?(to.x>at.x?1:0):(G.hand?0:1);   // the hand on that side goes first
    G.move={x0:at.x,y0:at.y,x1:to.x,y1:to.y,to};G.phase='reach';G.ft=0;G.need=reachTime(G.y)*(0.7+0.4*Math.hypot(to.x-at.x,to.y-at.y));G.grip-=firm?0:0.9;
  }else if(dir&&!G.aim&&!I.hold)G.none=0.25;
  G.none=Math.max(0,(G.none||0)-dt);
  if(firm)G.grip=Math.min(100,G.grip+45*dt);
  else if(at.type==='jug')G.grip=Math.min(100,G.grip+lerp(14,6,h)*dt);
  else G.grip-=dt*lerp(8,19,h);
  if(G.grip<=0){G.grip=0;drop(G,'grip')}
}
export const settleClimb=G=>G.best>=WALL.height-0.01?10:Math.min(9,Math.floor(G.best/WALL.height*10));
