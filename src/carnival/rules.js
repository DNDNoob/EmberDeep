// The carnival games, rules only (the first fourteen; the second street's are in rules-yard.js and rules-row.js). Pure (no THREE, no page) and driven by a seeded dice function, so tools/carnival_test.mjs can play
// thousands of rounds headless. The booths that draw them are in src/carnival/stage-*.js; the rock wall (climb.js) and the coin pusher (pusher.js) have files of their own.
//
//   const G=GAMES.skee.start(rng,ctx);  GAMES.skee.step(G,dt,input);  when G.over, G.tickets is what it pays.
//   input: ax, ay (-1..1: A/D and W/S), mx, my (mouse movement this step), hit (E, a click: true on the press), hold (while it is down),
//          left/right/up/down (true on the press of A/D/W/S), mash (F presses since the last step)
//   GAMES[id].settle(G) is what stopping early pays.
import {clamp,smoothstep} from '../lib/math.js';
import {startClimb,stepClimb,settleClimb} from './climb.js';
import {pusher} from './pusher.js';
import {ladder,done} from './kit.js';
import {bull,cannon,tug,logroll,rope,pole,bumper} from './rules-yard.js';
import {dunk,mole,eat,hall,range,knives,guess,fortune} from './rules-row.js';

const mashRate=(G,I,dt,span)=>{   // presses a second over the last `span` seconds
  G.clock=(G.clock||0)+dt;G.hits??=[];
  for(let i=0;i<(I.mash|0);i++)G.hits.push(G.clock);
  while(G.hits.length&&G.hits[0]<G.clock-span)G.hits.shift();
  return G.hits.length/span;
};

// 1. High Striker: ten seconds of F from the first press; 80 presses send the puck through the bell and into the sky
export const STRIKER={secs:10,jackpot:80,pay:20,marks:[25,31,37,43,49,55,61,66,71,76]};
const striker={
  start:()=>({phase:'ready',n:0,t:0,rate:0,h:0}),
  step(G,dt,I){
    G.rate=mashRate(G,I,dt,1);
    if(G.phase==='ready'&&I.mash)G.phase='mash';
    if(G.phase==='mash'){
      G.n+=I.mash|0;G.t+=dt;
      if(G.t>=STRIKER.secs){G.phase='swing';G.t=0;G.win=G.n>=STRIKER.jackpot;G.reach=Math.min(1,G.n/STRIKER.jackpot)}
    }else if(G.phase==='swing'){G.t+=dt;if(G.t>=0.45){G.phase='rise';G.t=0}}
    else if(G.phase==='rise'){
      G.t+=dt;const up=G.win?0.55:0.35+0.5*G.reach;
      G.h=G.win?(G.t<up?G.t/up:1+(G.t-up)*(G.t-up)*14):G.t<up?G.reach*Math.sin(G.t/up*Math.PI/2):Math.max(0,G.reach-(G.t-up)**2*3);
      if(G.t>(G.win?3:up+0.9))done(G,striker.settle(G),G.win?'Clean through the bell!':G.n+' hits');
    }
  },
  settle:G=>G.win?STRIKER.pay:G.phase==='rise'||G.phase==='swing'||G.phase==='done'?ladder(G.n,STRIKER.marks):0,
};

// 2. Skee-Ball: A/D aim, then the meter is the roll. The ball is a real one from there: it flies off the ramp, lands on the board where your aim
// and your roll put it, then rolls down, bouncing off the hoops, into whichever pocket it is fenced in with. Board: x across, y up (meters).
// Each hoop drops what lands in it into its own pocket. The big 20 hoop holds the 30, 40 and 50; outside it everything runs down to the 10.
export const SKEE={v:0.8,sway:0.02,sweep:1.05,roll:0.95,hop:0.42,balls:6,ball:0.03,half:0.41,top:1.16,
  hoops:[{x:0,y:0.60,r:0.345,pts:20,hole:{x:0,y:0.305,r:0.05}},{x:0,y:0.845,r:0.078,pts:50,hole:{x:0,y:0.8,r:0.046}},{x:0,y:0.665,r:0.084,pts:40,hole:{x:0,y:0.614,r:0.046}},
    {x:0,y:0.478,r:0.09,pts:30,hole:{x:0,y:0.421,r:0.046}},{x:-0.33,y:1.05,r:0.068,pts:100,hole:{x:-0.33,y:1.015,r:0.046}},{x:0.33,y:1.05,r:0.068,pts:100,hole:{x:0.33,y:1.015,r:0.046}}],
  ten:{x:0,y:0.1,r:0.06},marks:[40,75,110,145,180,215,250,290,335,390]};
