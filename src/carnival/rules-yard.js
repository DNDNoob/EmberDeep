// The second street's big games, rules only (no THREE): the ones you play with your whole body. Same shape as rules.js: start(rng,ctx),
// step(G,dt,I,rng), settle(G); I also has up/down (true on the press of W/S). Numbers worth tuning sit in the capital objects.
import {clamp,lerp} from '../lib/math.js';
import {ladder,done} from './kit.js';

// 15. Mechanical bull: he dips his head toward where he is about to throw you; lean the other way before he does. Faster and faster
export const BULL={secs:45,tell:0.42,buck:0.34,lean:6.4,marks:[4,7,10,13,17,21,26,32,39,45]};
const DIRS4=[[1,0],[-1,0],[0,1],[0,-1]];
export const bull={
  start:()=>({phase:'ready',wait:2.4,t:0,x:0,z:0,vx:0,vz:0,spin:0,next:1.1,buck:null}),
  step(G,dt,I,rng){
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='ride';return}
    if(G.phase==='fall'){G.ft+=dt;if(G.ft>1.7)done(G,bull.settle(G),Math.floor(G.t)+' seconds');return}
    G.t+=dt;const k=clamp(G.t/BULL.secs,0,1);
    if(!G.buck&&(G.next-=dt)<=0){let d=Math.floor(rng()*4);if(d===G.lastDir&&rng()<0.6)d=(d+1+Math.floor(rng()*3))%4;G.lastDir=d;G.buck={t:0,d:DIRS4[d],force:lerp(7.5,16,k)*(0.85+0.3*rng()),n:(G.buck0=(G.buck0||0)+1)}}
    let fx=0,fz=0;
    if(G.buck){const b=G.buck;b.t+=dt;if(b.t>BULL.tell&&b.t<BULL.tell+BULL.buck){fx=b.d[0]*b.force;fz=b.d[1]*b.force}else if(b.t>=BULL.tell+BULL.buck){G.buck=null;G.next=lerp(0.8,0.05,k)*(0.7+0.6*rng())}}
    G.spin+=dt*lerp(0.5,2.6,k)*Math.sin(G.t*0.31+1);
    G.vx+=(1.5*G.x+fx+I.ax*BULL.lean)*dt;G.vz+=(1.5*G.z+fz-I.ay*BULL.lean)*dt;   // z is toward the tail: W leans you forward
    const c=Math.exp(-2.6*dt);G.vx*=c;G.vz*=c;G.x+=G.vx*dt;G.z+=G.vz*dt;
    if(Math.hypot(G.x,G.z)>1){G.phase='fall';G.ft=0;return}
    if(G.t>=BULL.secs)done(G,10,'You broke him!');
  },
  settle:G=>ladder(G.t,BULL.marks),
};

