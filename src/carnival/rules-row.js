// The second street's stands, rules only (no THREE): dunk tank, moles, pie eating, the hall of mirrors, the shooting gallery, the knife wheel, the
// man who guesses, and the fortune teller. Same shape as rules.js.
import {clamp,lerp} from '../lib/math.js';
import {ladder,done} from './kit.js';
import {FORTUNES} from './fortunes.js';

// 22. Dunk tank: a slow, heavy ball, so throw high. Hit the disc and in he goes. Rest your aim on it and he sees you coming and hauls the disc somewhere else
export const DUNK={balls:7,x:[-1.6,1.9],y:[-0.2,1.7],v:1.1,fly:0.62,drop:0.42,r:0.12,sees:0.95,spots:[[1.25,0.75],[1.25,1.15],[1.45,0.4],[1.0,1.35],[1.55,0.95]],pay:[0,2,4,6,8,9,10,10]};
export const dunk={
  start:()=>({phase:'aim',t:0,x:0.4,y:0.6,left:DUNK.balls,shots:DUNK.balls,score:0,spot:0,tx:DUNK.spots[0][0],ty:DUNK.spots[0][1],watch:0,heckle:0,last:null,wet:0}),
  step(G,dt,I,rng){
    G.t+=dt;G.wet=Math.max(0,G.wet-dt);
    const [sx,sy]=DUNK.spots[G.spot],k=Math.min(1,dt*9);G.tx+=(sx-G.tx)*k;G.ty+=(sy-G.ty)*k;
    G.x=clamp(G.x+I.ax*DUNK.v*dt+(I.mx||0)*2.6,...DUNK.x);G.y=clamp(G.y+I.ay*DUNK.v*dt+(I.my||0)*2.6,...DUNK.y);
    const move=()=>{let n;do{n=Math.floor(rng()*DUNK.spots.length)}while(n===G.spot);G.spot=n;G.watch=0;G.yank=G.t};
    if(G.phase==='aim'){
      // he watches where the ball would come down, not where you point
      G.watch=G.wet>0?0:Math.hypot(G.x-G.tx,G.y-DUNK.drop-G.ty)<0.34?G.watch+dt:Math.max(0,G.watch-dt*0.6);
      if(G.watch>DUNK.sees){G.watch=0;move()}
      if(I.hit&&G.wet<=0){G.phase='fly';G.ft=0;G.shot={x:G.x,y:G.y-DUNK.drop}}
    }else if(G.phase==='fly'&&(G.ft+=dt)>=DUNK.fly){
      const s=G.shot;s.hit=Math.hypot(s.x-G.tx,s.y-G.ty)<DUNK.r+0.045;G.last=s;G.left--;
      if(s.hit){G.score++;G.wet=2.6;G.splash=G.t;move()}else G.heckle++;
      G.phase=G.left?'aim':'end';G.ft=0;
    }else if(G.phase==='end'&&(G.ft+=dt)>(G.last.hit?2.4:0.9))done(G,dunk.settle(G),G.score?'Dunked '+G.score+(G.score===1?' time':' times'):'Bone dry');
  },
  settle:G=>DUNK.pay[G.score],
};