/** Where a roll of strength m (0..1) at aim x (-1..1) comes down. Under 0.2 it never leaves the ramp. */
export const skeeSpot=(x,m)=>({x:x*0.4,y:0.12+(m-0.2)*1.32});
/** What a ball landing there is fenced in with: the innermost hoop, 10 for the open board, 0 for a roll that dies on the ramp. */
export const skeeZone=(x,m)=>{
  if(m<0.2)return 0;const q=skeeSpot(x,m);let best=null;
  for(const h of SKEE.hoops)if(Math.hypot(q.x-h.x,q.y-h.y)<h.r&&(!best||h.r<best.r))best=h;
  return best?best.pts:10;
};
const skee={
  start:()=>({phase:'aim',t:0,x:0,m:0,mt:0,left:SKEE.balls,shots:SKEE.balls,score:0,balls:[],b:null}),
  step(G,dt,I,rng){
    G.t+=dt;
    if(G.phase==='aim'){G.x=clamp(G.x+I.ax*SKEE.v*dt+(I.mx||0)*1.2,-1,1);if(I.hit){G.phase='power';G.mt=0;G.m=0;G.ax=G.x}}
    else if(G.phase==='power'){G.mt+=dt/SKEE.sweep;const u=G.mt%2;G.m=u<1?u:2-u;if(I.hit){G.phase='roll';G.ft=0}}
    else if(G.phase==='roll'){G.ft+=dt;if(G.ft>=SKEE.roll+(G.m<0.2?0:SKEE.hop)){
      if(G.m<0.2)return skee.pocket(G,{pts:0,hole:null});
      const q=skeeSpot(G.ax,G.m);G.b={x:q.x+(rng()-0.5)*0.012,y:q.y,vx:G.ax*0.12+(rng()-0.5)*0.05,vy:0.16};G.phase='board';G.ft=0}}
    else if(G.phase==='board'){
      G.ft+=dt;const b=G.b,n=4,h=dt/n;
      for(let i=0;i<n;i++){
        b.vy-=1.75*h;b.vx*=1-0.35*h;b.vy*=1-0.35*h;b.x+=b.vx*h;b.y+=b.vy*h;
        for(const c of SKEE.hoops){   // hoops are fences: they turn the ball back from either side
          const dx=b.x-c.x,dy=b.y-c.y,d=Math.hypot(dx,dy)||1e-6,k=d<c.r?-1:1;if(Math.abs(d-c.r)>=SKEE.ball*0.6)continue;
          const nx=dx/d*k,ny=dy/d*k,vn=b.vx*nx+b.vy*ny;b.x=c.x+dx/d*(c.r+k*SKEE.ball*0.6);b.y=c.y+dy/d*(c.r+k*SKEE.ball*0.6);
          if(vn<0){b.vx-=1.5*vn*nx;b.vy-=1.5*vn*ny;if(vn<-0.12)b.tick=(b.tick||0)+1;if(Math.abs(nx)<0.12)b.vx+=(rng()-0.5)*0.12}
        }
        // the open board: straight sides, then a round bottom that feeds the 10
        if(b.y<SKEE.half){const d=Math.hypot(b.x,b.y-SKEE.half);if(d>SKEE.half-SKEE.ball){const nx=b.x/d,ny=(b.y-SKEE.half)/d,vn=b.vx*nx+b.vy*ny;b.x=nx*(SKEE.half-SKEE.ball);b.y=SKEE.half+ny*(SKEE.half-SKEE.ball);if(vn>0){b.vx-=1.4*vn*nx;b.vy-=1.4*vn*ny}}}
        else if(Math.abs(b.x)>SKEE.half-SKEE.ball){b.x=Math.sign(b.x)*(SKEE.half-SKEE.ball);b.vx*=-0.5}
        if(b.y>SKEE.top-SKEE.ball){b.y=SKEE.top-SKEE.ball;b.vy=-Math.abs(b.vy)*0.4}
        for(const c of SKEE.hoops)if(Math.hypot(b.x-c.hole.x,b.y-c.hole.y)<c.hole.r*0.8)return skee.pocket(G,c);
        if(Math.hypot(b.x-SKEE.ten.x,b.y-SKEE.ten.y)<SKEE.ten.r)return skee.pocket(G,{pts:10,hole:SKEE.ten});
      }
      if(G.ft>5)return skee.pocket(G,{pts:10,hole:SKEE.ten});
    }else if(G.phase==='sink'){G.ft+=dt;if(G.ft>0.55){G.phase='aim';if(!G.left)done(G,skee.settle(G),G.score+' points')}}
  },
  pocket(G,c){G.last={pts:c.pts,hole:c.hole,b:G.b};G.score+=c.pts;G.balls.push(c.pts);G.left--;G.phase='sink';G.ft=0},
  settle:G=>ladder(G.score,SKEE.marks),
};