// 16. Human Cannonball: turn the cannon, hold E for powder, and then you are the cannonball. Steer with everything you have. Distances are out in
// front (-z) from the muzzle. Two shots; the better one pays. The sock shows the wind, and the wind holds still
export const CANNON={shots:2,yaw:0.5,pitch:[0.45,1.15],v:[9.5,20],g:9.2,push:3.4,fuse:1.1,muzzle:[1.9,-1.7],targets:[{id:'net',z:-19,r:2.7,pts:4},{id:'pool',z:-26,r:1.5,pts:8},{id:'cup',z:-33,r:0.85,pts:20}]};
const cannonAim=G=>{const m=CANNON.muzzle,L=1.5;return {x:Math.sin(G.yaw)*Math.cos(G.pitch)*L,y:m[0]+Math.sin(G.pitch)*L,z:m[1]-Math.cos(G.yaw)*Math.cos(G.pitch)*L}};
export const cannon={
  aim:cannonAim,
  start:rng=>{
    const targets=CANNON.targets.map((q,i)=>({...q,x:[(rng()-0.5)*6,(rng()<0.5?-1:1)*(2.5+3*rng()),(rng()-0.5)*7][i]})),wind=(rng()<0.5?-1:1)*(0.3+1.1*rng());
    // the hoops hang on a line that ends in the pool
    const p=targets[1],hoops=[0.3,0.55,0.78].map((u,i)=>({x:p.x*u,z:CANNON.muzzle[1]+(p.z-CANNON.muzzle[1])*u,y:1.9+Math.sin(u*Math.PI*0.96)*7.4*(1-0.12*i),r:1.05,got:false}));
    return {phase:'aim',t:0,left:CANNON.shots,shots:CANNON.shots,yaw:0,pitch:0.8,powder:0,targets,hoops,wind,best:0,score:0,b:null};
  },
  step(G,dt,I){
    G.t+=dt;
    if(G.phase==='aim'){
      G.yaw=clamp(G.yaw+I.ax*0.7*dt+(I.mx||0)*0.8,-CANNON.yaw,CANNON.yaw);G.pitch=clamp(G.pitch+I.ay*0.6*dt+(I.my||0)*0.8,...CANNON.pitch);
      if(I.hit){G.phase='load';G.lt=0;G.powder=0}
    }else if(G.phase==='load'){G.lt+=dt;const u=(G.lt/1.25)%2;G.powder=u<1?u:2-u;if(!I.hold){G.phase='fuse';G.ft=0}}
    else if(G.phase==='fuse'){if((G.ft+=dt)>=CANNON.fuse){const m=cannonAim(G),v=lerp(...CANNON.v,G.powder);G.b={...m,vx:Math.sin(G.yaw)*Math.cos(G.pitch)*v,vy:Math.sin(G.pitch)*v,vz:-Math.cos(G.yaw)*Math.cos(G.pitch)*v};G.phase='fly';G.ft=0;G.hooped=0;G.hoops.forEach(h=>{h.got=false})}}
    else if(G.phase==='fly'){
      G.ft+=dt;const b=G.b,z0=b.z;
      b.vx+=(I.ax*CANNON.push+G.wind)*dt;b.vz+=-I.ay*CANNON.push*dt;b.vy-=CANNON.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
      for(const h of G.hoops)if(!h.got&&z0>h.z&&b.z<=h.z&&Math.hypot(b.x-h.x,b.y-h.y)<h.r){h.got=true;G.hooped++;G.ring=G.t}
      const hit=G.targets.find(q=>Math.hypot(b.x-q.x,b.z-q.z)<q.r&&b.y<(q.id==='cup'?0.9:0.7));
      if(hit||b.y<0.25){b.y=Math.max(b.y,0.25);G.last={id:hit?.id||'dirt',pts:(hit?.pts||0)+2*G.hooped};G.score=Math.max(G.score,G.last.pts);G.phase='land';G.ft=0;G.left--}
    }else if(G.phase==='land'&&(G.ft+=dt)>2.1){
      if(G.left)Object.assign(G,{phase:'aim',b:null,powder:0});else done(G,G.score,G.last.id==='cup'?'Into the teacup!':G.score?'What a flight!':'Mostly dirt');
    }
  },
  settle:G=>G.score,
};

// 17. Tug of war: he heaves, then he has to breathe. Dig in (hold S) while he heaves; while he breathes, haul on E each time your hands are ready
export const TUG={secs:70,ready:0.52,good:[0.86,1.3],pull:0.072,duel:0.11,heave:0.36,tell:0.5};
export const tug={
  start:rng=>({phase:'ready',wait:3,t:0,p:0,reach:0,mode:'breathe',mt:0,len:2.2+rng(),him:0}),
  step(G,dt,I,rng){
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='pull';return}
    if(G.phase==='end'){G.ft+=dt;if(G.ft>1.9)done(G,G.won?(G.t<26?10:G.t<38?8:6):tug.settle(G),G.won?G.duel?'Into the mud they go!':'Into the mud he goes!':'Face first into the mud');return}
    G.t+=dt;G.mt+=dt;G.dig=I.ay<-0.4;G.reach+=dt/TUG.ready;
    if(G.duel){   // a friend on the other end: what counts is whose hauls add up to more. Digging in takes most of the sting out of theirs, but you cannot haul meanwhile
      if(I.hit){const r=G.reach;G.pulled=G.t;G.reach=0;G.good=G.dig?0:r<TUG.good[0]?-1:r<=TUG.good[1]?1:0.5;if(!G.dig)G.sum=Math.max(-0.5,(G.sum||0)+(G.good<0?-0.03:TUG.duel*G.good*(G.foeDig?0.35:1)))}
      if(!G.gone)G.p=clamp((G.sum||0)-(G.foe||0),-1,1);
      if(Math.abs(G.p)>=1||G.t>=TUG.secs){G.won=G.p>0;G.phase='end';G.ft=0}
      return;
    }
    if(G.mt>=G.len){G.mt=0;G.mode=G.mode==='breathe'?'heave':'breathe';G.len=G.mode==='heave'?1.1+0.9*rng()+Math.min(0.6,G.t*0.012):Math.max(1.5,2.5+0.8*rng()-G.t*0.012)}
    G.tell=G.mode==='breathe'&&G.len-G.mt<TUG.tell;
    if(G.mode==='heave')G.p-=(G.dig?0.045:TUG.heave)*dt;else G.p-=(G.dig?0:0.02)*dt;
    if(I.hit){
      const r=G.reach;G.pulled=G.t;G.reach=0;
      if(G.dig)G.good=0;
      else if(r<TUG.good[0]){G.good=-1;G.p-=0.02}                                        // snatched at it: your hands were not there yet
      else{G.good=r<=TUG.good[1]?1:0.5;G.p+=TUG.pull*G.good*(G.mode==='heave'?0.25:1)}
    }
    if(Math.abs(G.p)>=1||G.t>=TUG.secs){G.won=G.p>=1;G.p=clamp(G.p,-1,1);G.phase=G.t>=TUG.secs&&!G.won&&G.p>-1?'late':'end';G.ft=0;if(G.phase==='late')done(G,tug.settle(G),'A draw. He is furious')}
  },
  settle:G=>clamp(Math.floor((G.p+1)*2.5),0,5),
};