// 23. Whack-a-Mole: nine holes. Plain ones pop and hide; a helmet takes two; gold is quick; a dodger drops the moment your mallet is over him, so come at him
// fast; and one wears a boxing glove: hit him first or he hits you
export const MOLE={secs:35,swing:0.13,cool:0.2,marks:[8,15,23,31,40,49,59,69,80,92],pts:{plain:1,helmet:3,gold:4,dodger:3,boxer:3}};
export const mole={
  start:()=>({phase:'ready',wait:2.4,t:0,hole:4,mx:0,my:0,up:[],next:0,cool:0,swing:-1,stun:0,score:0,hits:0,id:0,hover:0,last:null}),
  step(G,dt,I,rng){
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='go';return}
    G.t+=dt;G.cool-=dt;G.stun=Math.max(0,G.stun-dt);const hot=G.t/MOLE.secs;let c=G.hole%3,r=Math.floor(G.hole/3);
    if(G.stun<=0){
      if(I.left)c--;if(I.right)c++;if(I.up)r--;if(I.down)r++;
      G.mx+=(I.mx||0)*4;G.my-=(I.my||0)*4;if(Math.abs(G.mx)>0.5){c+=Math.sign(G.mx);G.mx=0}if(Math.abs(G.my)>0.5){r+=Math.sign(G.my);G.my=0}
      const h=clamp(r,0,2)*3+clamp(c,0,2);if(h!==G.hole){G.hole=h;G.hover=0}
    }
    G.hover+=dt;
    if((G.next-=dt)<=0&&G.t<MOLE.secs-0.6){
      G.next=lerp(0.72,0.28,hot)*(0.7+0.6*rng());const free=[0,1,2,3,4,5,6,7,8].filter(h=>!G.up.some(m=>m.hole===h));
      if(free.length>3){const q=rng(),kind=q<0.1?'gold':q<0.24?'helmet':q<0.24+0.16*Math.min(1,hot*3)?'dodger':q<0.42+0.1*hot?'boxer':'plain';
        G.up.push({id:G.id++,hole:free[Math.floor(rng()*free.length)],kind,t:0,stay:(kind==='gold'?0.62:kind==='boxer'?1.15:lerp(1.35,0.8,hot))*(0.85+0.3*rng()),hp:kind==='helmet'?2:1})}
    }
    if(G.swing>=0&&(G.swing+=dt)>=MOLE.swing){
      G.swing=-1;const m=G.up.find(m=>m.hole===G.hole&&!m.out&&m.t>0.05);
      if(m&&--m.hp<=0){m.out=1;m.whacked=true;G.score+=MOLE.pts[m.kind];G.hits++;G.last={kind:m.kind,hole:m.hole,pts:MOLE.pts[m.kind],at:G.t}}else{if(m){m.stay+=0.45;m.dent=G.t}G.last={kind:m?'clonk':'miss',hole:G.hole,pts:0,at:G.t}}
    }
    if(I.hit&&G.cool<=0&&G.stun<=0){G.cool=MOLE.cool;G.swing=0}
    for(const m of G.up){
      m.t+=dt;if(m.out){m.out+=dt;continue}
      if(m.kind==='dodger'&&m.hole===G.hole&&G.hover>0.2&&m.t>0.12&&G.swing<0){m.out=1.001;m.dodged=true}
      if(m.t>m.stay){m.out=1.001;if(m.kind==='boxer'){m.punched=true;G.stun=1.1;G.score=Math.max(0,G.score-2);G.bonk=G.t}}
    }
    G.up=G.up.filter(m=>!m.out||m.out<1.25);
    if(G.t>=MOLE.secs)done(G,mole.settle(G),G.hits+' whacked');
  },
  settle:G=>ladder(G.score,MOLE.marks),
};

// 24. Pie-eating contest: three pies against three children. F bites, E swallows, and holding S comes up for air. Overfill your cheeks or run out
// of breath and you lose seconds coughing
export const EAT={pies:3,bites:36,cheek:0.15,gulp:0.42,air:0.15,breath:1.15,cough:2.5,rivals:[27,33,40],secs:75,pay:[10,6,3,1]};
export const eat={
  start:rng=>({phase:'ready',wait:3,t:0,eaten:0,mouth:0,air:1,gulp:0,cough:0,up:false,rivals:EAT.rivals.map(T=>({T:T+(rng()-0.5)*2.5,p:0,ph:rng()*6})).sort(()=>rng()-0.5),place:0}),
  step(G,dt,I){
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='eat';return}
    G.t+=dt;const all=EAT.pies*EAT.bites;G.cough=Math.max(0,G.cough-dt);G.gulp=Math.max(0,G.gulp-dt);
    G.up=I.ay<-0.4&&G.cough<=0;
    if(G.cough>0){G.air=Math.min(1,G.air+dt*0.7);G.mouth=0}
    else if(G.up)G.air=Math.min(1,G.air+EAT.breath*dt);
    else{
      G.air-=EAT.air*dt;
      if(I.hit&&G.gulp<=0&&G.mouth>0){G.gulp=EAT.gulp;G.gulped=G.t;G.mouth=Math.max(0,G.mouth-1.05)}
      for(let i=0;i<(I.mash|0)&&G.gulp<=0&&G.eaten<all;i++){G.mouth+=EAT.cheek;G.eaten++;G.bit=G.t;if(G.mouth>1.12){G.cough=EAT.cough;G.why='choke';G.choked=G.t;break}}
      if(G.air<=0){G.air=0;G.cough=EAT.cough;G.why='air';G.choked=G.t}
    }
    for(const r of G.rivals)r.p=Math.min(1,G.t/r.T*(1+0.04*Math.sin(G.t+r.ph)*(1-Math.min(1,G.t/r.T))));
    G.place=G.rivals.filter(r=>r.p>=1||r.p*all>G.eaten).length;
    if(G.eaten>=all){G.place=G.rivals.filter(r=>r.p>=1).length;done(G,EAT.pay[G.place],['First! Nobody is proud','Second','Third','Last'][G.place])}
    else if(G.t>EAT.secs)done(G,0,'They have gone home');
  },
  settle:()=>0,
};

