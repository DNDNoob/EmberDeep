// The players of Aritor as the people they made of themselves in the threshold: seen by their friends, and by themselves in the views from
// outside (the J key, the dragon's camera). They are drawn by the crowd (life.js `guests`, assets/crowd-person.js), so they stand in the city's
// own light, cast a shadow, walk, crouch and sit as its people do, and grow simpler with distance. Until the crowd's models have loaded, where
// they can't, and for a friend whose game has not said who they are, rooms.js shows the crawler's old figure as it does everywhere else.
//   createBodies({life,self,send}) -> {tell(), learn(id,data), mine(b,view), friend(id,avatar,lean) -> bool, update(dt), has(id), dispose()}
//     doing(id): what a fight on the sand has them do, {act,at,arm} or null ('me': the player); self(): who the player is (cleanSelf); send(data): told to the party, {people,look}; data from it is made safe by lookOf()
import * as THREE from 'three';
import {lookOf} from './look.js';

const MOVING=0.25;
// what the crowd draws for this crawler: their look, and their own eyes
export const guestLook=self=>{const L=lookOf(self);return {...L,iris:L.eyes}};
const safe=d=>d&&typeof d==='object'&&typeof d.people==='string'&&d.people.length<24&&d.look&&typeof d.look==='object'?{people:d.people,look:d.look}:null;

export function createBodies({life,self,send=()=>{},doing=()=>null}){
  const friends=new Map(),me={g:guest(),of:null};
  function guest(){return {on:false,x:0,y:0,z:0,yaw:0,look:null,walk:0,talk:0,act:null,at:0,near:1,lean:null,tip:new THREE.Quaternion()}}
  const ready=()=>!!life.crowd?.ready;
  life.guests.add(me.g);
  // stand, walk, crouch or sit; speed in m/s
  const hold=(g,{speed=0,sit=null,crouch=false,t=0})=>{g.walk=sit?0:speed>MOVING?speed:0;g.act=sit||(crouch&&!g.walk?'crouch':null);g.at=t;g.arm=null;g.gait=crouch?'creep':null};
  const arms=(g,id)=>{const q=doing(id);if(!q)return;g.arm=q.arm||null;if(q.creep)g.gait='creep';if(q.act&&!g.walk){g.act=q.act;g.at=q.at}};
  return {
    // the party is told once who you are; whoever comes later hears it from the host
    tell(){const s=self();if(s)send({people:s.people,look:s.look})},
    learn(id,d){
      const q=safe(d),k=String(id),was=friends.get(k);if(!q)return;
      if(was){
        // (a new figure for the crowd, or the near model keeps the hair it was made with)
        const look=guestLook(q);if(JSON.stringify(look)!==JSON.stringify(was.g.look)){life.guests.delete(was.g);was.g={...was.g,look,on:false,tip:new THREE.Quaternion(),lean:null};life.guests.add(was.g)}
      }else{const g=guest();g.look=guestLook(q);life.guests.add(g);friends.set(k,{g,left:0,at:null,speed:0})}
    },
    has:id=>friends.has(String(id)),
    // the player this frame: b the walker's body, view {on,yaw,sit,crouch,lean(out)->bool,far,t}. True when this is what shows them
    mine(b,{on,yaw,speed,sit,crouch,lean,far,t}){
      const s=self();me.g.on=false;if(!on||!s||!ready())return false;
      if(me.of!==s){const look=guestLook(s);me.of=s;
        if(me.g.look&&JSON.stringify(look)!==JSON.stringify(me.g.look)){life.guests.delete(me.g);me.g=guest();life.guests.add(me.g)}
        me.g.look=look}
      const g=me.g;
      Object.assign(g,{on:true,x:b.x,y:b.y,z:b.z,yaw:-yaw,near:far?0.3:1});g.lean=lean?.(g.tip)?g.tip:null;hold(g,{speed,sit,crouch,t});arms(g,'me');
      return true;
    },
    // a friend, just posed by rooms.js. avatar: their old figure, turned to face the way they do
    // (ride: {yaw}, the way the mount under them faces, or null)
    friend(id,avatar,lean,t=0,ride=null){
      const f=friends.get(String(id)),b=avatar.userData.doorBody;if(!f||!b||!ready())return false;
      const g=f.g;Object.assign(g,{x:b.x,y:b.y,z:b.z,yaw:ride?-ride.yaw:avatar.rotation.y-Math.PI/2});g.lean=lean?.(g.tip)?g.tip:null;
      f.left=0.4;hold(g,{speed:g.lean?0:f.speed,sit:ride?'ride':b.crouchBlend>0.5?'sit':null,t});arms(g,id);
      return true;
    },
    // (before the crowd's own update) how fast friends go, and who has not been heard of for a while
    update(dt){
      for(const f of friends.values()){
        const g=f.g;f.left-=dt;g.on=f.left>0&&ready();
        if(f.at&&dt>0){const v=Math.hypot(g.x-f.at[0],g.z-f.at[1])/dt;f.speed+=((v<20?v:0)-f.speed)*(1-Math.exp(-dt*9))}
        f.at=[g.x,g.z];
      }
    },
    dispose(){life.guests.delete(me.g);for(const f of friends.values())life.guests.delete(f.g);friends.clear()},
  };
}