// 18. Log roll: a foot a step, left then right, at the speed the log is turning. Too slow and it carries you off the back, too fast and you run off
// the front. The same foot twice is a slip
export const LOG={secs:45,step:0.24,marks:[5,9,13,17,21,26,31,36,41,45]};
export const logroll={
  start:()=>({phase:'ready',wait:3,t:0,a:0,w:2,want:2,turn:0,next:3,foot:0,steps:0,him:0}),
  step(G,dt,I,rng){
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='roll';return}
    if(G.phase==='fall'){G.ft+=dt;if(G.ft>1.7)done(G,logroll.settle(G),'Splash!');return}
    if(G.phase==='win'){G.ft+=dt;if(G.ft>1.7)done(G,G.outlasted?logroll.settle(G):10,G.duel?'They went in first!':'He went in first!');return}
    G.t+=dt;const k=G.t/LOG.secs;
    if((G.next-=dt)<=0){G.next=lerp(3.4,1.9,k)*(0.8+0.4*rng());let v;do{v=lerp(1.8,3.2,k)+rng()*lerp(2,4.2,k)}while(Math.abs(v-G.want)<0.7);G.want=v}
    G.w+=(G.want-G.w)*Math.min(1,dt*2.2);G.turn+=G.w*dt;G.a+=G.w*LOG.step*dt;
    const f=(I.left?-1:0)+(I.right?1:0);
    if(f){if(f===G.foot){G.a+=(G.a>0?1:-1)*0.16;G.slip=G.t}else G.a-=LOG.step;G.foot=f;G.steps++;G.stepAt=G.t}
    if(G.duel){G.him=G.foe||0;if(G.outlast){G.outlasted=true;G.phase='win';G.ft=0;return}}else G.him=0.35*Math.sin(G.t*1.9)+0.55*Math.sin(G.t*0.83)*k+(G.t>LOG.secs-3?(G.t-LOG.secs+3)*0.2:0);
    if(Math.abs(G.a)>1){G.phase='fall';G.ft=0;return}
    if(G.t>=LOG.secs){G.phase='win';G.ft=0}
  },
  settle:G=>ladder(G.t,LOG.marks),
};