// 25. Hall of mirrors: find the way out. Every wall is a mirror, and one of the reflections is not yours: it walks when you stand still, and if it
// reaches you, you are back where you started. Cells are CELL meters; 1 is a mirror
export const HALL={n:13,cell:1.5,speed:2.5,him:1.15,wake:7,r:0.26,secs:100,pay:[[1.15,10],[1.5,9],[1.9,8],[2.4,7],[3,6],[4,5],[9,4]]};
export function hallMaze(rng){
  const n=HALL.n,g=Array.from({length:n},()=>Array(n).fill(1)),stack=[[1,1]];g[1][1]=0;
  while(stack.length){const [x,y]=stack.at(-1),o=[[2,0],[-2,0],[0,2],[0,-2]].filter(([a,b])=>g[y+b]?.[x+a]===1&&x+a>0&&x+a<n-1&&y+b>0&&y+b<n-1);if(!o.length){stack.pop();continue}const [a,b]=o[Math.floor(rng()*o.length)];g[y+b/2][x+a/2]=0;g[y+b][x+a]=0;stack.push([x+a,y+b])}
  for(let i=0,k=0;i<200&&k<9;i++){const x=1+Math.floor(rng()*(n-2)),y=1+Math.floor(rng()*(n-2));if(g[y][x]&&(x%2)!==(y%2)){g[y][x]=0;k++}}   // a few ways round
  return g;
}
/** Steps from every open cell to (tx,ty). */
export function hallMap(g,tx,ty){const d=g.map(r=>r.map(()=>999)),q=[[tx,ty]];d[ty][tx]=0;for(let i=0;i<q.length;i++){const [x,y]=q[i];for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b;if(g[Y]?.[X]===0&&d[Y][X]>d[y][x]+1){d[Y][X]=d[y][x]+1;q.push([X,Y])}}}return d}
const mid=c=>(c+0.5)*HALL.cell,cellOf=v=>Math.floor(v/HALL.cell);
export const hall={
  start(rng){
    const g=hallMaze(rng),d=hallMap(g,1,1);let ex=1,ey=1;
    for(let y=1;y<HALL.n-1;y+=2)for(let x=1;x<HALL.n-1;x+=2)if(d[y][x]<999&&d[y][x]>d[ey][ex])[ex,ey]=[x,y];
    const open=[[1,0],[0,1]].find(([a,b])=>g[1+b][1+a]===0)||[1,0];
    return {phase:'go',t:0,g,ex,ey,to:hallMap(g,ex,ey),par:d[ey][ex]*HALL.cell/HALL.speed,x:mid(1),y:mid(1),yaw:Math.atan2(open[0],-open[1]),pitch:0,walk:0,him:{x:mid(1),y:mid(1),on:false,step:0},caught:0,flash:0};
  },
  step(G,dt,I){
    G.t+=dt;G.flash=Math.max(0,G.flash-dt);
    G.yaw+=(I.mx||0)+(I.turn||0)*2.4*dt;G.pitch=clamp(G.pitch+(I.my||0),-0.7,0.7);
    const f=[Math.sin(G.yaw),-Math.cos(G.yaw)],m=Math.max(1,Math.hypot(I.ax,I.ay)),vx=(f[0]*I.ay-f[1]*I.ax)/m*HALL.speed,vy=(f[1]*I.ay+f[0]*I.ax)/m*HALL.speed;
    const free=(x,y)=>{for(const a of [-HALL.r,HALL.r])for(const b of [-HALL.r,HALL.r])if(G.g[cellOf(y+b)]?.[cellOf(x+a)]!==0)return false;return true};
    const ox=G.x,oy=G.y;if(free(G.x+vx*dt,G.y))G.x+=vx*dt;else if(vx)G.bump=G.t;if(free(G.x,G.y+vy*dt))G.y+=vy*dt;else if(vy)G.bump=G.t;
    const went=Math.hypot(G.x-ox,G.y-oy);G.walk+=went;G.moving=went>dt*0.3;
    const h=G.him,cx=cellOf(G.x),cy=cellOf(G.y);
    if(!G.duel&&!h.on&&G.t-(G.back||0)>HALL.wake)h.on=true;   // against a friend, the other one in the mirrors is them
    if(h.on&&!G.duel){
      const hx=cellOf(h.x),hy=cellOf(h.y);let tx=G.x,ty=G.y;
      if(hx!==cx||hy!==cy){const d=hallMap(G.g,cx,cy);let b=d[hy]?.[hx]??999;for(const [a,c] of [[1,0],[-1,0],[0,1],[0,-1]])if((d[hy+c]?.[hx+a]??999)<b){b=d[hy+c][hx+a];tx=mid(hx+a);ty=mid(hy+c)}}
      const dx=tx-h.x,dy=ty-h.y,q=Math.hypot(dx,dy)||1,s=HALL.him*(G.moving?1:1.5)*dt;h.x+=dx/q*Math.min(s,q);h.y+=dy/q*Math.min(s,q);h.step+=s;h.dist=Math.hypot(G.x-h.x,G.y-h.y);
      if(h.dist<0.55){G.caught++;G.flash=1;G.got=G.t;G.back=G.t;G.x=mid(1);G.y=mid(1);h.x=mid(1);h.y=mid(1);h.on=false}
    }
    if(cx===G.ex&&cy===G.ey)done(G,HALL.pay.find(([k])=>G.t<=G.par*k+2)?.[1]??3,'Out! It was '+(G.caught?'nearly ':'')+'you');
    else if(G.t>HALL.secs)done(G,0,'The attendant walks you out');
  },
  settle:()=>0,
};

