// The twenty misfortunes: ten bosses and ten disasters, each a short fight or a short survival on the studio floor. Rules only (no THREE): every player
// plays their own, on their own machine, from the same seed, and all of them are out there together. trial-view.js draws what is in G.th.
//   start(G,r)            set it up. G: {t, hp (three hits and it is lost), th: {id: thing}, bar (what is left of a boss, 0..1), q (words for the screen)}
//   step(G,dt,I,r)        one step. I: {x,z,y (from the middle of the floor), jump, crouch, hit (just pressed), go (how fast they move), l,r,u,d (just pushed)}
//   a thing: {k: what it is, x,z,y,ry,s (size),c (0..1 how lit),on}     G.push: [vx,vz] carries the player along     G.lock: they stand still
// Won when G.won; lost when the hits run out, or, for anything with something to finish, when the time does.
import {clamp} from '../lib/math.js';

export const ARENA=8.4;
const D=Math.hypot,TAU=Math.PI*2,ring=(i,n,r,a0=0)=>{const a=a0+i/n*TAU;return {x:Math.sin(a)*r,z:-Math.cos(a)*r}};
const near=(I,q,r)=>D(I.x-q.x,I.z-q.z)<r,ev=(G,k,q)=>G.ev.push(q?{k,x:q.x,z:q.z}:{k});
export function hurt(G,why,grace=1.4){if(G.safe>0||G.won||G.lost)return false;G.hp--;G.safe=grace;G.why=why;ev(G,'hurt');if(G.hp<=0)G.lost=true;return true}
/** Bumped into: it hurts, and you are thrown clear. */
const bump=(G,I,q,why)=>{if(!hurt(G,why))return false;const x=I.x-q.x,z=I.z-q.z,d=D(x,z)||1;G.shove=[x/d*17,z/d*17];return true};
const damage=(G,n=1)=>{G.foe-=n;G.bar=Math.max(0,G.foe/G.foe0);ev(G,'hit',G.th.boss);G.th.boss.age=0;G.th.boss.struck=0.35;if(G.foe<=0)G.won=true};
const boss=(G,id,hp,x=0,z=-4)=>{G.foe=G.foe0=hp;G.bar=1;G.th.boss={k:'boss',id,x,z,y:0,ry:0,s:1,state:0,age:0}};
/** Walk q toward (x,z) at v; keeps it on the floor. */
const toward=(q,x,z,v,dt)=>{const dx=x-q.x,dz=z-q.z,d=D(dx,dz)||1,m=Math.min(d,v*dt);q.x+=dx/d*m;q.z+=dz/d*m;q.ry=Math.atan2(dx,-dz);return d},inside=(q,r=ARENA-0.6)=>{const d=D(q.x,q.z);if(d>r){q.x*=r/d;q.z*=r/d;return true}return false};
const swing=(G,I,r=2.7)=>I.hit&&near(I,G.th.boss,r),phase=(G,p)=>{G.p=p;G.pt=0};
const LOST='Time! ';

