// Draws the carriages of the ring and the village's carts (carriages.js says where each is): bodies and turning wheels as a few instanced draws, a driver on the box and
// a passenger or two from the crowd, and their lanterns. The bruskav that pull them are drawn by life.js with the rest of its beasts.
//   createCarriageView({P,materials}) -> {group,shadowGroup,addTo(W),update(dt,eye,W,life),flush(),dispose(),stats}
import * as THREE from 'three';
import {carriage,carriageWheel,CARRIAGE_WHEELS,villageCart,WAIN_WHEEL} from '../assets/aritor-props.js';
import {COACH,COACHES} from './carriages.js';
import {lookOf} from './carriage-looks.js';
import {hash2} from '../lib/rng.js';

const DRAWN=280,DETAIL=60,CREW=110,LAMPS=3;
const CARTS=4;   // as many of the village's as can be in sight at once

export function createCarriageView({P,materials}){
  const R=P.coaches;if(!R)return null;
  const group=new THREE.Group(),shadowGroup=new THREE.Group(),own=[],stats={near:0};group.name='carriages';
  const M4=new THREE.Matrix4(),base=new THREE.Matrix4(),q4=new THREE.Quaternion(),e3=new THREE.Euler(0,0,0,'YXZ'),v3=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
  const meshes=[],batch=(cap,make)=>{const b={main:null,cast:null,n:0};meshes.push(b);
    jobs.push(()=>{const g=make();own.push(g);for(const [to,mat,key] of [[group,materials.solid,'main'],[shadowGroup,materials.shadow,'cast']]){const m=new THREE.InstancedMesh(g,mat,cap);m.frustumCulled=false;m.matrixAutoUpdate=false;m.count=0;m.visible=false;if(key==='cast')m.layers.set(3);to.add(m);b[key]=m}});return b};
  const jobs=[];
  // red goes the ring's own way, blue against it
  const body=[0,1].map(way=>[0,1].map(lod=>batch(COACH.each,()=>carriage({seed:way,lod,wheels:false,riding:true}))));
  const wheels=Object.values(CARRIAGE_WHEELS).map(([x,r,z])=>({x,r,z,b:batch(COACHES*2,()=>carriageWheel({R:r}))}));   // one level: two draws for every wheel out
  const wain=[0,1].map(lod=>batch(CARTS,()=>villageCart({seed:1,lod,wheels:false}))),wainWheel=batch(CARTS*2,()=>carriageWheel({R:WAIN_WHEEL[1]}));
  const add=(b,m,shade)=>{if(!b.main||b.n>=b.main.instanceMatrix.count)return;b.main.setMatrixAt(b.n,m);if(shade)b.cast.setMatrixAt(b.n,m);b.n++};
  const lamps=Array.from({length:LAMPS*2},()=>Object.assign([0,-999,0,0.9],{moves:true}));
  const crews=new Map();let was=-1,riding=false;
  const local=(c,x,z)=>{const co=Math.cos(c.yaw),si=Math.sin(c.yaw);return [c.x+x*co+z*si,c.z-x*si+z*co]};
  const ground=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  const ashore=k=>{const q=crews.get(k);if(q){for(const a of q.list)a.remove();crews.delete(k)}};
  // the driver, and whoever else is going the same way: the same for everybody, by the carriage and the stop last passed
  const crew=(c,life,night)=>{
    const leg=c.next,dark=night>0.6,look=lookOf(c),down=c.beast.dead;let q=crews.get(c.k);
    if(q&&(q.leg!==leg||q.dark!==dark)&&!c.rider&&!down){ashore(c.k);q=null}
    if(!q){q={leg,dark,list:[]};crews.set(c.k,q);
      const d=life.actor({id:'coachman'+c.k,kind:'carter',seed:(0.21+c.k*0.137)%1});Object.assign(d,{coach:true,arms:null,clip:'drive',at_:look.box,face:0,h:look.up-0.47});q.list.push(d);
      // (one companion at most in a carriage, two on a cart: full people are many draws each)
      for(const i of c.cart?[4,3,5]:[2,3,1]){const u=hash2(c.k*31+leg,i*7+1,53);if(u>(dark?0.1:c.cart?0.5:0.34)||q.list.length>look.most)continue;
        const a=life.actor({id:`coachfare${c.k}.${leg}.${i}`,kind:c.cart?(u<0.2?'farmhand':u<0.33?'townswoman':'porter'):u<0.06?'noble':u<0.2?'townswoman':'townsman',seed:(u*29.3+i*0.19)%1});const [x,z,f]=look.seats[i];Object.assign(a,{coach:true,arms:null,clip:'sit',at_:[x,z],face:f,h:look.floor+(c.cart?look.sit-0.47:0),seat:i});q.list.push(a)}}
    // the coachman shows their back, and from inside the cabin everybody is the light copy (a rider's view has the whole city in it too)
    for(const [i,a] of q.list.entries()){if(a.folk)a.folk.lite=!i||c.rider;
      // the beast is dead: they get down and stand by
      if(down){[a.x,a.z]=local(c,2,1.2-i*0.9);Object.assign(a,{coach:false,clip:'stand',arms:null,lift:0,yaw:c.yaw+(i?0.4:-0.4),on:true});continue}
[a.x,a.z]=local(c,a.at_[0],a.at_[1]);a.yaw=c.yaw+a.face;a.lift=c.y+c.bob+a.h-ground(a.x,a.z);a.on=!(a.seat!==undefined&&life.seatTaken?.(a.x,a.z))}
  };
  const api={
    group,shadowGroup,lamps,stats,
    addTo(W){W.scene.add(group);W.shadowScene.add(shadowGroup);W.movingLamps=[...(W.movingLamps||[]),...lamps]},
    update(dt,eye,W,life){
      let made=1;while(jobs.length&&made--)jobs.shift()();
      // (where nobody else moves them on: pictures and tests of the city alone)
      if(R.sec===was&&W?.state)R.set(W.state.t,dt,{eye,people:life?.standing(),jumps:W.state.jumps??0});was=R.sec;
      for(const b of meshes)b.n=0;
      const near=R.list.filter(c=>c.near&&Math.hypot(c.x-eye.x,c.z-eye.z)<DRAWN).sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z));stats.near=near.length;
      for(const c of near){
        const d=Math.hypot(c.x-eye.x,c.z-eye.z),lod=d<DETAIL||c.rider?0:1,shade=d<150,way=c.dir>0?0:1;
        M4.compose(v3.set(c.x,c.y+c.bob,c.z),q4.setFromEuler(e3.set(c.pitch,c.yaw,c.roll)),one);add(c.cart?wain[lod]:body[way][lod],M4,shade);
        base.compose(v3.set(c.x,c.y,c.z),q4.setFromEuler(e3.set(c.pitch,c.yaw,0)),one);
        if(c.cart){for(const s of [-1,1]){const [x,R,z]=WAIN_WHEEL;M4.compose(v3.set(s*x,R,z),q4.setFromEuler(e3.set(-c.odo/R,0,0)),one).premultiply(base);add(wainWheel,M4,shade)}continue}
        for(const w of wheels)for(const s of [-1,1]){M4.compose(v3.set(s*w.x,w.r,w.z),q4.setFromEuler(e3.set(-c.odo/w.r,0,0)),one).premultiply(base);add(w.b,M4,shade)}
      }
      for(const b of meshes)if(b.main){for(const m of [b.main,b.cast]){m.count=b.n;m.visible=b.n>0;m.instanceMatrix.needsUpdate=true}}
      lamps.forEach((l,i)=>{const c=near[i>>1];if(c){const [x,y,z]=lookOf(c).lamps[i&1];[l[0],l[2]]=local(c,x,z);l[1]=c.y+y}else l[1]=-999});
      // a rider's view has the whole city in it: nobody on the street is drawn in full meanwhile (from the bench they are never nearer than the light copy bears)
      {const now=R.list.some(c=>c.rider),O=life?.crowd?.levels?.options;if(O&&now!==riding){riding=now;O.most=now?0:99}}
      if(life){for(const c of R.list){if(c.near&&Math.hypot(c.x-eye.x,c.z-eye.z)<CREW||c.rider)crew(c,life,W?.state?.night??0);else ashore(c.k)}}
    },
    flush(){while(jobs.length)jobs.shift()()},
    dispose(){for(const k of [...crews.keys()])ashore(k);for(const o of own)o.dispose();for(const b of meshes){b.main?.dispose();b.cast?.dispose()}group.removeFromParent();shadowGroup.removeFromParent()},
  };
  return api;
}
