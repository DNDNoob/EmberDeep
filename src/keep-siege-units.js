// Draws a Keep Siege match's soldiers, towers and traps from the rules' state, with their shots and status marks. Models are built once
// with the room and reused, so nothing is made for the first time in the middle of a fight. It only reads G.
import * as THREE from 'three';
import {TAU} from './lib/math.js';
import {siegeGruntModel,siegeRunnerModel,siegeBruteModel,siegeGuardModel,siegeShieldModel,siegeShamanModel,siegeSapperModel,siegeBatModel,
  siegeMagmaModel,siegeMagletModel,siegeWarlordModel,siegeArcherModel,siegeChampionModel,siegeArrowTowerModel,siegeCannonModel,
  siegeFrostTowerModel,siegeFlameTowerModel,siegeStormTowerModel,siegeBallistaModel,siegeSpikesModel,siegeTarModel,siegeMineModel,
  siegeSnareModel} from './assets/siege.js';
import * as K from './keep-siege-rules.js';

// [model, scale, Mob Archive id, height of the health bar]
export const SOLDIER={
  grunt:[siegeGruntModel,1.25,'siegeGrunt',1.5],runner:[siegeRunnerModel,1.25,'siegeRunner',1.45],brute:[siegeBruteModel,1.25,'siegeBrute',2.15],
  shield:[siegeShieldModel,1.25,'siegeShield',1.6],sapper:[siegeSapperModel,1.2,'siegeSapper',1.65],bat:[siegeBatModel,1.25,'siegeBat',2.05],
  shaman:[siegeShamanModel,1.2,'siegeShaman',1.95],magma:[siegeMagmaModel,1.25,'siegeMagma',1.4],maglet:[siegeMagletModel,1.25,'siegeMagma',0.8],
  warlord:[siegeWarlordModel,1.1,'siegeWarlord',2.9],guard:[siegeGuardModel,1.3,'siegeGuard',1.75],archer:[siegeArcherModel,1.2,'siegeArcher',1.8],
  champion:[siegeChampionModel,1.1,'siegeChampion',2.5]};
// [model, height a shot leaves from at level 1..3, height of the health bar]
const up=level=>[1+0.12*(level-1),0.3*(level-1)];
const origin=(base,k)=>level=>{const [s,lift]=up(level);return base+k*s+lift};
export const TOWERS={
  arrow:[siegeArrowTowerModel,origin(1.9,0.49),3.15],cannon:[siegeCannonModel,origin(1.15,0.45),2.3],frost:[siegeFrostTowerModel,origin(0.5,0.82),2.35],
  flame:[siegeFlameTowerModel,origin(1.25,0.17),2.4],storm:[siegeStormTowerModel,origin(0.75,1.72),3.1],ballista:[siegeBallistaModel,origin(0.8,0.5),2.1]};
export const TRAPS={spikes:siegeSpikesModel,tar:siegeTarModel,mine:siegeMineModel,snare:siegeSnareModel};
export const MARKS={stun:0xffe14a,root:0xd8a86a,slow:0x6fe0ff,burn:0xff7a1e,bleed:0xd02a3a,hasted:0xff3a5a,healed:0x6aff7a};
const TINTS={slow:0x14598c,burn:0x3c1200,stun:0x4a3e00};
const HEAL_RANGE=K.UNIT.shaman.heal.r;