const B=[
  {id:'rat',name:'King Ratbag',hint:'He charges, and he cannot turn. Get him to run over the cheese, then whack him while he eats.',secs:60,
    start(G,r){boss(G,'rat',10);for(let i=0;i<3;i++)G.th['cheese'+i]={k:'cheese',...ring(i,3,4.6,r()*0.6),y:0,s:1,on:1};phase(G,'look')},
    step(G,dt,I,r){const b=G.th.boss;
      if(G.p==='look'){const d=D(I.x-b.x,I.z-b.z)||1;b.ry=Math.atan2(I.x-b.x,-(I.z-b.z));b.state=1;if(G.pt>0.85){G.dir=[(I.x-b.x)/d,(I.z-b.z)/d];phase(G,'charge');ev(G,'roar',b)}}
      else if(G.p==='charge'){b.state=2;b.x+=G.dir[0]*10.5*dt;b.z+=G.dir[1]*10.5*dt;if(near(I,b,1.15)&&!I.jump)bump(G,I,b,'Trampled.');for(let i=0;i<3;i++){const c=G.th['cheese'+i];if(c.on&&near(b,c,1.1)){c.on=0;c.back=6;phase(G,'eat');G.bites=0;ev(G,'eat',b)}}if(inside(b)&&G.p==='charge'){phase(G,'daze');ev(G,'thud',b)}}
      else if(G.p==='eat'){b.state=3;if(swing(G,I)&&G.bites<3){G.bites++;damage(G)}if(G.pt>3)phase(G,'look')}
      else{b.state=0;if(swing(G,I)&&!G.bit){G.bit=1;damage(G)}if(G.pt>1.1){G.bit=0;phase(G,'look')}}
      for(let i=0;i<3;i++){const c=G.th['cheese'+i];if(!c.on&&(c.back-=dt)<0){Object.assign(c,ring(Math.floor(r()*12),12,3+r()*3),{on:1})}}}},
  {id:'gloop',name:'The Gloop',hint:'Nothing hurts it but fire. Knock it into the furnaces.',secs:60,
    start(G){boss(G,'gloop',4);G.nap=0;for(let i=0;i<4;i++)G.th['fire'+i]={k:'furnace',...ring(i,4,7.1,Math.PI/4),y:0,s:1,c:1}},
    step(G,dt,I){const b=G.th.boss;G.vx=(G.vx||0)*Math.exp(-dt*1.9);G.vz=(G.vz||0)*Math.exp(-dt*1.9);const flying=D(G.vx,G.vz)>1.5;
      if(!flying){const v=(G.nap-=dt)>0?0.2:2.4+0.4*(4-G.foe);G.hop=(G.hop||0)+dt*2.4;b.y=0.55*Math.abs(Math.sin(G.hop*Math.PI/1.6));toward(b,I.x,I.z,v*(b.y>0.1?1.5:0.3),dt);b.state=1}else{b.y=0.25;b.state=2}
      b.x+=G.vx*dt;b.z+=G.vz*dt;if(inside(b,ARENA-0.4)){G.vx*=-0.4;G.vz*=-0.4}
      if(swing(G,I,2.9)&&!flying){let d=D(b.x-I.x,b.z-I.z)||1,x=(b.x-I.x)/d,z=(b.z-I.z)/d;for(let i=0;i<4;i++){const f=G.th['fire'+i],l=D(f.x-b.x,f.z-b.z)||1,fx=(f.x-b.x)/l,fz=(f.z-b.z)/l;if(x*fx+z*fz>0.88){x=fx;z=fz}}G.vx=x*12;G.vz=z*12;ev(G,'squish',b)}
      for(let i=0;i<4;i++)if(near(b,G.th['fire'+i],1.35)&&G.pt>0.6){G.pt=0;ev(G,'burn',b);damage(G);{const d=D(I.x,I.z)||1;Object.assign(b,{x:-I.x/d*4.5,z:-I.z/d*4.5})}G.vx=G.vz=0;G.nap=0.8;b.s=0.55+0.45*G.foe/4}
      if(near(I,b,1.0*b.s)&&!flying&&bump(G,I,b,'Slimed.'))G.nap=1.1;for(let i=0;i<4;i++)if(near(I,G.th['fire'+i],0.95))bump(G,I,G.th['fire'+i],'That was a furnace.')}},
  {id:'dill',name:'The Big Dill',hint:'He would rather run than fight. Corner him, and mind the jars.',secs:50,
    start(G){boss(G,'dill',7);G.next=1.5;G.id=0},
    step(G,dt,I,r){const b=G.th.boss,d=D(b.x-I.x,b.z-I.z)||1;if(G.dizzy>0){G.dizzy-=dt;b.state=5}else{b.state=1;let ax=(b.x-I.x)/d,az=(b.z-I.z)/d;const e=D(b.x,b.z)/ARENA;if(e>0.72){const s=Math.sign(b.x*az-b.z*ax)||1;ax=ax*0.25-b.z/D(b.x,b.z)*s*-1;az=az*0.25+b.x/D(b.x,b.z)*s*-1}const v=d<5?4.7+0.22*(7-G.foe):2;toward(b,b.x+ax*3,b.z+az*3,v,dt);inside(b)}
      if(swing(G,I)&&!(G.dizzy>0)){damage(G);G.dizzy=0.9;const q=ring(Math.floor(r()*8),8,5.5);G.hopTo=q}if(G.hopTo&&G.dizzy<0.2){Object.assign(b,G.hopTo);G.hopTo=null;ev(G,'pop',b)}
      if((G.next-=dt)<0){G.next=1.9;const a=Math.atan2(I.x-b.x,-(I.z-b.z)),id='jar'+(G.id++%8);G.th[id]={k:'jar',x:b.x,z:b.z,y:0.35,ry:a,s:1,vx:Math.sin(a)*5.6,vz:-Math.cos(a)*5.6,on:1,life:2.6};ev(G,'throw',b)}
      for(const k in G.th){const q=G.th[k];if(q.k!=='jar'||!q.on)continue;q.x+=q.vx*dt;q.z+=q.vz*dt;q.roll=(q.roll||0)+dt*9;if((q.life-=dt)<0||D(q.x,q.z)>ARENA){q.on=0;ev(G,'smash',q)}else if(q.life<2.3&&near(I,q,0.62)&&!I.jump){q.on=0;ev(G,'smash',q);hurt(G,'Pickled.')}}}},
  {id:'heart',name:'The Ember Heart',hint:'Jump the rings. Strike when it swells, on the beat, and never off it.',secs:55,
    start(G){boss(G,'heart',16,0,0);G.beat=60/88;G.id=0},
    step(G,dt,I){const b=G.th.boss,u=G.t/G.beat,n=Math.floor(u),f=u-n;b.s=1+0.16*Math.exp(-f*5);b.state=0;b.age=f*G.beat;G.glow=f<0.24||f>0.86?1:0;b.c=G.glow;
      if(n!==G.n){G.n=n;ev(G,'beat');if(n>3&&n%4===0){const id='ring'+(G.id++%4);G.th[id]={k:'wave',x:0,z:0,y:0.1,s:0.2,on:1,hitme:1};ev(G,'wave')}}
      for(const k in G.th){const q=G.th[k];if(q.k!=='wave'||!q.on)continue;q.s+=dt*(4.6+0.1*(16-G.foe));if(q.hitme&&Math.abs(D(I.x,I.z)-q.s)<0.32){if(I.jump)q.hitme=0;else{q.hitme=0;hurt(G,'Burned. Jump the rings.')}}if(q.s>ARENA+0.6)q.on=0}
      if(I.hit&&near(I,b,3.1)&&G.last!==n){G.last=n;if(G.glow)damage(G);else{G.foe=Math.min(G.foe0,G.foe+1);G.bar=G.foe/G.foe0;ev(G,'sour')}}if(near(I,b,1.35))G.push=[I.x*2.5,I.z*2.5]}},
  {id:'tallow',name:'Mother Tallow',hint:'In the dark she cannot be hurt. Stand at a candle to light it, and strike while three or more are burning.',secs:65,
    start(G){boss(G,'tallow',6);G.nap=0;for(let i=0;i<5;i++)G.th['wax'+i]={k:'candle',...ring(i,5,5.6),y:0,s:1,c:i<3?1:0,w:0};G.next=3},
    step(G,dt,I,r){const b=G.th.boss,W=[0,1,2,3,4].map(i=>G.th['wax'+i]),lit=W.filter(w=>w.c>0.5).length;b.state=lit>2?1:0;b.c=lit>2?1:0;G.dark=1-lit/5;
      for(const w of W){if(near(I,w,1.5)&&w.c<0.5){w.w+=dt;if(w.w>0.55){w.c=1;w.w=0;ev(G,'light',w)}}else w.w=0}
      if((G.next-=dt)<0){const on=W.filter(w=>w.c>0.5&&!near(I,w,2));G.aim=on.length?on[Math.floor(r()*on.length)]:null;G.next=3.1-0.2*(6-G.foe)}
      const T=G.aim||I,d=toward(b,T.x,T.z,(G.nap-=dt)>0?0.2:G.aim?4.6:lit>2?2.2:3.5,dt);if(G.aim&&d<1.1){G.aim.c=0;ev(G,'blow',G.aim);G.aim=null}
      if(near(I,b,0.95)&&bump(G,I,b,'Waxed.'))G.nap=1.2;if(swing(G,I)&&!(G.cool>0)){if(lit>2){damage(G);G.cool=0.7;const a=Math.atan2(b.x-I.x,b.z-I.z);b.x+=Math.sin(a)*2.6;b.z+=Math.cos(a)*2.6;inside(b)}else ev(G,'sour')}G.cool-=dt;
      if(!lit){G.black=(G.black||0)+dt;if(G.black>2.2){G.black=0;hurt(G,'Something in the dark.')}}else G.black=0}},
  {id:'vac',name:'Sir Suckalot',hint:'Push a bowling ball in front of him. When he chokes, hit him.',secs:60,
    start(G){boss(G,'vac',4,0,0);for(let i=0;i<5;i++)G.th['ball'+i]={k:'ball',...ring(i,5,5.2,0.5),y:0.32,s:1,on:1,vx:0,vz:0};G.a=0},
    step(G,dt,I,r){const b=G.th.boss;if(G.choke>0){G.choke-=dt;b.state=7;if(swing(G,I)&&!G.bit){G.bit=1;damage(G)}if(G.choke<=0)G.bit=0}
      else{const want=Math.atan2(I.x-b.x,-(I.z-b.z)),e=((want-G.a+Math.PI)%TAU+TAU)%TAU-Math.PI;G.a+=clamp(e,-1,1)*Math.min(1,Math.abs(e)*3)*dt*(1.15+0.12*(4-G.foe));b.ry=G.a;b.state=1;const pull=q=>{const dx=b.x-q.x,dz=b.z-q.z,d=D(dx,dz)||1,f=(-dx*Math.sin(G.a)+dz*Math.cos(G.a))/d;return f>0.8?{d,x:dx/d,z:dz/d}:null},p=pull(I);G.cone=G.a;
        if(p){const v=5.7-0.18*p.d;G.push=[p.x*v,p.z*v];if(p.d<1.35&&hurt(G,'Vacuumed.'))G.push=[-p.x*60,-p.z*60]}
        for(let i=0;i<5;i++){const q=G.th['ball'+i];if(!q.on)continue;const s=pull(q);if(s){q.vx+=s.x*17*dt;q.vz+=s.z*17*dt;if(s.d<1.2){q.on=0;q.back=5;G.choke=2.8;G.bit=0;ev(G,'choke',b)}}}}
      for(let i=0;i<5;i++){const q=G.th['ball'+i];if(!q.on){if((q.back-=dt)<0)Object.assign(q,ring(Math.floor(r()*10),10,6),{on:1,vx:0,vz:0});continue}const d=D(q.x-I.x,q.z-I.z)||1;if(d<0.78){q.vx=(q.x-I.x)/d*Math.max(3.5,I.go*1.25);q.vz=(q.z-I.z)/d*Math.max(3.5,I.go*1.25)}q.vx*=Math.exp(-dt*0.7);q.vz*=Math.exp(-dt*0.7);q.x+=q.vx*dt;q.z+=q.vz*dt;if(inside(q,ARENA-0.35)){q.vx*=-0.6;q.vz*=-0.6}}}},
  {id:'boogie',name:'The Boogie Man',hint:'He only respects the dance. Push the arrows as they reach the line.',secs:44,
    start(G,r){boss(G,'boogie',1,0,-3.4);G.lock=1;G.notes=[];const beat=60/118;let t=2.6;while(t<38){G.notes.push({t,l:Math.floor(r()*4),hit:0});if(t>14&&r()<0.28)G.notes.push({t:t+beat/2,l:Math.floor(r()*4),hit:0});t+=beat*(t<9?2:t<22&&r()<0.35?2:1)}G.notes.sort((a,b)=>a.t-b.t);G.miss=0;G.lanes=1},
    step(G,dt,I){const b=G.th.boss;b.state=1;b.age=G.t;const push=I.l?0:I.d?1:I.u?2:I.r?3:-1;if(push>=0){const n=G.notes.find(q=>!q.hit&&q.l===push&&Math.abs(q.t-G.t)<0.17);if(n){n.hit=1;G.combo=(G.combo||0)+1;ev(G,'note')}else if(G.t>2){slip(G)}}
      for(const q of G.notes)if(!q.hit&&G.t-q.t>0.17){q.hit=2;slip(G)}G.bar=clamp(1-G.t/40,0,1);if(G.t>40&&!G.lost){G.won=true;ev(G,'hit',b)}}},
  {id:'cuckoo',name:'The Cuckoo Clock',hint:'Jump the hands. When it calls, freeze. When the bird comes out, hit it.',secs:62,
    start(G){boss(G,'cuckoo',4,0,0);G.th.hand={k:'hand',x:0,z:0,y:0.42,ry:0,s:7.6,c:1};G.a=0;G.dir=1;phase(G,'tick')},
    step(G,dt,I,r){const b=G.th.boss,h=G.th.hand;b.ry=Math.atan2(I.x,-I.z);
      if(G.p==='tick'){b.state=1;G.a+=G.dir*dt*(1.25+0.22*(4-G.foe));h.ry=G.a;h.c=1;const pa=Math.atan2(I.x,-I.z);let e=((pa-G.a)%TAU+TAU)%TAU;const w=0.34/Math.max(1,D(I.x,I.z));const on=Math.min(e,TAU-e)<w;if(on&&!I.jump&&D(I.x,I.z)>1)hurt(G,'Struck by the big hand.');if(G.pt>6.2){phase(G,'warn');ev(G,'cuckoo',b)}}
      else if(G.p==='warn'){h.c=0;b.state=3;G.q='FREEZE!';if(G.pt>0.75){phase(G,'still')}}
      else if(G.p==='still'){G.q='FREEZE!';if(I.go>0.6||I.jump)hurt(G,'It saw you move.');if(G.pt>1.7){G.q='';phase(G,'bird');G.bit=0;ev(G,'pop',b)}}
      else{b.state=6;b.c=1;if(swing(G,I,3.2)&&G.bit<1){G.bit++;damage(G)}if(G.pt>2.4){G.dir=r()<0.5?-1:1;b.c=0;phase(G,'tick')}}}},
  {id:'mimic',name:'The Grand Mimic',hint:'One of them is only a chest. Keep your eye on it, and open that one.',secs:66,
    start(G,r){G.foe=G.foe0=4;G.bar=1;for(let i=0;i<5;i++)G.th['box'+i]={k:'chest',...ring(i,5,4.4),y:0,s:1,c:0,slot:i};G.th.boss=G.th.box0;G.real=Math.floor(r()*5);phase(G,'show')},
    step(G,dt,I,r){const box=i=>G.th['box'+i],lv=4-G.foe;for(let i=0;i<5;i++)box(i).ry=Math.atan2(I.x-box(i).x,-(I.z-box(i).z));
      if(G.p==='show'){for(let i=0;i<5;i++){box(i).c=i===G.real?1:0;box(i).open=i===G.real?0.8:0}G.q='This one.';if(G.pt>1.7){for(let i=0;i<5;i++)box(i).open=box(i).c=0;G.left=5+2*lv;G.swap=null;G.q='';phase(G,'mix')}}
      else if(G.p==='mix'){if(!G.swap){if(G.left--<=0){phase(G,'pick');G.q='Which one?';return}const a=Math.floor(r()*5);let b=Math.floor(r()*4);if(b>=a)b++;G.swap={a,b,t:0,A:{x:box(a).x,z:box(a).z},B:{x:box(b).x,z:box(b).z}};ev(G,'swap')}
        const s=G.swap;s.t+=dt/(0.62-0.085*lv);const u=clamp(s.t,0,1),e=u*u*(3-2*u),arc=Math.sin(u*Math.PI)*1.5,mv=(q,P,Q,k)=>{const dx=Q.x-P.x,dz=Q.z-P.z,d=D(dx,dz)||1;q.x=P.x+dx*e+dz/d*arc*k;q.z=P.z+dz*e-dx/d*arc*k};mv(box(s.a),s.A,s.B,1);mv(box(s.b),s.B,s.A,1);if(s.t>=1)G.swap=null}
      else if(G.p==='pick'){if(I.hit){let b=-1,d=2.3;for(let i=0;i<5;i++){const q=D(I.x-box(i).x,I.z-box(i).z);if(q<d){d=q;b=i}}if(b>=0){box(b).open=1;if(b===G.real){G.foe--;G.bar=G.foe/G.foe0;ev(G,'hit',box(b));if(G.foe<=0)G.won=true}else{box(b).bite=1;ev(G,'bite',box(b));hurt(G,'That one had teeth.')}phase(G,'after')}}else if(G.pt>8){hurt(G,'It chose for you.');phase(G,'after')}}
      else if(G.pt>1.1){for(let i=0;i<5;i++)box(i).open=box(i).bite=0;G.q='';phase(G,'show')}}},
  {id:'mime',name:'The Mime',hint:'He does everything you do, on the other side. Walk him onto the traps.',secs:60,
    start(G,r){boss(G,'mime',4);G.th.trap={k:'trap',...ring(Math.floor(r()*9),9,5),y:0.02,s:1.1,c:1};for(let i=0;i<2;i++)G.th['spot'+i]={k:'spot',...ring(i,2,6),y:0,s:1.25,c:0.6}},
    step(G,dt,I,r){const b=G.th.boss;b.state=1;toward(b,-I.x,-I.z,12,dt);b.ry=Math.atan2(I.x-b.x,-(I.z-b.z));if(near(I,b,0.95))bump(G,I,b,'He was right there.');
      const T=G.th.trap;T.t=(T.t||0)+dt;if(near(b,T,0.9)){ev(G,'snap',T);damage(G);Object.assign(T,ring(Math.floor(r()*12),12,2.6+r()*4.2),{t:0})}if(near(I,T,0.8))hurt(G,'That trap was for him.');
      for(let i=0;i<2;i++){const q=G.th['spot'+i];toward(q,I.x,I.z,2.5+i*0.9+0.35*(4-G.foe),dt);if(near(I,q,q.s*0.8)){q.w=(q.w||0)+dt;if(q.w>0.45){q.w=0;hurt(G,'Caught in the spotlight.')}}else q.w=0;q.c=0.6+(q.w||0)}}},
];
function slip(G){G.combo=0;G.miss++;ev(G,'sour');if(G.miss%6===0)hurt(G,'Out of step.',0)}