// 26. Shooting gallery: twelve shots at tin. Ducks swim one way, rabbits run the other, plates pop up. Two steel plates turn a shot aside, and the
// bell hangs behind its hood where only a shot off the steel can find it
export const RANGE={shots:14,secs:45,x:[-1.45,1.45],y:[0,1.55],v:1.1,cool:0.42,sway:0.016,marks:[2,5,8,11,15,19,23,28,33,40],
  steel:[{x:-1.22,y:0.3,r:0.15},{x:1.22,y:0.3,r:0.15}],bell:{x:0,y:1.36,r:0.13},rows:{duck:{y:0.62,v:0.5,n:7,gap:0.52,r:0.115,pts:1},rabbit:{y:0.24,v:-0.92,n:4,gap:0.95,r:0.105,pts:2}}};
/** Where a shot that lands on a steel plate goes next: from the middle of the plate it finds the bell. */
export const bounceOff=(p,x,y)=>({x:RANGE.bell.x+(x-p.x)*5.2,y:RANGE.bell.y+(y-p.y)*4.2});
export const tins=G=>{
  const out=[];for(const [kind,q] of Object.entries(RANGE.rows)){const L=q.n*q.gap;for(let i=0;i<q.n;i++){const id=kind+i;let x=(i*q.gap+q.v*G.t)%L;if(x<0)x+=L;x-=L/2;if(Math.abs(x)<1.62)out.push({id,kind,x,y:q.y+(kind==='rabbit'?0.05*Math.abs(Math.sin(G.t*6+i)):0.012*Math.sin(G.t*3+i)),r:q.r,pts:q.pts,down:G.t-(G.down[id]??-9)<2.2})}}
  for(const p of G.plates)out.push({id:'plate'+p.id,kind:'plate',x:p.x,y:0.98,r:0.085,pts:3,down:!!p.hit,plate:p});return out;
};
export const range={
  start:()=>({phase:'go',t:0,x:0,y:0.7,vx:0,vy:0,left:RANGE.shots,shots:RANGE.shots,cool:0,score:0,down:{},plates:[],next:1,id:0,last:null}),
  step(G,dt,I,rng){
    G.t+=dt;G.cool-=dt;const k=Math.min(1,dt*10);G.vx+=(I.ax*RANGE.v-G.vx)*k;G.vy+=(I.ay*RANGE.v-G.vy)*k;
    G.x=clamp(G.x+G.vx*dt+(I.mx||0)*2,...RANGE.x);G.y=clamp(G.y+G.vy*dt+(I.my||0)*2,...RANGE.y);
    G.ax=G.x+Math.sin(G.t*1.3)*RANGE.sway+Math.sin(G.t*2.9)*RANGE.sway*0.5;G.ay=G.y+Math.cos(G.t*1.7)*RANGE.sway;
    if((G.next-=dt)<=0){G.next=0.8+rng()*0.9;G.plates.push({id:G.id++,x:-0.9+0.45*Math.floor(rng()*5),t:0})}
    for(const p of G.plates)p.t+=dt;G.plates=G.plates.filter(p=>p.t<1.5);
    if(I.hit&&G.cool<=0&&G.left>0){
      G.cool=RANGE.cool;G.left--;const s={x:G.ax,y:G.ay,at:G.t,pts:0,kind:'miss'};
      const strike=(x,y,trick)=>{for(const q of tins(G))if(!q.down&&Math.hypot(q.x-x,q.y-y)<q.r){s.pts=q.pts*(trick?2:1);s.kind=q.kind;s.hx=q.x;s.hy=q.y;if(q.plate)q.plate.hit=G.t;else G.down[q.id]=G.t;return true}return false};
      const p=RANGE.steel.find(p=>Math.hypot(p.x-s.x,p.y-s.y)<p.r);
      if(p){s.kind='steel';s.to=bounceOff(p,s.x,s.y);const b=RANGE.bell;if(Math.hypot(s.to.x-b.x,s.to.y-b.y)<b.r){s.kind='bell';s.pts=G.rung?4:10;G.rung=G.t}else strike(s.to.x,s.to.y,true)}
      else if(Math.hypot(s.x-RANGE.bell.x,s.y-RANGE.bell.y)<0.24)s.kind='hood';
      else strike(s.x,s.y,false);
      G.score+=s.pts;G.last=s;
    }
    if(!G.left)G.empty=(G.empty||0)+dt;
    if(G.empty>0.9||G.t>=RANGE.secs)done(G,range.settle(G),G.score+' points');
  },
  settle:G=>ladder(G.score,RANGE.marks),
};

