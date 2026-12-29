// The Bard's first appearance (docs/aritor.md "The Bard's first appearance"): one dusk, early on, there is a fire in the Public Square with a few
// people round it. When a crawler comes to it he is there in a flash, tells how Agravosk was made, and goes in a fall of leaves. Pure but for
// what it is handed: no THREE, no page. What is told and shown is script.js; what draws it is src/assets/aritor-fireshow.js.
//   createBardShow({P,life,stage,show,lamps,say,voice,snd,send,load,save,give,peers,busy,rng}) ->
//     {update(dt,me,sky,{watching,aloft}),recv(msg),dispose(),aimed,used,label,speaking,state,record,seen,actors}
//   show: fireShow() or null; lamps: the city's moving lamps (one is added while it burns); give(id) -> took it
//   me, sky: as for the tide walk. A party: every client runs it from the same second (kind 'bard'); the host passes on the leader's word alone
import {BEATS,THROWS,MUSIC,LAST,CLAP,LEAVES,CAKE,END,NEAR,stageAt,fireAt,bardAt,beatAt} from './script.js';
import {siteOf} from './site.js';
import {readTime} from '../../conversation.js';
import {aritorLook} from '../../assets/aritor-people.js';
import {freeAt} from '../events/kit.js';
import {TAU,clamp} from '../../lib/math.js';
import {mulberry32} from '../../lib/rng.js';

export const SAVE_KEY='ariBard',WINDOW=[0.785,0.862],GOOD='padorak_cake';
// on one of a crawler's first visits, whichever it is to be; what is missed comes on a later evening
export const VISITS=3;
const COME=130,NEARBY=22,PATIENCE=26,EARSHOT=32,STAY=38,LEFT=75,TELL=1,REACH=1.9,UNSEEN=42;
const lin=h=>[16,8,0].map(s=>{const c=((h>>s)&255)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});
const yawTo=(x,z,tx,tz)=>Math.atan2(x-tx,z-tz);

// the man: a long white beard and every color there is, the same each time he is met
export function bardLook(){
  const L=aritorLook(57,{people:'attarian',body:'bard',role:'town'}),white=lin(0xece8de);
  Object.assign(L,{hair:white,beardColor:white,beard:true,wear:['UnderRobe'],cloth:lin(0xb3202e),over:lin(0x1c4fa0),second:lin(0xe0a21c),sash:lin(0x1f8a5a),trouser:lin(0x6a2a86),stripe:2,extra:true,scale:1.05,smile:0.5});L.face={...L.face,heavy:0};return L;
}
// (few kinds of body, each being a draw of its own)
const FOLK=['townswoman','townsman','boy','townsman','townswoman','townsman','boy','townswoman','townsman','townswoman'];

