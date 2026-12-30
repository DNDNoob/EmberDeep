// A street child who takes the player somewhere for a coin or two (docs/aritor.md "Asking the way"): half when they shake on it, half at the door.
// The child leaves its pack (urchins.js hire), runs on ahead along the way ways.js found, waits at every turn it gets too far ahead, says what
// they are passing, and holds out a hand at the end. Whoever walks off without paying is told so, loudly, and it gets about.
// ./society.js runs it. It is the player's own errand: friends in the party see the child go back to its pack. No THREE and no page.
//   price(len) -> setil, or 0 when it is too far for short legs        halves(n) -> [now, there]
//   createGuide({life,streets (./directions.js),tighten,pay(n),say(text),cheat(),rng}) -> {id, person, owed, on,
//     hire(o,{person,name,found,cost}) -> true, update(dt,me,{talking,off}), far() -> words, dismiss(), settle() -> 'paid'|'poor', dispose()}
import {coinWords} from '../trade/coins.js';
import {paces} from './directions.js';

export const TOO_FAR=1500;
export const price=len=>len>TOO_FAR?0:len<=300?2:len<=700?3:5;
export const halves=n=>{const now=Math.floor(n/2);return [now,n-now]};
const AHEAD=6.5,WAIT=10.5,LOST=70,PATIENCE=45,FAST=5.6,MAKE_OFF=16,OWES=22;
const L=s=>s.split('|');
const GO=L('Come on, then! Keep up!|This way! Mind the carts!|Follow me! Do not let go of the other half!'),
  WAITS=L('Come on!|Hurry up!|Are your legs broken?|Stones, you are slow!|Over here! Here!'),
  BEHIND=L('Hey! I am the one who leads!|Wrong! I mean, right. But wait for me!|You are quick for a big one!'),
  LOSES=L('You are not even following me! I am going home.|Fine! Get lost, then! See if I care!'),
  PASSES=L('That is {n}. They chase me off with a broom.|{N}! We hide behind there when the Guard comes by.|See {n}? I found half a setil there once.|I know somebody who fell asleep at {n} and woke up without boots.|{N}. My favorite. Do not ask why.|Mind yourself by {n}. That is where the big ones play dice.'),
  THERE=L('Here! Told you I knew it.|There it is! Did I not say so?|That is the place! Easy!'),
  PAID=L('A whole {c}! Praise Gado! You are all right!|{C}! We eat tonight! Bye!|Yes! Any time you are lost, look for me!'),
  CHEATED=L('Hey! You said you would pay! Cheat! Cheat!|Stones! That one never paid me! Everybody look! A cheat!|You owe me! I will tell everybody! I know a lot of people!'),
  POOR=L('You do not have it? You said you did! Liar!|Empty? Stones! I ran all that way for half?');
const cap=s=>s[0].toUpperCase()+s.slice(1);

