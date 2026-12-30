// The Battle of Vreh's Valley, played (docs/aritor.md "The Barbitseum"): what games.js does not know of a Kirodon. The beasts under the sand, the arrows,
// a crawler's own part in it (the wall, the warning, the panther, the ride), and what is said. vreh.js is the battle itself. No page, no THREE.
//   createValley({arena,life,things (valley-things.js, or null),heard(name,x,z,range,o)}) -> {
//     begin(K), end(), event(e) -> was it one of these?, draw(dt,K,{far,boss,eye,guest(i),mine}), offer(q,K) -> {label,op}|null, goal(q,K) -> a line for the screen,
//     seat(q,K) -> where one who rides sits {x,y,z,yaw}|null }
import {createVreh,TALE,TRAP,SCHOOL_NAMES} from './vreh.js';
import {fresh,spend} from '../herd.js';
import {KINDS} from '../fauna/minds.js';
import {STRIDES,peltTint} from '../../assets/aritor-beasts.js';
import {SKIZAT_SEAT} from '../../assets/aritor-skizat.js';
import {floorAt} from './shape.js';
import {clamp} from '../../lib/math.js';

export {createVreh,SCHOOL_NAMES};
// in the order of vreh.js's schools: the militia of Spadilla in red, bandits of the forest, rebels of Attar in black
export const CLOTHS=[[0.30,0.030,0.020],[0.070,0.105,0.040],[0.050,0.048,0.052]],INKS=['#8c1c14','#4d6a2a','#1c1a18'];
// (word for word the seventh chapter's; a line too long for one breath is cut in two)
export const SAYS={
  surprise:'Be on the lookout for any surprises. Fayodan warned me the game orchestrators have a twist planned,',threat:"and if any of you filthy, stinking skotters thinks for even just one second about stepping out of line, I'll cut you down myself.",
  howdo:'How will you do that?',withthis:'With this.',how:"No, no. I mean how will you tell if we're thinking about breaking rank? I mean, seeing as you have such a hard time thinking yourself.",
  rotate:'Rotate right! Hold the wall, and come in on the outside of Kalon!',press:'Press! Shields up, spears out! We are winning this!',
  pact:'Fraya School and Kalon School made some sort of deal. Fraya is going to pin us against them!',forbidden:"Nonsense. That's forbidden.",prove:"It's only forbidden if they can prove it!",sangi:'I think we should listen to Ezonai.',
  slaughter:"Listen, we don't have much time to come up with another plan. If we stand here debating, they'll get around us and we'll be slaughtered, we have to act now!",
  thing:'What is that thing?',majan:"It's a Majan Panther. Barna, do you know how to ride one of those?",plan:'Men! I have a plan to save us, but I need your help.',bull:'If Barna and I can reach the skizats, we can use the bull to drive them into the bandits, scattering them and preventing them from striking at us.',
  holdline:"We're doing no such thing. Hold the line.",chosk:'I say we listen to Ezonai.',punch:'Punch us a hole through the Spadillite Militia!',
  look:'Look, it has killed the bull. They follow the bull wherever it goes. We have to kill the panther first.',knife:'Barna, hand me your knife.',work:'Do you think this will really work?',hope:"We'd better hope lad, or Tega School's going to suffer a massacre.",hold:'Hold the yacaks, and hold on!',sick:'I feel sick.',
};
// what whoever stands near enough sees of the killing (games.js: told, not spoken)
export const TELLS={barna:'Barna strikes his spear through the shield wall, killing a man.',bled:'The man drops. Ezonai feels his lifeforce bleed out and vanish into the Celestial Realm.'};
const OPEN={
  warn:'shout: they are coming round the back!',mount:'climb on, and hold the yacaks',
};
const GOAL=(K,q)=>{const n=TALE[K.tale];
  if(q.state==='ride')return n==='ride'?'Hold on. Left and right keep you clear of the others':'';
  if(K.t<0)return 'Take your place in the wall, beside Ezonai';
  return {march:'Keep your place in the wall, beside Ezonai',clash:'Keep your place, block, and strike when they open up',pact:K.told?'Hold the wall':'Hold the wall, and watch what Fraya School is doing',twist:'Hold the wall',push:'Stay close to Ezonai: they are breaking through',three:'Three of them are after you',panther:'Help Ezonai and Barna with the panther. Stay out of its leap',head:'The herd follows the bull. Give Ezonai a moment',call:K.c1?'Get up on a skizat before they go':'Stay near Ezonai',ride:'',through:'',end:''}[n]||''};