// 19. Tightrope: W walks, A/D (or the mouse) lean the pole. Birds like the ends of a pole: each one you carry drags that side down until it leaves,
// or until you shout (E), which clears the pole and gives it a shake
export const ROPE={length:16,speed:0.52,secs:75,shout:4,fly:1.5};
export const rope={
  start:()=>({phase:'go',t:0,p:0,tilt:0,w:0,birds:[],next:3.2,cool:0,best:0,id:0}),
  step(G,dt,I,rng){
    G.t+=dt;G.cool=Math.max(0,G.cool-dt);
    if(G.phase==='fall'){G.ft+=dt;if(G.ft>1.7)done(G,rope.settle(G),'The net has you');return}
    const k=G.p;
    if((G.next-=dt)<=0&&G.p>0.04){G.next=lerp(3.4,1.3,k)*(0.7+0.6*rng());G.birds.push({id:G.id++,side:rng()<0.5?-1:1,t:0,stay:3+2.5*rng(),big:rng()<0.12+0.3*k})}
    if(I.hit&&G.cool<=0){G.cool=ROPE.shout;G.shout=G.t;for(const b of G.birds)if(!b.off)b.off=G.t;G.w+=(rng()<0.5?-1:1)*0.22}
    let load=0;for(const b of G.birds){b.t+=dt;if(!b.off&&b.t>ROPE.fly+b.stay)b.off=G.t;if(!b.off&&b.t>ROPE.fly)load+=b.side*(b.big?1.5:0.8)}
    G.birds=G.birds.filter(b=>!b.off||G.t-b.off<1.2);
    G.w+=((2.3+2.3*k)*G.tilt+load*1.5+I.ax*3.6+(I.ay>0?Math.sin(G.t*3.7)*0.6:0))*dt+(I.mx||0)*1.6;
    G.w*=Math.exp(-1.5*dt);G.tilt+=G.w*dt;
    G.p=clamp(G.p+Math.max(0,I.ay)*ROPE.speed/ROPE.length*dt*(1-0.55*Math.min(1,Math.abs(G.tilt))),0,1);G.best=Math.max(G.best,G.p);
    if(Math.abs(G.tilt)>1){G.phase='fall';G.ft=0;return}
    if(G.p>=1)done(G,10,'Across!');else if(G.t>ROPE.secs)done(G,rope.settle(G),'Time!');
  },
  settle:G=>G.p>=1?10:Math.min(9,Math.floor(G.best*10)),
};

// 20. Greased pole: F hauls you up and the grease takes you down again. Your arms give out, so wrap your legs (hold E) and rest. Grease runs down
// the pole in streaks: A/D shuffle round to a dry side
export const POLE={height:9,pull:0.165,slide:[0.42,1.35],hug:[0.05,0.5],tire:1.35,rest:34,secs:60,rows:10,sides:4};
export const greasy=(G,h=G.h,s=G.side)=>!!G.grease[clamp(Math.floor(h/POLE.height*POLE.rows),0,POLE.rows-1)][s];
export const pole={
  start(rng){
    // every row has a dry side next to (or the same as) the dry side below it
    const grease=[];let dry=Math.floor(rng()*4);
    for(let r=0;r<POLE.rows;r++){if(r&&rng()<0.7)dry=(dry+(rng()<0.5?1:3))%4;const row=[0,1,2,3].map(s=>s!==dry&&rng()<0.38+0.05*r);if(r===0)row[0]=false;grease.push(row)}
    return {phase:'go',t:0,h:0,v:0,side:0,turn:0,arms:100,grease,best:0,weak:0};
  },
  step(G,dt,I){
    G.t+=dt;G.hug=!!I.hold;G.weak=Math.max(0,G.weak-dt);const oily=greasy(G);
    if(I.left||I.right){G.side=(G.side+(I.right?1:3))%4;G.turn+=I.right?1:-1;G.moved=G.t}
    if(I.mash&&!G.hug&&G.weak<=0){G.h+=I.mash*POLE.pull*(oily?0.75:1);G.arms-=I.mash*POLE.tire;G.pulled=G.t;if(G.arms<=0){G.arms=0;G.weak=1.3;G.gave=G.t}}
    if(G.hug)G.arms=Math.min(100,G.arms+POLE.rest*dt);else if(!I.mash)G.arms=Math.min(100,G.arms+4*dt);
    G.h=clamp(G.h-(G.weak>0?2.4:(G.hug?POLE.hug:POLE.slide)[oily?1:0])*dt,0,POLE.height);G.best=Math.max(G.best,G.h);G.oily=oily;
    if(G.h>=POLE.height-0.02)done(G,10,'You got the ham!');else if(G.t>=POLE.secs)done(G,pole.settle(G),'Time!');
  },
  settle:G=>G.h>=POLE.height-0.02?10:Math.min(8,Math.floor(G.best)),
};

