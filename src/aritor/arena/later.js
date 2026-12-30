// The two later battles of the book, played (docs/aritor.md "Made to Suffer", "The Fourth Battle"): what games.js does not know of a Kirodon. With the
// same face as valley.js, which does this for Vreh's Valley. suffer.js and eclipse.js are the games as numbers. No page, no THREE.
//   createLater({arena,life,stage (stage-things.js, or null),things (valley-things.js, or null),heard}) -> {begin(K), end(), event(e), draw(dt,K,q), offer(q,K),
//     goal(q,K), seat(q,K), head(K) what stands on the screen in place of a count, says}
import {createSuffer,TALE,SCHOOL_NAMES} from './suffer.js';
import {createEclipse,PART,leanAt,FEWEST} from './eclipse.js';
import {SUFFER,ECLIPSE} from './later-lines.js';
import {fresh,spend} from '../herd.js';
import {KINDS} from '../fauna/minds.js';
import {STRIDES} from '../../assets/aritor-beasts.js';

export {createSuffer,createEclipse,SCHOOL_NAMES,FEWEST};
// the uniform of Kosh for the three schools, and what people wear who were taken as they stood
export const CLOTHS=[[0.075,0.065,0.066],[0.30,0.030,0.020],[0.055,0.17,0.075],[0.30,0.26,0.20]],INKS=['#1c1a18','#8c1c14','#2f6a34','#8a7a56'];
const SADDLE=[1.40,-0.08];   // the hollow of a skotter's back: how high (a rider's own ground lies a meter under it), and how far along
const DOWN=-0.45;   // one calls to somebody by looking down at the wall; looking out over them, the same press is the bow's
const GOALS={
  suffer:(K,q)=>{const n=TALE[K.tale];if(K.t<0)return 'Line up behind Barna and Ezonai';if(K.mark===q.i)return 'Shoot, and the light will leave you. Where is up to you';
    return {up:'Up the ramp, to your place beside Ezonai',bows:'The tower watches for idle hands. Where your arrows go is up to you',press:'The tower wants to see arrows. Look down: those by the wall will hear you',climb:'They are climbing up at you. You can send them back down unhurt',eyes:'',flood:'Stay by them',end:'The tower wants to see arrows. Look down: those by the wall will hear you',after:''}[n]??''},
  eclipse:(K,q)=>{const n=PART[K.part],up=K.floor(q.x,q.z)>2.6;if(K.t<0)return 'Find your stone, and look for black cloth';
    return {rush:'The school that holds the tower when the light comes back has won',hold:up?'Hold it':'Up a ramp to the tower, or stay by your own',dark:'It is dark. Look for black cloth, and stay near it',loose:'Keep out of the way of the skotters',ring:'Eight of them are after Ezonai. Help him',calm:'Stay close to Ezonai. It is coming',charge:up?'Get off the tower!':'He is riding at the tower. Shout to those who are on it',fallen:'The flag! Stand round it',flag:'Stand round Ezonai and the flag until the light comes back',light:'',after:''}[n]??''},
};
export function createLater({arena:A,life,stage=null,things=null,heard=()=>{}}){
  const fauna=life?.fauna,beasts=[],frames=Object.fromEntries(KINDS.skotter.clips.map(c=>[c[0],c[1]]));let run=null,twang=0,feet=0;
  function begin(K){end();run=K;for(const b of K.B||[]){const g={kind:'skotter',on:false,x:0,y:0,z:0,yaw:0,gait:Object.assign(fresh(),{seed:Math.random(),ph:Math.random()}),scale:1.12+b.n*0.05,rise:0,tint:0,variant:0,coat:b.n};fauna?.guests.add(g);beasts.push(g)}if(beasts.length)fauna?.ask('skotter')}
  function end(){for(const g of beasts)fauna?.guests.delete(g);beasts.length=0;things?.clear();run=null}
  const at=(x,z)=>A.at(x,z);
  return {
    begin,end,beasts,says:{...SUFFER.says,...ECLIPSE.says},
    event([k,a,b,c,d]){
      const K=run;if(!K)return false;
      if(k==='shoot'){const f=K.F[a],[x,z]=at(f.x,f.z),[u,w]=at(b,c);things?.shoot({x,y:A.y+K.floor(f.x,f.z)+1.5,z},{x:u,y:A.y+K.floor(b,c)+0.10,z:w},d);if((twang+=1)%3===0)heard('aritorBow',x,z,60,{vol:0.6});return true}
      if(k==='arrow'){const [x,z]=at(a,b);if(c)things?.drop(x,z);heard('aritorArrow',x,z,30,{vol:0.4});return true}
      if(k==='beast'){const q=K.B[a],[x,z]=at(q.x,q.z);if(b==='toss'||b==='ram')heard('aritorStrike',x,z,b==='ram'?200:70,{hard:true});else heard('aritorSkotter',x,z,b==='snort'?170:60,{low:b==='soft'||b==='halt'});return true}
      if(k==='fall'){const [x,z]=at(-28,0);heard('aritorTimber',x,z,320);heard('aritorRoar',A.x,A.z,300);return true}
      return ['tale','part','climb','quiet','still','push','holds','flood'].includes(k)&&k!=='flood';
    },
    draw(dt,K,{far=false,boss=true,eye=null,mine=null}={}){
      if(far){for(const g of beasts)g.on=false;return}
      for(const [i,b] of (K.B||[]).entries()){
        const g=beasts[i];if(b.st==='in'&&b.v<0.1||b.st==='gone'){g.on=false;g.set=false;continue}const q=boss?1:Math.min(1,dt*10);if(!g.set){g.lx=b.x;g.lz=b.z;g.a=b.a;g.set=true}
        const ox=g.lx,oz=g.lz;g.lx+=(b.x-g.lx)*q;g.lz+=(b.z-g.lz)*q;g.a+=Math.atan2(Math.sin(b.a-g.a),Math.cos(b.a-g.a))*q;const [x,z]=at(g.lx,g.lz),ds=Math.hypot(g.lx-ox,g.lz-oz),v=dt>0?ds/dt:0;
        Object.assign(g,{on:true,x,z,y:A.y+Math.min(0.6,K.floor(g.lx,g.lz)),yaw:A.face(g.a)});spend(g.gait,STRIDES.skotter,frames,v>1.8?'trot':v>0.12?'walk':'stand',ds,dt,KINDS.skotter.rest)}
      if(stage&&K.kind==='eclipse'){
        stage.lean(K.fallAt===null?0:leanAt(K.t-K.fallAt),K.side);stage.tint(K.holder);const f=K.flagBy>=0?K.F[K.flagBy]:null;stage.flag(f?{x:f.x-Math.sin(f.a)*0.1,z:f.z+0.45,y:0.1+2.15,yaw:0.4}:null);
        if(eye&&(feet-=dt)<0){feet=0.28;let best=50,q=null;for(const [i,b] of K.B.entries())if(beasts[i].on&&b.v>2){const e=Math.hypot(beasts[i].x-eye.x,beasts[i].z-eye.z);if(e<best){best=e;q=beasts[i]}}if(q)heard('aritorHooves',q.x,q.z,50,{vol:0.8})}
      }
      const s=mine&&K.over===null&&K.spot?.(mine.hero);if(s){const [x,z]=at(...s),n=Math.hypot(mine.x-s[0],mine.z-s[1]);things?.place(n>0.6?{x,y:A.y+K.floor(...s)+0.03,z}:null)}else things?.place(null);
      things?.update(dt);
    },
    // where one who rides sits
    seat(q,K){if(!K.B)return null;const i=K.B.findIndex(b=>b.by===q.i);if(i<0)return null;const g=beasts[i];if(!g?.on)return null;return {x:g.x-Math.sin(g.yaw)*SADDLE[1],z:g.z-Math.cos(g.yaw)*SADDLE[1],y:g.y+SADDLE[0]*g.scale-1.0+0.03*Math.sin(g.gait.f*0.5),yaw:g.yaw}},
    offer(q,K,{pitch=-1}={}){
      if(!q||K.over!==null||!K.up(q))return null;
      if(K.kind==='suffer')return K.canPush(q)?{op:'push',label:'catch their arm, and send them back down'}:pitch<DOWN&&K.canStill(q)?{op:'still',label:'call down: lie down, lie still'}:null;
      return K.canSteady(q)?{op:'steady',label:'take the rope, and hold it still'}:K.canWarn(q)?{op:'warn',label:'shout: get off the tower!'}:null},
    goal:(q,K)=>K.over!==null||!K.up(q)?'':GOALS[K.kind](K,q),
    head(K){if(K.kind==='suffer')return K.over!==null?'It is over':K.t<0?'A game without a name':SUFFER.name;if(K.t<0||K.over!==null)return null;const s=K.standing+'</b> standing · ';return '<b>'+s+(K.fallAt!==null?(K.flagBy>=0?'Tega has the flag':'the tower is down'):K.holder<0?'nobody holds the tower':['Kalon','Gado','Tomah','Fraya','Tega'][K.holder]+' holds the tower')},
  };
}