export function createGuide({life,streets,tighten,pay=()=>false,say=()=>{},snd=()=>{},cheat=()=>{},rng=Math.random}){
  let G=null;
  const pick=l=>l[Math.floor(rng()*l.length)%l.length],tell=(line,s)=>{if(G&&line){G.said=G.t;say(G.name+': "'+line+'"',s)}};
  const turn=(a,x,z,q)=>{const w=Math.atan2(a.x-x,a.z-z);a.yaw+=Math.atan2(Math.sin(w-a.yaw),Math.cos(w-a.yaw))*Math.min(1,q)};
  // the way as lengths along it
  const lay=pts=>{let s=0;return pts.map((p,i)=>{if(i)s+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);return {x:p.x,z:p.z,s}})};
  const on=(w,s)=>{let i=1;while(i<w.length-1&&w[i].s<s)i++;const a=w[i-1],b=w[i],k=Math.max(0,Math.min(1,(s-a.s)/((b.s-a.s)||1)));return [a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k]};
  // how far along the player has come: the nearest place on the way, near where they were last
  function along(me){
    const w=G.way;let best=G.at,d=1e9;
    for(let i=1;i<w.length;i++){if(w[i].s<G.at-25||w[i-1].s>G.at+60)continue;const a=w[i-1],b=w[i],l=b.s-a.s||1e-3,k=Math.max(0,Math.min(1,((me.x-a.x)*(b.x-a.x)+(me.z-a.z)*(b.z-a.z))/(l*l))),q=Math.hypot(a.x+(b.x-a.x)*k-me.x,a.z+(b.z-a.z)*k-me.z);if(q<d-0.01){d=q;best=a.s+l*k}}
    G.at=best;return d;
  }
  // off home: the way they came, until nobody is looking
  function off(clip){if(!G)return;const g=G;G=null;gone.push({a:g.a,id:g.id,way:g.way,s:g.s,t:0,cheer:clip?1.1:0,clip})}
  const gone=[];
  function leave(dt,me){
    for(let i=gone.length-1;i>=0;i--){const q=gone[i],a=q.a;q.t+=dt;
      if(q.t<q.cheer){a.clip=q.clip;a.speed=0;continue}
      q.s=Math.max(0,q.s-3.2*dt);const [x,z]=on(q.way,q.s);if(Math.hypot(x-a.x,z-a.z)>1e-4)turn(a,x,z,dt*9);a.x=x;a.z=z;a.clip='run';a.speed=3.2;
      if(q.t>MAKE_OFF||q.s<=0||Math.hypot(a.x-me.x,a.z-me.z)>42){a.remove();life.urchins?.release?.(q.id);gone.splice(i,1)}}
  }
  return {
    get on(){return !!G},get id(){return G?.id||''},get person(){return G?.person||''},
    // what is still to pay, once they are there
    get owed(){return G?.there?G.rest:0},
    hire(o,{person,name,found,cost}){
      if(G)return false;
      const a=life.urchins?.hire?.(o.id);if(!a)return false;
      const [,rest]=halves(cost);
      G={a,id:o.id,person,name,found,rest,way:lay(found.way.pts),s:0,at:0,v:0,t:0,said:0,calls:0,lost:0,there:false,left:PATIENCE,marks:new Set(),passed:0,trim:found.tight?null:tighten?.(found.way)||null};
      a.person=person;tell(pick(GO));return true;
    },
    // how much farther, in their words
    far(){if(!G)return '';const m=G.way.at(-1).s-G.s;return G.there?'We are here! Look!':m<40?'Just there! Nearly!':pick(['About {p}. My paces. Fewer of yours.','Not far! {p}, maybe.','{p}. Are you tired? I am not.']).replace('{p}',cap(paces(m))).replace('About A','About a').replace(/About ([A-Z])/,(m,c)=>'About '+c.toLowerCase())},
    dismiss(){if(G){tell(pick(['Suit yourself! No giving it back!','All right. It was that way, mind.']));off()}},
    settle(){
      if(!G?.there)return '';
      const n=G.rest;if(pay(n)){snd('aritorCoin');tell(pick(PAID).replaceAll('{c}',coinWords(n)).replaceAll('{C}',cap(coinWords(n))));off('cheer');return 'paid'}
      tell(pick(POOR));cheat();off('rage');return 'poor';
    },
    // talking: the player has the talk list open on them; off: up in the air or away
    update(dt,me,{talking=false,away=false}={}){
      leave(dt,me);if(!G)return;
      const a=G.a;G.t+=dt;
      // the way pulled tight, a little at a time, before they are far along it
      if(G.trim){const r=G.trim.next();if(r.done){G.trim=null;if(G.s<6){G.way=lay(r.value.pts);G.at=0}}}
      const wide=along(me),end=G.way.at(-1).s,d=Math.hypot(me.x-a.x,me.z-a.z),face=()=>turn(a,me.x,me.z,dt*7);
      if(G.there){
        a.speed=0;G.left-=dt;
        const p=G.found.site.at||G.found.site;if(G.t-G.came<2.2){turn(a,p.x,p.z,dt*6);a.clip='point'}else{face();a.clip='plead'}
        if(!talking&&(d>OWES||G.left<=0)){tell(pick(CHEATED));cheat();off('rage')}
        return;
      }
      if(talking){a.speed=G.v=0;a.clip='stand';face();return}
      // the player has gone another way
      if(away||wide>26||d>LOST){if((G.lost+=dt)>(away||d>LOST*2?14:30)){tell(pick(LOSES));off();return}}else G.lost=0;
      const lead=G.s-G.at,want=lead>WAIT||d>WAIT+7?0:Math.min(FAST,Math.max(1.3,(AHEAD-lead)*1.1+2.2));
      G.v+=Math.max(-12*dt,Math.min(7*dt,want-G.v));
      if(G.v<0.05){
        a.speed=0;face();a.clip=G.t-G.said<1.4&&G.calls?'cheer':'stand';
        if(G.t-G.said>7&&G.calls<5){G.calls++;tell(pick(WAITS),2.5)}
        return;
      }
      const s=Math.min(end,G.s+G.v*dt),[x,z]=on(G.way,s);
      if(lead<-9&&G.t-G.said>9)tell(pick(BEHIND));
      if(s>G.s){if(Math.hypot(x-a.x,z-a.z)>1e-4)turn(a,x,z,dt*10);a.x=x;a.z=z;G.passed+=s-G.s;G.s=s;a.clip=G.v>1.7?'run':'walk';a.speed=G.v}
      // what they go by, now and then
      if(G.passed>90&&G.t-G.said>14&&end-G.s>40){const m=streets.mark(a.x,a.z,4,G.found.site);if(m&&m.big>=3&&!G.marks.has(m.name)){G.marks.add(m.name);G.passed=0;tell(pick(PASSES).replaceAll('{n}',m.name).replaceAll('{N}',cap(m.name)))}}
      if(G.s>=end-0.05){a.speed=0;a.clip='stand';if(d<7){G.there=true;G.came=G.t;tell(pick(THERE)+' That is '+coinWords(G.rest)+' more.',5)}}
    },
    dispose(){for(const q of gone){q.a.remove();life.urchins?.release?.(q.id)}gone.length=0;if(G){G.a.remove();life.urchins?.release?.(G.id);G=null}},
  };
}