/** Survive: hits only, and the clock is on your side. */
const L=[
  {id:'floor',name:'Electric Floor',hint:'Yellow means you have a second. Do not be there.',secs:34,live:1,
    start(G){for(let r=0;r<2;r++)for(let i=0;i<10;i++)G.th['s'+r+'_'+i]={k:'sector',i,r,x:0,z:0,y:0.03,s:1,c:0};phase(G,'calm')},
    step(G,dt,I,r){const all=Object.values(G.th),d=D(I.x,I.z),a=((Math.atan2(I.x,-I.z)/TAU*10)%10+10)%10,me=all.find(q=>q.r===(d<4.4?0:1)&&q.i===Math.floor(a)),k=clamp(G.t/30,0,1);
      if(G.p==='calm'){if(G.pt>0.55-0.35*k){for(const q of all)q.hot=r()<0.52+0.27*k;if(all.every(q=>q.hot))all[Math.floor(r()*20)].hot=false;const cold=all.filter(q=>!q.hot);if(!cold.length)all[3].hot=false;phase(G,'warn');ev(G,'warn')}}
      else if(G.p==='warn'){for(const q of all)q.c=q.hot?0.45+0.25*Math.sin(G.pt*22):0;if(G.pt>1.35-0.5*k){phase(G,'zap');ev(G,'zap')}}
      else{for(const q of all)q.c=q.hot?1:0;if(me?.hot&&I.y<0.35)hurt(G,'Shocking.');if(G.pt>0.5){for(const q of all)q.c=0;phase(G,'calm')}}}},
  {id:'lights',name:'Lights, Camera, Crash',hint:'Every light in the studio is coming down. Watch for the shadows.',secs:32,live:1,
    start(G){G.next=0.6;G.id=0},
    step(G,dt,I,r){const k=clamp(G.t/28,0,1);if((G.next-=dt)<0){G.next=0.62-0.36*k;const lead=r()<0.55,q=lead?{x:I.x+(I.vx||0)*0.8+(r()-0.5)*1.4,z:I.z+(I.vz||0)*0.8+(r()-0.5)*1.4}:{...ring(Math.floor(r()*20),20,r()*7.6)};G.th['lamp'+(G.id++%16)]={k:'lamp',...q,y:9,s:0.9+r()*0.7,on:1,t:0,ry:r()*6};}
      for(const id in G.th){const q=G.th[id];if(!q.on)continue;q.t+=dt;const T=1.15-0.25*k;q.y=q.t<T?9*(1-(q.t/T)**2.4):0;q.c=clamp(q.t/T,0,1);if(q.t>=T&&!q.down){q.down=1;ev(G,'crash',q);if(near(I,q,q.s*1.15))hurt(G,'Struck by a star.')}if(q.t>T+1.1)q.on=0}}},
  {id:'beams',name:'Beam Me Down',hint:'Jump the low beam. Duck the high one.',secs:32,live:1,
    start(G){G.th.low={k:'beam',x:0,z:0,y:0.38,ry:0,s:ARENA,c:0,low:1};G.th.high={k:'beam',x:0,z:0,y:1.28,ry:Math.PI/2,s:ARENA,c:0};G.va=0.62;G.vb=-0.47},
    step(G,dt,I,r){const k=clamp(G.t/30,0,1);if(G.t<1.4)return;for(const q of [G.th.low,G.th.high]){q.c=1;const v=q.low?G.va:G.vb;q.ry+=v*(1+0.8*k)*dt;const pa=Math.atan2(I.x,-I.z),e=((pa-q.ry)%Math.PI+Math.PI)%Math.PI,w=0.24/Math.max(0.8,D(I.x,I.z));if(Math.min(e,Math.PI-e)<w&&(q.low?I.y<0.34:!I.crouch||I.y>0.2))hurt(G,q.low?'Over it, not through it.':'Duck.')}
      if((G.flip=(G.flip||6)-dt)<0){G.flip=4.5+r()*3;if(r()<0.5)G.va*=-1;else G.vb*=-1;ev(G,'warn')}}},
  {id:'wires',name:'Cut the Wire',hint:'Watch the order the wires light up in. Then touch them in that order, before it goes off.',secs:62,
    start(G,r){for(let i=0;i<6;i++)G.th['wire'+i]={k:'wire',...ring(i,6,4.8),y:0,s:1,c:0,i};G.th.bomb={k:'bomb',x:0,z:0,y:0,s:1,c:0};G.round=0;newWires(G,r)},
    step(G,dt,I,r){const w=i=>G.th['wire'+i],lit=0.62-0.07*G.round;for(let i=0;i<6;i++)w(i).c=Math.max(0,w(i).c-dt*3);
      if(G.p==='show'){const n=Math.floor(G.pt/lit);if(n>=G.seq.length){G.at=0;G.fuse=4.5+1.35*G.seq.length;phase(G,'go')}else if(n!==G.shown){G.shown=n;w(G.seq[n]).c=1.6;ev(G,'tone'+G.seq[n])}G.q='Watch'}
      else if(G.p==='go'){G.fuse-=dt;G.th.bomb.c=1-G.fuse/12;G.q=G.fuse.toFixed(1);let on=-1;for(let i=0;i<6;i++)if(near(I,w(i),1.15))on=i;if(on>=0&&on!==G.on){if(on===G.seq[G.at]){w(on).c=1.6;ev(G,'tone'+on);if(++G.at>=G.seq.length){G.round++;ev(G,'good');if(G.round>=4)G.won=true;else newWires(G,r);G.on=on;return}}else{ev(G,'boom');hurt(G,'Wrong wire.');newWires(G,r);G.on=on;return}}G.on=on;if(G.fuse<0){ev(G,'boom');hurt(G,'Too slow.');newWires(G,r)}}
      else if(G.pt>0.9){phase(G,'show');G.shown=-1}}},
  {id:'bees',name:'Thank the Bees',hint:'They are faster than you, but they cannot turn. Keep moving.',secs:32,live:1,
    start(G){for(let i=0;i<3;i++)G.th['bee'+i]={k:'bees',...ring(i,3,7),y:1.1,s:1,vx:0,vz:0,on:0,in:0.8+i*6}},
    step(G,dt,I){for(let i=0;i<3;i++){const q=G.th['bee'+i];if(!q.on){if((q.in-=dt)<0){q.on=1;ev(G,'bees',q)}continue}const d=D(I.x-q.x,I.z-q.z)||1,a=13.5+G.t*0.16;q.vx+=(I.x-q.x)/d*a*dt;q.vz+=(I.z-q.z)/d*a*dt;const v=D(q.vx,q.vz),m=7.6+G.t*0.06+i*0.5;if(v>m){q.vx*=m/v;q.vz*=m/v}q.x+=q.vx*dt;q.z+=q.vz*dt;if(inside(q,ARENA)){q.vx*=0.4;q.vz*=0.4}q.ry=Math.atan2(q.vx,-q.vz);if(near(I,q,0.72)&&hurt(G,'Stung.')){q.vx*=-1.6;q.vz*=-1.6}}}},
  {id:'spot',name:'Stay in the Spotlight',hint:'The star of the show is always in the light. Everybody else burns.',secs:32,live:1,
    start(G){G.th.star={k:'star',x:0,z:3,y:0,s:1.9,c:1};G.a=0;G.vx=0;G.vz=0},
    step(G,dt,I,r){const q=G.th.star,k=clamp(G.t/30,0,1);if((G.turn=(G.turn||0)-dt)<0){G.turn=1.5-0.8*k+r()*0.8;const to=ring(Math.floor(r()*16),16,2+r()*4.6),d=D(to.x-q.x,to.z-q.z)||1,v=3.1+3.3*k;G.vx=(to.x-q.x)/d*v;G.vz=(to.z-q.z)/d*v}q.x+=G.vx*dt;q.z+=G.vz*dt;if(inside(q,6.6))G.turn=0;q.s=1.9-0.55*k;const out=!near(I,q,q.s+0.1);G.burn=out&&G.t>1.5?(G.burn||0)+dt:Math.max(0,(G.burn||0)-dt*0.6);G.dark=0.75;if(G.burn>1.15){G.burn=0;hurt(G,'Out of the light.')}}},
  {id:'trivia',name:'Trapdoor Trivia',hint:'Green side for true, red side for false. The wrong side opens.',secs:60,
    start(G,r){G.th.yes={k:'half',x:0,z:0,y:0.03,s:1,c:0.5,side:-1};G.th.no={k:'half',x:0,z:0,y:0.03,s:1,c:0.5,side:1};const mix=a=>a.map(q=>[r(),q]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]);G.left=mix([...mix(FACTS.filter(q=>q[1])).slice(0,4),...mix(FACTS.filter(q=>!q[1])).slice(0,4)]);G.no=0;G.right=0;phase(G,'ask')},
    step(G,dt,I){const [q,yes]=G.left[G.no],long=6.4-0.35*G.no;if(G.p==='ask'){G.q=q;G.fuse=long-G.pt;G.th.yes.c=G.th.no.c=0.5;G.th.yes.open=G.th.no.open=0;if(G.pt>long){const mine=I.x<0;phase(G,'drop');G.th[yes?'no':'yes'].open=1;if(mine===!!yes){ev(G,'good');G.right++}else{ev(G,'drop');hurt(G,yes?'That was true.':'That was false.');G.fall=1}}}
      else if(G.pt>1.5){G.fall=0;if(++G.no>=G.left.length)G.won=true;else phase(G,'ask')}}},
  {id:'pies',name:'Pie Storm',hint:'Twelve cannons and an unlimited budget. Follow the red lines, the other way.',secs:32,live:1,
    start(G){for(let i=0;i<12;i++)G.th['gun'+i]={k:'gun',...ring(i,12,ARENA+0.25),y:0.55,s:1,c:0,ry:i/12*TAU+Math.PI};G.next=1;G.id=0},
    step(G,dt,I,r){const k=clamp(G.t/30,0,1);if((G.next-=dt)<0){G.next=1.0-0.5*k;const i=Math.floor(r()*12),g=G.th['gun'+i];if(!g.c){g.ry=Math.atan2(I.x+(r()-0.5)*2.4-g.x,-(I.z+(r()-0.5)*2.4-g.z));g.c=0.01}}
      for(let i=0;i<12;i++){const g=G.th['gun'+i];if(g.c>0){g.c+=dt/(1.0-0.25*k);if(g.c>=1){g.c=0;G.th['pie'+(G.id++%20)]={k:'pie',x:g.x,z:g.z,y:1.05,ry:g.ry,s:1,on:1,vx:Math.sin(g.ry)*13,vz:-Math.cos(g.ry)*13,t:0};ev(G,'throw',g)}}}
      for(const id in G.th){const q=G.th[id];if(q.k!=='pie'||!q.on)continue;q.x+=q.vx*dt;q.z+=q.vz*dt;if((q.t+=dt)>1.5)q.on=0;else if(near(I,q,0.5)&&!(I.crouch&&I.y<0.2)){q.on=0;ev(G,'splat');hurt(G,'Cream.')}}}},
  {id:'spin',name:'Spin Cycle',hint:'The floor is a washing machine. Stay off the edge.',secs:30,live:1,
    start(G){G.th.rim={k:'rim',x:0,z:0,y:0.3,s:ARENA-0.7,c:1};G.w=0;G.dir=1;for(let i=0;i<4;i++)G.th['sock'+i]={k:'sock',x:0,z:0,y:0.5,s:1,a:i*TAU/4,rr:2.4+i*1.35,on:1}},
    step(G,dt,I,r){const k=clamp(G.t/28,0,1),want=G.dir*(0.55+0.75*k);G.w+=(want-G.w)*Math.min(1,dt*1.2);if((G.turn=(G.turn||7)-dt)<0){G.turn=5+r()*3;G.dir*=-1;ev(G,'warn')}G.floor=(G.floor||0)+G.w*dt;const d=D(I.x,I.z)||1,out=1.6+2.7*k;G.push=[-I.z*G.w+I.x/d*out,I.x*G.w+I.z/d*out];if(d>ARENA-0.95&&hurt(G,'Rinsed.'))G.push=[-I.x*14,-I.z*14];
      for(let i=0;i<4;i++){const q=G.th['sock'+i];q.a+=(G.w*1.9+0.5*G.dir)*dt;q.x=Math.sin(q.a)*q.rr;q.z=-Math.cos(q.a)*q.rr;q.ry=q.a;if(near(I,q,0.7)&&I.y<0.6)hurt(G,'Hit by a wet sock.')}}},
  {id:'onair',name:'Dead Air',hint:'Hit all four buzzers. While the red light is on, nobody moves.',secs:48,
    start(G,r){for(let i=0;i<4;i++)G.th['buzz'+i]={k:'buzzer',...ring(i,4,6.9,Math.PI/4),y:0,s:1,c:1};G.th.sign={k:'onair',x:0,z:0,y:3.4,s:1,c:0};G.left=4;G.wait=2.2;phase(G,'off')},
    step(G,dt,I,r){const s=G.th.sign;if(G.p==='off'){s.c=G.pt>G.wait-0.5?0.4+0.3*Math.sin(G.pt*30):0;G.q='';if(G.pt>G.wait){phase(G,'on');ev(G,'onair');G.wait=0.9+r()*1.5}}else{s.c=1;G.q='ON AIR';if(G.pt>0.28&&(I.go>0.7||I.jump)&&hurt(G,'We could all see that.',1.2)){}if(G.pt>G.wait+0.3){phase(G,'off');G.wait=0.75+r()*1.35;ev(G,'clear')}}
      for(let i=0;i<4;i++){const q=G.th['buzz'+i];if(q.c&&near(I,q,1.25)&&I.hit&&G.p==='off'){q.c=0;ev(G,'buzz',q);if(--G.left<=0)G.won=true}}}},
];
function newWires(G,r){G.seq=[];for(let i=0;i<4+G.round;i++){let k;do k=Math.floor(r()*6);while(k===G.seq.at(-1));G.seq.push(k)}G.shown=-1;G.at=0;G.th.bomb.c=0;phase(G,'rest');G.pt=0;G.q='Get ready'}
// true or false, and none of them a trick
const FACTS=[['An octopus has three hearts',1],['The Sun is a planet',0],['Honey can last for thousands of years',1],['Spiders are insects',0],['A group of crows is called a murder',1],['Lightning never strikes the same place twice',0],['Bananas grow on trees with wooden trunks',0],['Sound travels faster in water than in air',1],['The Great Wall of China can be seen from the Moon with bare eyes',0],['A day on Venus is longer than its year',1],['Sharks have bones',0],['Water boils at a lower temperature on a mountain top',1],['Bulls get angry because they see red',0],['Wombats leave cube-shaped droppings',1],['Bats are blind',0],['There are more stars in the universe than grains of sand in a bucket',1],['A tomato is a fruit',1],['The human body has 206 bones when it is grown up',1],['Goldfish forget everything after three seconds',0],['Antarctica is a desert',1],['Chameleons only change color to match what is behind them',0],['Penguins live at the North Pole',0],['Glass is made from sand',1],['A shrimp has its heart in its head',1]];