// 27. The knife wheel: she is strapped to it and it is turning. The knife goes in at the mark, so all you have is when. Miss her, miss your other
// knives, and the gold wedges pay triple. Angles are on the wheel, 0 at her head, clockwise
const DEG=Math.PI/180;
export const KNIFE={knives:10,fly:0.24,cool:0.35,clear:6*DEG,at:90*DEG,body:[[0,17],[52,11],[-52,11],[154,12],[-154,12]].map(([a,w])=>[a*DEG,w*DEG]),gold:[[103,8],[-103,8],[180,7]].map(([a,w])=>[a*DEG,w*DEG]),marks:[2,4,6,8,10,13,16,19,22,25]};
export const turnTo=(a,b)=>{const d=((a-b+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return d};
/** What a knife landing at wheel angle a meets: 'her', 'knife', 'gold' or 'wood'. */
export const knifeAt=(G,a)=>KNIFE.body.some(([c,w])=>Math.abs(turnTo(a,c))<w)?'her':G.stuck.some(k=>Math.abs(turnTo(a,k.a))<KNIFE.clear)?'knife':KNIFE.gold.some(([c,w])=>Math.abs(turnTo(a,c))<w)?'gold':'wood';
export const knives={
  start:rng=>({phase:'go',t:0,turn:rng()*6.28,v:1.1,want:1.1,next:3,left:KNIFE.knives,shots:KNIFE.knives,score:0,stuck:[],cool:0.6,shot:null,yelps:0,last:null}),
  step(G,dt,I,rng){
    G.t+=dt;G.cool-=dt;const used=KNIFE.knives-G.left;
    if((G.next-=dt)<=0){G.next=1.6+rng()*2;const v=(0.9+0.13*used)*(0.75+0.7*rng());G.want=used>3&&rng()<0.4?-v*Math.sign(G.v||1):v*Math.sign(G.v||1)}
    G.v+=(G.want-G.v)*Math.min(1,dt*1.6);G.turn+=G.v*dt;
    if(G.shot&&(G.shot.ft+=dt)>=KNIFE.fly){
      const a=turnTo(KNIFE.at-G.turn,0),what=knifeAt(G,a),s=G.shot;Object.assign(s,{a,what,at:G.t,pts:what==='gold'?3:what==='wood'?1:what==='her'?-2:0});G.shot=null;
      if(s.pts>0)G.stuck.push({a,gold:what==='gold'});if(what==='her')G.yelps++;G.score=Math.max(0,G.score+s.pts);G.last=s;
      if(!G.left)G.end=0.9;
    }
    if(I.hit&&G.cool<=0&&!G.shot&&G.left>0){G.cool=KNIFE.cool;G.left--;G.shot={ft:0}}
    if(G.end!==undefined&&(G.end-=dt)<=0)done(G,knives.settle(G),G.yelps?'She would like a word':G.stuck.length+' in the wood');
  },
  settle:G=>ladder(G.score,KNIFE.marks),
};

// 28. Guess your weight: he says something about you, and you say whether he is right. What he knows comes from your own save (ctx.facts)
export const GUESS={rounds:5,secs:9,pay:2};
export const guess={
  start(rng,ctx={}){
    const facts=[...(ctx.facts||[])].sort(()=>rng()-0.5).slice(0,GUESS.rounds),asks=facts.map(f=>{
      const right=rng()<0.5,off=Math.max(1,Math.round((f.n*0.3+2)*(0.4+0.8*rng()))),more=rng()<0.5;
      // "more than n" is true when n sits under the real number, false when it sits at or over it
      const n=more===right?Math.max(more?1:0,f.n-(more?off:-off)):more?f.n+Math.floor(off/2):Math.max(0,f.n-Math.floor(off/2));
      const says=more?f.n>n:f.n<n;return {line:f.say((more?'more than ':'fewer than ')+n),right:says,n:f.n};
    });
    return {phase:'say',t:0,round:0,pick:0,score:0,asks,last:null};
  },
  step(G,dt,I){
    G.t+=dt;const q=G.asks[G.round];if(!q){done(G,0,'"You I cannot read at all."');return}
    if(G.phase==='say'){if(G.t>0.9){G.phase='pick';G.t=0}}
    else if(G.phase==='pick'){
      if(I.left)G.pick=0;if(I.right)G.pick=1;
      if(I.hit||G.t>GUESS.secs){const late=!I.hit;G.last={won:!late&&(G.pick===0)===q.right,late,n:q.n};if(G.last.won)G.score++;G.phase='tell';G.t=0}
    }else if(G.phase==='tell'&&G.t>2){G.round++;G.t=0;if(G.round>=G.asks.length)done(G,guess.settle(G),G.score===GUESS.rounds?'"All right, all right. You win."':G.score+' of '+G.asks.length);else G.phase='say'}
  },
  settle:G=>G.score*GUESS.pay,
};

// 29. Madame Cassia: one coin, one fortune. It comes true a floor or two after you go back
export const fortune={
  start(rng){const f=FORTUNES[Math.floor(rng()*FORTUNES.length)];return {phase:'gaze',t:0,id:f.id,floors:1+Math.floor(rng()*2)}},
  step(G,dt){G.t+=dt;if(G.t>4.6){done(G,0,'"'+FORTUNES.find(f=>f.id===G.id).line+'"')}},
  settle:()=>0,
};