// 3. Balloon darts: half a minute of balloons floating up past the board, and all the darts you like. Every five pops in a row without a miss
// raises the multiplier. Gold ones are quick and worth three; a black one bursts your streak and costs five
export const DARTS={x:[-1.12,1.12],y:[-0.05,1.2],secs:30,v:1.5,cool:0.24,fly:0.13,r:0.125,marks:[2,4,7,11,16,23,31,40,50,62]};
const darts={
  start:()=>({phase:'go',t:0,x:0,y:0.5,vx:0,vy:0,cool:0,next:0,balloons:[],shot:null,streak:0,mult:1,score:0,popped:0,id:0,last:null}),
  step(G,dt,I,rng){
    G.t+=dt;G.cool-=dt;const k=Math.min(1,dt*13);
    G.vx+=(I.ax*DARTS.v-G.vx)*k;G.vy+=(I.ay*DARTS.v-G.vy)*k;
    G.x=clamp(G.x+G.vx*dt+(I.mx||0)*2.6,...DARTS.x);G.y=clamp(G.y+G.vy*dt+(I.my||0)*2.6,...DARTS.y);
    const hot=G.t/DARTS.secs;
    if((G.next-=dt)<=0&&G.t<DARTS.secs-1){
      G.next=(0.62-0.3*hot)*(0.6+0.8*rng());const roll=rng(),kind=roll<0.1?'gold':roll<0.1+0.12+0.1*hot?'black':'plain';
      G.balloons.push({id:G.id++,x:(rng()*2-1)*1.0,y:-0.25,vy:(kind==='gold'?0.62:0.3)+0.24*hot*rng()+0.08*rng(),kind,hue:Math.floor(rng()*4),ph:rng()*6,up:true});
    }
    for(const b of G.balloons){b.y+=b.vy*dt;b.sx=b.x+Math.sin(G.t*1.7+b.ph)*0.07}
    G.balloons=G.balloons.filter(b=>b.up&&b.y<1.45);
    if(G.shot&&(G.shot.ft+=dt)>=DARTS.fly){
      const s=G.shot;let hit=null,d0=DARTS.r;for(const b of G.balloons){const d=Math.hypot(b.sx-s.x,(b.y-s.y)*0.88);if(d<d0){d0=d;hit=b}}
      s.hit=hit;G.shot=null;
      if(!hit){G.streak=0;G.mult=1;s.pts=0}
      else{hit.up=false;G.popped++;
        if(hit.kind==='black'){s.pts=-5;G.streak=0;G.mult=1}
        else{G.streak++;G.mult=Math.min(4,1+Math.floor(G.streak/5));s.pts=(hit.kind==='gold'?3:1)*G.mult}}
      G.score=Math.max(0,G.score+s.pts);G.last=s;
    }
    if(I.hit&&G.cool<=0&&!G.shot){G.cool=DARTS.cool;G.shot={x:G.x,y:G.y,ft:0}}
    if(G.t>=DARTS.secs)done(G,darts.settle(G),G.popped+' popped');
  },
  settle:G=>ladder(G.score,DARTS.marks),
};

// 4. Bottle blast: hold to wind up, let go to pitch. Under-throw and it drops, hold too long and your arm shakes. Three stacks, each bigger,
// the last one on a moving cart; five balls for the lot
export const BOTTLES={x:[-0.85,0.85],y:[0,1.15],v:0.85,wind:0.85,strain:1.35,fly:0.42,balls:5,w:0.15,h:0.27,rows:[3,4,5],marks:[3,6,9,12,16,20,23,26,29,31]};
export const stackOf=n=>{const out=[];for(let r=0;r<n;r++)for(let c=0;c<n-r;c++)out.push({x:(c-(n-r-1)/2)*BOTTLES.w*1.08,y:BOTTLES.h*(r+0.5),row:r,on:r?[out.length-(n-r+1),out.length-(n-r)]:[]});return out};
const bottles={
  start:()=>bottles.rack({phase:'aim',t:0,x:0,y:0.4,left:BOTTLES.balls,shots:BOTTLES.balls,score:0,round:0,wind:0,last:null,falls:[]}),
  rack(G){G.spots=stackOf(BOTTLES.rows[G.round]);G.up=G.spots.map(()=>true);G.falls=[];return G},
  cart:G=>G.round===2?0.42*Math.sin(G.t*1.15):0,
  step(G,dt,I,rng){
    G.t+=dt;
    if(G.phase==='next'){G.ft+=dt;if(G.ft>0.9){G.round++;bottles.rack(G);G.phase='aim'}return}
    if(G.phase==='aim'||G.phase==='wind'){
      G.x=clamp(G.x+I.ax*BOTTLES.v*dt+(I.mx||0)*1.9,...BOTTLES.x);G.y=clamp(G.y+I.ay*BOTTLES.v*dt+(I.my||0)*1.9,...BOTTLES.y);
      if(G.phase==='aim'&&I.hit){G.phase='wind';G.wind=0}
      else if(G.phase==='wind'){
        G.wind+=dt/BOTTLES.wind;const over=Math.max(0,G.wind-1.12);G.shake=Math.min(1,over*1.6);
        if(!I.hold||G.wind>BOTTLES.strain+0.5){
          const p=Math.min(1,G.wind),wild=G.shake*0.24;G.phase='fly';G.ft=0;
          G.shot={x:G.x+(rng()*2-1)*wild,y:G.y-(1-p)*0.75+(rng()*2-1)*wild,power:p*(1-0.35*G.shake)};G.wind=0;G.shake=0;
        }
      }
    }else if(G.phase==='fly'&&(G.ft+=dt)>=BOTTLES.fly){
      const q=G.shot,cx=bottles.cart(G),x=q.x-cx,falls=[],S=G.spots;
      const drop=(i,dir,hard)=>{if(G.up[i]&&!falls.some(f=>f.i===i))falls.push({i,dir,hard})};
      S.forEach((s,i)=>{
        if(!G.up[i]||Math.abs(s.x-x)>BOTTLES.w/2+0.045||Math.abs(s.y-q.y)>BOTTLES.h/2+0.03)return;
        q.hit=true;if(s.row===0&&q.power<0.75)return;      // the bottom row is heavy: a soft ball clunks off it
        drop(i,Math.sign(s.x-x)||1,q.power);
        // a hard ball drives what it hits into the next one along
        if(q.power>0.85)S.forEach((n,j)=>{if(n.row===s.row&&Math.abs(Math.abs(n.x-s.x)-BOTTLES.w*1.08)<0.01&&Math.abs(x-s.x)<0.05)drop(j,Math.sign(n.x-s.x),q.power*0.7)});
      });
      // a bottle with nothing under it falls; with half its footing gone it usually does
      S.forEach((s,i)=>{const gone=s.on.filter(j=>!G.up[j]||falls.some(f=>f.i===j));if(gone.length===2||gone.length&&rng()<0.5)drop(i,gone.length===2?(rng()<0.5?-1:1):gone[0]===s.on[0]?-1:1,0.3)});
      q.falls=falls;for(const f of falls)G.up[f.i]=false;G.falls.push(...falls);G.score+=falls.length;G.left--;G.last=q;G.phase='aim';
      const clear=!G.up.some(Boolean);
      if(clear&&G.round===2)done(G,10,'Every last bottle!');else if(!G.left)done(G,bottles.settle(G),G.score+' bottles down');else if(clear){G.phase='next';G.ft=0}
    }
  },
  settle:G=>ladder(G.score,BOTTLES.marks),
};

