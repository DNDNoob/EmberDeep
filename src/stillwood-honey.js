import * as THREE from 'three';
import {beeModel,disposeModel,group as modelGroup,honeyBearModel,honeyLootModel,mesh,queenBeeModel} from './assets/creatures.js';
import {TAU,clamp,lerp} from './lib/math.js';
import {hashStr,mulberry32} from './lib/rng.js';
import {lamp} from './lib/materials.js';
import {spotted} from './room-mobs.js';
import {speak} from './npc-voice.js';

const WORKER_SCALE=1.35;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const ahead=(p,a,r)=>({x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r});
const hash=s=>{const h=hashStr(s);return (h^(h>>>16))>>>0};

export const honeyApiary=(seed,key)=>hash(seed+'/honey/'+key)%100<28;

export function beeSenseTarget(floor,seed,depth){
  const targets=[];
  if(floor.exit)targets.push({kind:'exit',item:floor.exit});
  const shards=floor.items.filter(item=>item.type==='shard'&&!item.got);
  if(shards.length)targets.push({kind:'shard',item:shards[hash(seed+'/lens/shard/'+depth)%shards.length]});
  if(floor.safe)targets.push({kind:'sanctuary',item:floor.safe});
  return targets[hash(seed+'/lens/'+depth)%targets.length]??null;
}

const MARKS={hive:['#ffce77','HIVE'],exit:['#fcdb65','EXIT'],shard:['#7defff','SHARD'],sanctuary:['#a9ffba','SANCTUARY']};
export function senseMarker(kind){
  const image=document.createElement('canvas');image.width=256;image.height=128;
  const ctx=image.getContext('2d'),[color,label]=MARKS[kind];
  ctx.translate(128,42);
  ctx.fillStyle='#17160be8';ctx.beginPath();ctx.roundRect(-91,22,182,37,12);ctx.fill();
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=4;ctx.lineJoin='round';
  ctx.shadowColor=color;ctx.shadowBlur=11;
  ctx.beginPath();
  if(kind==='hive'){for(let i=0;i<6;i++){const a=i*TAU/6;ctx.lineTo(Math.cos(a)*20,Math.sin(a)*18)}ctx.closePath()}
  else if(kind==='exit'){ctx.roundRect(-14,-25,28,45,6);ctx.moveTo(3,-1);ctx.lineTo(8,-1)}
  else if(kind==='shard'){ctx.moveTo(0,-25);ctx.lineTo(14,-3);ctx.lineTo(0,20);ctx.lineTo(-13,-3);ctx.closePath()}
  else{ctx.moveTo(-18,-20);ctx.lineTo(18,-20);ctx.lineTo(16,6);ctx.quadraticCurveTo(10,15,0,21);ctx.quadraticCurveTo(-10,15,-16,6);ctx.closePath();ctx.moveTo(-7,-3);ctx.lineTo(7,-3);ctx.moveTo(0,-10);ctx.lineTo(0,6)}
  ctx.stroke();
  ctx.shadowBlur=0;ctx.font='bold 24px sans-serif';ctx.textAlign='center';ctx.fillText(label,0,50);
  const map=new THREE.CanvasTexture(image);map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map,depthTest:false,depthWrite:false,fog:false,toneMapped:false});
  const sprite=new THREE.Sprite(material);sprite.renderOrder=995;sprite.visible=false;
  return sprite;
}

const clear=(from,to,open)=>{
  const steps=Math.ceil(dist(from,to)/0.72);
  for(let i=1;i<steps;i++)if(!open(from.x+(to.x-from.x)*i/steps,from.z+(to.z-from.z)*i/steps))return false;
  return true;
};
const modes=['idle','chase','bear','swarm','queen','bear-loot','queen-loot','done','companion'];
const FRIEND_LINES=[
  "I'm so lucky to have a friend like you.",
  'I know these woods pretty well. I still get surprised by what I find.',
  'The best thing about honey is having someone to share it with.',
  'I used to take this path alone. I like it better this way.',
  'Listen to those birds. Sounds like the woods are settling down.',
  'If I fall behind, I probably stopped to smell the flowers.',
];

