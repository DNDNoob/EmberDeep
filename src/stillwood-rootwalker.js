// The Rootwalker's behavior (modes, wake and settle timing, pursuit, shelter, the pose it sends over the network). Its model is rootwalkerModel in
// src/assets/creatures.js (the Mob Archive builds it too).
// Keep the original pose IDs readable by archived sightings.
const MODES=['dormant','roam','notice','chase','circle','strike','retreat','tree','wake','settle'];
export const ROOT_WAKE=4.2;
export const ROOT_SETTLE=2.4;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const point=(x,z,a,r)=>({x:x+Math.sin(a)*r,z:z+Math.cos(a)*r});

export const rootwalkerPose=s=>[MODES.indexOf(s.mode),s.x,s.z,s.yaw,s.speed,Math.min(90,s.age)].map(v=>+v.toFixed(3));
export const validRootwalkerPose=p=>Array.isArray(p)&&(p.length===5||p.length===6)&&p.every(Number.isFinite)&&
  Number.isInteger(p[0])&&p[0]>=0&&p[0]<MODES.length&&Math.abs(p[3])<=Math.PI+0.01&&p[4]>=0&&p[4]<=8.5&&
  (p.length===6?p[5]>=0&&p[5]<=90:p[0]<7);

export function createRootwalker(seed){
  return {seed,x:0,z:0,yaw:0,speed:0,mode:'dormant',timer:0,age:0,mark:null,home:null,goal:null,
    scan:0,contact:null,lost:0,pathSide:0,visits:0,summon:0};
}

export function applyRootwalkerPose(s,p,dt=0){
  if(!validRootwalkerPose(p))return;
  const mode=MODES[p[0]],d=Math.hypot(p[1]-s.x,p[2]-s.z);
  const blend=!dt||s.mode==='dormant'||d>8?1:Math.min(1,dt*12);
  if(!dt||s.mode!==mode){
    s.age=p[5]??0;
    const duration={tree:15,wake:ROOT_WAKE,settle:ROOT_SETTLE,circle:7.1,strike:0.72,notice:0.85,retreat:9.3}[mode]??0;
    s.timer=Math.max(0,duration-s.age);
  }
  s.mode=mode;
  s.x+=(p[1]-s.x)*blend;s.z+=(p[2]-s.z)*blend;
  s.yaw=wrap(s.yaw+wrap(p[3]-s.yaw)*blend);
  s.speed=p[4];
}

function mode(s,name,timer=0){
  s.mode=name;s.timer=timer;s.age=0;
  if(name!=='chase'){s.lost=0;s.summon=0}
}

function clearPath(from,to,open){
  const d=distance(from,to),n=Math.ceil(d/1.25);
  for(let i=1;i<n;i++)if(!open(from.x+(to.x-from.x)*i/n,from.z+(to.z-from.z)*i/n))return false;
  return true;
}

function move(s,goal,speed,dt,open){
  const d=distance(s,goal);
  if(d<0.12||!speed){s.speed=0;return}
  const bearing=Math.atan2(goal.x-s.x,goal.z-s.z),step=Math.min(d,speed*dt);
  for(const offset of [0,s.pathSide||0.65,-(s.pathSide||0.65),1.22,-1.22,1.84,-1.84]){
    const next=point(s.x,s.z,bearing+offset,step);
    if(!open(next.x,next.z))continue;
    s.x=next.x;s.z=next.z;s.pathSide=offset;s.speed=speed;
    s.yaw=wrap(s.yaw+wrap(bearing+offset-s.yaw)*Math.min(1,dt*8));
    return;
  }
  s.speed=0;
}

function retreat(s,players){
  const nearest=players.reduce((a,p)=>!a||distance(s,p)<distance(s,a)?p:a,null);
  const away=nearest?Math.atan2(s.x-nearest.x,s.z-nearest.z):s.yaw;
  s.goal=point(s.x,s.z,away+0.4,27);
  s.mark=null;
  mode(s,'retreat',9.3);
}