// 5. Rope ladder: W/S crawl, and A/D throw your weight against the wobble. It gets worse the farther you go
export const LADDER={length:12,speed:0.36,secs:80,warn:0.16};
const crawl={
  start:()=>({phase:'go',t:0,p:0,tilt:0,w:0,gust:0,gustT:1.6,push:0,best:0}),
  step(G,dt,I,rng){
    G.t+=dt;
    if(G.phase==='fall'){G.ft+=dt;if(G.ft>1.5)done(G,crawl.settle(G),'Over you go!');return}
    const k=G.p;                                   // 0 at the bottom, 1 at the bell
    if((G.gustT-=dt)<=0){
      G.gustT=(2.3-1.55*k)*(0.7+0.6*rng());G.gust=0.45;
      G.push=(rng()<0.5?-1:1)*(1.1+2.3*k)*(0.7+0.5*rng());
    }
    G.gust=Math.max(0,G.gust-dt);
    const tap=(I.right?1:0)-(I.left?1:0);
    G.w+=((1.1+1.5*k)*G.tilt+(G.gust>0?G.push:0)+(I.ay?Math.sin(G.t*5)*0.5:0))*dt+tap*0.42;
    G.w*=Math.exp(-1.7*dt);G.tilt+=G.w*dt;
    G.p=clamp(G.p+I.ay*LADDER.speed/LADDER.length*dt*(1-0.6*Math.min(1,Math.abs(G.tilt))),0,1);G.best=Math.max(G.best,G.p);
    // the key that rights you: tipping to the right wants A
    G.need=G.tilt>LADDER.warn?'A':G.tilt<-LADDER.warn?'D':'';
    if(Math.abs(G.tilt)>1){G.phase='fall';G.ft=0;return}
    if(G.p>=1)done(G,10,'You rang the bell!');
    else if(G.t>LADDER.secs)done(G,crawl.settle(G),'Time!');
  },
  settle:G=>G.p>=1?10:Math.min(9,Math.floor(G.best*10)),
};

// 6. Lucky Ducky: the river carries ten ducks round, and every duck you ring makes it run faster. Ring them back to back for a bonus. A shark swims
// against the stream: ring him and he eats your next ring
export const DUCKS={x:[-1.5,1.5],y:[-0.6,0.6],v:1.15,fly:0.62,rings:7,n:10,hw:1.25,r:0.38,on:0.1,near:0.22,speed:0.34,quicken:1.13,marks:[1,2,4,6,8,10,13,16,20,25]};
export const RIVER=DUCKS.hw*4+Math.PI*2*DUCKS.r;
/** Where distance s along the river is: {x, z, face} (z toward the player). */
export function riverAt(s){
  const {hw,r}=DUCKS,L=hw*2,C=Math.PI*r;s=((s%RIVER)+RIVER)%RIVER;
  if(s<L)return {x:-hw+s,z:r,face:0};s-=L;
  if(s<C){const a=s/r;return {x:hw+Math.sin(a)*r,z:Math.cos(a)*r,face:a}}s-=C;
  if(s<L)return {x:hw-s,z:-r,face:Math.PI};s-=L;
  const a=s/r;return {x:-hw-Math.sin(a)*r,z:-Math.cos(a)*r,face:Math.PI+a};
}
export const sharkAt=G=>riverAt(RIVER*0.5-G.flow*0.8);
const ducks={
  start:()=>({phase:'aim',t:0,x:0,y:0.38,left:DUCKS.rings,shots:DUCKS.rings,score:0,flow:0,speed:DUCKS.speed,streak:0,last:null,
    ducks:Array.from({length:DUCKS.n},(_,i)=>({s:i*RIVER/DUCKS.n,pts:i===5?5:i%3===1?2:1,ring:false}))}),
  step(G,dt,I){
    G.t+=dt;G.flow+=dt*G.speed*(1+0.35*Math.sin(G.t*0.8));
    G.x=clamp(G.x+I.ax*DUCKS.v*dt+(I.mx||0)*2,...DUCKS.x);G.y=clamp(G.y-I.ay*DUCKS.v*dt-(I.my||0)*2,...DUCKS.y);   // y grows toward the player
    if(G.phase==='aim'){if(I.hit){G.phase='fly';G.ft=0;G.shot={x:G.x,y:G.y}}}
    else if(G.phase==='fly'&&(G.ft+=dt)>=DUCKS.fly){
      const q=G.shot;let best=null,d0=DUCKS.near;
      for(const d of G.ducks){if(d.ring)continue;const p=riverAt(d.s+G.flow),k=Math.hypot(p.x-q.x,p.z-q.y);if(k<d0){d0=k;best=d}}
      const f=sharkAt(G),fin=Math.hypot(f.x-q.x,f.z-q.y);q.pts=0;q.near=!!best;G.left--;
      if(best&&d0<DUCKS.on){best.ring=true;G.streak++;q.pts=best.pts+Math.min(3,G.streak-1);G.score+=q.pts;G.speed*=DUCKS.quicken}
      else{G.streak=0;if(fin<0.17){q.shark=true;G.left=Math.max(0,G.left-1);G.bite=G.t}}
      G.last=q;G.phase='aim';
      if(!G.left)done(G,ducks.settle(G),G.ducks.filter(d=>d.ring).length+' ducks ringed');
    }
  },
  settle:G=>ladder(G.score,DUCKS.marks),
};