export function createHoneyEncounter(parent,{seed,o,ground,lootGround=ground,open,airVisible,report,onDeath}){
  const S={mode:'idle',timer:0,t:0,bear:{x:0,y:0,z:0,yaw:0,hp:6},queen:{x:0,y:0,z:0,yaw:0,hp:5},
    workers:[],glob:null,rooted:0,grab:null,fall:false,shock:0,cooldown:0,seen:new Set(),pose:null};
  const group=modelGroup(parent),workers=[];
  let bear,queen,glob,loot,shirt,glasses,jar,home,lootAt,dodgeTarget,swarmCenter,stingI=0,wingBeat=0;
  let paw=0,spit=0,queenPhase='hunt',queenTimer=0,queenFrom,damageLock=0,stung=false;
  const friendRandom=mulberry32(hash(seed+'/bear-friend'));
  let reunited=false,greeted=false,friendPace=0,friendTalkAt=0,friendTalkUntil=0,friendLine='',lastFriendLine=-1;
  let friendGoal=null,friendGap=Infinity,friendStalled=0;
  const hiveMarks=[];
  const hurt=()=>{
    if(damageLock>0)return false;
    damageLock=0.72;o.hurtFx?.();o.rumble?.(180,0.65,0.35);
    if(o.damage?.()){onDeath();return true}
    return false;
  };
  const voice=(angry)=>{o.snd('honeyVoice',{angry})};
  const build=()=>{
    if(bear)return;
    bear=honeyBearModel();queen=queenBeeModel(WORKER_SCALE);group.add(bear,queen);
    for(let i=0;i<5;i++){
      const m=beeModel();m.scale.setScalar(WORKER_SCALE);group.add(m);workers.push(m);
      S.workers.push({x:0,y:0,z:0,yaw:0});
    }
    glob=mesh(group,new THREE.SphereGeometry(1,12,8),lamp({color:0xeea022,roughness:0.86,emissive:0x914108,emissiveIntensity:0.43}),0,0,0,0.2,0.16,0.2);
    loot=honeyLootModel();group.add(loot);
    [shirt,jar,glasses]=loot.children;glasses.position.y=0;
  };
  const walkGoal=(p,target)=>{
    if(p.detour&&dist(p,p.detour)>0.32&&open(p.detour.x,p.detour.z)&&clear(p,p.detour,open))return p.detour;
    p.detour=null;
    const angle=bearing(p,target),length=Math.min(dist(p,target),2.6);
    const next=ahead(p,angle,length);
    if(open(next.x,next.z)&&clear(p,next,open))return target;
    let best=null;
    for(const offset of [0.82,-0.82,1.43,-1.43,1.98,-1.98,2.64,-2.64]){
      const q=ahead(p,angle+offset,2.4);
      if(open(q.x,q.z)&&clear(p,q,open)&&(!best||dist(q,target)<dist(best,target)))best=q;
    }
    if(best)p.detour=best;
    return best??target;
  };
  const move=(p,target,speed,dt,air=false)=>{
    const goal=air?target:walkGoal(p,target);
    const a=bearing(p,goal),d=Math.min(dist(p,goal),speed*dt);
    if(!d)return;
    const currentOpen=air||open(p.x,p.z);
    if(!currentOpen){
      // A streamed-in trunk can tighten its collision radius around the bear.
      // Recover by walking to the nearest open point before resuming pathing.
      for(const radius of [0.45,0.9,1.5,2.4]){
        for(let i=0;i<12;i++){
          const heading=a+i*TAU/12,q=ahead(p,heading,radius);
          if(!open(q.x,q.z))continue;
          const step=ahead(p,heading,d);
          p.x=step.x;p.z=step.z;p.yaw=heading;p.detour=q;return;
        }
      }
      return;
    }
    for(const turn of [0,0.65,-0.65,1.3,-1.3,2.3,-2.3]){
      const next=ahead(p,a+turn,d);
      if(air||open(next.x,next.z)){p.x=next.x;p.z=next.z;p.yaw=a+turn;return}
    }
  };
  function start(body,hives,dir,friend){
    if(friend){
      const heading=Math.atan2(dir[0],dir[2]);
      const candidates=[4.75,3.6,5.9,7.4].flatMap(radius=>
        [0.36,-0.55,0.92,-1.12,1.62,-1.8,2.46,-2.46,Math.PI].map(offset=>ahead(body,heading+offset,radius)))
        .filter(p=>open(p.x,p.z));
      const p=candidates.find(p=>clear(p,body,open))??candidates[0];
      if(!p)return;
      reunited=true;build();
      friendTalkAt=S.t+0.85;
      Object.assign(S.bear,p,{yaw:bearing(p,body),y:ground(p.x,p.z)});
      if(friend==='glasses-pending')drop('queen',p);
      else S.mode='companion';
      return;
    }
    for(const site of hives){
      if(!honeyApiary(seed,site.key)||dist(site,body)>33)continue;
      const a0=hash(seed+'/'+site.key)/0x100000000*TAU;
      for(let i=0;i<12;i++){
        const p=ahead(site,a0+i*2.4,9+i%4*2);
        const d=dist(p,body);
        if(Math.hypot(p.x,p.z)<12||d<13||d>27||!open(p.x,p.z))continue;
        home={x:site.x,z:site.z};Object.assign(S.bear,p,{yaw:a0,y:ground(p.x,p.z)});
        S.mode='chase';S.timer=0;build();return;
      }
    }
  }
  function drop(kind,p){
    lootAt={x:p.x,z:p.z};S.mode=kind+'-loot';S.timer=0;
    S.glob=null;S.rooted=0;
  }
  function engageQueen(p){
    S.mode='queen';queenPhase='hunt';queenTimer=1.1;
    const q=ahead(p,bearing(p,swarmCenter),5.8);
    const y=ground(q.x,q.z)+4.2;
    Object.assign(S.queen,q,{y,yaw:bearing(q,p)});o.noise(0.9,0.1,178,0.73);
  }
  function aim(body,eye,dir){
    if(S.mode==='idle'||S.mode==='done'||S.mode==='companion'||S.grab)return '';
    if(S.mode.endsWith('-loot'))return dist(body,lootAt)<1.5&&spotted(eye,dir,[lootAt.x,lootGround(lootAt.x,lootAt.z)+0.58,lootAt.z],2.35,0.6)?'loot':'';
    const target=(q,dy,reach,dot,air=false)=>spotted(eye,dir,[q.x,q.y+dy,q.z],reach,dot)&&
      (air&&airVisible?airVisible(eye,q):clear(eyePoint(eye),q,open));
    if(S.mode==='queen')return target(S.queen,0,4.2,0.78,true)?'queen':'';
    const sw=S.mode==='chase'&&S.workers.some(p=>target(p,0,3.95,0.89,true));
    const br=(S.mode==='chase'||S.mode==='bear')&&target(S.bear,1.36,3.1,0.84);
    return br?'bear':sw?'swarm':'';
  }
  const eyePoint=eye=>({x:eye[0],z:eye[2]});
  function attack(which,body){
    S.cooldown=0.38;
    if(which==='loot'){
      const bearReward=S.mode==='bear-loot';
      o.honeyReward?.(bearReward?'bear':'queen');S.mode=bearReward?'done':'companion';S.pose=null;S.timer=0;return;
    }
    if(which==='bear'){
      if(S.mode==='chase'){S.mode='bear';S.timer=0.83;S.shock=1.55;S.bear.detour=null;voice(true)}
      if(--S.bear.hp<=0){drop('bear',S.bear);o.noise(0.31,0.13,210,0.86);return}
      o.noise(0.15,0.105,385,0.86);S.shock=Math.max(0.3,S.shock);return;
    }
    if(which==='swarm'){
      S.mode='swarm';swarmCenter={x:body.x,z:body.z};stingI=0;stung=false;S.timer=0.38;
      o.noise(0.33,0.11,560,0.8);return;
    }
    if(which==='queen'){
      o.noise(0.14,0.12,510,0.83);
      if(--S.queen.hp<=0){
        const p=clear(body,S.queen,open)&&open(S.queen.x,S.queen.z)?S.queen:body;
        drop('queen',p);S.bear.detour=null;o.honeyReward?.('gift');
        o.tone(180,0.48,'triangle',0.095,0,-108);
      }
    }
  }
  function friendStep(dt,body,eye,dir,shelter){
    const b=S.bear,d=dist(b,body);
    const speed=Math.hypot(body.vx,body.vz);
    const ox=b.x,oz=b.z;
    const canSeeBear=()=>airVisible?airVisible(eye,{x:b.x,y:ground(b.x,b.z)+1.3,z:b.z}):clear(b,body,open);
    if(shelter||d<7||!friendGoal||dist(friendGoal,body)>4||d<friendGap-0.8){
      friendGoal={x:body.x,z:body.z};friendGap=d;friendStalled=0;
    }else friendStalled+=dt;
    let rejoined=false;
    if(shelter)b.detour=null;
    else if(d>3.1){
      const facing=Math.atan2(dir[0],dir[2]);
      const trailing=speed>0.6?Math.atan2(body.vx,body.vz)+Math.PI:bearing(body,b);
      const nearby=[2.6,3.8].flatMap(radius=>[0.25,-0.55,0.95,-0.95,1.65,-1.65,Math.PI]
        .map(offset=>ahead(body,trailing+offset,radius)));
      const safe=nearby.find(p=>open(p.x,p.z)&&clear(p,body,open))??nearby.find(p=>open(p.x,p.z));
      const target=safe??body;
      if(!S.fall&&safe&&(d>62||d>8&&friendStalled>2.8&&!canSeeBear())){
        const behind=nearby.find(p=>Math.cos(bearing(body,p)-facing)<-0.4&&open(p.x,p.z))??target;
        Object.assign(b,behind,{yaw:bearing(behind,body),detour:null});
        friendStalled=0;rejoined=true;
      }else move(b,target,clamp(2.2+speed*0.78+(d-3.1)*0.55,2.7,12.4),dt);
    }else{
      b.detour=null;
      const angle=bearing(b,body)-b.yaw;
      b.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*5);
    }
    const pace=rejoined?0:clamp(Math.hypot(b.x-ox,b.z-oz)/Math.max(dt,0.001)/6,0,1);
    friendPace=lerp(friendPace,pace,Math.min(1,dt*8));
    if(shelter||S.fall||S.t<friendTalkAt||dist(b,body)>(greeted?6.5:4.8))return;
    const y=ground(b.x,b.z);
    if(Math.abs(body.y-y)>2.2||!canSeeBear())return;
    if(!greeted){
      greeted=true;
      friendLine=reunited?'There you are! I remember what you did for me. Mind if I come along?':
        'Thank you for saving me! I saved a jar of honey for you.';
    }else{
      let i=0;
      if(lastFriendLine>=0){
        i=Math.floor(friendRandom()*(FRIEND_LINES.length-1));
        if(i>=lastFriendLine)i++;
      }
      friendLine=FRIEND_LINES[i];lastFriendLine=i;
    }
    voice(false);speak(friendLine,{speaker:'honey_runner',pos:b});
    friendTalkUntil=S.t+4.6;
    friendTalkAt=S.t+12+friendRandom()*13;
  }
  const friendly=()=>S.mode==='queen-loot'||S.mode==='companion';
  function bearStep(dt,body,eye,dir,shelter){
    const b=S.bear,d=dist(b,body);
    if(friendly()){friendStep(dt,body,eye,dir,shelter);return}
    if(S.mode==='chase'||S.mode==='swarm'||S.mode==='queen'){
      const a=bearing(home,b)+(S.mode==='chase'?0.91:1.2);
      move(b,ahead(home,a,12+3*Math.sin(S.t*0.46)),S.mode==='chase'?(d<6?1.6:3.7):4.35,dt);
      return;
    }
    if(S.mode!=='bear')return;
    if(d>29){S.mode='chase';S.timer=0;S.bear.hp=6;S.glob=null;paw=spit=0;return}
    b.yaw=bearing(b,body);
    if(paw>0||spit>0){
      const last=paw,lastSpit=spit;
      paw=Math.max(0,paw-dt);spit=Math.max(0,spit-dt);
      if(last>0.23&&paw<=0.23&&!shelter&&d<1.78&&Math.abs(body.y-b.y)<1.2&&clear(b,body,open))return hurt();
      if(lastSpit>0.29&&spit<=0.29){
        const from={...ahead(b,b.yaw,0.47),y:b.y+1.69};
        const travel=Math.max(0.26,dist(from,body)/9);
        const target={x:body.x+body.vx*0.17,z:body.z+body.vz*0.17,y:body.y+0.81};
        S.glob={...from,vx:(target.x-from.x)/travel,vz:(target.z-from.z)/travel,vy:(target.y-from.y)/travel+6*travel,t:0};
      }
      return;
    }
    if(S.timer<=0&&!shelter&&clear(b,body,open)){
      if(d<1.85&&Math.abs(body.y-b.y)<1.3){
        paw=0.67;S.timer=1.38;o.noise(0.19,0.085,280,0.7);return;
      }
      if(d<11){S.timer=2.52;spit=0.59;voice(true);return}
    }
    if(d>1.32)move(b,body,d>4?3.38:2.65,dt);
  }
  function queenStep(dt,body,shelter){
    const q=S.queen,d=dist(q,body);
    queenTimer-=dt;
    if(queenPhase==='carry'){
      const g=S.grab;
      const next=ahead(body,g.dir,dt*2.25);
      if(open(next.x,next.z)){body.x=next.x;body.z=next.z}
      const lift=clamp((1.4-queenTimer)/1.4,0,1);
      body.y=Math.max(g.y,ground(body.x,body.z))+6.2*lift;
      Object.assign(q,{x:body.x,y:body.y+2.05,z:body.z});q.yaw=g.dir;
      if(queenTimer<=0){
        const toss=ahead({x:0,z:0},g.dir,5.7);
        body.vx=toss.x;body.vz=toss.z;body.vy=-2.3;body.airSpeed=4.4;
        S.grab=null;S.fall=true;queenPhase='recover';queenTimer=2.9;
      }
      return;
    }
    if(queenPhase==='windup'){
      q.yaw=bearing(q,dodgeTarget);
      if(queenTimer<=0){queenPhase='dive';queenTimer=0.74}
      return;
    }
    if(queenPhase==='dive'){
      move(q,dodgeTarget,12.5,dt,true);
      q.y=lerp(q.y,dodgeTarget.y+1.4,Math.min(1,dt*9));
      if(!shelter&&d<0.95&&Math.abs(q.y-body.y-1.4)<0.75&&clear(q,body,open)){
        queenPhase='carry';queenTimer=1.4;S.grab={dir:bearing(queenFrom,dodgeTarget),y:body.y};
        body.vx=body.vy=body.vz=0;o.rumble?.(300,0.55,0.3);return;
      }
      if(queenTimer<=0){queenPhase='recover';queenTimer=2.5}
      return;
    }
    const a=bearing(body,q)+dt*(queenPhase==='recover'?0.68:1.15);
    move(q,ahead(body,a,queenPhase==='recover'?2.55:4.3),queenPhase==='recover'?2.2:6.2,dt,true);
    const height=(queenPhase==='recover'?1.36:2.42)+Math.sin(S.t*3.3)*0.19;
    q.y=lerp(q.y,body.y+height,Math.min(1,dt*4));
    q.yaw=bearing(q,body);
    if(queenTimer<=0&&d<8&&!shelter&&clear(q,body,open)){
      queenPhase='windup';queenTimer=0.92;dodgeTarget={x:body.x,y:body.y,z:body.z};queenFrom={...q};
      o.noise(0.43,0.1,290,0.9);
    }
  }
  function updateWorkers(dt,body,shelter){
    if(S.mode==='chase'){
      const b=S.bear;
      for(let i=0;i<S.workers.length;i++){
        const a=b.yaw+Math.PI+Math.sin(S.t*4+i)*0.6+(i-2)*0.25,p=S.workers[i];
        const q=ahead(b,a,1.55+i*0.32);
        Object.assign(p,q,{y:b.y+1.3+Math.sin(S.t*5.5+i*1.4)*0.31+i*0.13,yaw:bearing(q,b),dead:0});
      }
    }else if(S.mode==='swarm'){
      for(let i=stingI;i<S.workers.length;i++){
        const p=S.workers[i];
        const target=i===stingI?body:ahead(body,S.t*4+i*TAU/S.workers.length,1.7+i*0.16);
        move(p,target,i===stingI?15:8.3,dt,true);p.y+=(body.y+1.37-p.y)*Math.min(1,dt*10);
      }
      if(S.timer<=0){
        const p=S.workers[stingI];
        if(!stung&&!shelter&&dist(body,p)<2.8&&clear(p,body,open)){
          stung=true;if(hurt())return true;
        }
        p.dead=S.t;
        o.noise(0.12,0.063,620,0.72);stingI++;S.timer=0.15;
        if(stingI>=S.workers.length)engageQueen(body);
      }
    }
    return false;
  }
  function render(){
    if(!bear)return;
    const {mode,bear:b,queen:q}=S,t=S.t;
    bear.visible=mode!=='idle'&&mode!=='done';
    bear.position.set(b.x,b.y,b.z);bear.rotation.y=b.yaw;
    const speech=friendly()&&t<friendTalkUntil,offer=speech&&!reunited&&lastFriendLine<0?Math.sin(Math.PI*clamp((friendTalkUntil-t)/4.6,0,1)):0;
    bear.userData.pose(t,friendly()?friendPace:mode==='bear-loot'?0:mode==='bear'&&paw>0?0.06:0.82,mode==='bear'||mode==='bear-loot',
      paw?Math.sin(Math.PI*paw/0.67):0,mode==='bear-loot'?1:0,mode==='chase'||mode==='bear'||offer>0,spit/0.59,offer,speech);
    queen.visible=mode==='queen';
    queen.position.set(q.x,q.y,q.z);queen.rotation.set(queenPhase==='dive'?0.25:0,q.yaw,Math.sin(t*5)*0.13);
    queen.userData.pose(t*0.84);
    for(let i=0;i<workers.length;i++){
      const p=S.workers[i],m=workers[i];
      const falling=p.dead&&mode!=='chase'?t-p.dead:1;
      m.visible=mode==='chase'||mode==='swarm'&&i>=stingI||falling<0.35;
      m.position.set(p.x,p.y-(falling<0.35?falling*falling*7:0),p.z);
      m.rotation.set(0,p.yaw,falling<0.35?falling*13:0);m.userData.pose(t+i*0.23);
    }
    glob.visible=!!S.glob;
    if(S.glob)glob.position.set(S.glob.x,S.glob.y,S.glob.z);
    loot.visible=mode.endsWith('-loot');
    if(loot.visible){
      loot.position.set(lootAt.x,lootGround(lootAt.x,lootAt.z)+0.49+0.05*Math.sin(t*2.8),lootAt.z);
      loot.rotation.y=t*1.2;shirt.visible=jar.visible=mode==='bear-loot';glasses.visible=mode==='queen-loot';
    }
  }
  return {
    state:S,
    locked:()=>S.rooted>0||!!S.grab,
    carrying:()=>!!S.grab,
    shake:()=>S.shock,
    aimed:()=>!!S.pose,
    dialogue:()=>S.t<friendTalkUntil?friendLine:'',
    markers(on,hives,body){
      if(!on){for(const m of hiveMarks)m.visible=false;return}
      const nearest=hives.filter(h=>dist(h,body)<67).sort((a,b)=>dist(a,body)-dist(b,body)).slice(0,6);
      for(let i=0;i<6;i++){
        const h=nearest[i];let marker=hiveMarks[i];
        if(h&&!marker){marker=senseMarker('hive');parent.add(marker);hiveMarks[i]=marker}
        if(!marker)continue;
        marker.visible=!!h;
        if(h){
          const size=clamp(dist(h,body)*0.086,1.15,4.3);
          marker.position.set(h.x,h.y+0.9,h.z);marker.scale.set(size,size/2,1);
        }
      }
    },
    step(dt,{body,eye,dir,input,hives,shelter,landed,live,watching,survey}){
      if(watching||survey)return '';
      S.t+=dt;S.timer-=dt;S.cooldown=Math.max(0,S.cooldown-dt);
      S.rooted=Math.max(0,S.rooted-dt);S.shock=Math.max(0,S.shock-dt);damageLock=Math.max(0,damageLock-dt);
      if(S.mode==='idle'&&S.timer<=0){S.timer=0.8;start(body,hives,dir,live&&o.honeyFriend?.())}
      if(S.fall&&landed>0){S.fall=false;if(landed>3.8){o.noise(0.36,0.14,180,0.87);if(hurt())return ''}}
      if(S.mode==='idle'||S.mode==='done'){render();return ''}
      if(S.mode==='queen')queenStep(dt,body,shelter);
      if(bearStep(dt,body,eye,dir,shelter)||updateWorkers(dt,body,shelter))return '';
      S.bear.y=ground(S.bear.x,S.bear.z);
      if(S.glob){
        const g=S.glob;g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;g.vy-=12*dt;g.t+=dt;
        if(!shelter&&dist(g,body)<0.57&&g.y>body.y&&g.y<body.y+1.76){
          S.rooted=2.15;S.shock=Math.max(0.48,S.shock);S.glob=null;
          body.vx=body.vz=body.jumpQ=0;o.noise(0.26,0.09,280,0.66);
        }else if(g.t>1.9||g.y<ground(g.x,g.z)+0.08||!open(g.x,g.z))S.glob=null;
      }
      const target=S.pose=aim(body,eye,dir);
      if(input.press&&target&&S.cooldown<=0)attack(target,body);
      render();
      if(S.mode==='done'){S.pose=null;return ''}
      if(dist(body,S.mode==='queen'?S.queen:S.bear)<19&&(wingBeat-=dt)<=0){
        wingBeat=S.mode==='queen'?0.58:1.12;
        if(['chase','swarm','queen'].includes(S.mode))o.noise(0.24,S.mode==='queen'?0.073:0.038,S.mode==='queen'?200:620,0.78);
        if(S.mode==='chase'&&Math.sin(S.t)>0.68)voice(false);
      }
      if(live){
        const isQueen=S.mode==='queen',id=isQueen?'stillwood-queen':'honey-bear',p=isQueen?S.queen:S.bear;
        if(!S.seen.has(id)&&spotted(eye,dir,[p.x,p.y+(isQueen?0:1.35),p.z],19)&&clear(eyePoint(eye),p,open)){
          S.seen.add(id);report(id);
        }
      }
      if(S.rooted>0)return 'Sticky honey pins your feet';
      if(S.grab)return 'The queen has you!';
      const key=o.control?.('press')??'Use';
      const line={bear:S.mode==='chase'?'Strike the bear':'Strike',swarm:'Help the bear · Fight the swarm',queen:'Strike the queen',loot:S.mode==='bear-loot'?'Take honey and red shirt':'Take bee-eye glasses'}[S.pose];
      if(line)return key+' · '+line;
      if(S.mode==='queen'&&queenPhase==='windup'&&dist(body,queenFrom)<12)return 'The queen is about to dive';
      if(dist(body,S.bear)<12&&S.mode==='chase'&&S.seen.has('honey-bear'))return 'Aim at the bear or at the swarm';
      return '';
    },
    snap(){
      const {mode,bear:b,queen:q}=S;
      return mode==='idle'||mode==='done'?null:[modes.indexOf(mode),b.x,b.y,b.z,b.yaw,q.x,q.y,q.z,q.yaw,lootAt?.x??0,lootAt?.z??0,stingI,S.t]
        .map(v=>+v.toFixed(3));
    },
    watch(p){
      if(!Array.isArray(p)||p.length!==13||!p.every(Number.isFinite)||!modes[p[0]]||p[0]===0||p[0]===7){
        S.mode='idle';if(bear)render();return;
      }
      build();S.mode=modes[p[0]];S.t=p[12];
      Object.assign(S.bear,{x:p[1],y:p[2],z:p[3],yaw:p[4]});
      Object.assign(S.queen,{x:p[5],y:p[6],z:p[7],yaw:p[8]});
      lootAt={x:p[9],z:p[10]};stingI=clamp(p[11]|0,0,5);
      if(S.mode==='chase')updateWorkers(0,S.bear);
      if(S.mode==='swarm')for(let i=stingI;i<S.workers.length;i++){
        const q=ahead(S.bear,S.t*4+i*0.8,2.5+i*0.2);
        Object.assign(S.workers[i],q,{y:S.bear.y+1.6,yaw:bearing(q,S.bear)});
      }
      render();
    },
    dispose(){
      if(bear)bear.userData.dispose();
      disposeModel(group);
      for(const m of hiveMarks){m.material.map.dispose();m.material.dispose();m.removeFromParent()}
    }
  };
}
