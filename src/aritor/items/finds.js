// What the lake leaves on the sand (docs/aritor-items.md): a few small crates a market day along the beaches round the city, each with one made
// thing in it. Where they lie follows from the day (stock.js), so a party sees the same ones; each crawler opens their own. Pure but for the stage.
//   shoreSpots(P,places,salt,day,n) -> [{x,z,y,yaw}]
//   createFinds({P,places,stage,snd}) -> {day(salt,day,gone), update(dt,me,ctx), aimed, used, opened, list, dispose}
//   opened: the find just opened, for one update ({key,id}); whoever made this says what was in it
import {findFor,FINDS} from './stock.js';
import {hashStr,mulberry32} from '../../lib/rng.js';

const SEE=80,REACH=2.1,LOW=1.25,HIGH=2.7,SCALE=0.62,GONE=0.5;
// dry sand above the tide that is open to walk up to: near the door's beach first, so that there is always one not far from where one arrives
export function shoreSpots(P,places,salt,day,n=FINDS){
  const R=mulberry32(hashStr('shore:'+salt+':'+day)),d=P.place('door'),out=[];
  for(let i=0;i<n;i++){
    const far=i<3?160:1500;
    for(let k=0;k<900;k++){
      const a=R()*Math.PI*2,r=far*(i<3?0.15+0.85*R():0.1+0.9*Math.sqrt(R())),x=d.x+Math.cos(a)*r,z=d.z+Math.sin(a)*r,s=P.shoreAt(x,z);
      if(s<3||s>22)continue;
      const y=P.heightAt(x,z);if(y<LOW||y>HIGH||P.deckAt(x,z)!==null||Math.abs(P.heightAt(x+0.8,z)-y)>0.4||Math.abs(P.heightAt(x,z+0.8)-y)>0.4)continue;
      if(P.roadAt?.(x,z)>90||P.storeAt?.(x,z)||places.blocked(x,z,0.9)||out.some(q=>Math.hypot(q.x-x,q.z-z)<24)||Math.hypot(d.x-x,d.z-z)<5)continue;
      out.push({x,z,y,yaw:R()*6.28});break;
    }
  }
  return out;
}
export function createFinds({P,places,stage=null,snd=()=>{}}){
  let list=[],aimed=null,used=false,opened=null,look=0;const drop=q=>{q.prop?.remove();q.prop=null};
  function day(salt,n,gone=[]){
    for(const q of list)drop(q);
    list=shoreSpots(P,places,salt,n).map((s,i)=>({...s,key:'find#'+i,id:findFor(i,salt,n),going:0})).filter(q=>q.id&&!gone.includes(q.key));
  }
  function update(dt,me,{busy=false,aloft=false}={}){
    used=false;opened=null;aimed=null;
    if((look-=dt)<=0){look=0.3;
      for(const q of list){const near=Math.hypot(q.x-me.x,q.z-me.z)<SEE;
        if(near&&!q.prop&&stage){q.prop=stage.prop('crate');Object.assign(q.prop,{x:q.x,z:q.z,y:q.y-0.09,yaw:q.yaw,pitch:0.16,roll:0.1,scale:SCALE})}
        else if(!near&&q.prop)drop(q)}}
    for(const q of list)if(q.going){q.going+=dt/GONE;if(q.prop)q.prop.scale=SCALE*Math.max(0.01,1-q.going);if(q.going>=1)drop(q)}
    if(list.some(q=>q.going>=1))list=list.filter(q=>q.going<1);
    if(busy||aloft)return;
    let best=REACH;
    for(const q of list){
      if(q.going)continue;const dx=q.x-me.x,dz=q.z-me.z,d=Math.hypot(dx,dz);
      if(d<best&&(d<0.7||(dx*me.fx+dz*me.fz)/d>0.55)&&Math.abs(me.y-q.y)<1.5){best=d;aimed=q}
    }
    if(aimed&&me.press){used=true;opened={key:aimed.key,id:aimed.id};aimed.going=0.001;aimed=null;snd('voxelLeaf')}
  }
  return {day,update,get aimed(){return !!aimed},get used(){return used},get opened(){return opened},get list(){return list},dispose(){for(const q of list)drop(q);list=[]}};
}