export const TRIALS=[...B.map(q=>({...q,kind:'boss'})),...L.map(q=>({...q,kind:'game'}))];
// bosses and disasters take turns round the wheel
{const mix=[];for(let i=0;i<10;i++)mix.push(TRIALS[i],TRIALS[10+i]);TRIALS.splice(0,20,...mix)}
/** Begin number i. */
export function begin(i,rng){const T=TRIALS[i],G={i,t:0,pt:0,hp:3,safe:1,th:{},ev:[],bar:T.kind==='boss'?1:0,q:'',push:null,lock:0,dark:0,won:false,lost:false,why:''};T.start(G,rng);return G}
/** One frame, in small steps so that a slow machine plays the same game. */
export function step(G,dt,I,rng){
  const T=TRIALS[G.i];let left=Math.min(dt,0.12),J=I;G.push=null;
  while(left>1e-5&&!G.won&&!G.lost){const h=Math.min(left,1/60);left-=h;G.t+=h;G.pt+=h;G.safe-=h;for(const k in G.th){const q=G.th[k];if(q.age!==undefined&&k==='boss'&&G.i!==undefined)q.age+=h;if(q.struck>0)q.struck-=h}T.step(G,h,J,rng);if(G.shove){G.push=[(G.push?.[0]||0)+G.shove[0],(G.push?.[1]||0)+G.shove[1]];const k=Math.exp(-h*7);G.shove=G.shove.map(v=>v*k);if(D(...G.shove)<0.6)G.shove=null}if(J.hit||J.l||J.r||J.u||J.d)J={...J,hit:false,l:false,r:false,u:false,d:false};
    if(!G.won&&!G.lost&&G.t>T.secs){if(T.live)G.won=true;else{G.lost=true;G.why=LOST+'You ran out of it.'}}}
}