// 7. Dead hang: keep F going for a minute. The rate you must hold climbs, and falling under it peels your fingers off the bar. Three times a clown
// comes up and tickles you, and for as long as he does you need a good deal more
export const HANG={secs:60,pay:100,from:5,to:7,span:1.2,tickle:1.1,visits:[[13,17],[30,34.5],[47,52]]};
export const tickled=t=>HANG.visits.some(([a,b])=>t>=a&&t<b);
export const hangNeed=t=>HANG.from+(HANG.to-HANG.from)*clamp(t/HANG.secs,0,1)+(tickled(t)?HANG.tickle:0);
const hang={
  start:()=>({phase:'ready',t:0,rate:0,slip:0,wait:3}),
  step(G,dt,I){
    G.rate=mashRate(G,I,dt,HANG.span);
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='hang';return}
    if(G.phase==='fall'){G.ft+=dt;if(G.ft>1.4)done(G,0,'You held on for '+Math.floor(G.t)+' seconds');return}
    G.t+=dt;G.need=hangNeed(G.t);G.tickle=tickled(G.t);
    const short=G.need-G.rate;
    G.slip=clamp(G.slip+(short>0?0.3+short*0.36:-0.35)*dt*(G.t<1.2?0.4:1),0,1);
    if(G.slip>=1){G.phase='fall';G.ft=0;return}
    if(G.t>=HANG.secs)done(G,HANG.pay,'A full minute!');
  },
  settle:()=>0,
};

// 8. The claw. It is rigged: it only bites a roll dead center, it lurches at the top, and the bigger the roll the sooner it slips. The case is
// heaped full: a roll with another on top of it cannot be lifted, and what the claw drops stays where it falls, so a big one can be dug out and
// walked to the chute over many coins. The grip tightens a little with every coin that wins nothing (ctx.pity, kept in the purse).
export const CLAW={x:[-0.74,0.74],y:[-0.44,0.44],v:0.5,secs:30,bite:0.4,chute:{x:-0.57,y:0.27,r:0.17},stock:{100:4,50:8,25:17,10:34,5:62},
  sizes:{5:{r:0.05,reach:0.8,lurch:0.2},10:{r:0.062,reach:0.6,lurch:0.19},25:{r:0.08,reach:0.36,lurch:0.15},50:{r:0.1,reach:0.23,lurch:0.1},100:{r:0.125,reach:0.145,lurch:0.06}}};
