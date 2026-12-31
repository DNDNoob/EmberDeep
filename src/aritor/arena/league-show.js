// A round of the league, played (docs/aritor.md "The league"): what games.js does not know of a Kirodon. With the same face as later.js. league-game.js is
// the round as numbers, league-things.js draws what is neither person nor beast. No page, no THREE.
//   createLeagueShow({arena,life,things (valley-things.js, for its arrows, or null),league (league-things.js, or null),heard}) -> {begin(K), end(), event(e), draw(dt,K,q), offer(), goal(q,K), seat(q,K), head(K)}
import {FIRE,SMOKE,NET,LIGHT_R,TIME,PAIRS_LEFT} from './league-game.js';
import {SCHOOLS,FORMS} from './league.js';
import {HILLS} from './shape.js';
import {hillAt} from './steps.js';
import {fresh,spend} from '../herd.js';
import {KINDS} from '../fauna/minds.js';
import {STRIDES,peltTint} from '../../assets/aritor-beasts.js';
import {SKIZAT_SEAT} from '../../assets/aritor-skizat.js';

const short=i=>SCHOOLS[i].name.replace(' School',''),clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
export function createLeagueShow({arena:A,life,things=null,league=null,heard=()=>{}}){
  const fauna=life?.fauna,beasts=[],frames=k=>Object.fromEntries(KINDS[k].clips.map(c=>[c[0],c[1]])),FR={skotter:frames('skotter'),skizat:frames('skizat')};let run=null,twang=0,feet=0;
  const at=(x,z)=>A.at(x,z);
  function begin(K){end();run=K;for(const b of K.B){const g={kind:b.k,on:false,x:0,y:0,z:0,yaw:0,gait:Object.assign(fresh(),{seed:Math.random(),ph:Math.random()}),scale:b.k==='skotter'?1.10+(b.n%3)*0.06:1.0,rise:0,tint:b.k==='skizat'?peltTint('skizat',0.62+b.n*0.1):0,variant:0,coat:b.n%4};fauna?.guests.add(g);beasts.push(g)}for(const k of new Set(K.B.map(b=>b.k)))fauna?.ask(k)}
  function end(){for(const g of beasts)fauna?.guests.delete(g);beasts.length=0;things?.clear();league?.clear();run=null}
  return {
    begin,end,beasts,says:{},
    event([k,a,b,c,d]){
      const K=run;if(!K)return false;
      if(k==='shoot'){const f=K.F[a];if(!f)return true;const [x,z]=at(f.x,f.z),[u,w]=at(b,c);things?.shoot({x,y:A.y+K.floor(f.x,f.z)+1.5,z},{x:u,y:A.y+K.floor(b,c)+0.10,z:w},d);if((twang+=1)%2===0)heard('aritorBow',x,z,60,{vol:0.6});return true}
      if(k==='arrow'){const [x,z]=at(a,b);if(c)things?.drop(x,z);heard('aritorArrow',x,z,30,{vol:0.4});return true}
      if(k==='oil'){const f=K.F[a];if(!f)return true;const [x,z]=at(f.x,f.z),[u,w]=at(b,c);league?.pot({x,y:A.y+K.floor(f.x,f.z)+1.7,z},{x:u,y:A.y+0.15,z:w},d);heard('aritorWhoosh',x,z,40,{vol:0.6});return true}
      if(k==='fire'){const [x,z]=at(a,b);heard('aritorFire',x,z,90);return true}
      if(k==='net'){const f=K.F[b];if(f){const [x,z]=at(f.x,f.z);heard('aritorWhoosh',x,z,44)}return true}
      if(k==='up'){const f=K.F[a];if(f){const [x,z]=at(f.x,f.z);heard('aritorHatch',x,z,70,{vol:0.7});heard('aritorGasp',x,z,60,{vol:0.6})}return true}
      if(k==='trap'){const [x,z]=at(a,b);heard('aritorHatch',x,z,200);heard('aritorRoar',A.x,A.z,240,{vol:0.7});return true}
      if(k==='beast'){const q=K.B[a];if(!q)return true;const [x,z]=at(q.x,q.z);if(b==='cut')heard('aritorStrike',x,z,40,{vol:0.6});else if(b==='toss')heard('aritorStrike',x,z,70,{hard:true});else if(q.k==='skizat')heard('aritorSkizat',x,z,110);else{heard('aritorSkotter',x,z,b==='snort'?170:90,{low:b==='down'});if(b==='down'){heard('aritorThud',x,z,120);heard('aritorRoar',A.x,A.z,260)}}return true}
      if(k==='hill'){if(b>=0){const [x,z]=at(HILLS[a].x,HILLS[a].z);heard('aritorCheer',x,z,130,{vol:0.6})}return true}
      return false;   // (bonus and pair: games.js has words for them)
    },
    draw(dt,K,{far=false,boss=true,eye=null,guest=()=>null,mine=null}={}){
      if(far){for(const g of beasts)g.on=false;league?.clear();return}
      for(const [i,b] of K.B.entries()){
        const g=beasts[i];if(b.st==='in'||b.st==='gone'){g.on=false;g.set=false;continue}const q=boss?1:Math.min(1,dt*10);if(!g.set){g.lx=b.x;g.lz=b.z;g.a=b.a;g.set=true}
        const ox=g.lx,oz=g.lz;g.lx+=(b.x-g.lx)*q;g.lz+=(b.z-g.lz)*q;g.a+=Math.atan2(Math.sin(b.a-g.a),Math.cos(b.a-g.a))*q;const [x,z]=at(g.lx,g.lz),ds=Math.hypot(g.lx-ox,g.lz-oz),v=dt>0?ds/dt:0,sk=b.k==='skizat';
        Object.assign(g,{on:true,x,z,y:A.y+K.floor(g.lx,g.lz),yaw:A.face(g.a)});spend(g.gait,STRIDES[b.k],FR[b.k],b.st==='down'?'lie':sk&&v>4.8?'canter':v>1.8?'trot':v>0.12?'walk':'stand',ds,dt,KINDS[b.k].rest)}
      if(eye&&(feet-=dt)<0){feet=0.28;let best=50,q=null;for(const [i,b] of K.B.entries())if(beasts[i].on&&b.v>2){const e=Math.hypot(beasts[i].x-eye.x,beasts[i].z-eye.z);if(e<best){best=e;q=beasts[i]}}if(q)heard('aritorHooves',q.x,q.z,50,{vol:0.8})}
      if(league){
        const spot=L=>L.map(q=>{const [x,z]=at(q.x,q.z);return {x,z,age:K.t-q.t}});
        league.fires(spot(K.fires).map(q=>({...q,k:q.age/FIRE.life})));league.smoke(spot(K.smoke).map(q=>({...q,k:q.age/SMOKE.life})));
        const N=[];for(const f of K.F)if(f.net>K.t&&K.up(f)){const g=f.hero===null?guest(f.i):mine===f?null:{on:true,...(([x,z])=>({x,z}))(at(f.x,f.z)),y:A.y+K.floor(f.x,f.z),yaw:0};if(g?.on)N.push({x:g.x,y:g.y,z:g.z,yaw:g.yaw||0,s:g.look?.scale||1,k:Math.min(1,(NET-(f.net-K.t))*4)})}league.nets(N);
        league.flags(K.form==='hills',K.hold.map(s=>s<0?null:SCHOOLS[K.five[s]].cloth),K.crown);const l=K.light&&K.t>0?at(K.light.x,K.light.z):null;league.light(l&&{x:l[0],z:l[1]},LIGHT_R,dt);
        const f=mine&&K.over===null&&K.t>-3?K.foeOf(mine.hero):null,g=f&&(guest(f.i)?.on?guest(f.i):null);league.ring(g?{x:g.x,y:g.y+(g.look?.scale||1)*0.02,z:g.z}:f?{...(([x,z])=>({x,z}))(at(f.x,f.z)),y:A.y+K.floor(f.x,f.z)}:null);league.update(dt)}
      things?.update(dt);
    },
    // where one who rides sits: the ground they are given is a meter under the seat
    seat(q,K){const i=K.B.findIndex(b=>b.by===q.i&&b.st!=='gone');if(i<0)return null;const g=beasts[i];if(!g?.on)return null;const s=-SKIZAT_SEAT[1]*g.scale;return {x:g.x-Math.sin(g.yaw)*s,z:g.z-Math.cos(g.yaw)*s,y:g.y+(SKIZAT_SEAT[0]*g.scale-1.0)+0.035*Math.sin(g.gait.f*0.62),yaw:g.yaw}},
    offer:()=>null,
    goal(q,K){
      if(K.over!==null||!K.up(q))return '';if(q.net>K.t)return 'A net! It holds you for a moment';
      if(K.t<0)return {half:'Find your stone',pairs:'Find your stone. One man will come for you, and nobody else may',hills:'Find your stone, and choose a hill',beasts:'Find your stone. Keep out of its way when it runs, strike when it stops'}[K.form];
      if(K.form==='pairs'){const f=K.foeOf(q.hero);return f?'Yours is the one from '+short(K.five[f.school])+', with the mark over his head':'Get your breath. Another one will come'}
      if(K.form==='hills'){const h=hillAt(q.x,q.z);return h>=0&&K.floor(q.x,q.z)>1.2?(K.hold[h]===q.school?'Your hill. Hold it':'Two of yours up here, and more than theirs, and it is yours'):K.crown>=0?'Up a ramp. The hill with the crown is worth two':'Up a ramp, and hold a hill'}
      if(K.form==='beasts')return 'Out of its way when it runs. Strike when it stops for breath';
      return K.light?'Whoever falls in the white light counts double':''},
    head(K){
      if(K.over!==null)return 'It is over';if(K.t<0)return FORMS[K.form].name;const n='<b>'+K.standing+'</b> standing';
      if(K.form==='pairs')return n+' · <b>'+Math.max(0,K.standing-PAIRS_LEFT)+'</b> to go';
      if(K.form==='hills'){const home=K.five.indexOf(4),own=home<0?-1:K.hold.filter(s=>s===home).length;return '<b>'+clock(Math.max(0,TIME.hills-K.t))+'</b> · '+(own>=0?'Tega holds <b>'+own+'</b> of 4 hills':n)}
      if(K.form==='beasts'){const L=K.B.filter(b=>b.k==='skotter');return '<b>'+L.filter(b=>b.st==='down').length+'</b> of '+L.length+' skotters down · '+n}
      return null},
  };
}