/** io: {group, fx, snd(name,x,z) a sound that fades with distance} */
export function makeArmy({group,fx,snd}){
  const spares=new Map();
  const spare=(key,make)=>{let l=spares.get(key);if(!l)spares.set(key,l=[]);return {take(){let m=l.pop();if(!m){m=make();group.add(m)}m.visible=true;return m},put(m){m.visible=false;l.push(m)}}};
  const soldierPool=k=>spare('u:'+k,()=>{const m=SOLDIER[k][0]();m.scale.setScalar(SOLDIER[k][1]);
    // a full army is left out of the ambient occlusion pass: it would be drawn twice for a shadow too small to see
    m.userData.noAO=true;return m});
  const towerPool=k=>spare('t:'+k,()=>{const m=TOWERS[k][0]();for(const n of [2,3,1])m.userData.setLevel(n);return m});
  const trapPool=k=>spare('r:'+k,()=>TRAPS[k]());
  // one of everything, built (and so uploaded and compiled) with the room
  for(const [pool,keys] of [[soldierPool,Object.keys(SOLDIER)],[towerPool,Object.keys(TOWERS)],[trapPool,Object.keys(TRAPS)]])
    for(const k of keys){const p=pool(k),m=p.take();m.position.set(0,-20,0);p.put(m)}

  // a tinted copy of each shared material, made the first time an imp is slowed, burned or stunned
  const tints=new Map();
  function tint(model,kind){
    model.traverse(part=>{
      if(!part.isMesh)return;
      const base=part.userData.base||(part.userData.base=part.material);
      if(!kind||!base.emissive){part.material=base;return}
      let set=tints.get(base);
      if(!set)tints.set(base,set={});
      if(!set[kind]){set[kind]=base.clone();set[kind].emissive.setHex(TINTS[kind])}
      part.material=set[kind];
    });
  }
  // anything left tinted or lying down goes back clean
  const retire=(v)=>{tint(v.m,'');v.m.userData.pose(0,{});v.pool.put(v.m)};

  const soldiers=new Map(),dying=[],towers=[],traps=new Map();
  let healClock=0;
  function units(G,t,dt){
    const alive=new Set(),play=G.phase==='play';
    healClock-=dt;
    const hasted=G.units.some(u=>u.hasted),healers=G.units.filter(u=>u.k==='shaman');
    let healing=false;
    for(const u of G.units){
      alive.add(u.id);
      const d=K.UNIT[u.k],guard=d.side==='def',fly=!!d.fly;
      let v=soldiers.get(u.id);
      if(!v||v.k!==u.k){
        if(v){retire(v);soldiers.delete(u.id)}
        const pool=soldierPool(u.k),m=pool.take();
        m.position.set(u.x,0,u.z);m.rotation.set(0,Math.atan2(guard?-u.dx:u.dx,guard?-u.dz:u.dz),0);
        v={m,pool,k:u.k,tint:'',s:u.s,still:1};soldiers.set(u.id,v);
        if(u.k==='bat')snd('siegeBat',u.x,u.z);
      }
      const m=v.m,far=Math.hypot(u.x-m.position.x,u.z-m.position.z)>3,k=far?1:Math.min(1,dt*12);
      const ox=m.position.x,oz=m.position.z;
      m.position.x+=(u.x-ox)*k;m.position.z+=(u.z-oz)*k;
      v.still=Math.abs(u.s-v.s)>0.001||u.run>=0?0:v.still+dt;v.s=u.s;
      const moving=play&&!u.fight&&u.stun<=0&&u.root<=0&&v.still<0.3;
      // face the way you walk, or what you are fighting
      let fx0=guard?-u.dx:u.dx,fz0=guard?-u.dz:u.dz;
      if(guard&&moving&&Math.hypot(m.position.x-ox,m.position.z-oz)>0.004){fx0=u.x-ox;fz0=u.z-oz}
      if(d.ranged&&u.fight&&(u.tx||u.tz)){fx0=u.tx-u.x;fz0=u.tz-u.z}
      const want=Math.atan2(fx0,fz0),turn=Math.atan2(Math.sin(want-m.rotation.y),Math.cos(want-m.rotation.y));
      m.rotation.y+=turn*Math.min(1,dt*10);
      const y=fly?0.35+Math.sin(t*3+u.id)*0.12:0;
      m.position.y=y;
      const state=u.k==='shaman'?G.units.some(o=>o!==u&&o.healed&&Math.hypot(o.x-u.x,o.z-u.z)<=HEAL_RANGE):
        u.k==='sapper'?u.run>=0&&u.rt>0.55:u.k==='warlord'?hasted&&(t+u.id)%5<1.3:false;
      const attack=u.fight&&play&&u.stun<=0?(t*(d.ranged?1/d.ranged.cd:1.5)+u.id*0.37)%1:0;
      m.userData.pose(t+u.id*0.7,{speed:moving||fly&&play?1:0,state:state?1:0,attack,fallen:0});
      if(d.ranged&&u.n!==v.n){
        if(v.n!==undefined){fx.fly('shaft',[u.x,1.1,u.z],[u.tx,0.7,u.tz],0xf4e6c0,0.03,0.18,{arc:0.35});snd('siegeArrow',u.x,u.z)}
        v.n=u.n;
      }
      const tinted=u.stun>0?'stun':u.burn>0?'burn':u.slow>0?'slow':'';
      if(tinted!==v.tint){v.tint=tinted;tint(m,tinted)}
      if(u.healed&&healClock<=0){healing=true;fx.puff(u.x+(Math.random()-0.5)*0.5,0.8,u.z+(Math.random()-0.5)*0.5,MARKS.healed,0.16,0.6,0.7)}
      if(u.burn>0&&Math.random()<dt*5)fx.puff(u.x,0.7+y,u.z,0xff7a1e,0.2,0.35,0.8);
    }
    if(healClock<=0){healClock=0.45;if(healing&&healers.length&&Math.random()<0.4)snd('siegeHeal',healers[0].x,healers[0].z)}
    for(const [id,v] of soldiers)if(!alive.has(id)){
      soldiers.delete(id);dying.push({v,age:0});
      const d=K.UNIT[v.k];
      fx.puff(v.m.position.x,0.6,v.m.position.z,d.side==='def'?0x9ac4ff:0xff7a3a,d.boss?2.2:0.7,d.boss?0.9:0.35);
    }
    // the fallen keel over before they go
    for(let i=dying.length-1;i>=0;i--){
      const e=dying[i];
      if(e.tower)continue;
      e.age+=dt;
      const k=Math.min(1,e.age/0.4);
      if(e.v.k==='bat')e.v.m.position.y=(1-k)*0.35-k*0.9;
      e.v.m.userData.pose(t,{speed:0,state:0,attack:0,fallen:k});
      if(e.age>=0.5){retire(e.v);dying.splice(i,1)}
    }
  }
  function shot(i,tw,p){
    const L=K.towerStats(tw),from=[p.x,TOWERS[tw.type][1](tw.lv),p.z],to=[tw.tx,0.6,tw.tz],dx=tw.tx-p.x,dz=tw.tz-p.z,len=Math.hypot(dx,dz)||1;
    // start at the muzzle, not the middle of the tower
    const out=[from[0]+dx/len*0.55,from[1],from[2]+dz/len*0.55];
    if(tw.type==='cannon'){
      snd('siegeBoom',p.x,p.z);
      fx.fly('ball',out,to,0x2a2a30,0.17,0.22,{arc:0.7,end:()=>{fx.puff(to[0],0.6,to[2],0xffa64a,L.splash);fx.ring(to[0],to[2],0xffc070,L.splash)}});
    }else if(tw.type==='arrow'){
      snd('siegeArrow',p.x,p.z);fx.fly('shaft',out,to,0xf4e6c0,0.045,0.14);
    }else if(tw.type==='frost'){
      snd('siegeFrost',p.x,p.z);
      fx.fly('ball',from,[to[0],0.4,to[2]],0xaef0ff,0.2,0.2,{arc:0.5,end:()=>{
        fx.ring(to[0],to[2],0x8fe8ff,L.splash,0.6);fx.ring(to[0],to[2],0xffffff,L.splash*0.6,0.45,0.18);
        fx.shards(to[0],0.2,to[2],0xc8f4ff,L.splash*0.85,8);fx.puff(to[0],0.5,to[2],0xd8f8ff,L.splash*0.55,0.45);
      }});
    }else if(tw.type==='flame'){
      snd('siegeFlame',p.x,p.z);
      // fire rolls out to the end of the cone
      const half=Math.acos(L.cone),aim=Math.atan2(dx,dz);
      for(let n=0;n<9;n++){
        const a=aim+(Math.random()*2-1)*half*0.8,r=L.range*(0.45+Math.random()*0.55);
        fx.fly('ball',out,[p.x+Math.sin(a)*r,0.35+Math.random()*0.4,p.z+Math.cos(a)*r],n%3?0xff7a18:0xffc840,0.13+Math.random()*0.12,0.2+n*0.022);
      }
    }else if(tw.type==='storm'){
      snd('siegeStorm',p.x,p.z);
      fx.zap([from,...(tw.pts.length?tw.pts:[[tw.tx,tw.tz]]).map(([x,z])=>[x,0.75,z])]);
    }else{
      snd('siegeBallista',p.x,p.z);
      fx.fly('bolt',out,[tw.tx,0.75,tw.tz],0xe8c890,0.11,0.2,{end:()=>fx.puff(tw.tx,0.7,tw.tz,0xe8e0cc,0.45,0.3)});
      fx.line(out,[tw.tx,0.75,tw.tz],0xfff0c0,0.045,0.35);
    }
  }
  function drawTowers(G,t,dt){
    const plots=K.mapOf(G).plots;
    plots.forEach((p,i)=>{
      const tw=G.towers[i];
      let v=towers[i];
      if(v&&(!tw||tw.type!==v.type)){
        // it comes down in a heap
        snd('siegeCrumble',p.x,p.z);fx.puff(v.m.position.x,0.6,v.m.position.z,0xb8ab98,1.6,0.7);
        dying.push({tower:v,age:0});towers[i]=v=null;
      }
      if(!tw)return;
      if(!v){
        const pool=towerPool(tw.type),m=pool.take();
        m.position.set(p.x,0.08,p.z);m.userData.setLevel(tw.lv);
        v=towers[i]={m,pool,type:tw.type,lv:tw.lv,n:tw.n,aim:-Math.PI/2,kick:0,hp:tw.hp};
        snd('siegeBuild',p.x,p.z);
      }
      if(tw.lv!==v.lv){v.lv=tw.lv;v.m.userData.setLevel(tw.lv);v.hp=tw.hp;snd('siegeUpgrade',p.x,p.z);fx.ring(p.x,p.z,0xffd060,1.5,0.6,0.25);fx.puff(p.x,1.4,p.z,0xffe090,0.9,0.5,0.8)}
      if(tw.n!==v.n){v.n=tw.n;v.kick=1;if(tw.n)shot(i,tw,p)}
      if(tw.hp<v.hp-6){fx.puff(p.x,0.9,p.z,0xd8cdb8,0.5);v.hp=tw.hp}
      if(tw.n)v.aim=Math.atan2(tw.tx-p.x,tw.tz-p.z);
      v.kick=Math.max(0,v.kick-dt*(tw.type==='flame'?1.8:tw.type==='ballista'?1:4));
      v.m.userData.pose(t,{aim:v.aim,attack:v.kick,fallen:0});
    });
    for(let i=plots.length;i<towers.length;i++)if(towers[i]){retire({m:towers[i].m,pool:towers[i].pool});towers[i]=null}
  }
  function fallen(t,dt){
    for(let i=dying.length-1;i>=0;i--){
      const e=dying[i];
      if(!e.tower)continue;
      e.age+=dt;e.tower.m.userData.pose(t,{aim:e.tower.aim,attack:0,fallen:Math.min(1,e.age/1.1)});
      if(e.age>=1.1){e.tower.m.userData.pose(0,{});e.tower.pool.put(e.tower.m);dying.splice(i,1)}
    }
  }
  function drawTraps(G,t,dt){
    const map=K.mapOf(G),held=new Set(),mired=new Set();
    for(const u of G.units){
      if(K.UNIT[u.k].side!=='atk'||K.UNIT[u.k].fly||!(u.root>0||u.slow>0))continue;
      const tile=K.tileAt(map,u.r,u.s);
      if(u.root>0)held.add(tile);if(u.slow>0)mired.add(tile);
    }
    for(const [key,tr] of Object.entries(G.traps)){
      let v=traps.get(key);
      if(v&&v.type!==tr.type){v.pool.put(v.m);traps.delete(key);v=null}
      if(!v){
        const c=map.tiles[key];
        if(!c)continue;
        const pool=trapPool(tr.type),m=pool.take();
        m.position.set(c.x,0.035,c.z);m.rotation.set(0,Math.atan2(c.dx,c.dz),0);
        v={m,pool,type:tr.type,charges:tr.charges,hit:0,gone:-1};traps.set(key,v);snd('spike',c.x,c.z);
      }
      v.gone=-1;
      if(tr.charges<v.charges){
        v.hit=1;
        if(tr.type==='spikes')snd('clang',v.m.position.x,v.m.position.z);
        else if(tr.type==='snare')snd('siegeSnare',v.m.position.x,v.m.position.z);
        else if(tr.type==='tar'&&Math.random()<0.35)snd('siegeTar',v.m.position.x,v.m.position.z);
      }
      v.charges=tr.charges;v.hit=Math.max(0,v.hit-dt*3);
      const attack=v.type==='snare'?(held.has(+key)?1:v.hit):v.type==='tar'?(mired.has(+key)?1:v.hit):v.hit;
      v.m.userData.pose(t,{attack,spent:0});
    }
    // a used-up trap lingers: the mine's crater, the others a moment
    for(const [key,v] of traps)if(!G.traps[key]){
      if(v.gone<0){v.gone=0;if(v.type!=='mine')fx.puff(v.m.position.x,0.2,v.m.position.z,0x9aa0ac,1)}
      v.gone+=dt;
      const mine=v.type==='mine';
      v.m.userData.pose(t,{attack:mine&&v.gone<0.45?v.gone/0.45:0,spent:mine&&v.gone>=0.45?1:0});
      if(v.gone>(mine?5:0.4)){v.pool.put(v.m);traps.delete(key)}
    }
  }
  return {
    soldiers,
    draw(G,t,dt){units(G,t,dt);drawTowers(G,t,dt);fallen(t,dt);drawTraps(G,t,dt)},
    // health bars and status marks over everything that stands
    marks(G,bars,t){
      for(const u of G.units){
        const v=soldiers.get(u.id);
        if(!v)continue;
        const d=K.UNIT[u.k],x=v.m.position.x,z=v.m.position.z,y=SOLDIER[u.k][3]+v.m.position.y;
        bars.bar(x,y,z,d.boss?1.6:u.k==='maglet'?0.35:0.6,u.hp/K.maxHp(u),d.side==='def'?0x72b4ff:0xff6a48);
        let n=0;
        const list=[];
        for(const k of ['stun','root','slow','burn','bleed'])if(u[k]>0)list.push(k);
        if(u.hasted)list.push('hasted');if(u.healed)list.push('healed');
        if(u.w&&d.side==='atk')bars.mark(x-0.42,y,z,0.035+u.w*0.012,0xffc040,0);
        for(const k of list.slice(0,3)){bars.mark(x+(n-(Math.min(3,list.length)-1)/2)*0.2,y+0.19,z,0.07,MARKS[k],t*3+u.id);n++}
      }
      K.mapOf(G).plots.forEach((p,i)=>{
        const tw=G.towers[i];
        if(!tw)return;
        const y=TOWERS[tw.type][2]+(tw.lv-1)*0.38;
        bars.bar(p.x,y,p.z,1.3,tw.hp/K.towerStats(tw).hp,0x8fe07a);
        for(let l=0;l<tw.lv&&tw.lv>1;l++)bars.mark(p.x+(l-(tw.lv-1)/2)*0.22,y+0.2,p.z,0.07,0xffd060,0);
      });
    },
    reset(){
      for(const v of soldiers.values())retire(v);soldiers.clear();
      for(const e of dying)if(e.tower)e.tower.pool.put(e.tower.m);else retire(e.v);dying.length=0;
      towers.forEach(v=>v&&retire(v));towers.length=0;
      for(const v of traps.values()){v.m.userData.pose(0,{});v.pool.put(v.m)}traps.clear();
    },
  };
}