const rad=v=>CLAW.sizes[v].r;
/** How high a roll of radius r rests at (x,y) on the ones already there. */
function restAt(rolls,x,y,r,skip){let z=r;for(const q of rolls){if(q===skip)continue;const m=(q.r+r)*0.9,d=Math.hypot(q.x-x,q.y-y);if(d<m)z=Math.max(z,q.z+Math.sqrt(m*m-d*d))}return z}
/** Drop a roll in at (x,y): it finds the lowest place nearby. */
function dropIn(rolls,v,x,y,rng,spread=0.07){
  const r=rad(v);let best=null;
  for(let k=0;k<20;k++){const a=rng()*6.283,d=k?spread*Math.sqrt(rng()):0,px=clamp(x+Math.cos(a)*d,CLAW.x[0]+r*0.6,CLAW.x[1]-r*0.6),py=clamp(y+Math.sin(a)*d,CLAW.y[0]+r*0.6,CLAW.y[1]-r*0.6);
    if(Math.hypot(px-CLAW.chute.x,py-CLAW.chute.y)<CLAW.chute.r+r*0.9)continue;const z=restAt(rolls,px,py,r);if(!best||z<best.z-1e-4)best={x:px,y:py,z}}
  best??={x:0.3,y:0,z:restAt(rolls,0.3,0,r)};
  const q={v,r,...best,a:rng()*6.283};rolls.push(q);return q;
}
/** A full case: the big ones at the bottom, small ones heaped over them. */
export function clawRolls(rng){
  const rolls=[];for(const v of [100,50,25,10,5])for(let i=0;i<CLAW.stock[v];i++)dropIn(rolls,v,CLAW.x[0]+rng()*1.48,CLAW.y[0]+rng()*0.88,rng,0.5);return rolls;
}
/** After something leaves, everything that was resting on it comes down. */
export function settlePile(rolls){for(const q of [...rolls].sort((a,b)=>a.z-b.z)){const below=rolls.filter(o=>o!==q&&o.z<q.z-1e-6);q.z=restAt(below,q.x,q.y,q.r)}}
/** The rolls lying on top of this one. */
export const onTop=(rolls,q)=>rolls.filter(o=>o!==q&&o.z>q.z+0.012&&Math.hypot(o.x-q.x,o.y-q.y)<(o.r+q.r)*0.8);
const claw={
  start:(rng,ctx={})=>({phase:'move',t:0,x:-0.57,y:0.27,ox:0,oy:0,wx:0,wy:0,vx:0,vy:0,lift:1,floor:0,rolls:ctx.rolls||clawRolls(rng),pity:ctx.pity||0,got:null}),
  step(G,dt,I,rng){
    G.t+=dt;
    // the claw swings on its cable as the carriage starts and stops
    const swing=(ax,ay,calm)=>{G.wx+=(-38*G.ox-calm*G.wx-ax*0.55)*dt;G.wy+=(-38*G.oy-calm*G.wy-ay*0.55)*dt;G.ox+=G.wx*dt;G.oy+=G.wy*dt};
    const travel=(vx,vy,calm)=>{const k=Math.min(1,dt*9),nx=G.vx+(vx-G.vx)*k,ny=G.vy+(vy-G.vy)*k,ax=(nx-G.vx)/dt,ay=(ny-G.vy)/dt;
      G.vx=nx;G.vy=ny;G.x=clamp(G.x+nx*dt,...CLAW.x);G.y=clamp(G.y+ny*dt,...CLAW.y);swing(ax,ay,calm)};
    const under=()=>{const cx=G.x+G.ox,cy=G.y+G.oy;let best=null,top=0;for(const q of G.rolls){const d=Math.hypot(q.x-cx,q.y-cy);if(d<q.r){const h=q.z+Math.sqrt(q.r*q.r-d*d);if(h>top){top=h;best=q}}}return {q:best,top,cx,cy}};
    const loose=q=>{const at=dropIn(G.rolls,q.v,G.x+G.ox*0.5,G.y+G.oy*0.5,rng,0.04);at.from=G.high;G.slipped=at;G.got=null};
    if(G.phase==='move'){travel(I.ax*CLAW.v+(I.mx||0)/dt*0.5,-I.ay*CLAW.v-(I.my||0)/dt*0.5,1.1);if(I.hit||G.t>CLAW.secs){G.phase='drop';G.ft=0}}
    else if(G.phase==='drop'){
      travel(0,0,1.6);G.ft+=dt;const u=under();if(G.ft<0.9)G.floor=u.top;G.lift=1-smoothstep(0,1.15,G.ft);
      if(G.ft>=1.3){
        const q=u.q,off=q?Math.hypot(q.x-u.cx,q.y-u.cy)/q.r:9,pinned=q?onTop(G.rolls,q).length:0;
        G.quality=q?1-(off/CLAW.bite)**2:0;G.pinned=pinned>0;
        if(q&&G.quality>0.1&&!pinned){
          G.got=q;G.rolls=G.rolls.filter(o=>o!==q);settlePile(G.rolls);
          G.hold=CLAW.sizes[q.v].reach*Math.pow(G.quality,1.2)*(1+0.1*G.pity)*(0.8+0.4*rng());
        }
        G.phase='lift';G.ft=0;
      }
    }else if(G.phase==='lift'){
      G.ft+=dt;G.lift=smoothstep(0,0.95,G.ft);swing(0,0,2);
      if(G.ft>1.05){   // the lurch at the top
        G.wx+=(rng()-0.5)*0.9;G.wy+=(rng()-0.5)*0.6;G.jolt=G.t;if(G.got&&(G.hold-=CLAW.sizes[G.got.v].lurch)<=0){loose(G.got)}
        G.phase='carry';
      }
    }else if(G.phase==='carry'){
      const dx=CLAW.chute.x-G.x,dy=CLAW.chute.y-G.y,d=Math.hypot(dx,dy);
      if(d>0.015){const v=Math.min(0.42,d/dt);G.x+=dx/d*v*dt;G.y+=dy/d*v*dt;swing(0,0,1.5);
        if(G.got&&(G.hold-=v*dt)<=0){if(Math.hypot(G.x-CLAW.chute.x,G.y-CLAW.chute.y)<CLAW.chute.r)return claw.pay(G);loose(G.got)}
      }else if(G.got)return claw.pay(G);
      else done(G,0,G.slipped?'It slipped!':G.pinned?'It is stuck under the others':'Nothing. So close!');
    }
  },
  pay(G){G.paid=G.got;G.got=null;done(G,G.paid.v,'A roll of '+G.paid.v+'!')},
  settle:()=>0,
};
/** Put a roll of the same size back on the heap. */
export const restock=(rolls,v,rng)=>dropIn(rolls,v,0.1+rng()*0.5,-0.35+rng()*0.7,rng,0.12);

// 9. Pork Chop Speedway: four pigs run neck and neck while you holler at yours. Time each E to the beat and every good holler is worth another 2%.
// Just past halfway the winner is drawn at those odds, and the race runs out that way
export const PIGS=['Hamtastic','Truffle Shuffle','Crispy Lightning','Swine Flew'],TRACK=16,HOLLER={beat:0.95,good:0.17,max:5,odds:0.02,decide:0.56};
/** How far off the beat this moment is, 0..0.5 of a beat. */
export const offBeat=t=>{const u=(t/HOLLER.beat)%1;return Math.min(u,1-u)};
const pigs={
  start(rng,ctx={}){
    return {phase:'gate',t:0,wait:2.4,mine:ctx.pig|0,bet:ctx.bet|0,chance:ctx.chance??0.3,cheers:0,said:-1,first:-1,win:false,p:[0,0,0,0],T:12.5+rng(),
      run:[0,1,2,3].map(()=>({lag:0.3+rng()*1.4,a:0.05+rng()*0.05,b:rng()*6.28,c:0.03+rng()*0.04,d:rng()*6.28}))};
  },
  step(G,dt,I,rng){
    if(G.phase==='gate'){G.wait-=dt;if(G.wait<=0)G.phase='race';return}
    G.t+=dt;const u=clamp(G.t/G.T,0,1);
    if(I.hit&&G.first<0){   // one holler a beat
      const n=Math.round(G.t/HOLLER.beat);if(n!==G.said){G.said=n;G.good=offBeat(G.t)<HOLLER.good;G.heard=G.t;if(G.good)G.cheers=Math.min(HOLLER.max,G.cheers+1)}
    }
    if(G.first<0&&u>=HOLLER.decide){G.win=rng()<G.chance+G.cheers*HOLLER.odds;const rest=[0,1,2,3].filter(i=>i!==G.mine);G.first=G.win?G.mine:rest[Math.floor(rng()*3)]}
    G.p=G.run.map((r,i)=>{const s=Math.sin(Math.PI*u),late=G.first<0||i===G.first?0:r.lag*smoothstep(HOLLER.decide,1,u),v=clamp((G.t-late)/G.T,0,1);return v+s*(r.a*Math.sin(u*7+r.b)+r.c*Math.sin(u*15+r.d))*0.8});
    if(G.t>=G.T+1.6)done(G,G.win?G.bet*2:0,G.win?PIGS[G.mine]+' wins!':PIGS[G.first]+' wins');
  },
  settle:()=>0,
};

