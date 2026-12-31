// The crawler's own hands on whatever Ari has them hold in the view from their own eyes: the hands and sleeves of the person they made in the
// threshold (assets/own-arms.js, self/look.js), in the city's light. The scene keeps placing the thing itself; this closes a hand round it.
//   createHeldHands({scene,light,inside,self,compile}) -> {want(), hold(cam,name,{at,turn,swing,guard,bow}) -> bool, hide(), dispose()}
//     self(): who the player is (cleanSelf); inside: as islandLit() takes it; compile: W.compile, so that nobody waits for a shader
//     fists(cam,{swing,left,walk,t}|null) -> bool: empty-handed, both up; left: which one strikes
//     warm()   out of sight, but got ready to be drawn
//     want()   they will be needed soon: make them ready
//     hold     at: where the grip is in the world; turn: the group that turns the thing before the eye (z along it, -y its edge); swing 0..1 through
//              a blow, or -1; block: held up against one (a bow is then in one hand); guard: the shield on the other arm; bow: the mesh of the bow, whose string and arrow are drawn from here.
//              false while there are no hands to show (the scene shows its simple one)
import * as THREE from 'three';
import {createOwnArms} from '../assets/own-arms.js';
import {personRecipe} from '../assets/aritor-people.js';
import {paintedRods,arrowShape} from '../assets/held-things.js';
import {islandLit} from '../island/standard.js';
import {smoothstep as ss} from '../lib/math.js';
import {lookOf} from './self/look.js';
import {readFace} from '../player-face.js';

// how thick each is in the hand, where along it the hand closes, and how it lies across the palm
const GRIPS={sword:{r:0.0145,at:-0.020,slant:1.22},scimitar:{r:0.0145,at:-0.022,slant:1.22},axe:{r:0.0175,at:-0.02,slant:1.28},warhammer:{r:0.0215,at:-0.02,slant:1.3},
  battlespear:{r:0.0195,round:true,slant:1.12},longspear:{r:0.0195,round:true,slant:1.12},quarterstaff:{r:0.0185,round:true,slant:1.12},rystaff:{r:0.0195,round:true,slant:1.12},woodsword:{r:0.0165,at:-0.022,slant:1.22}};
const NOCK=0.074,REST=-0.185,TIP=0.64;   // on the bow: how far over the hand the arrow lies; where the string hangs, and is tied