// Called out to herd a player toward a cabin: it shows up 16 to 20 m behind them, on the far side from the door and out of their
// view when there is room, already chasing, and does not lose the trail for SUMMON seconds. A walker that is already close stays put.
export const SUMMON=20;
export function summonRootwalker(s,player,door,open){
  const near=s.mode!=='dormant'&&s.mode!=='tree'&&distance(s,player)<30&&distance(s,player)>8;
  if(!near){
    const away=Math.atan2(player.x-door.x,player.z-door.z);
    let best=null,score=-Infinity;
    for(const [turn,d] of [[0,18],[0,16],[0,20],[.35,18],[-.35,18],[.7,17],[-.7,17],[1.1,17],[-1.1,17],[1.6,18],[-1.6,18]]){
      const q=point(player.x,player.z,away+turn,d);
      if(!open(q.x,q.z))continue;
      // yaw 0 looks toward -z (the room walker's convention)
      const seen=Math.abs(wrap(Math.atan2(q.x-player.x,-(q.z-player.z))-(player.yaw||0)))<0.95;
      const v=(seen?0:10)-Math.abs(turn);
      if(v>score){score=v;best=q}
    }
    if(!best)return false;
    s.x=best.x;s.z=best.z;s.visits++;
  }
  s.yaw=Math.atan2(player.x-s.x,player.z-s.z);
  s.mark=player.id;s.goal={x:player.x,z:player.z};s.contact={...player};s.home??={x:s.x,z:s.z};s.scan=0;
  mode(s,'chase');s.summon=SUMMON;
  return true;
}