// 10. Ring toss: toss a ring onto a bed of bottles and it goes skittering from neck to neck. Lean on W/A/S/D while it bounces and it leans too, but
// only so many times: talk it onto the gold one
export const RINGS13={x:[-0.7,0.7],y:[-0.45,0.45],v:0.7,fly:0.6,hop:0.42,hops:5,leans:4,push:0.06,rings:6,cols:9,rows:6,gap:0.155,on:0.03,marks:[1,2,3,5,7,9,11,14,17,21]};
const LAID=['#..#.','#..#.','#####','...#.','...#.'];   // how the red bottles are set out, far row first; the gold one stands among them
export const necks=Array.from({length:RINGS13.cols*RINGS13.rows},(_,i)=>{
  const c=i%RINGS13.cols,r=Math.floor(i/RINGS13.cols);
  return {x:(c-4)*RINGS13.gap,y:(r-2.5)*RINGS13.gap,pts:c===4&&r===2?7:LAID[r]?.[c-2]==='#'?2:1};
});
const tosses={
  start:()=>({phase:'aim',t:0,x:0,y:0,left:RINGS13.rings,shots:RINGS13.rings,score:0,on:[],last:null,q:null}),
  step(G,dt,I,rng){
    G.t+=dt;
    if(G.phase==='aim'){
      G.x=clamp(G.x+I.ax*RINGS13.v*dt+(I.mx||0)*1.3,...RINGS13.x);G.y=clamp(G.y-I.ay*RINGS13.v*dt-(I.my||0)*1.3,...RINGS13.y);   // y grows toward the player
      if(I.hit){const a=rng()*6.283,d=0.05*Math.sqrt(rng());G.phase='fly';G.ft=0;G.q={x:G.x+Math.cos(a)*d,y:G.y+Math.sin(a)*d,n:0,leans:RINGS13.leans,a};G.was=null}
    }else if(G.phase==='fly'){if((G.ft+=dt)>=RINGS13.fly)tosses.land(G,rng)}
    else if(G.phase==='hop'){
      const q=G.q,k=[Math.abs(I.ax)>0.5?Math.sign(I.ax):0,Math.abs(I.ay)>0.5?-Math.sign(I.ay):0],was=G.was||[0,0];G.was=k;
      for(const i of [0,1])if(k[i]&&k[i]!==was[i]&&q.leans>0){q.leans--;q[i?'ty':'tx']+=k[i]*RINGS13.push;G.leaned=G.t}
      if((G.ft+=dt)>=G.hopT){q.x=q.tx;q.y=q.ty;tosses.land(G,rng)}
    }else if(G.phase==='drop'&&(G.ft+=dt)>0.5){G.left--;G.phase='aim';G.q=null;if(!G.left)done(G,tosses.settle(G),G.on.length+' on')}
  },
  land(G,rng){
    const q=G.q;let near=-1,d0=9;necks.forEach((n,i)=>{const d=Math.hypot(n.x-q.x,n.y-q.y);if(d<d0){d0=d;near=i}});
    const end=i=>{G.last={i,pts:i<0?0:necks[i].pts};if(i>=0){G.on.push(i);G.score+=necks[i].pts;q.x=necks[i].x;q.y=necks[i].y}G.phase='drop';G.ft=0};
    if(Math.abs(q.x)>0.76||Math.abs(q.y)>0.5)return end(-1);
    if(q.n&&d0<RINGS13.on&&!G.on.includes(near))return end(near);   // the first bounce never sticks
    if(++q.n>RINGS13.hops)return end(-1);
    // off the glass: away from the neck it clipped, a little less far each time
    const n=necks[near],ang=Math.atan2(q.y-n.y,q.x-n.x)+(rng()-0.5)*2.2,far=(0.2-0.017*q.n)*(0.65+0.5*rng());
    q.tx=q.x+Math.cos(ang)*far;q.ty=q.y+Math.sin(ang)*far;G.hopT=RINGS13.hop*(1-0.05*q.n);G.phase='hop';G.ft=0;G.clink=(G.clink||0)+1;
  },
  settle:G=>ladder(G.score,RINGS13.marks),
};