export function createHeldHands({scene,light,inside=null,self=()=>null,compile=null}){
  const BACK=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI),Qi=new THREE.Quaternion(),Qg=new THREE.Quaternion(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),own=[];
  let arms=null,of='',ok=false,busy=false,gone=false,string=null,arrow=null;
  function want(){
    const s=self(),key=s?JSON.stringify([s.people,s.look]):'';if(key===of)return;of=key;arms?.dispose();arms=null;ok=busy=false;if(!s)return;
    const look=lookOf(s),age=readFace(s.look.face).age;
    arms=createOwnArms({...personRecipe(look),finish:(q,m,{skin})=>{if(light)islandLit(q,light.U,{taps:4,skin,inside})}},{age:0.35+0.65*age});scene?.add(arms.group);
  }
  function ready(){
    want();if(!arms?.ready)return false;if(ok)return true;
    if(!busy){busy=true;const mine=arms;Promise.resolve(compile?.(mine.group)).catch(()=>{}).then(()=>{if(mine===arms&&!gone)ok=true})}
    return ok;
  }
  // the string as two lengths from the tips to the fingers, in place of the bow's own straight one
  function strung(bow){
    if(!string){string=new THREE.Group();const g=paintedRods([[new THREE.CylinderGeometry(0.0013,0.0013,1,4).translate(0,0.5,0),0xd8ccb0]]);own.push(g);for(let i=0;i<2;i++)string.add(new THREE.Mesh(g,bow.material));const a=arrowShape();own.push(a);arrow=new THREE.Mesh(a,bow.material)}
    const g=bow.geometry;if(!g.userData.unstrung){g.userData.unstrung=g.index.count;g.setDrawRange(0,g.index.count-48)}   // (the last rod of held-things.js bow())
    if(string.parent!==bow){bow.add(string);bow.add(arrow)}
  }
  function archer(bow,swing,block){
    const s=swing<0?0:swing,draw=0.17*ss(0,0.36,s)*(1-ss(0.41,0.43,s)),away=ss(0.45,0.62,s)*(1-ss(0.72,0.96,s)),loosed=block||s>0.415&&s<0.70,z=REST-draw,twang=s>0.42&&s<0.56?Math.sin(s*420)*0.012*(1-ss(0.42,0.56,s)):0;
    strung(bow);[-1,1].forEach((k,i)=>{const q=string.children[i];A.set(0,k*TIP,REST);B.set(twang,NOCK,z).sub(A);q.position.copy(A);q.scale.set(1,B.length(),1);q.quaternion.setFromUnitVectors(UP,B.normalize())});
    arrow.visible=!loosed;arrow.position.set(-0.012,NOCK,z);arrow.rotation.set(0,0,0);
    // the hand: on the string, a little back of it as it slips, down to the quiver at the hip, and up again with the next
    C.set(0,NOCK-0.022,z-0.05*ss(0.42,0.47,s)*(1-ss(0.5,0.6,s)));C.x-=0.24*away;C.y-=0.46*away;C.z-=0.02*away;if(away>0.01)arrow.position.add(B.set(-0.24*away,-0.46*away,-0.02*away));
    return C;
  }
  return {
    want,
    hide(){if(arms)arms.group.visible=false},
    warm(){ready()},
    // nothing in them: both fists up, and one or the other thrown (swing 0..1, out farthest where the blow lands). null puts them away
    fists(cam,o){
      if(!o||!ready()){if(arms)arms.group.visible=false;return false}
      const g=arms.group,{swing,left,walk,t}=o;g.position.copy(cam.position);g.quaternion.copy(cam.quaternion).multiply(BACK);
      const back=swing<0?0:ss(0,0.16,swing)*(1-ss(0.16,0.32,swing)),out=swing<0?0:ss(0.16,0.42,swing)*(1-ss(0.50,0.95,swing)),bob=Math.sin(t*2.1)*0.006+Math.abs(Math.sin(walk))*0.014;
      const hand=(s,mine)=>{const u=mine?out:0,b=mine?back:0,away=mine?0:out;   // s: 1 the left. The other one comes in to guard the chin
        const m=(p,q)=>p+(q-p)*u;   // from the guard (knuckles up, the thumb toward the face) to the blow (knuckles ahead, the palm down)
        return {key:'fist',p:[s*(0.112-0.080*u+0.03*b-0.015*away),-0.100+bob*(s>0?1:0.6)+0.020*u-0.03*b+0.02*away,(s>0?0.43:0.38)+0.17*u-0.08*b-0.03*away],
          dir:[-s*m(0.50,1),m(0.45,0.12),m(-0.60,0)],edge:[-s*m(0.15,0.05),m(0.75,-0.02),m(0.62,1)],r:0.0075,slant:1.42,fist:true,elbow:[s*m(0.35,0.5),-1,-0.2]}};
      arms.pose({l:hand(1,left),r:hand(-1,!left)});return true;
    },
    hold(cam,name,{at,turn,swing=-1,block=0,guard=null,bow=null}){
      if(!ready()){if(arms)arms.group.visible=false;return false}
      const g=arms.group;g.position.copy(cam.position);g.quaternion.copy(cam.quaternion).multiply(BACK);Qi.copy(g.quaternion).invert();
      const T=turn.quaternion,p=A.copy(at).sub(cam.position).applyQuaternion(Qi).clone(),v=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(T);
      if(bow){
        const drawn=swing<0?0:ss(0,0.3,swing)*(1-ss(0.5,0.7,swing)),c=archer(bow,swing,block>0.2).clone(),draw=c.applyQuaternion(T).add(p);
        arms.pose({l:{key:name,p:p.toArray(),dir:v(0,1,0).toArray(),edge:v(0.25,0,1).toArray(),r:0.0185,slant:1.36},r:block>0.2?null:{key:name,p:draw.toArray(),dir:v(0,1,0).toArray(),edge:v(0.35,0.1,1).toArray(),r:0.004,slant:1.45,hook:true,elbow:[-1+0.45*drawn,-0.85-0.35*drawn,-0.45]}});return true;
      }
      const G=GRIPS[name]||GRIPS.sword,r={key:name,p:v(0,0,G.at||0).add(p).toArray(),dir:v(0,0,1).toArray(),edge:G.round?null:v(0,-1,0).toArray(),r:G.r,slant:G.slant};let l=null;
      // behind the shield: the fist on its strap, upright
      if(guard){Qg.copy(Qi).multiply(guard.quaternion);const w=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(Qg);l={key:'strap',p:w(0,-0.03,-0.118).add(B.copy(guard.position).sub(cam.position).applyQuaternion(Qi)).toArray(),dir:w(0,1,0).toArray(),edge:w(1,0,0.1).toArray(),r:0.008,slant:1.35}}
      arms.pose({r,l});return true;
    },
    dispose(){gone=true;arms?.dispose();arms=null;for(const o of own)o.dispose();string?.removeFromParent();arrow?.removeFromParent()},
  };
}
