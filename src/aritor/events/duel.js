// A duel in the street, under the Law of Duel: two grown men fall out, both say aloud that they will fight, a lord of law comes and hears it,
// people make a ring, and they fight with swords or staves until one bleeds or one yields. What is said and done when is duel-script.js, how
// they fight assets/fight-moves.js; here are the people, the place and what the player can do: watch, ask, cheer. The clock and the cheers are shared.
import {HOURS,hash,open,route,openSpot,offRoads,turnTo,r2,yawTo} from './kit.js';
import {duelPlan,fighterAt,moverAt,aboutLine,guardLine,lordLine,newsText,nameOf,ringSpots,QUARRELS,COUNT} from './duel-script.js';
import {momentOf} from '../../assets/fight-moves.js';
import {TAU} from '../../lib/math.js';

const HOUR=[HOURS.sunset,HOURS.midday,HOURS.late,HOURS.morning],NEAR=22,PATIENCE=25;
const KINDS=['townsman','townswoman','porter','elder','vendor','servant','sailor','farmhand'];
let last=null;   // {q,arms,end}: the next one is another

// a duel's own frame in the world and back
export const toWorld=(p,u,v)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return [p.x+u*c+v*s,p.z-u*s+v*c]};
export const toOwn=(p,x,z)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw),dx=x-p.x,dz=z-p.z;return [r2(dx*c-dz*s),r2(dx*s+dz*c)]};
// level where they fight, and nearly so where the others stand
function level(ctx,x,z){
  const h=ctx.ground(x,z);for(const [r,most] of [[1.3,0.10],[2.4,0.16],[4.6,0.5]])for(let i=0;i<10;i++){const a=i/10*TAU;if(Math.abs(ctx.ground(x+Math.cos(a)*r,z+Math.sin(a)*r)-h)>most)return false}
  return true;
}
export default {
  id:'duel',weight:1.6,clear:6.5,
  where(ctx,eye,hour,rand){
    if(!HOUR.includes(hour))return null;
    for(let k=0;k<3;k++){
      const c=openSpot(ctx,eye,rand,5.1);if(!c||!offRoads(ctx.P,c.x,c.z,7.5)||!level(ctx,c.x,c.z))continue;
      const from=rand()*TAU;
      for(let i=0;i<8;i++){
        const pts=route(ctx,c.x,c.z,from+i*TAU/8,22);if(pts.length<9)continue;
        const far=pts.filter(q=>Math.hypot(q[0]-c.x,q[1]-c.z)>4.6);if(far.length<6)continue;
        const dx=far[0][0]-c.x,dz=far[0][1]-c.z,p={x:c.x,z:c.z,yaw:r2(Math.atan2(dz,-dx))};
        let q=Math.floor(rand()*QUARRELS.length);if(q===last?.q)q=(q+1+Math.floor(rand()*(QUARRELS.length-1)))%QUARRELS.length;
        const arms=rand()<(last?.arms==='sword'?0.35:0.65)?'sword':'staff';
        return {...p,q,arms,end:last?.end!=='yield'&&rand()<0.22?'yield':'blood',n:Math.floor(rand()*1e6),way:far.reverse().map(s=>toOwn(p,...s))};
      }
    }
    return null;
  },
  start(ctx,p){
    const E=ctx.E,s=ctx.seed;last={q:p.q,arms:p.arms,end:p.end};
    // where the onlookers come from: straight out from their place, as far as it is free
    const homes=ringSpots().map(([u,v],i)=>{let k=1;for(let j=1.15;j<=1.75+hash(s,i)*0.35;j+=0.1){if(!ctx.free(...toWorld(p,u*j,v*j),0.35))break;k=j}return [u*k,v*k]});
    const exits=[0,Math.PI].map(a=>{const pts=route(ctx,p.x,p.z,p.yaw+Math.PI+a,28).map(q=>toOwn(p,...q)).filter(q=>Math.hypot(...q)>2.6);return pts.length?pts:[[0,a?-3:3]]});
    const D=E.D=duelPlan(p,{way:p.way,homes,exits});E.p=p;E.t=0;E.w=true;E.idle=0;E.k=E.hit=0;E.cheers=[0,0];E.hail=0;E.hailFor=0;E.asked=new Set();E.out=-20;E.cool=0;E.loud=0;
    const flip=hash(s,3)<0.5,man=i=>{const Q=D.Q,trade=i?Q.b:Q.a,q=fighterAt(D,i,0),[x,z]=toWorld(p,q.u,q.v);
      return ctx.actor('townsman',x,z,{seed:hash(s,10+i),yaw:q.yaw+p.yaw,dress:{role:'town',body:flip===!i?'carter':'merchant'},as:{role:'a '+trade,work:`I am a ${trade}, and most days nobody shouts at me.`,details:[Q.about]}})};
    E.men=[man(0),man(1)];
    const put=(kind,m,o)=>{const q=moverAt(m,0),[x,z]=toWorld(p,q.u,q.v);return ctx.actor(kind,x,z,{yaw:yawTo(x,z,p.x,p.z),...o})};
    E.lord=put('scholar',D.lord,{seed:hash(s,20),dress:{role:'law',body:'robe',old:true},as:{role:'a lord of law',work:'I hear quarrels, and I see that what is agreed is kept. Mostly people only need to be made to say it aloud.',details:['A lord of law is a judge, and settles what neighbors cannot.']}});
    E.page=put('townsman',D.page,{seed:hash(s,21),dress:{role:'town',body:'carter'},as:{role:'a page to a lord of law',work:'I carry the arms and the seal, and I keep my mouth shut. That is most of the work.'}});
    E.ring=D.ring.map((m,i)=>{const a=put(KINDS[(i+Math.floor(hash(s,4)*8))%8],m,{seed:hash(s,30+i)});if(a.kind!=='elder')a.arms=null;return a});
    // two of the Guard, outside the ring, who only look on
    E.guards=[-1,1].map(q=>{for(const [r,a] of [[6.3,2.2],[6.3,1.7],[5.6,2.3],[5.4,1.2]]){const [x,z]=toWorld(p,Math.cos(a)*r,Math.sin(a)*r*q);if(ctx.free(x,z,0.4))return ctx.actor('guard',x,z,{seed:hash(s,40+q),yaw:yawTo(x,z,p.x,p.z)})}return null}).filter(Boolean);
    this.place(ctx,0);
  },
  // everybody where the clock has them
  place(ctx,dt){
    const E=ctx.E,D=E.D,p=E.p,t=E.t,m=D.marks,cue=D.cues.find(c=>t>=c.at&&t<c.at+c.for),fighting=t>=m.salute&&t<m.done;
    const at=(a,q,look)=>{const [x,z]=toWorld(p,q.u,q.v);a.x=x;a.z=z;a.speed=q.speed;if(q.yaw!==null&&q.speed>0)turnTo(a,q.yaw+p.yaw,dt,7);else if(look)turnTo(a,yawTo(x,z,look.x,look.z),dt,3.5)};
    const by=!cue?null:cue.who==='a'?E.men[0]:cue.who==='b'?E.men[1]:cue.who==='lord'?E.lord:cue.who==='page'?E.page:E.ring[cue.who];
    E.men.forEach((a,i)=>{
      const q=fighterAt(D,i,t),other=E.men[1-i],[x,z]=toWorld(p,q.u,q.v),mine=by===a;a.x=x;a.z=z;a.chat=mine;a.held=q.held;a.gaze=null;
      if(q.move){a.yaw=q.yaw+p.yaw;a.clip=D.arms==='staff'?'quarterstaff':'sword';a.at=momentOf(D.arms,q.move,q.s);a.speed=0;return}
      a.at=null;a.speed=q.speed;
      if(q.speed){a.clip='walk';turnTo(a,q.yaw+p.yaw,dt,6);return}
      turnTo(a,by===E.lord||mine&&t>m.terms&&t<m.arms?yawTo(x,z,E.lord.x,E.lord.z):yawTo(x,z,other.x,other.z),dt,4);
      const hot=E.w||t<m.agree;a.clip=E.w?((E.idle+i*1.7)%3.4<1.7?(i?'scold':'point'):'stand'):mine?(hot?(Math.floor(cue.at*3)&1?'scold':'point'):'talk'):t>m.part?'stand':hot&&(cue?.line.length||0)>70?'watch':'stand';
      if(a.held)a.clip='stand';
    });
    const L=E.lord;at(L,moverAt(D.lord,t),fighting?{x:p.x,z:p.z}:by&&by!==L?by:{x:p.x,z:p.z});L.clip=L.speed?'walk':by===L?(cue.at>=m.done-0.1&&cue.at<m.verdict-0.5?'point':'talk'):'stand';
    const G=E.page,given=m.given,armed=t<given[1]||t>=Math.min(...m.taken);at(G,moverAt(D.page,t),t>m.arms&&t<m.salute||t>m.verdict&&t<m.part?E.men.reduce((a,b)=>Math.hypot(a.x-G.x,a.z-G.z)<Math.hypot(b.x-G.x,b.z-G.z)?a:b):{x:p.x,z:p.z});
    G.held=armed?(D.arms==='staff'?'staves':'blades'):null;G.clip=G.speed?'walk':'stand';
    E.ring.forEach((a,i)=>{
      const q=moverAt(D.ring[i],t),tending=i===D.friend&&t>=m.tend&&t<m.bound;at(a,q,tending?E.men[D.loser]:by&&!fighting&&by!==a&&t<m.part?by:{x:p.x,z:p.z});a.chat=by===a;
      if(a.speed){a.clip='walk';return}
      const h=hash(i*7.3+Math.floor(t/2.3+hash(i,9)*3),ctx.seed),old=a.kind==='elder',loud=E.loud>0&&hash(i,E.hit+3)<(E.over?0.75:0.4),mine=E.hail>0&&hash(i,E.cheers[0]*3+E.cheers[1])<0.45;
      a.clip=tending?'keep':by===a?'talk':old?'stand':loud||mine?(E.over&&t<m.done+4&&hash(i,5)<0.5?'clap':'cheer'):fighting?(h<0.3?'watch':'stand'):t>m.verdict&&t<m.verdict+4?(h<0.6?'clap':'stand'):h<0.16&&t<m.part?'talk':h<0.3?'watch':'stand';
    });
    for(const g of E.guards){g.clip='stand';g.gaze=null}
  },
  tick(ctx,dt){
    const E=ctx.E,D=E.D,p=E.p,m=D.marks,me=ctx.me,off=Math.hypot(me.x-p.x,me.z-p.z);
    if(E.w){E.idle+=dt;if(off<NEAR||E.idle>PATIENCE){E.w=false;ctx.act('begin',true)}
      else if((E.cool-=dt)<0){E.cool=3+hash(E.idle)*3;ctx.sfx('aritorShout',p.x,p.z,{v:0.7})}}
    else E.t+=dt;
    const t=E.t;E.hail-=dt;E.loud-=dt;E.cool-=dt;
    // what is said, and the sound of what they do
    for(;!E.w&&E.k<D.cues.length&&D.cues[E.k].at<=t;E.k++){const c=D.cues[E.k],a=c.who==='a'?E.men[0]:c.who==='b'?E.men[1]:c.who==='lord'?E.lord:E.ring[c.who]||E.page;
      if(t-c.at>1.5)continue;ctx.say(nameOf(D,c.who),c.line,a,{hold:c.for,far:c.who==='lord'||c.at<m.call?20:14});if(c.at<m.agree)ctx.sfx('aritorShout',a.x,a.z,{v:0.35})}
    for(;E.hit<D.hits.length&&D.hits[E.hit].at<=t;E.hit++){const h=D.hits[E.hit];if(t-h.at>0.5)continue;
      if(h.end){ctx.sfx('aritorGasp',p.x,p.z);E.over=true;E.loud=2.6}
      else{ctx.sfx(D.arms==='staff'?'aritorStaves':'aritorBlades',p.x,p.z,{hard:h.kind==='bind'});if(hash(E.hit,ctx.seed)<0.3){E.loud=1.3;ctx.sfx('aritorCheer',p.x,p.z,{v:0.5})}}}
    if(!E.over&&t>=m.done)E.over=true;
    if(!E.told&&t>=m.verdict){E.told=true;if(t<m.verdict+3){ctx.sfx('aritorClap',p.x,p.z,{v:0.4});ctx.news(newsText(D),0)}}
    this.place(ctx,dt);
    // the player: one of the ring, not of the fight
    const fighting=t>=m.fight-1&&t<m.done,phase=t<m.come?0:t<m.fight?1:t<m.done?2:3;
    if(off<2.7&&t>m.arms&&t<m.done&&t-E.out>14){E.out=t;ctx.say('Lord of law',D.marks.fight>t?'Out of the ring, please. This is between the two of them.':'You there, out of the ring! Steel does not ask who you are.',E.lord,{hold:4})}
    if(t<m.part){
      const ask=(a,key,name,line)=>{if(E.asked.has(key+phase)||!ctx.target(a,2.3,0.3))return false;ctx.label('ask about the quarrel');if(ctx.use()){E.asked.add(key+phase);turnTo(a,yawTo(a.x,a.z,me.x,me.z),1,9);ctx.say(name,line(),a,{hold:4.5,mine:true})}return true};
      const asked=E.ring.some((a,i)=>ask(a,'r'+i,'Onlooker',()=>aboutLine(D,t,i)))||E.guards.some((a,i)=>ask(a,'g'+i,'Guard',()=>guardLine(D,t)))||(t>m.terms-0.5&&ask(E.lord,'l','Lord of law',()=>lordLine(D,t)));
      if(!asked&&fighting){
        const [a,b]=E.men.map(o=>{const dx=o.x-me.x,dz=o.z-me.z,d=Math.hypot(dx,dz)||1;return (dx*me.fx+dz*me.fz)/d}),i=a>b?0:1;
        if(ctx.target(E.men[i],11,0.05)){ctx.label('cheer for the '+(i?D.Q.b:D.Q.a));if(ctx.use()&&E.cool<=0){E.cool=1.6;E.cheers[i]++;E.hail=1.8;ctx.sfx('aritorCheer',me.x,me.z);ctx.act('cheer',true)}}
      }
    }
    return t>=D.end;
  },
  snap:ctx=>({t:r2(ctx.E.t),w:ctx.E.w?1:0,c:ctx.E.cheers}),
  apply(ctx,s){
    const E=ctx.E,D=E.D;if(!Number.isFinite(s?.t))return;
    if(!s.w)E.w=false;
    if(!E.w&&Math.abs(s.t-E.t)>0.6){E.t=Math.max(0,Math.min(D.end+60,s.t));E.k=D.cues.findIndex(c=>c.at>E.t-0.2);if(E.k<0)E.k=D.cues.length;E.hit=D.hits.findIndex(h=>h.at>E.t-0.1);if(E.hit<0)E.hit=D.hits.length;E.over=E.t>=D.marks.done}
    const c=Array.isArray(s.c)?s.c.map(v=>v|0):[0,0];
    if(c[0]+c[1]>E.cheers[0]+E.cheers[1]){E.hail=1.8;ctx.sfx('aritorCheer',E.p.x,E.p.z,{v:0.6})}
    E.cheers=[Math.max(E.cheers[0],c[0]||0),Math.max(E.cheers[1],c[1]||0)];
  },
};