// 21. Bumper cars: seventy seconds. You score the hits you give, by how hard they land; the ones you take just hurt. x across, z into the arena (-)
export const BUMP={secs:70,hw:4.7,back:11.2,r:0.66,cars:7,top:5.4,acc:8,turn:2.7,marks:[8,18,30,44,60,78,98,120,145,172]};
const wall=c=>{let hit=0;const lim=(v,lo,hi,k)=>{if(c[v]<lo){c[v]=lo;if(c[k]<0){hit=Math.max(hit,-c[k]);c[k]*=-0.6}}else if(c[v]>hi){c[v]=hi;if(c[k]>0){hit=Math.max(hit,c[k]);c[k]*=-0.6}}};lim('x',-BUMP.hw+BUMP.r,BUMP.hw-BUMP.r,'vx');lim('z',-BUMP.back+BUMP.r,-BUMP.r,'vz');return hit};
export const bumper={
  start:rng=>({phase:'ready',wait:2.6,t:0,score:0,hits:0,last:null,cars:Array.from({length:BUMP.cars},(_,i)=>({x:i?-3+((i-1)%3)*3:0,z:i?-4.6-Math.floor((i-1)/3)*3.4:-1.6,vx:0,vz:0,a:i?rng()*6.28:0,gas:0,think:rng(),aim:0,dizzy:0,cool:0}))}),
  step(G,dt,I,rng){
    if(G.phase==='ready'){G.wait-=dt;if(G.wait<=0)G.phase='go';return}
    G.t+=dt;
    G.cars.forEach((c,i)=>{
      let gas,steer;c.dizzy=Math.max(0,c.dizzy-dt);c.cool=Math.max(0,c.cool-dt);
      if(!i){gas=I.ay;steer=I.ax*(gas<-0.1?-1:1)+clamp((I.mx||0)/dt*0.35,-1.5,1.5)}
      else{
        if((c.think-=dt)<=0){c.think=1.2+rng()*2;const o=rng()<0.34?0:Math.floor(rng()*BUMP.cars);c.aim=o===i?0:o;c.shy=rng()<0.3}
        const o=G.cars[c.aim],want=Math.atan2(o.x-c.x,-(o.z-c.z))+(c.shy?1.9:0);let d=((want-c.a+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;
        const near=Math.min(BUMP.hw-Math.abs(c.x),-c.z,BUMP.back+c.z)<1.1;if(near&&Math.hypot(c.vx,c.vz)<0.8){d=((Math.atan2(-c.x,c.z+BUMP.back/2)-c.a+Math.PI)%6.2832+6.2832)%6.2832-Math.PI}
        steer=clamp(d*2,-1,1);gas=0.72*(1-0.45*Math.min(1,Math.abs(d)));
      }
      if(c.dizzy>0){gas*=0.2;c.a+=c.whirl*dt}
      const v=Math.hypot(c.vx,c.vz);c.a+=steer*BUMP.turn*dt*Math.min(1,0.35+v/3);c.gas=gas;c.steer=steer;
      const fx=Math.sin(c.a),fz=-Math.cos(c.a);c.vx+=fx*gas*BUMP.acc*dt;c.vz+=fz*gas*BUMP.acc*dt;
      // rubber wheels: rolls forward easily, slides sideways grudgingly
      const f=c.vx*fx+c.vz*fz,sx=c.vx-fx*f,sz=c.vz-fz*f,g=Math.exp(-(c.dizzy>0?1:3.4)*dt),r=Math.exp(-BUMP.acc/BUMP.top*dt);c.vx=fx*f*r+sx*g;c.vz=fz*f*r+sz*g;
      c.x+=c.vx*dt;c.z+=c.vz*dt;const w=wall(c);if(!i&&w>1.6)G.thud={at:G.t,v:w};
    });
    for(let i=0;i<G.cars.length;i++)for(let j=i+1;j<G.cars.length;j++){
      const a=G.cars[i],b=G.cars[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1e-5;if(d>=BUMP.r*2)continue;
      const nx=dx/d,nz=dz/d,push=(BUMP.r*2-d)/2;a.x-=nx*push;a.z-=nz*push;b.x+=nx*push;b.z+=nz*push;
      const va=a.vx*nx+a.vz*nz,vb=b.vx*nx+b.vz*nz,s=va-vb;if(s<=0)continue;
      const kick=s*0.95+0.5;a.vx-=nx*kick;a.vz-=nz*kick;b.vx+=nx*kick;b.vz+=nz*kick;
      const gave=va>-vb;if(s>1.5){const v=gave?b:a;v.dizzy=Math.min(1.1,s*0.14);v.whirl=(nx*Math.cos(v.a)+nz*Math.sin(v.a)>0?1:-1)*s*0.8}
      if(!i&&s>1.2&&b.cool<=0){b.cool=0.5;G.thud={at:G.t,v:s};if(gave){const pts=Math.max(1,Math.round(s*1.15-0.6));G.score+=pts;G.hits++;G.last={pts,at:G.t}}}
    }
    if(G.t>=BUMP.secs)done(G,bumper.settle(G),G.hits+' good hits');
  },
  settle:G=>ladder(G.score,BUMP.marks),
};