export function createBardShow({P,life,stage=null,show=null,lamps=null,say=()=>{},voice=null,snd=()=>{},send=()=>{},load=()=>null,save=()=>{},give=()=>false,peers=()=>[],busy=()=>false,watching:spectator=false,rng=Math.random}){
  const kept=load(SAVE_KEY),rec=kept&&typeof kept==='object'&&kept.v===1?{...kept}:{v:1,visits:0,on:1+Math.floor(rng()*VISITS)};
  if(rec.day===undefined&&!spectator){rec.visits=Math.min(1e6,(rec.visits|0)+1);save(SAVE_KEY,rec)}
  const site=siteOf(P),out=[],fire={},lamp=[0,-999,0,0];lamp.moves=true;
  // run: {n (its day), t (seconds since he came; below 0 only the fire is there), wait, sync, ...}
  let run=null,done=-1,gone=false,me={x:0,y:0,z:0,fx:0,fz:-1},sky=null,used=false,aimed=false,label='',clock=0,watching=false,early=null;
  const actors={bard:null,crowd:[]},things={hearth:null,cake:null},zone={x:site.x,z:site.z,r:7.5};
  if(show){show.node.position.set(site.x,site.y,site.z);show.node.rotation.y=site.yaw;show.node.visible=false}
  if(stage)for(const n of ['hearth','padorakCake'])stage.prop(n).remove();   // made now, behind the loading screen
  // from the fire's frame to the city's
  const C=Math.cos(site.yaw),S=Math.sin(site.yaw),at=(x,z)=>[site.x+x*C+z*S,site.z-x*S+z*C],ground=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  const from=()=>Math.hypot(me.x-site.x,me.z-site.z),everyone=()=>[me,...peers()];
  const heard=(name,o={})=>{const v=clamp(1-from()/60,0,1);if(v>0)snd(name,{...o,vol:v*(o.vol??1),v})};

  /* ---------- the fire and the people ---------- */
  // with so many in one place and the show above them, only the nearest is drawn hair by hair
  const few=n=>{const O=life?.crowd?.levels?.options;if(O)O.most=n};
  function raise(n,t){
    lower();few(1);const r=mulberry32(n*131+9);
    if(stage){things.hearth=stage.prop('hearth');Object.assign(things.hearth,{x:site.x,y:site.y,z:site.z})}
    // each has a place in the ring; some are at the fire already, the rest stand about and come over
    const turn=r()*TAU;for(const [i,kind] of FOLK.entries()){const small=kind==='boy'||kind==='girl',a=turn+i*TAU/FOLK.length*0.86+(r()-0.5)*0.12,d=(small?3.9:i%2?5.1:6.1)+r()*0.35,early=t<0&&i%5===0,w=9.5+r()*5;
      const x=site.x+Math.sin(a)*d,z=site.z+Math.cos(a)*d,far=[site.x+Math.sin(a+0.1)*w,site.z+Math.cos(a+0.1)*w];if(!freeAt(P,x,z,0.28))continue;
      let clear=freeAt(P,...far,0.3);for(let k=0.2;k<1&&clear;k+=0.2)clear=freeAt(P,x+(far[0]-x)*k,z+(far[1]-z)*k,0.3);
      const come=!early&&t<20&&clear,p=life.actor({id:'bard-'+i,kind,seed:(i*0.137+n*0.071)%1,x:come?far[0]:x,z:come?far[1]:z});
      Object.assign(p,{spot:[x,z],late:come?0.8+r()*9:0,here:!come,i,yaw:come?r()*TAU:yawTo(x,z,site.x,site.z),clip:come?i%2?'talk':'stand':'watch'});p.arms=null;actors.crowd.push(p)}
    if(life)life.zone=life.zone||zone;
    if(lamps&&!lamps.includes(lamp))lamps.push(lamp);if(show)show.node.visible=true;
  }
  function bard(){const a=actors.bard=life.actor({id:'bard',kind:'bard',seed:0.57,x:site.x,z:site.z});if(a.folk)a.folk={...a.folk,look:bardLook(),from:null};a.arms=null;return a}
  function lower(){
    few(99);    actors.bard?.remove();actors.bard=null;for(const p of actors.crowd)p.remove();actors.crowd=[];things.hearth?.remove();things.cake?.remove();things.hearth=things.cake=null;
    if(life?.zone===zone)life.zone=null;if(lamps){const i=lamps.indexOf(lamp);if(i>=0)lamps.splice(i,1)}if(show)show.node.visible=false;
  }
  function begin(n,t=-1e-3){raise(n,t);run={n,t,wait:0,sync:TELL,said:-1,line:'',thrown:THROWS.filter(q=>q.t<t).length,played:MUSIC.filter(q=>q.t<t).length,near:0,cake:t<CAKE?0:1,crackle:0};if(t>=0)run.said=beatAt(t)-1}
  function end(){if(run)done=run.n;run=null;lower();aimed=false;label=''}
  const clocked=()=>run&&Math.floor(sky.t)===run.n;

  /* ---------- the telling ---------- */
  function speak(b){
    if(from()>EARSHOT)return;
    if(b.line){const t=readTime(b.line)/1000+0.6,next=BEATS[BEATS.indexOf(b)+1]?.t??END;run.line=b.line;say('Bard: "'+b.line+'"',Math.min(t,next-b.t));
      const a=actors.bard;Promise.resolve(voice?.(b.line,{speaker:'aritor:m:bard',pos:a?{x:a.x,z:a.z}:null})).catch(()=>{})}
  }
  function tell(){
    const t=run.t,i=beatAt(t);
    while(run.said<i){run.said++;const b=BEATS[run.said];if(run.said===i)speak(b);if(b.sfx)heard(b.sfx);if(b.crowd==='cheer')heard('aritorGasp')}
    while(run.thrown<THROWS.length&&THROWS[run.thrown].t<=t){heard('aritorPowder',{kind:THROWS[run.thrown].kind});run.thrown++}
    while(run.played<MUSIC.length&&MUSIC[run.played].t<=t){heard('aritorThreeString',{n:MUSIC[run.played].n});run.played++}
    if(!run.went&&t>=LEAVES){run.went=true;run.leaf=bardAt(LEAVES-0.01);heard('aritorLeaves')}
    if(!run.cake&&t>=CAKE){run.cake=1;if(stage){const [x,z]=place(NEAR,bardAt(LEAVES-0.01).a);things.cake=stage.prop('padorakCake');Object.assign(things.cake,{x,y:ground(x,z)+0.02,z})}}
    // it is written down for whoever saw it out to the Tryst
    if(!watching&&rec.day===undefined&&t>=LAST+2&&t<LEAVES&&from()<STAY&&run.near>45){Object.assign(rec,{day:run.n,date:sky.title||''});save(SAVE_KEY,rec)}
  }
  const place=(r,a)=>at(Math.sin(a+0.95)*r,Math.cos(a+0.95)*r);
  const turn=(a,to,k)=>{a.yaw+=Math.atan2(Math.sin(to-a.yaw),Math.cos(to-a.yaw))*Math.min(1,k)};
  function people(dt){
    const t=run.t,b=t>=0?bardAt(t):null;
    if(b?.on){const a=actors.bard||bard(),[x,z]=place(b.r,b.a),was=[a.x,a.z];a.x=x;a.z=z;a.on=true;a.speed=b.speed;a.clip=b.clip;a.chat=b.clip==='talk';
      const to=b.speed?yawTo(was[0],was[1],x,z):b.clip==='strum'||b.clip==='talk'&&t%9>2.5?yawTo(x,z,...nearest(x,z)):yawTo(x,z,site.x,site.z);if(dt<=0||t<0.1)a.yaw=yawTo(x,z,site.x,site.z);else if(!b.speed||Math.hypot(x-was[0],z-was[1])>1e-4)turn(a,to,dt*(b.speed?7:3.5))}
    else if(actors.bard){actors.bard.remove();actors.bard=null}
    const beat=BEATS[beatAt(t)],since=beat?t-beat.t:0;
    for(const p of actors.crowd){
      if(!p.here){if(t<p.late)continue;const [x,z]=p.spot,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),v=(p.kind==='boy'||p.kind==='girl'?2.2:1.35)*dt;if(d<=v){p.here=true;p.x=x;p.z=z;p.speed=0}else{p.x+=dx/d*v;p.z+=dz/d*v;p.yaw=Math.atan2(-dx,-dz);p.clip=v/dt>1.8?'run':'walk';p.speed=v/dt;continue}}
      const wait=0.15+(p.i*0.37)%1*0.9,live=since>wait&&since<wait+2.6+(p.i%3)*0.5,small=p.kind==='boy'||p.kind==='girl';let clip='watch';
      if(t>=END-2)clip=p.i%3===0?'talk':p.i%3===1?'shake':'stand';
      else if(beat&&live)clip=beat.crowd==='cheer'?(p.i%4===3?'watch':t>CLAP?'clap':small?'cheer':p.i%2?'point':'cheer'):beat.crowd==='point'?(p.i%3===0?'point':'watch'):beat.crowd==='talk'?(p.i%3===1?'talk':'watch'):beat.crowd==='shake'?(p.i%2?'shake':'watch'):'watch';
      else if(small)clip=t>4?'floor':'watch';
      p.clip=clip;p.speed=0;
      const pair=clip==='talk'?actors.crowd[(actors.crowd.indexOf(p)+1)%actors.crowd.length]:null;turn(p,pair?yawTo(p.x,p.z,pair.x,pair.z):yawTo(p.x,p.z,site.x,site.z),dt*3);
    }
  }
  function nearest(x,z){let q=me,d=1e9;for(const p of everyone()){const e=Math.hypot(p.x-x,p.z-z);if(e<d){d=e;q=p}}return d<18?[q.x,q.z]:[site.x,site.z]}
  function light(){
    const t=run.t;fireAt(t,fire);lamp[0]=site.x;lamp[1]=site.y+2.1+fire.h*0.4;lamp[2]=site.z;lamp[3]=fire.glow*5;
    if(!show)return;
    let burst=null;for(const q of THROWS)if(t>=q.t&&t<q.t+3.5)burst={age:t-q.t,kind:q.kind};
    // he comes and goes in a light of his own
    if(t>=0&&t<2.5||t>=LEAVES&&t<LEAVES+2.5){const a=bardAt(t<9?0:LEAVES-0.01).a+0.95;burst={age:t<9?t:t-LEAVES,kind:4,x:Math.sin(a)*NEAR,y:0.5,z:Math.cos(a)*NEAR,size:t<9?0.75:0.4}}
    const g=run.went?run.leaf.a+0.95:0,at=t>=0?bardAt(t):null;show.set({t,time:clock,bard:at?.on&&!run.went?{x:Math.sin(at.a)*at.r,y:1.7,z:Math.cos(at.a)*at.r}:null,bodies:stageAt(Math.max(0,t),out),fire,burst,leaves:run.went&&t<LEAVES+32?{age:t-LEAVES,x:Math.sin(g)*NEAR,z:Math.cos(g)*NEAR}:null,day:0.10+0.22*Math.min(2.2,fire.glow)+0.5*(1-(sky.night??1))});
    if(t<0)for(const u of show.uniforms.uC.value)u.w=0;
  }

  /* ---------- every frame ---------- */
  const due=()=>{const day=Math.floor(sky.t),f=sky.t-day;return rec.day===undefined&&(rec.visits|0)>=(rec.on||1)&&day>done&&f>=WINDOW[0]&&f<WINDOW[1]&&!busy()};
  // nobody sees a fire and a dozen people come out of the air
  const unseen=()=>{const dx=site.x-me.x,dz=site.z-me.z,d=Math.hypot(dx,dz)||1;return d>UNSEEN||d>17&&(dx*me.fx+dz*me.fz)/d<0.2};
  const api={
    update(dt,at_,state,{watching:w=false,aloft=false}={}){
      if(gone)return;me=at_;sky=state;watching=w;used=false;aimed=false;label='';clock+=dt;if(early){const m=early;early=null;api.recv(m)}
      if(!run){if(!w&&!aloft&&due()&&from()<COME&&unseen()){begin(Math.floor(sky.t));send({op:'start',n:run.n})}return}
      // the clock has leapt, or everybody has gone
      if(!clocked()&&run.t<END||run.t>0&&Math.min(...everyone().map(q=>Math.hypot(q.x-site.x,q.z-site.z)))>LEFT){end();return}
      if(run.t<0){
        const d=Math.min(...everyone().map(q=>Math.hypot(q.x-site.x,q.z-site.z))),f=sky.t-run.n;if(d<NEARBY*2)run.wait+=dt;
        const dx=site.x-me.x,dz=site.z-me.z,l=Math.hypot(dx,dz)||1,looks=from()>NEARBY||(dx*me.fx+dz*me.fz)/l>0.3;
        if(d<NEARBY&&(looks||run.wait>PATIENCE/2)||run.wait>PATIENCE){run.t=0;run.sync=0}
        else if(f>=WINDOW[1]+0.02&&d>UNSEEN||d>COME+40){end();done=f>=WINDOW[1]?done:Math.floor(sky.t)-1;return}
      }else{run.t+=dt;if(from()<STAY)run.near+=dt}
      if(run.t>=0&&run.t<END+40)tell();
      if((run.crackle-=dt)<0){run.crackle=1.6+rng()*1.6;if(run.t<CLAP)heard('aritorFire')}
      people(dt);light();
      if(things.cake&&!w&&!aloft){const c=things.cake,dx=c.x-me.x,dz=c.z-me.z,d=Math.hypot(dx,dz);aimed=d<REACH&&(d<0.6||(dx*me.fx+dz*me.fz)/d>0.55);if(aimed){label='take the cake';if(at_.press){used=true;take()}}}
      stage?.update(dt,clock);
      if(!w&&(run.sync-=dt)<=0){run.sync=TELL;send({op:'state',n:run.n,t:+run.t.toFixed(2),c:run.cake})}
      // afterward the fire burns down among whoever is left, till nobody looks
      if(run.t>END+25&&(from()>UNSEEN||run.t>END+40&&unseen()))end();
    },
    recv(m){
      if(gone||!m||!Number.isInteger(m.n))return;if(!sky){early=m;return}
      if(m.op==='start'){if(!run&&m.n>done&&m.n===Math.floor(sky.t))begin(m.n);return}
      if(m.op==='state'){
        if(!Number.isFinite(m.t)||m.t>END+60)return;
        if(!run){if(m.n<=done||m.n!==Math.floor(sky.t))return;begin(m.n,m.t);if(m.c===2)run.cake=2}
        if(run.n!==m.n)return;if(m.t>=0&&Math.abs(m.t-run.t)>0.7){if(run.t<0||m.t>run.t){run.said=Math.max(run.said,beatAt(m.t)-1);run.t=m.t}else if(run.t-m.t>3)run.t=m.t}
        return;
      }
      if(m.op==='cake'&&run?.n===m.n){run.cake=2;things.cake?.remove();things.cake=null}
    },
    get aimed(){return aimed},get used(){return used},get label(){return label},
    get speaking(){return !!run&&run.t>=0&&run.t<LEAVES&&from()<EARSHOT},
    get state(){return run?{n:run.n,t:run.t,cake:run.cake,near:run.near}:null},
    get record(){return rec},get seen(){return rec.day!==undefined},actors,things,site,
    dispose(){if(gone)return;end();gone=true;show?.dispose()},
  };
  function take(){
    const r=give(GOOD);if(r===false){say('Your pack is full.',2.5);return}
    run.cake=2;things.cake.remove();things.cake=null;aimed=false;label='';snd('aritorCoin',{vol:0.5});say('You took the padorak cake.',3);send({op:'cake',n:run.n});
  }
  return api;
}