export function createValley({arena:A,life,things=null,heard=()=>{}}){
  const fauna=life?.fauna,beasts=[];let run=null,call=0,step=0,growl=0,lead_=null;
  const S=STRIDES.skizat,frames=k=>Object.fromEntries(KINDS[k].clips.map(c=>[c[0],c[1]])),FS=frames('skizat'),FP=frames('panther');
  function begin(K){
    end();run=K;for(const b of K.B){const cat=b.k==='cat',g={kind:cat?'panther':'skizat',on:false,x:0,y:0,z:0,yaw:0,gait:Object.assign(fresh(),{seed:b.seed??Math.random(),ph:Math.random()}),scale:b.k==='bull'?1.08:cat?1:0.94+(b.i%5)*0.025,rise:0,tint:0,variant:b.k==='bull'?1:0,coat:b.i%4};
      g.tint=cat?0:tintOf(b.i);fauna?.guests.add(g);beasts.push(g)}
    fauna?.ask('skizat');fauna?.ask('panther');
  }
  function end(){for(const g of beasts)fauna?.guests.delete(g);beasts.length=0;things?.clear();run=null;lead_=null}
  // the look of each: one of the herd's own colors
  const tintOf=i=>peltTint('skizat',((i*0.37)%1));

  function beast(g,b,dt,boss){
    if(b.st==='under'){g.on=false;g.set=false;return}const k=boss?1:Math.min(1,dt*10);
    if(!g.set){g.lx=b.x;g.lz=b.z;g.a=b.a;g.h=b.h;g.set=true}const ox=g.lx,oz=g.lz;g.lx+=(b.x-g.lx)*k;g.lz+=(b.z-g.lz)*k;g.a+=Math.atan2(Math.sin(b.a-g.a),Math.cos(b.a-g.a))*k;g.h+=(b.h-g.h)*(boss?1:Math.min(1,dt*14));
    const [x,z]=A.at(g.lx,g.lz),ds=Math.hypot(g.lx-ox,g.lz-oz),v=dt>0?ds/dt:0;Object.assign(g,{on:true,x,z,y:A.y+(floorAt(g.lx,g.lz)??0.08)+g.h,yaw:A.face(g.a)});
    if(g.kind==='panther'){
      const at={eat:'eat',stalk:v>0.7?'walk':'stalk',pounce:'leap',hurt:'hurt',dead:'dead',leap:'canter',run:v>5?'canter':v>2.2?'trot':'walk'}[b.st]||'stand';
      if(at==='leap'){g.gait.clip='leap';g.gait.k=1;g.gait.was=null;g.gait.f=Math.min(12.99,clamp(b.t/(b.air||0.6),0,1)*13)}
      else if(at==='hurt'){if(g.gait.clip!=='hurt'){g.gait.clip='hurt';g.gait.f=0;g.gait.k=1}g.gait.f=Math.min(28.99,b.t/0.055)}
      else spend(g.gait,STRIDES.panther,FP,at,ds,dt,KINDS.panther.rest)}
    else spend(g.gait,S,FS,b.st==='dead'?(run.cutOff?'headless':'dead'):b.st==='leap'?'canter':v>4.8?'canter':v>2?'trot':v>0.12?'walk':'stand',ds,dt,KINDS.skizat.rest);
  }

  return {
    begin,end,beasts,
    event([k,a,b,c,d]){
      const K=run;if(!K)return false;
      if(k==='shoot'){const f=K.F[a],[x,z]=A.at(f.x,f.z),[u,w]=A.at(b,c);things?.shoot({x,y:A.y+1.5,z},{x:u,y:A.y+0.16,z:w},d);if((step+=1)%3===0)heard('aritorBow',x,z,60,{vol:0.7});return true}
      if(k==='arrow'){const [x,z]=A.at(a,b);if(c)things?.drop(x,z);heard(c===2?'aritorBlades':'aritorArrow',x,z,34,{vol:0.6});return true}
      if(k==='trap'){const [x,z]=A.at(TRAP.x,TRAP.z);heard('aritorHatch',x,z,220);heard('aritorRoar',A.x,A.z,260,{vol:0.8});return true}
      if(k==='beast'){const q=K.B[a],[x,z]=A.at(q.x,q.z);
        if(b==='leap'||b==='call')heard('aritorSkizat',x,z,b==='call'?160:90);else if(b==='roar'||b==='growl'||b==='speared')heard('aritorPanther',x,z,b==='growl'?70:200,{low:b==='growl'});else if(b==='spring')heard('aritorPanther',x,z,60,{low:true});else if(b==='cut')heard('aritorStrike',x,z,60);else if(b==='trample')heard('aritorStrike',x,z,80,{hard:true});else if(b==='killed'){heard('aritorSkizat',x,z,160);heard('aritorRoar',A.x,A.z,260,{vol:0.7})}else if(b==='dead')heard('aritorRoar',A.x,A.z,300);
        return true}
      return k==='tale'||k==='ride';
    },
    draw(dt,K,{far=false,boss=true,eye=null,guest=()=>null,mine=null}={}){
      if(far){for(const g of beasts)g.on=false;things?.trap(0);return}
      for(const [i,b] of K.B.entries())beast(beasts[i],b,dt,boss);
      things?.trap(K.tale>=3?boss?K.trap:(call=Math.min(1,call+dt*2)):(call=0));
      // the leader's feather goes where he goes
      lead_??=K.F.find(f=>f.name==='feather');const g=lead_&&guest(lead_.i);things?.feather(g?.on&&K.up(lead_)?{x:g.x,y:g.y+1.80*(g.look?.scale||1),z:g.z,yaw:g.yaw}:null);
      const s=mine&&K.over===null?K.spot(mine.hero):null;if(s){const [x,z]=A.at(...s),n=Math.hypot(mine.x-s[0],mine.z-s[1]);things?.place(n>0.55?{x,y:A.y+(floorAt(...s)??0.08)+0.03,z}:null)}else things?.place(null);
      // the ground under so many feet
      if(eye&&(growl-=dt)<0){growl=0.30;let best=60,q=null;for(const [i,b] of K.B.entries())if(b.k==='skizat'&&beasts[i].on&&b.v>4){const d=Math.hypot(beasts[i].x-eye.x,beasts[i].z-eye.z);if(d<best){best=d;q=beasts[i]}}if(q)heard('aritorHooves',q.x,q.z,60,{vol:0.9})}
      things?.update(dt);
    },
    // where a rider sits: the ground they are given is a meter under the seat
    seat(q,K){if(q?.state!=='ride')return null;const g=beasts[q.beast];if(!g?.on)return null;const a=g.yaw,s=-SKIZAT_SEAT[1]*g.scale;return {x:g.x-Math.sin(a)*s,z:g.z-Math.cos(a)*s,y:g.y+(SKIZAT_SEAT[0]*g.scale-1.0)+0.035*Math.sin(g.gait.f*0.62),yaw:a}},
    offer(q,K){
      if(!q||K.over!==null||!K.up(q))return null;
      if(TALE[K.tale]==='pact'&&!K.told&&K.warned===null)return {op:'warn',label:OPEN.warn};
      if(K.canMount(q))return {op:'mount',label:OPEN.mount};
      return null;
    },
    goal:(q,K)=>K.over!==null||!K.up(q)?'':GOAL(K,q),
    says:SAYS,tells:TELLS,
  };
}
