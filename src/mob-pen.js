import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import * as mats from './lib/materials.js';
import {clampMM as clamp} from './lib/math.js';

// The lobby's Creature Pen: a railed ring in a room of its own off the west hall (src/lobby-plan.js), where the creatures you
// have discovered roam at full size. Walk in through the gap in the rail and they come over to size you up, and now and
// then lunge at you. They cannot hurt you. Facing one and pressing Use starts its Mob Archive encounter for real (nothing
// you carry is lost there, as in the archive).
//
// menu-room.js places it and feeds it the Mob Archive entries (sync); game.js lends the models through mobLife(id), the same
// models the Mob Archive's glass cases use, so a creature never needs a second model here.
export const PEN={x:-32.65,z:7.5,r:3.35,gate:Math.PI/2,gateHalf:0.4,max:8};   // gate: north, toward the room's door
const RAIL=0.28;
const proxy=new THREE.MeshBasicMaterial({visible:false});
const unit=new THREE.BoxGeometry();
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const inGate=angle=>Math.abs(wrap(angle-PEN.gate))<PEN.gateHalf;

// mobLife(id): {group,pose(time,stride),float?}. scale: maze metres to lobby metres, so a creature stands at its real size.
export function createMobPen(parent,{mobLife,scale=1,sfx=()=>{},random=Math.random}){
  const group=new THREE.Group();
  group.name='Creature Pen';
  group.position.set(PEN.x,0,PEN.z);
  parent.add(group);
  const brass=mats.metal({color:0xa68152,metalness:0.5,roughness:0.42});
  const iron=mats.metal({color:0x383540,metalness:0.52,roughness:0.6});
  const ground=mats.stone({color:0x4c4638,roughness:0.95,unique:true});
  const disk=new THREE.Mesh(new THREE.CylinderGeometry(PEN.r-0.05,PEN.r+0.05,0.06,48),ground);
  disk.position.y=0.03;group.add(disk);
  const curb=new THREE.Mesh(new THREE.TorusGeometry(PEN.r,0.05,6,64),brass);
  curb.rotation.x=Math.PI/2;curb.position.y=0.07;group.add(curb);
  // posts and two rails all the way round, except the gate
  const arc=Math.PI*2-PEN.gateHalf*2,start=PEN.gate+PEN.gateHalf;
  for(const [y,radius] of [[0.62,0.035],[1.02,0.045]]){
    const rail=new THREE.Mesh(new THREE.TorusGeometry(PEN.r,radius,6,72,arc),y>0.8?brass:iron);
    rail.rotation.x=-Math.PI/2;rail.rotation.z=start;rail.position.y=y;group.add(rail);
  }
  const posts=20;
  for(let i=0;i<=posts;i++){
    const a=start+arc*i/posts,post=new THREE.Mesh(unit,iron);
    post.scale.set(0.08,1.06,0.08);post.position.set(Math.cos(a)*PEN.r,0.53,-Math.sin(a)*PEN.r);group.add(post);
  }
  // the sign stands beside the gate, facing the people who walk in
  const stand=new THREE.Group(),out=PEN.r*0.78,aside=PEN.r*0.87;
  stand.position.set(Math.cos(PEN.gate)*out-Math.sin(PEN.gate)*aside,0,-Math.sin(PEN.gate)*out-Math.cos(PEN.gate)*aside);
  stand.rotation.y=PEN.gate+Math.PI/2;group.add(stand);
  const pole=new THREE.Mesh(unit,iron);pole.scale.set(0.07,1.3,0.07);pole.position.y=0.65;stand.add(pole);
  const sign=worldSign(stand,['CREATURE PEN',''],0,1.55,0.04,1.7,0.5,{font:'600 92px Georgia',subFont:'500 38px "Segoe UI"',background:'#241c18',border:'#a07a4f'});
  const backing=new THREE.Mesh(unit,iron);backing.scale.set(1.78,0.58,0.05);backing.position.set(0,1.55,0.005);stand.add(backing);

  let actors=[],key='',growlAt=-Infinity,time=0,frame=-1;
  const pick=new Map();
  function clear(){
    for(const a of actors){
      a.holder.removeFromParent();
      a.holder.traverse(o=>{
        if(o.geometry&&o.geometry!==unit)o.geometry.dispose();
        if(o.material&&o.material!==proxy)o.material.dispose?.();
      });
    }
    actors=[];pick.clear();
  }
  function spot(r=PEN.r-0.8){
    const a=random()*Math.PI*2,d=Math.sqrt(random())*r;
    return {x:Math.cos(a)*d,z:Math.sin(a)*d};
  }
  // entries: the Mob Archive's entries ({kind,id,name,data,discovered}); only the ones with data can roam
  function sync(entries){
    const known=entries.filter(e=>e.data);
    const next=known.map(e=>e.id).join(',');
    sign.setLabel(['CREATURE PEN',known.length?`${Math.min(known.length,PEN.max)} of your discovered creatures roam here`:'Discover creatures and they roam here']);
    if(next===key)return;
    key=next;clear();
    const chosen=[...known].sort(()=>random()-0.5).slice(0,PEN.max);
    for(const entry of chosen){
      let life;
      try{life=mobLife(entry.id)}catch(e){console.warn('creature pen:',entry.id,e);continue}
      if(!life?.group)continue;
      const holder=new THREE.Group();
      life.group.position.set(0,life.float?0.35:0.06,0);life.group.rotation.set(0,0,0);
      life.group.scale.multiplyScalar(scale);
      holder.add(life.group);
      const at=spot();
      holder.position.set(at.x,0,at.z);
      const hit=new THREE.Mesh(unit,proxy);hit.scale.set(0.9,1.5,0.9);hit.position.y=0.75;holder.add(hit);
      const target={...entry,pen:true};
      hit.userData.entry=target;
      group.add(holder);
      actors.push({entry,life,holder,hit,yaw:random()*Math.PI*2,goal:spot(),pause:random()*2,lunge:0,lungeWait:1+random()*2,pace:random()*9,stride:0});
    }
  }
  // the player's lobby body, in lobby coordinates
  function animate(dt,player,near=true){
    time+=dt;
    const px=player.x-PEN.x,pz=player.z-PEN.z,inside=Math.hypot(px,pz)<PEN.r;
    for(const a of actors){
      const h=a.holder.position;
      const dx=px-h.x,dz=pz-h.z,d=Math.hypot(dx,dz);
      let speed=0,heading=a.yaw;
      if(inside&&d<2.6){
        // curious: walk up to the visitor, then lunge now and then
        heading=Math.atan2(dx,dz);
        a.lungeWait-=dt;
        if(a.lunge>0)a.lunge=Math.max(0,a.lunge-dt);
        else if(d>1.25)speed=0.95;
        else if(a.lungeWait<=0){
          a.lunge=0.42;a.lungeWait=2.6+random()*2.4;
          if(time-growlAt>1.1){growlAt=time;sfx('growl')}
        }
      }else{
        a.lunge=0;
        if(a.pause>0)a.pause-=dt;
        else{
          const gx=a.goal.x-h.x,gz=a.goal.z-h.z;
          if(Math.hypot(gx,gz)<0.25){a.goal=spot();a.pause=1+random()*3}
          else{heading=Math.atan2(gx,gz);speed=0.45}
        }
      }
      a.yaw+=wrap(heading-a.yaw)*Math.min(1,dt*4);
      if(speed>0){
        const step=speed*dt*Math.max(0,Math.cos(wrap(heading-a.yaw)));
        h.x+=Math.sin(a.yaw)*step;h.z+=Math.cos(a.yaw)*step;
      }
      // keep apart from the others and from the visitor, and inside the rail
      for(const b of actors){
        if(b===a)continue;
        const ox=h.x-b.holder.position.x,oz=h.z-b.holder.position.z,o=Math.hypot(ox,oz);
        if(o>0.001&&o<0.85){const k=(0.85-o)/o*0.5;h.x+=ox*k;h.z+=oz*k}
      }
      if(d>0.001&&d<0.75&&a.lunge===0){const k=(0.75-d)/d;h.x-=dx*k;h.z-=dz*k}
      const r=Math.hypot(h.x,h.z),limit=PEN.r-0.55;
      if(r>limit){h.x*=limit/r;h.z*=limit/r}
      a.stride+=(clamp(speed/0.95,0,1)-a.stride)*Math.min(1,dt*6);
      a.pace+=dt*(2+a.stride*7);
      const lunge=a.lunge>0?Math.sin(Math.PI*(1-a.lunge/0.42)):0;
      a.life.group.position.z=lunge*0.45;
      a.life.group.position.y=(a.life.float?0.35+0.08*Math.sin(a.pace):0.06+0.03*a.stride*Math.abs(Math.sin(a.pace)))+lunge*0.12;
      a.holder.rotation.y=a.yaw;
    }
    // redrawing the models costs a little, so only while someone is near enough to see them, at about 20 frames a second
    const tick=Math.floor(time*20);
    if(near&&tick!==frame){
      frame=tick;
      for(const a of actors)a.life.pose(time,Math.max(a.stride,a.lunge>0?1:0));
    }
  }
  // the rail is solid except at the gate
  function collide(b){
    const x=b.x-PEN.x,z=b.z-PEN.z,r=Math.hypot(x,z);
    if(r<0.001||Math.abs(r-PEN.r)>=RAIL)return;
    if(inGate(Math.atan2(-z,x)))return;
    const to=r<PEN.r?PEN.r-RAIL:PEN.r+RAIL;
    b.x=PEN.x+x/r*to;b.z=PEN.z+z/r*to;
  }
  const distance=p=>Math.hypot(p.x-PEN.x,p.z-PEN.z);
  return {group,sync,animate,collide,distance,get targets(){return actors.map(a=>a.hit)},get count(){return actors.length}};
}