// 12. Find the ball: three rounds, each faster than a hand should move. Every round you get right pays more
export const CUPS={pay:[0,2,5,10],swaps:[6,10,15],secs:[0.38,0.23,0.14]};
const cups={
  start:rng=>cups.deal({phase:'show',round:0,score:0,pick:1},rng),
  deal(G,rng){
    G.phase='show';G.t=0;G.slot=[0,1,2];G.ball=Math.floor(rng()*3);G.swaps=[];G.at=0;G.u=0;let last='';
    for(let i=0;i<CUPS.swaps[G.round];i++){let a,b;do{a=Math.floor(rng()*3);b=(a+1+Math.floor(rng()*2))%3}while([a,b].sort().join()===last&&rng()<0.7);last=[a,b].sort().join();G.swaps.push([a,b,rng()<0.5?-1:1])}
    return G;
  },
  step(G,dt,I,rng){
    G.t+=dt;
    if(G.phase==='show'){if(G.t>2){G.phase='mix';G.t=0}}
    else if(G.phase==='mix'){
      G.u+=dt/CUPS.secs[G.round];
      while(G.u>=1&&G.at<G.swaps.length){const [a,b]=G.swaps[G.at++];G.slot=G.slot.map(s=>s===a?b:s===b?a:s);G.u-=1}
      if(G.at>=G.swaps.length){G.phase='pick';G.t=0;G.u=0}
    }else if(G.phase==='pick'){
      if(I.left)G.pick=Math.max(0,G.pick-1);if(I.right)G.pick=Math.min(2,G.pick+1);
      if(I.hit){G.phase='reveal';G.t=0;G.right=G.slot[G.ball]===G.pick;if(G.right)G.score=G.round+1}
    }else if(G.phase==='reveal'&&G.t>1.7){
      if(G.right&&G.round<2){G.round++;cups.deal(G,rng)}
      else done(G,cups.settle(G),G.right?'You beat him!':'Wrong cup');
    }
  },
  settle:G=>CUPS.pay[G.score],
};

// 13. Sack race: every F is a hop. Five eight-year-olds who do not get tired
export const SACK={length:30,hop:0.8,drag:2.2,pay:[10,7,4,2,1,0],kids:[11.6,12.6,13.8,15.3,17]};
const sack={
  start:rng=>({phase:'ready',wait:3,t:0,x:0,v:0,rate:0,kids:SACK.kids.map(T=>({T:T+(rng()-0.5)*0.7,ph:rng()*6,p:0})).sort(()=>rng()-0.5)}),
  step(G,dt,I){
    G.rate=mashRate(G,I,dt,1);
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='race';return}
    G.t+=dt;G.v=G.v*Math.exp(-SACK.drag*dt)+(I.mash|0)*SACK.hop;
    if(G.x<SACK.length)G.x=Math.min(SACK.length,G.x+G.v*dt);
    for(const k of G.kids)k.p=Math.min(1.12,(G.t/k.T)*(1+0.03*Math.sin(G.t*1.3+k.ph)*(1-Math.min(1,G.t/k.T))));
    G.place=G.kids.filter(k=>k.p*SACK.length>G.x).length;
    if(G.x>=SACK.length||G.t>26){
      G.place=G.x>=SACK.length?G.kids.filter(k=>k.T<G.t).length:5;
      done(G,SACK.pay[G.place],['First!','Second','Third','Fourth','Fifth','Last. To children.'][G.place]);
    }
  },
  settle:()=>0,
};

// ids are saved with each player's best, so never rename one. `mash` games read F; `keys` is what the sign on the booth says.
export const GAMES={
  striker:{n:1,name:'High Striker',mash:true,...striker},
  skee:{n:2,name:'Skee-Ball',...skee},
  darts:{n:3,name:'Balloon Darts',...darts},
  bottles:{n:4,name:'Bottle Blast',...bottles},
  ladder:{n:5,name:'Rope Ladder',...crawl},
  ducks:{n:6,name:'Lucky Ducky',...ducks},
  hang:{n:7,name:'Dead Hang',mash:true,...hang},
  claw:{n:8,name:'The Claw',...claw},
  pigs:{n:9,name:'Pork Chop Speedway',...pigs},
  rings:{n:10,name:'Ring Toss',...tosses},
  wall:{n:11,name:'Cloud Peak',start:startClimb,step:stepClimb,settle:settleClimb},
  cups:{n:12,name:'Find the Ball',...cups},
  sack:{n:13,name:'Sack Race',mash:true,...sack},
  pusher:{n:14,name:'Coin Pusher',...pusher},
  bull:{n:15,name:'Mechanical Bull',...bull},
  cannon:{n:16,name:'Human Cannonball',...cannon},
  tug:{n:17,name:'Tug of War',...tug},
  log:{n:18,name:'Log Roll',...logroll},
  rope:{n:19,name:'Tightrope',...rope},
  pole:{n:20,name:'Greased Pole',mash:true,...pole},
  bumper:{n:21,name:'Bumper Cars',...bumper},
  dunk:{n:22,name:'Dunk Tank',...dunk},
  mole:{n:23,name:'Whack-a-Mole',...mole},
  eat:{n:24,name:'Pie-Eating Contest',mash:true,...eat},
  hall:{n:25,name:'Hall of Mirrors',...hall},
  range:{n:26,name:'Shooting Gallery',...range},
  knives:{n:27,name:'The Knife Wheel',...knives},
  guess:{n:28,name:'Guess Your Weight',...guess},
  fortune:{n:29,name:'Madame Cassia',free:true,...fortune},   // free: tells you something instead of paying tickets
};
export const GAME_IDS=Object.keys(GAMES);
