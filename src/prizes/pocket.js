// What the carnival's prizes do once you own them. createPocket(X) keeps the pocket (saved as 'prizes'), runs every prize in the maze and answers
// the few questions game.js asks: does something take this blow, is there something to lift, what does the hint say. X is PRIZE_CTX in game.js.
// No THREE and no page here (src/prizes/view.js draws it), so tools/prize_test.mjs can play it in node.
//
// In a shared game everyone sees a prize at work: {k:'prize',d,op,...} (src/mp/prizes.js) goes to every player, and whatever touches a monster is
// decided by the host. Worn things travel as bits beside the look (WEAR).
import {PRIZES,prizeDef,capOf,WEAR,wearing,FISH,normalizePocket} from './index.js';
import {clamp} from '../lib/math.js';

export const HEAVE={reach:1.2,hold:6,rest:12,range:8,dmg:4,wall:3,bowl:4};   // the strongman: meters, seconds, damage
export const TOOT={fuse:1.6,call:8,ear:13};
export const PIE={speed:7.5,stun:6};
export const PIG={gap:0.95,smell:11,rest:16,speed:4.4};
export const MOON={r:3.4};
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]],CORN_MAX=700,CORN_STEP=0.5;

export function createPocket(X){
  const S=normalizePocket(X.store.get('prizes',null)),r3=v=>Math.round(v*1000)/1000;
  const L={F:null,rush:0,rest:0,hold:null,mirror:false,toots:[],pies:[],faces:new Map(),moons:new Map(),pets:new Map(),jumped:new Map(),fished:new Set(),pop:0,drop:0,warned:0};
  const save=()=>X.store.set('prizes',S),count=id=>S.n[id]|0,has=id=>count(id)>0,on=id=>has(id)&&!!S.on[id];
  const me=()=>X.me(),tell=m=>X.mpSend({k:'prize',d:X.R.depth,...m}),strong=()=>X.strong();
  const spend=id=>{if(--S.n[id]<=0){delete S.n[id];delete S.on[id]}save()};
  // who else is here: every player on this floor as {id,x,z,y,yaw,wear}, you first
  const everyone=()=>{const out=X.P.down||X.P.away?[]:[{id:me(),x:X.P.x,z:X.P.z,y:X.P.y,yaw:X.P.yaw,wear:bits()}];for(const p of X.peers())out.push({id:p.id,x:p.rx,z:p.rz,y:p.ry||0,yaw:p.ryaw,wear:p.wear|0});return out};
  function bits(){
    let b=0;for(const id of ['nose','boater','coat','glow','balloon','pig'])if(on(id))b|=WEAR[id];
    if(S.fish)b|=WEAR.fish;if(L.F&&L.F.cornOn)b|=WEAR.popcorn;if(L.hold)b|=WEAR.heave;return b;
  }

  // ---- the strongman ---------------------------------------------------------------------------------------------------------
  const liftable=s=>s.x>0&&!s.dead&&!(s.down>0)&&!s.gate&&!s.heldBy&&!s.fly&&!X.tooHeavy(s);
  function reach(){   // the monster right in front of you, if you could take hold of it
    const {P,F}=X;if(!strong()||L.hold||L.rest>0||!X.free()||X.F.haunted||X.multilevel())return null;
    const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);let best=null,bd=HEAVE.reach;
    for(const s of F.shades){
      if(!liftable(s))continue;const dx=s.x-P.x,dz=s.z-P.z,d=Math.hypot(dx,dz);
      if(d<bd&&(d<0.3||(dx*fx+dz*fz)/d>0.55)&&X.los(P.x,P.z,s.x,s.z)){bd=d;best=s}
    }
    return best;
  }
  function lift(s){
    const i=X.F.shades.indexOf(s);if(i<0)return false;
    L.hold={s,i,t:HEAVE.hold};s.heldBy=me();s.heldT=0;tell({op:'lift',i});X.sfx('prizeHeave');X.rumble(200,0.6,0.4);X.say('Up it goes! '+X.useLabel()+' to throw it.',2.2);return true;
  }
  /** How far something thrown from (x,z) flies, and whether a wall stopped it. */
  function flight(x,z,dx,dz){
    let k=0;for(let q=0.05;q<=HEAVE.range;q+=0.05){if(X.closed(x+dx*q,z+dz*q))return {k,wall:true};k=q}
    return {k,wall:false};
  }
  // everything standing in the way of a throw
  const alley=(s,x,z,dx,dz,k)=>X.F.shades.filter(o=>{if(o===s||!(o.x>0)||o.dead||o.type===3||o.heldBy)return false;const ox=o.x-x,oz=o.z-z,along=ox*dx+oz*dz;return along>0.1&&along<k+0.5&&Math.abs(ox*dz-oz*dx)<0.55});
  function hurl(){
    const h=L.hold;if(!h)return false;const {P}=X,dx=r3(Math.cos(P.yaw)),dz=r3(Math.sin(P.yaw)),m={op:'throw',i:h.i,x:r3(P.x),z:r3(P.z),dx,dz};
    L.hold=null;L.rest=HEAVE.rest;const f=flight(P.x,P.z,dx,dz),n=alley(h.s,P.x,P.z,dx,dz,f.k).length;
    tell(m);thrown(m,me());X.sfx('prizeHurl');X.rumble(260,0.9,0.7);
    if(n){X.sfx('prizeStrike');X.say(n>1?'STRIKE! '+n+' of them!':'Strike!',2);X.achieve('strike')}
    return true;
  }
  // on every screen: the monster flies. On the host's, it also gets hurt, and so does whatever it lands on
  function thrown(m,by){
    const s=X.F.shades[m.i];if(!s)return;const f=flight(m.x,m.z,m.dx,m.dz),x1=m.x+m.dx*f.k,z1=m.z+m.dz*f.k;
    s.heldBy=null;s.fly={x0:m.x,z0:m.z,x1,z1,t:0,T:0.18+f.k*0.055};
    if(X.MP.guest)return;
    const hit=alley(s,m.x,m.z,m.dx,m.dz,f.k);X.place(s,x1,z1);s.stun=Math.max(s.stun||0,s.fly.T+4);for(const o of hit)o.stun=Math.max(o.stun||0,s.fly.T);
    s.fly.land=()=>{   // the host settles it when it comes down
      X.strike({i:m.i,d:HEAVE.dmg+(f.wall?HEAVE.wall:0),st:4,kb:0},by);
      for(const o of hit)if(!o.dead&&o.x>0)X.strike({i:X.F.shades.indexOf(o),d:HEAVE.bowl,st:3,kb:0.6,dx:m.dx,dz:m.dz},by);
    };
  }
  function drop(line){
    const h=L.hold;if(!h)return;L.hold=null;L.rest=HEAVE.rest/2;h.s.heldBy=null;tell({op:'drop',i:h.i});if(!X.MP.guest)letGo(h.s,X.P);if(line)X.say(line,2);
  }
  function letGo(s,p){s.heldBy=null;if(s.x>0&&!s.dead){X.place(s,p.x+Math.cos(p.yaw)*0.5,p.z+Math.sin(p.yaw)*0.5);s.stun=1.2;s.state=0}}
  function heaveTick(dt){
    L.rest=Math.max(0,L.rest-dt);
    if(L.hold){const s=L.hold.s;L.hold.t-=dt;if(s.dead||s.x<0||s.down>0){L.hold=null;L.rest=HEAVE.rest/2;s.heldBy=null}else if(L.hold.t<=0)drop('It wriggles loose.');else if(!X.free())drop()}
    for(const s of X.F.shades){
      if(s.fly&&(s.fly.t+=dt)>=s.fly.T){if(Math.hypot(s.fly.x1-X.P.x,s.fly.z1-X.P.z)<14)X.sfx('carnThump');const land=s.fly.land;s.fly=null;land?.()}
      if(!s.heldBy)continue;
      const p=s.heldBy===me()?X.P:X.peers().find(q=>q.id===s.heldBy);s.heldT=(s.heldT||0)+dt;
      if(!p||s.heldT>HEAVE.hold+1.5||s.heldBy===me()&&!L.hold){s.heldBy=null;continue}
      if(X.MP.guest)continue;
      s.x=p.x;s.z=p.z;s.stun=Math.max(s.stun||0,0.5);s.state=0;s.calm=Math.max(s.calm||0,1);   // in good hands: it hunts nobody
    }
  }

  // ---- things you use -----------------------------------------------------------------------------------------------------------
  const USE={
    candy(){const {P}=X;if(P.stam>97&&!P.winded&&!L.rush){X.say('You are not even out of breath.',1.6);return false}P.stam=100;P.winded=false;L.rush=5;X.sfx('carnMunch');X.say('Pure sugar. You could run forever.',2);return true},
    cushion(){const {P}=X,m={op:'toot',x:r3(P.x),z:r3(P.z)};tell(m);toot(m);X.sfx('carnReach');X.say('You set it down. Now walk away. Casually.',2);return true},
    pie(){
      const {P}=X,cp=Math.cos(P.pitch),a=[P.x+Math.cos(P.yaw)*0.2,X.eye()-0.08,P.z+Math.sin(P.yaw)*0.2,Math.cos(P.yaw)*cp*PIE.speed+P.vx*0.4,Math.sin(P.pitch)*PIE.speed+1.1,Math.sin(P.yaw)*cp*PIE.speed+P.vz*0.4].map(r3);
      if(X.solidAt(a[0],a[2])){a[0]=r3(P.x);a[2]=r3(P.z)}
      tell({op:'pie',a});L.pies.push(fling(a,true));X.sfx('carnThrow');return true},
    popcorn(){if(X.F.cornOn){X.say('You are already leaving a trail.',1.6);return false}X.F.cornOn=true;X.sfx('carnMunch');X.say('A little hole in the corner of the bag. Perfect.',2.2);return true},
    mirror(){L.mirror=!L.mirror;X.sfx('pick');return true},
    golden(){
      const {F,P}=X;if(X.MP.on&&!X.MP.host&&!X.MP.hostId)return false;
      let best=-1,bd=1e9;(F.sdoors||[]).forEach((D,i)=>{if(D.used||D.kind==='carnival'||X.doorBusy(i))return;const w=F.dist?.[D.ty*F.W+D.tx],d=w>=0?w:Math.hypot(D.x-P.x,D.z-P.z)+50;if(d<bd){bd=d;best=i}});
      if(best<0){X.say(F.sdoors?.some(D=>!D.used&&D.kind==='carnival')?'There is already a striped door on this floor.':'No strange door on this floor to take it. You keep the ticket.',3);X.sfx('seal');return false}
      tell({op:'golden',i:best});stripe(best);X.sfx('prizeGolden');X.say('You tear the ticket. Somewhere close, a door changes its stripes.',4);return true},
    moon(){
      const {P}=X,mine=L.moons.get(me());X.sfx('prizeMoon');
      if(mine){L.moons.delete(me());tell({op:'moon',on:0});X.say('It drifts back into your hands.',1.8)}
      else{const m={x:r3(P.x+Math.cos(P.yaw)*0.45),z:r3(P.z+Math.sin(P.yaw)*0.45)};if(X.solidAt(m.x,m.z)){m.x=r3(P.x);m.z=r3(P.z)}L.moons.set(me(),{...m,t:0});tell({op:'moon',on:1,...m})}
      return true},
  };
  const fling=(a,mine)=>({x:a[0],y:a[1],z:a[2],vx:a[3],vy:a[4],vz:a[5],t:0,mine});
  function toot(m){L.toots.push({x:m.x,z:m.z,t:0,gone:false});if(L.toots.length>8)L.toots.shift()}
  function stripe(i){const D=X.F.sdoors?.[i];if(!D||D.used)return;D.kind=D.look='carnival';D.golden=true;X.redoor()}
  /** Use one: from the quick key, or from the bag. Returns whether anything happened. */
  function use(id=quick()){
    const p=prizeDef(id);if(!p||!has(id)||p.kind!=='use')return false;
    if(!X.ready()||L.hold)return false;
    if(X.archive()){X.say('Not in here.',1.4);return false}
    if(!USE[id]())return false;
    S.quick=id;if(p.spend)spend(id);else save();return true;
  }
  const usable=()=>PRIZES.filter(p=>p.kind==='use'&&has(p.id)).map(p=>p.id);
  function quick(){return has(S.quick)&&S.quick?S.quick:usable()[0]||''}
  function next(){const u=usable();if(u.length<2)return false;S.quick=u[(u.indexOf(quick())+1)%u.length];save();X.sfx('pick');return true}
  /** Put a worn thing on, or take it off. */
  function wear(id){
    const p=prizeDef(id);if(!p||p.kind!=='wear'||!has(id))return false;
    if(S.on[id])delete S.on[id];else{for(const q of PRIZES)if(q.slot===p.slot)delete S.on[q.id];S.on[id]=1}
    save();X.sfx(id==='nose'&&S.on[id]?'prizeHonk':id==='pig'&&S.on[id]?'carnOink':'pick');return true;
  }
  /** The quick key: the dice while the wheel turns for you, else whatever is on top of the pocket. */
  function press(){
    if(X.canReroll()&&has('dice')){spend('dice');X.sfx('carnClatter');X.reroll();X.say('You throw the dice at the wheel. It jumps!',2.6);return true}
    if(!usable().length)return false;return use();
  }
  /** Handed over at the ticket booth. */
  function give(id){
    const p=prizeDef(id);if(!p||count(id)>=capOf(p))return false;
    if(p.kind==='gift')return X.gift(id);
    S.n[id]=count(id)+1;if(p.kind==='wear'&&p.once){for(const q of PRIZES)if(q.slot===p.slot)delete S.on[q.id];S.on[id]=1}
    if(id==='fish')S.fish={water:1,floors:0};if(p.kind==='use'&&!S.quick)S.quick=id;save();X.homeward();return true;
  }

  // ---- things that happen to you ---------------------------------------------------------------------------------------------------
  const nearest=r=>{let b=null,bd=r;for(const s of X.F.shades){if(!(s.x>0)||s.dead||s.type===3||s.heldBy)continue;const d=Math.hypot(s.x-X.P.x,s.z-X.P.z);if(d<bd){bd=d;b=s}}return b};
  /** Something got hold of you. True when the buzzer had other ideas. */
  function touched(s){
    if(!has('buzzer')||X.archive())return false;s=s||nearest(1.35);if(!s)return false;
    spend('buzzer');const dx=s.x-X.P.x,dz=s.z-X.P.z,d=Math.hypot(dx,dz)||1;X.P.inv=Math.max(X.P.inv,1.8);
    X.send([{i:X.F.shades.indexOf(s),d:2,st:5,kb:0.7,dx:r3(dx/d),dz:r3(dz/d)}]);X.spark(s.x,s.z);X.sfx('prizeZap');X.rumble(200,0.4,1);X.say('BZZZT! The joy buzzer gets it first.',2.2);return true;
  }
  /** The mimic has you: the buzzer is the only way out. */
  function grabbed(){if(!has('buzzer'))return false;spend('buzzer');X.P.inv=Math.max(X.P.inv,3);X.sfx('prizeZap');X.rumble(300,0.6,1);X.say('BZZZT! It lets go of your hand. Run!',3);return true}
  function pop(line){spend('balloon');delete S.on.balloon;save();X.sfx('carnPop');X.say(line,1.8)}
  /** Spikes: true when the balloon had you off the ground in time. */
  function spikes(){if(!on('balloon')||X.archive())return false;X.P.vy=4.4;X.P.y=Math.max(X.P.y,0.01);X.P.inv=Math.max(X.P.inv,1.2);pop('The balloon hauls you clear, and pops.');return true}
  /** A blow that really landed. */
  function wounded(){
    drop('You drop it.');
    if(!S.fish||X.archive())return;S.fish.water-=FISH.spill;X.sfx('carnPlop');
    if(S.fish.water>0.02){X.say('The goldfish\'s bag springs a leak.',2);save();return}
    S.fish=null;spend('fish');X.say('The bag is empty. Your goldfish flops into a drain and swims off. Good for him.',4);
  }
  /** A new floor. how: 'down' when you walked there. */
  function floor(how){
    if(L.hold)L.hold=null;L.toots.length=L.pies.length=0;L.faces.clear();L.moons.clear();L.pets.clear();L.mirror=false;
    if(!S.fish||how!=='down'||X.archive())return;
    const key=X.R.seed+'#'+X.R.depth;if(L.fished.has(key))return;L.fished.add(key);S.fish.floors++;
    if(S.fish.floors<FISH.floors){save();return}
    S.fish=null;spend('fish');S.bowl=true;save();X.tickets(FISH.tickets);X.achieve('goldfish');X.sfx('carnTickets',{n:16});X.homeward();
    X.say('Ten floors! Your goldfish has outgrown the bag. He moves into a bowl in your bunk room, and the carnival sends '+FISH.tickets+' tickets.',6);
  }

  // ---- every frame -------------------------------------------------------------------------------------------------------------------
  function piesTick(dt){
    for(let i=L.pies.length-1;i>=0;i--){
      const q=L.pies[i];q.t+=dt;let end=q.t>4,face=false;
      for(let k=0;k<3&&!end;k++){
        const h=dt/3,ox=q.x,oz=q.z;q.vy-=7*h;q.x+=q.vx*h;q.y+=q.vy*h;q.z+=q.vz*h;
        if(q.y>X.roof(q.x,q.z)-0.05){q.y=X.roof(q.x,q.z)-0.05;q.vy=-Math.abs(q.vy)*0.2}
        for(const s of X.F.shades)if(!end&&s.x>0&&!s.dead&&!s.heldBy&&q.y<1.15&&Math.hypot(s.x-q.x,s.z-q.z)<0.36+(s.rad||0)*0.6){
          end=face=true;L.faces.set(s,PIE.stun);if(q.mine){X.send([{i:X.F.shades.indexOf(s),d:0.5,st:PIE.stun,kb:0}]);X.say('Right in the kisser.',1.6)}
        }
        if(q.mine)for(const p of X.peers())if(!end&&Math.abs(q.y-(p.ry||0)-0.6)<0.6&&Math.hypot(p.rx-q.x,p.rz-q.z)<0.3){end=face=true;tell({op:'splat',to:p.id})}
        if(!end&&(q.y<=0.03||X.solidAt(q.x,q.z))){end=true;if(X.solidAt(q.x,q.z)){q.x=ox;q.z=oz}}
      }
      if(end){L.pies.splice(i,1);if(!face)X.splat(q.x,0,q.z);if(Math.hypot(q.x-X.P.x,q.z-X.P.z)<12)X.sfx('carnSplat')}
    }
    for(const [s,t] of L.faces)if(t-dt<=0||s.dead||s.x<0)L.faces.delete(s);else L.faces.set(s,t-dt);
  }
  // the cushion goes off, and everything in earshot drops what it is doing
  function tootsTick(dt){
    for(let i=L.toots.length-1;i>=0;i--){
      const q=L.toots[i];q.t+=dt;
      if(!q.gone&&q.t>=TOOT.fuse){q.gone=true;const d=Math.hypot(q.x-X.P.x,q.z-X.P.z);X.sfx('prizeToot',{v:clamp(1.1-d/16,0.12,1)})}
      if(q.t>TOOT.fuse+TOOT.call+3)L.toots.splice(i,1);
    }
  }
  /** Host: true when this monster is busy with a cushion this frame. */
  function lured(s,dt){
    if(s.heldBy)return true;
    const q=L.toots.find(q=>q.gone&&q.t<TOOT.fuse+TOOT.call&&Math.hypot(q.x-s.x,q.z-s.z)<TOOT.ear);if(!q||X.tooHeavy(s))return false;
    s.state=0;s.calm=Math.max(s.calm||0,0.5);s.frozen=false;if(Math.hypot(q.x-s.x,q.z-s.z)>0.45)X.go(s,q.x,q.z,dt,2.6);else s.face=(s.face||0)+dt*1.4;return true;
  }
  // popcorn falls behind whoever has a hole in their bag
  function cornTick(){
    const F=X.F,corn=F.corn||=[],at=F.cornAt||=new Map();
    for(const p of everyone()){
      if(!wearing(p.wear,'popcorn')||p.y>0.05)continue;const q=at.get(p.id);
      if(q&&Math.hypot(p.x-q[0],p.z-q[1])<CORN_STEP)continue;at.set(p.id,[p.x,p.z]);if(corn.length<CORN_MAX)corn.push([p.x-Math.cos(p.yaw)*0.12,p.z-Math.sin(p.yaw)*0.12]);
    }
  }
  // ---- the pig: he walks where you walked, unless he smells a gem
  function trail(pig,p){const last=pig.crumbs.at(-1);if(!last||Math.hypot(last[0]-p.x,last[1]-p.z)>0.18){pig.crumbs.push([p.x,p.z,p.y]);if(pig.crumbs.length>90)pig.crumbs.shift()}}
  function sniff(pig){   // the nearest gem by the way he would have to run, or null
    const {F}=X,{W,H,g}=F,start=Math.floor(pig.z)*W+Math.floor(pig.x),want=new Map();
    for(const it of F.items)if(it.type==='gem'&&!it.got&&!(it.y>0.4))want.set(Math.floor(it.z)*W+Math.floor(it.x),it);
    if(!want.size)return null;const prev=new Map([[start,-1]]);let ring=[start];
    for(let n=0;n<=PIG.smell&&ring.length;n++){
      const out=[];for(const i of ring){
        if(want.has(i)){const path=[];for(let j=i;j!==start;j=prev.get(j))path.push([j%W+0.5,Math.floor(j/W)+0.5]);path.reverse();const it=want.get(i);path.push([it.x,it.z]);return {it,path}}
        for(const [dx,dz] of DIRS){const x=i%W+dx,z=Math.floor(i/W)+dz,j=z*W+x;if(x<0||z<0||x>=W||z>=H||g[j]!==0||F.pocketMask?.[j]||prev.has(j))continue;prev.set(j,i);out.push(j)}
      }
      ring=out;
    }
    return null;
  }
  function pigTick(p,dt,mine){
    let q=L.pets.get(p.id);if(!q)L.pets.set(p.id,q={x:p.x,z:p.z,y:p.y,yaw:p.yaw,speed:0,crumbs:[],rest:4,job:null,oink:6});
    trail(q,p);const away=Math.hypot(q.x-p.x,q.z-p.z);let to=null;
    if(away>12){q.x=p.x;q.z=p.z;q.crumbs.length=0;q.job=null}
    q.rest-=dt;q.oink-=dt;if(mine&&q.oink<=0){q.oink=14+Math.random()*18;if(!q.job)X.sfx('carnOink',{v:0.45})}
    if(mine&&!q.job&&q.rest<=0&&!X.multilevel()){q.rest=2;const s=sniff(q);if(s&&s.path.length>1){q.job=s;X.sfx('carnOink');if(L.warned<2){L.warned++;X.say('Your pig has smelled something.',2)}}}
    if(q.job){
      if(q.job.it.got||X.solidAt(q.job.path[0][0],q.job.path[0][1])){q.job=null;q.rest=PIG.rest/2}
      else{to=q.job.path[0];if(Math.hypot(to[0]-q.x,to[1]-q.z)<0.12){q.job.path.shift();if(!q.job.path.length){X.collect(q.job.it);q.job=null;q.rest=PIG.rest;q.home=true;to=null}else to=q.job.path[0]}}
    }
    if(!q.job&&q.home){   // back the way he can see, or straight to your heels when you have moved on
      const s=route(q,p);if(!s||s.length<2){q.home=false;q.crumbs=[[p.x,p.z,p.y]]}else to=s[0];
    }else if(!q.job&&away>PIG.gap&&q.crumbs.length){to=q.crumbs[0];while(q.crumbs.length>1&&Math.hypot(to[0]-q.x,to[1]-q.z)<0.14){q.crumbs.shift();to=q.crumbs[0]}}
    let v=0;if(to){const dx=to[0]-q.x,dz=to[1]-q.z,d=Math.hypot(dx,dz);v=q.job||q.home?PIG.speed:Math.min(PIG.speed*1.4,1.2+Math.max(0,away-PIG.gap)*5);const st=Math.min(d,v*dt);if(d>1e-3){q.x+=dx/d*st;q.z+=dz/d*st;const a=Math.atan2(dz,dx);q.yaw+=Math.atan2(Math.sin(a-q.yaw),Math.cos(a-q.yaw))*Math.min(1,dt*10)}if(!q.job&&!q.home)q.y+=((to[2]??0)-q.y)*Math.min(1,dt*8)}
    q.speed+=((v?Math.min(1,v/3):0)-q.speed)*Math.min(1,dt*8);
  }
  function route(q,p){   // tile centers from him to you
    const {W,H,g}=X.F,a=Math.floor(q.z)*W+Math.floor(q.x),b=Math.floor(p.z)*W+Math.floor(p.x);if(a===b)return null;const prev=new Map([[b,-1]]);let ring=[b];
    for(let n=0;n<26&&ring.length;n++){const out=[];for(const i of ring)for(const [dx,dz] of DIRS){const x=i%W+dx,z=Math.floor(i/W)+dz,j=z*W+x;if(x<0||z<0||x>=W||z>=H||g[j]!==0||prev.has(j))continue;prev.set(j,i);if(j===a){const path=[];for(let c=prev.get(a);c!==-1;c=prev.get(c))path.push([c%W+0.5,Math.floor(c/W)+0.5]);return path}out.push(j)}ring=out}
    return null;
  }
  function petsTick(dt){
    const seen=new Set();for(const p of everyone())if(wearing(p.wear,'pig')){seen.add(p.id);pigTick(p,dt,p.id===me())}
    for(const id of L.pets.keys())if(!seen.has(id))L.pets.delete(id);
  }
  // a clown nose honks at the top of every jump, yours or a friend's
  function honks(){for(const p of everyone()){const up=p.y>0.12,was=L.jumped.get(p.id);if(up&&!was&&wearing(p.wear,'nose'))X.sfx('prizeHonk',{v:clamp(1-Math.hypot(p.x-X.P.x,p.z-X.P.z)/13,0,1)});L.jumped.set(p.id,up)}}
  function tick(dt){
    const {P,F}=X;if(!F)return;
    if(L.F!==F){L.F=F;L.jumped.clear()}
    heaveTick(dt);tootsTick(dt);piesTick(dt);cornTick();petsTick(dt);honks();
    for(const m of L.moons.values())m.t+=dt;
    if(P.down||P.away){L.mirror=false;return}
    if(L.rush>0){L.rush=Math.max(0,L.rush-dt);P.stam=100;P.winded=false}
    if(moonNear(P.x,P.z)&&!P.inSafe&&P.fuel>0)P.fuel=Math.min(100,P.fuel+X.burn()*dt);
    if(S.fish&&P.inSafe&&S.fish.water<1){S.fish.water=Math.min(1,S.fish.water+FISH.fill*dt);if(S.fish.water===1){save();X.say('The goldfish\'s bag is full again.',1.8)}}
    if(on('balloon')){   // a long drop, at a stroll
      if(P.y>0.85&&P.vy<-1.1){P.vy=-1.1;L.drop=1}else if(L.drop&&P.y<=0.02||L.drop&&P.vy===0){L.drop=0;pop('The balloon sets you down, and pops.')}
    }
    if(L.hold){P.vx*=1-Math.min(1,dt*1.6);P.vz*=1-Math.min(1,dt*1.6)}   // heavy
  }
  const moonNear=(x,z)=>[...L.moons.values()].some(m=>Math.hypot(m.x-x,m.z-z)<MOON.r&&X.los(m.x,m.z,x,z));

  // ---- the network ---------------------------------------------------------------------------------------------------------------------
  const num=(...a)=>a.every(Number.isFinite);
  function net(m,from,p){
    const s=Number.isInteger(m.i)?X.F.shades[m.i]:null;
    if(m.op==='lift'){if(s&&!X.tooHeavy(s)&&!s.heldBy&&Math.hypot(s.x-p.x,s.z-p.z)<3){s.heldBy=from;s.heldT=0}}
    else if(m.op==='throw'){if(s&&s.heldBy===from&&num(m.x,m.z,m.dx,m.dz)&&Math.abs(Math.hypot(m.dx,m.dz)-1)<0.05&&Math.hypot(m.x-p.x,m.z-p.z)<3)thrown(m,from)}
    else if(m.op==='drop'){if(s&&s.heldBy===from){s.heldBy=null;if(!X.MP.guest)letGo(s,p)}}
    else if(m.op==='toot'){if(num(m.x,m.z))toot(m)}
    else if(m.op==='pie'){if(Array.isArray(m.a)&&m.a.length===6&&num(...m.a)&&L.pies.length<24)L.pies.push(fling(m.a,false))}
    else if(m.op==='splat'){if(m.to===me()){X.cream();X.say((p.name||'A friend')+' got you with a pie!',2.4)}}
    else if(m.op==='golden'){if(Number.isInteger(m.i)&&!X.doorBusy(m.i)){stripe(m.i);if(!m.quiet)X.say((p.name||'A friend')+' tore a golden ticket.',2.6)}}
    else if(m.op==='moon'){if(m.on&&num(m.x,m.z))L.moons.set(from,{x:m.x,z:m.z,t:0});else L.moons.delete(from)}
  }

  // ---- words ---------------------------------------------------------------------------------------------------------------------------
  /** The hint in the middle of the screen, or ''. */
  function prompt(){
    if(X.canReroll()&&has('dice'))return X.quickLabel()+': throw your loaded dice at the wheel';
    if(L.hold)return X.useLabel()+': throw it';
    const s=!X.busyHands()&&reach();return s?X.useLabel()+': lift it':'';
  }
  /** The use button: true when it lifted or threw something. */
  function act(){if(L.hold)return hurl();if(X.busyHands())return false;const s=reach();return s?lift(s):false}
  function line(){
    const q=quick(),out=[],p=q&&prizeDef(q);if(L.hold)return '';
    if(p)out.push((X.quickLabel()?X.quickLabel()+' · ':'')+p.name+(p.spend?' ×'+count(q):q==='moon'&&L.moons.has(me())?' (call it back)':''));
    if(S.fish)out.push('Goldfish '+S.fish.floors+'/'+FISH.floors+' · water '+Math.round(S.fish.water*100)+'%');
    if(strong()&&L.rest>0)out.push('Arms ready in '+Math.ceil(L.rest));
    return out.join('<br>');
  }
  /** What the bag shows: every prize you have, with what pressing it does. */
  const bag=()=>PRIZES.filter(p=>has(p.id)||p.id==='tonic'&&strong()).map(p=>({id:p.id,name:p.name,line:p.line,n:p.id==='tonic'?1:count(p.id),on:on(p.id),quick:quick()===p.id,
    act:p.kind==='use'?p.id==='mirror'?(L.mirror?'Put it down':'Hold it up'):p.id==='moon'?(L.moons.has(me())?'Call it back':'Set it down'):'Use one':p.kind==='wear'?(p.id==='pig'?(on(p.id)?'Send him home':'Bring him along'):on(p.id)?'Take it off':p.id==='balloon'?'Tie it on':'Put it on'):'',
    note:p.kind==='auto'?'Works by itself.':p.kind==='home'?(p.id==='pass'?'Show it at the gate.':p.id==='bear'?'Waiting in your bunk room.':'Waiting in the lobby.'):p.id==='tonic'?'Already in your blood.':''}));
  return {S,L,count,has,on,bits,use,press,next,quick,wear,give,touched,grabbed,spikes,wounded,floor,tick,lured,reach,act,hurl,prompt,line,bag,net,moonNear,flight,
    holding:()=>!!L.hold,mirror:()=>L.mirror&&has('mirror'),ownedHome:()=>({bear:has('bear'),organ:has('organ'),fish:S.bowl})};
}