// One simulation owns the creature. Shelter and line of sight come from the
// room so the same rules apply to every player's position.
export function stepRootwalker(s,dt,{players,hollows,open,ground}){
  s.age+=dt;s.timer-=dt;
  if(s.mode==='dormant'){
    if(s.timer>0)return;
    const nearby=hollows.flatMap(tree=>players.filter(p=>distance(p,tree)<39).map(p=>({tree,p})))
      .sort((a,b)=>distance(a.p,a.tree)-distance(b.p,b.tree))[0];
    if(!nearby){s.timer=1.1;return}
    const {tree}=nearby,a0=(s.seed%997)*0.031+s.visits*1.89;
    for(let i=0;i<12;i++){
      const a=a0+i*2.4,q=point(tree.x,tree.z,a,12+i%3*2);
      if(players.some(player=>distance(player,q)<15)||!open(q.x,q.z))continue;
      s.x=q.x;s.z=q.z;s.yaw=wrap(a+1.4);s.home=tree;s.goal=null;s.scan=0;s.contact=null;s.visits++;
      mode(s,'tree');return;
    }
    s.timer=1.1;return;
  }
  if(players.every(p=>distance(p,s)>66)){
    s.speed=0;mode(s,'dormant',5);return;
  }
  if(s.mode==='tree'){
    if(s.timer>0||(s.scan-=dt)>0)return;
    s.scan=0.18;
    let nearest=null;
    for(const p of players){
      const d=distance(p,s);
      if(p.shelter||d>7.5||nearest&&d>=distance(nearest,s)||
        Math.abs(p.y-ground(s.x,s.z))>2.2||!clearPath(s,p,open))continue;
      nearest=p;
    }
    if(nearest){
      s.mark=nearest.id;s.goal=nearest;mode(s,'wake',ROOT_WAKE);
    }
    return;
  }
  if(s.mode==='settle'){
    if(s.timer<=0)mode(s,'tree',15);
    return;
  }
  const mark=players.find(p=>p.id===s.mark);
  if(s.mode==='wake'){
    const target=mark||s.goal;
    if(target&&s.age>ROOT_WAKE*0.64){
      const turn=Math.atan2(target.x-s.x,target.z-s.z);
      s.yaw=wrap(s.yaw+wrap(turn-s.yaw)*Math.min(1,dt*1.9));
    }
    if(s.timer<=0){
      s.scan=0;s.contact=null;
      if(mark?.shelter){s.home=mark.shelter;mode(s,'circle',7.1)}
      else if(target){s.goal=target;mode(s,'chase')}
      else mode(s,'roam',3);
    }
    return;
  }
  if(!s.home){
    const tree=hollows.reduce((a,h)=>!a||distance(s,h)<distance(s,a)?h:a,null);
    if(tree)s.home=tree;
    else {retreat(s,players)}
  }
  if(!s.goal&&s.mode!=='roam'&&s.mode!=='circle'&&s.mode!=='strike'){
    retreat(s,players);
  }
  if((s.mode==='notice'||s.mode==='chase'||s.mode==='strike')&&mark?.shelter){
    s.home=mark.shelter;s.speed=0;mode(s,'circle',7.1);
  }
  s.scan-=dt;
  if(s.scan<=0&&(s.mode==='roam'||s.mode==='chase'||s.mode==='circle')){
    s.scan=s.mode==='roam'?0.26:0.17;
    s.contact=null;
    for(const p of players){
      const d=distance(p,s),turn=wrap(Math.atan2(p.x-s.x,p.z-s.z)-s.yaw);
      if(p.shelter||d>(s.mode==='chase'?23:16)||Math.abs(p.y-ground(s.x,s.z))>2.2||
        s.mode==='roam'&&d>7&&Math.abs(turn)>1.57||s.contact&&d>=distance(s,s.contact)||!clearPath(s,p,open))continue;
      s.contact={...p};
    }
  }
  if(s.summon>0&&s.mode==='chase'){
    s.summon-=dt;
    if(mark&&!mark.shelter)s.contact={...mark};
  }
  if(s.mode==='roam'){
    if(s.contact&&s.age>0.8){
      s.mark=s.contact.id;s.goal=s.contact;s.speed=0;mode(s,'notice',0.85);
      return;
    }
    if(s.timer<=0||!s.goal||distance(s,s.goal)<0.75){
      const a=Math.atan2(s.x-s.home.x,s.z-s.home.z)+0.9;
      s.goal=point(s.home.x,s.home.z,a,10+s.visits%4);s.timer=3.4;
    }
    move(s,s.goal,1.7,dt,open);
  }else if(s.mode==='notice'){
    const p=mark||s.goal;
    s.yaw=wrap(s.yaw+wrap(Math.atan2(p.x-s.x,p.z-s.z)-s.yaw)*Math.min(1,dt*9));
    if(s.timer<=0){s.scan=0;s.contact=null;mode(s,'chase')}
  }else if(s.mode==='chase'){
    if(s.contact){
      s.mark=s.contact.id;s.goal=s.contact;s.lost=0;
      const p=players.find(player=>player.id===s.mark);
      if(p&&!p.shelter&&distance(s,p)<1.06&&Math.abs(p.y-ground(s.x,s.z))<1.5){
        s.speed=0;mode(s,'strike',0.72);return;
      }
    }else if((s.lost+=dt)>3.1||!s.goal){retreat(s,players);return}
    move(s,s.goal,7.9,dt,open);
  }else if(s.mode==='circle'){
    if(s.age>1.1&&s.contact&&distance(s.contact,s.home)<6){
      s.mark=s.contact.id;s.goal=s.contact;mode(s,'chase');return;
    }
    if(s.timer<=0){retreat(s,players);return}
    const a=Math.atan2(s.x-s.home.x,s.z-s.home.z)+0.65;
    move(s,point(s.home.x,s.home.z,a,3.35),2.75,dt,open);
  }else if(s.mode==='strike'){
    if(s.timer<=0)retreat(s,players);
  }else if(s.mode==='retreat'){
    move(s,s.goal,Math.min(3,Math.max(0.7,distance(s,s.goal)*1.5)),dt,open);
    if(s.timer<=0||distance(s,s.goal)<0.6){
      s.speed=0;s.scan=0;mode(s,'settle',ROOT_SETTLE);
    }
  }
}
