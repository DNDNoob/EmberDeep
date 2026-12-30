// The Battle of Vreh's Valley as numbers (docs/aritor.md "The Barbitseum"): a hundred and twenty fighters of three schools play an old battle over
// again, until one school has lost six in ten. Pure, like kirodon.js, and with the same face, so arena/games.js runs either.
//   createVreh({seed,crawlers:[id]}) -> K      (kirodon.js says what F, t, standing, over, ev, step, place, strike, swing, sheet, absent, hero, who, up,
//     pack and unpack are) and besides:
//     K.B       the beasts: {k:'bull'|'skizat'|'cat',st,x,z,a,v,h (over the ground),t,by (whose mount, or -1)}; K.trap 0..1 how far the hatch is open
//     K.tale    what is going on, by TALE below; K.taleAt since when
//     K.warn(id)        a crawler has seen what Fraya are up to, and says so            -> did it count?
//     K.mount(id)       up on the nearest skizat that will have them                    -> did they?
//     K.steer(id,side)  one who rides: how far to the side of their place in the herd they keep, in meters
//   ev, besides kirodon's: ['shoot',i,x,z,sec] ['arrow',x,z,hit] ['tale',name] ['trap'] ['beast',b,what] ['ride',i,b] ['bonus',i,points,what]
import {STYLES,rootOf} from '../../assets/fight-moves.js';
import {MOUTHS,HILLS,SAND,floorAt} from './shape.js';
import {createSteps,near} from './steps.js';
import {mulberry32} from '../../lib/rng.js';
import {TAU,clamp} from '../../lib/math.js';

export const TOTAL=120,EACH=40,LOST=24,HP=100,FILE_IN=36,CEREMONY=8,SALUTE=14;
export const KALON=0,FRAYA=1,TEGA=2,SCHOOL_NAMES=['Kalon School','Fraya School','Tega School'];
const IN=[MOUTHS[0].a,MOUTHS[6].a,MOUTHS[8].a];
export const TALE=['march','clash','pact','twist','push','three','panther','head','call','ride','through','end'];
export const POINTS={down:1,warn:3,panther:3,ride:2};
// the valley lies between the tower and the wall, toward the chief gate: FIELD is the angle of its middle, from the middle of the sand
export const FIELD=4.63,TRAP={x:25.6,z:-28.4,r:1.9},KILL={x:33.6,z:11.4};
const at=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r];
// what each of them carries. A thrust is one clip of the wall (assets/person-acts.js 'spearwall'), a shot one of 'archer'; swords are fight-moves.js's
export const MOVE={thrust:{dur:1.0,hit:0.40,act:'spearwall',at:2.4},block:{dur:0.7,act:'spearwall',at:3.4},reel:{dur:0.7,act:'spearwall',at:4.1},shoot:{dur:1.9,hit:1.25,act:'archer',at:2.4}};
export const STATES=['wait','file','stand','fight','move','down','safe','salute','ride','sick','cut','raise','call'];
const SWORD=['cutHigh','cutLow','thrust'].filter(k=>STYLES.sword.moves[k]?.hit),CUTS=SWORD.length?SWORD:Object.keys(STYLES.sword.moves).filter(k=>STYLES.sword.moves[k].hit);
const MOVES=[...Object.keys(MOVE),...Object.keys(STYLES.sword.moves).map(k=>'s:'+k)];
const moveOf=mv=>mv.startsWith('s:')?STYLES.sword.moves[mv.slice(2)]:MOVE[mv];
// the shape of Tega's wall: how far back from its point somebody `u` to the side stands
const BACK=0.60,ACROSS=0.84,GAP=2.35;
export const styleOf=arm=>arm==='bow'?'bow':arm==='longspear'||arm==='shortspear'?'spear':'sword';
export const wallSlot=n=>n<24?{u:(n-11.5)*ACROSS,d:Math.abs(n-11.5)*ACROSS*BACK,row:0}:n<39?{u:(n-31)*1.05,d:Math.abs(n-31)*1.05*BACK+1.15,row:1}:{u:0,d:4.6,row:2};
// where one of them goes, round the sand with the herd behind him: from the panther's kill along the wall, past the seats, into Fraya's back
const ROAD=(()=>{const P=[[KILL.x-2,KILL.z+1.5]];for(let a=0.52;a<3.86;a+=0.16)P.push(at(37.6,a));P.push([-22.6,-27],[-16,-26.2],[-9,-24],[-2,-20.8],[5,-17.4],[11,-11.5],[14.5,-4],[16,4],[14,11],[7,15.5],[-2,17],[-11,14],[-16,6]);
  const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return {P,L,len:L.at(-1)}})();
export const roadAt=(s,side=0)=>{const {P,L,len}=ROAD;s=clamp(s,0,len-0.01);let i=1;while(L[i]<s)i++;const k=(s-L[i-1])/(L[i]-L[i-1]),q=j=>P[clamp(j,0,P.length-1)],[a,b,c,d]=[q(i-2),q(i-1),q(i),q(i+1)];
  const f=(p,o,r,v)=>0.5*(2*o+(r-p)*k+(2*p-5*o+4*r-v)*k*k+(3*o-p-3*r+v)*k*k*k),g=(p,o,r,v)=>0.5*((r-p)+2*(2*p-5*o+4*r-v)*k+3*(3*o-p-3*r+v)*k*k);
  const x=f(a[0],b[0],c[0],d[0]),z=f(a[1],b[1],c[1],d[1]),h=Math.atan2(g(a[1],b[1],c[1],d[1]),g(a[0],b[0],c[0],d[0]));return {x:x-Math.sin(h)*side,z:z+Math.cos(h)*side,a:h}};
const ENTER=ROAD.L[ROAD.P.length-13],HERD=22;   // where on that road Fraya's men begin

export function createVreh({seed=1,crawlers=[]}={}){
  const R=mulberry32(seed*1597334+91),ra=(a,b)=>a+(b-a)*R(),F=[],B=[];
  const K={kind:'vreh',F,B,seed,story:true,start:-(FILE_IN+CEREMONY),salute:SALUTE,total:TOTAL,t:-(FILE_IN+CEREMONY),standing:TOTAL,mark:-1,over:null,ev:[],points:{},horns:0,tale:0,taleAt:0,trap:0,warned:null,lost:[0,0,0]};
  const say=(f,key)=>f&&K.ev.push(['say',f.i,key]),who=n=>F.find(f=>f.name===n),up=f=>!!f&&f.state!=='down'&&f.state!=='safe',is=n=>TALE[K.tale]===n,since=()=>K.t-K.taleAt;
  const next=n=>{K.tale=TALE.indexOf(n);K.taleAt=K.t;K.ev.push(['tale',n])};
  K.who=who;K.up=up;K.hero=id=>F.find(f=>f.hero===id)||null;K.heroes=()=>F.filter(f=>f.hero!==null);
  // how many more the school that has lost the most may lose
  K.togo=()=>Math.max(0,LOST-Math.max(...K.lost));K.left=s=>EACH-K.lost[s];

  /* ---------- who they are ---------- */
  // Ezonai in the right half of the wall's front, Barna on his right, the crawlers from his left on
  const EZ=14,named={[EZ]:'ezonai',[EZ+1]:'barna',18:'sangi',7:'chosk',4:'vandian',39:'teg'},heroes=new Map();
  crawlers.slice(0,8).forEach((id,n)=>heroes.set([EZ-1,EZ-2,EZ-3,EZ+2,EZ-4,EZ+3,EZ-5,EZ+5][n],id));
  const HOLD={ezonai:1,barna:1,teg:1,vandian:1,sangi:1,chosk:1};
  for(const school of [KALON,FRAYA,TEGA])for(let n=0;n<EACH;n++){
    const name=school===TEGA?named[n]||null:n===0?(school===FRAYA?'feather':'militia'):null,hero=school===TEGA&&heroes.has(n)?heroes.get(n):null,arm=name==='teg'?'warhammer':school===TEGA?'longspear':school===KALON?'shortspear':'bow',skill=ra(0.8,1.2),m=IN[school],[x,z]=at(SAND+3.5,m);
    const hp=HP*(HOLD[name]?2.4:0.62+0.6*R());
    F.push({i:F.length,school,n,name,hero,arm,style:styleOf(arm),brute:name==='teg'||name==='barna',hold:!!HOLD[name],hp,max:hp,str:(school===KALON?0.94:school===FRAYA?0.9:1.08)*skill*(HOLD[name]?1.15:1),
      quick:skill,parry:school===FRAYA?0.3:0.86,x,z,a:m+Math.PI,late:0.8+n*0.34+R()*0.1,way:null,state:'file',v:0,mv:null,mt:0,hitting:-1,foe:-1,look:R(),cool:ra(0.4,2),front:false,by:-1,dn:0,hits:0,got:0,guard:false,since:0,fan:R(),bx:0,bz:0,ba:0});
  }
  const {go,held,turn,dist,toward,sameLevel}=createSteps({F,up,free:f=>f.state==='file'});
  const E=who('ezonai'),BA=who('barna'),T=who('teg'),FE=who('feather'),ours=F.filter(f=>f.school===TEGA),theirs=F.filter(f=>f.school===KALON),bandits=F.filter(f=>f.school===FRAYA);
  // the bull, the herd, and what is after them
  for(let i=0;i<=HERD+1;i++)B.push({i,k:i===0?'bull':i>HERD?'cat':'skizat',st:'under',x:TRAP.x+ra(-1,1),z:TRAP.z+ra(-1,1),a:ra(0,TAU),v:0,h:-3.4,t:0,by:-1,out:i===0?0.35:i>HERD?3.4:0.5+i*0.11,seed:R(),hp:240,want:ra(0,TAU),turn:0,lane:0,row:0});
  const bull=B[0],cat=B[HERD+1],herd=B.slice(1,HERD+1);

  /* ---------- where the schools stand ---------- */
  // Tega's wall moves as one: its point (x,z) and the way it looks. Kalon's stands against it once they meet
  const W={ang:FIELD-0.52,x:0,z:0,a:0,ring:0,push:0},V={ang:FIELD+0.55};
  const wallAt=()=>{const [x,z]=at(32.6,W.ang);W.x=x;W.z=z;W.a=W.ang+Math.PI/2+0.04};wallAt();
  const spot=(q,u,d)=>{const c=Math.cos(q.a),s=Math.sin(q.a);return [q.x-c*d-s*u,q.z-s*d+c*u]};
  let order=null,stale=true;   // who has which place in the wall and in the ring, made again whenever somebody goes down or leaves it
  const inWall=f=>up(f)&&!f.out;
  function places(){
    stale=false;order=new Map();const L=ours.filter(inWall),front=[],back=[];
    // a gap in front is filled from behind, by whoever stands nearest it
    for(const f of L)(f===T?[]:f.row0??(f.n<24)?front:back).push(f);
    while(front.length<Math.min(24,L.length-1)&&back.length){const have=new Set(front.map(f=>f.n0??f.n)),free=[...Array(24).keys()].filter(n=>!have.has(n)).sort((a,b)=>Math.abs(a-11.5)-Math.abs(b-11.5))[0],b=back.filter(f=>f.hero===null).sort((p,q)=>Math.abs(wallSlot(p.n).u-wallSlot(free).u)-Math.abs(wallSlot(q.n).u-wallSlot(free).u))[0];if(!b)break;b.n0=free;b.row0=true;back.splice(back.indexOf(b),1);front.push(b)}
    for(const f of [...front,...back])order.set(f,wallSlot(f.n0??f.n));
    // the ring: everybody by the way they stand already
    const c=ringAt(),all=[...front,...back].sort((p,q)=>Math.atan2(p.z-c.z,p.x-c.x)-Math.atan2(q.z-c.z,q.x-c.x));all.forEach((f,i)=>{f.ring=-Math.PI+TAU*(i+0.5)/all.length});K.round=Math.max(2.2,all.length*0.86/TAU);
  }
  const ringAt=()=>{const [x,z]=spot(W,0,4.2);return {x,z}};
  // a place on the side of a hill is no place: the nearest flat sand to it
  function flat(p){for(const h of HILLS){const dx=p[0]-h.x,dz=p[1]-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw),v=clamp(dx*c+dz*s,0,h.top+h.ramp),ex=dx-c*v,ez=dz-s*v,d=Math.hypot(ex,ez),r=v<h.top?h.top+0.9:h.w+0.9;if(d<r){const k=d>0.01?r/d:0,o=k?[ex*k,ez*k]:[-s*r,c*r];p[0]=h.x+c*v+o[0];p[1]=h.z+s*v+o[1]}}return p}
  // where one of them ought to be just now: [x,z,way he looks, how fast]
  const post=f=>flat(place(f));
  function place(f){
    if(f.school===TEGA){
      if(f===T){const [x,z]=W.ring>0.5?(()=>{const c=ringAt();return [c.x,c.z]})():spot(W,Math.sin(K.t*0.23)*4.5,4.7);return [x,z,W.a,1.4]}
      const s=order.get(f);if(!s)return [f.x,f.z,f.a,1];
      if(W.ring>0.5){const c=ringAt(),r=K.round;return [c.x+Math.cos(f.ring)*r,c.z+Math.sin(f.ring)*r,f.ring,2.6]}
      return [...spot(W,s.u,s.d),W.a,W.v+0.5];
    }
    if(f.school===KALON){
      const row=f.n>>1<10?0:1,u=((f.n%20)-9.5)*0.92;
      if(is('march')){const [x,z]=at(32.6,V.ang),q={x,z,a:V.ang-Math.PI/2};return [...spot(q,-u,row*1.25+(f.n>=20?0:0)),q.a,1.5]}
      const r=f.n<20?0:1;
      if(W.ring>0.5){const c=ringAt(),a=W.a+(u/9.2)*1.35,rr=K.round+GAP+r*1.2;return [c.x+Math.cos(a)*rr,c.z+Math.sin(a)*rr,a+Math.PI,2]}
      // before the wall, its hollow filled; and out of the way of whoever breaks through
      let d=-(Math.abs(u)*BACK*-1)-GAP-r*1.2,uu=u;if(W.push>0){const e=(wallSlot(EZ).u+wallSlot(EZ+1).u)/2,o=u-e;if(Math.abs(o)<3.4){uu=e+Math.sign(o||1)*(Math.abs(o)*0.5+1.75*W.push);d-=W.push*(2.6-Math.abs(o)*0.5)}}
      return [...spot(W,uu,d),W.a+Math.PI,1.8];
    }
    // Fraya's: spread out and shooting, then round the tower's side of it all, then at Tega's back
    if(f.gone)return [f.x,f.z,f.a,0];
    const k=f.n/(EACH-1);
    if(K.tale<2||f.trail>K.t){const ang=6.02-clamp((K.t-2)/22,0,1)*0.52+(k-0.5)*0.62,r=24.5-clamp((K.t-2)/22,0,1)*4+((f.n*7)%5)*1.35;const [x,z]=at(r,ang);return [x,z,Math.atan2(W.z-z,W.x-x),1.7]}
    // (by the tower's side of it)
    const now=Math.atan2(f.z,f.x);if(!f.near&&!f.past){const to=near(FIELD-0.30,now);if(to>-0.12)f.past=true;else return [...at(14.5+(f.n%4)*1.4,now-0.22),now-Math.PI/2,2.3]}
    const c=ringAt(),span=2.5,a=W.a+Math.PI+0.62-0.35+(k-0.5)*span,row=f.n%3,rr=(W.ring>0.5?K.round:5.2)+(f.near?GAP:5.0)+row*1.5;return [c.x+Math.cos(a)*rr,c.z+Math.sin(a)*rr,a+Math.PI,f.near?2.4:2.1];
  }

  /* ---------- blows ---------- */
  const start=(f,mv,late=0)=>{f.mv=mv;f.mt=late;f.bx=f.x;f.bz=f.z;f.ba=f.a};
  // (how many a school may have lost by now, so that the day goes as it is told)
  const QUOTA=()=>K.tale<2?[5,1,2]:K.tale<3?[7,2,4]:K.tale<4?[9,3,6]:K.tale<7?[13,5,9]:K.tale<9?[15,6,11]:K.tale<10?[16,23,12]:[18,99,13];
  const reachOf=f=>f.style==='spear'?(f.school===TEGA?3.5:3.1):f.style==='bow'?2.3:2.4;
  function down(g,f,pts=POINTS.down){
    if(!up(g))return;g.hp=0;g.state='down';g.mv=null;g.mt=0;g.v=0;g.front=R()<0.4;g.dn=K.t;K.standing--;K.lost[g.school]++;stale=true;
    if(f){f.got+=pts;if(f.hero!==null)K.points[f.hero]=(K.points[f.hero]||0)+pts}
    K.ev.push(['down',g.i,f?f.i:-1,pts]);
  }
  function hurt(g,f,n){g.hits++;g.by=f?f.i:-1;let hp=g.hp-n;if(g.hold)hp=Math.max(g.max*0.3,hp);else if(g.hero===null&&K.lost[g.school]>=QUOTA()[g.school])hp=Math.max(4,hp);g.hp=hp;if(hp<=0)down(g,f)}
  // f's blow meets g
  function land(f,g){
    if(!up(g)||K.over!==null)return;const d=dist(f,g);
    if(g.hero!==null){if(d>reachOf(f)+0.4||Math.cos(near(toward(f,g),f.a))<0.6||!sameLevel(f,g))return;
      if(g.guard&&Math.cos(near(toward(g,f),g.a))>-0.1){K.ev.push(['blocked',g.i,f.i]);hurt(g,f,1);return}
      K.ev.push(['hit',g.i,f.i]);hurt(g,f,f.str*17*ra(0.75,1.2)*(g.soak??1));return}
    if(d>reachOf(f)+0.9)return;
    if(R()<g.parry*(Math.cos(near(toward(g,f),g.a))>0.3?1:0.3)){K.ev.push(['clang',g.i,f.i]);if(!g.mv&&g.style==='spear')start(g,'block');return}
    K.ev.push(['hit',g.i,f.i]);if(g.style==='spear')start(g,'reel');hurt(g,f,f.str*ra(20,44));
  }
  // the nearest somebody he can reach, before him
  function mark(f,r){let best=1e9,pick=-1;for(const g of F){if(g.school===f.school||!up(g)||g.state==='ride'||g.state==='file')continue;const d=dist(f,g);if(d>r)continue;const s=d+Math.abs(near(toward(f,g),f.a))*1.5-(g.hero!==null?0.5:0)+(f.style==='spear'&&g.hold?0.6:0);if(s<best){best=s;pick=g.i}}return pick}
  function blow(f,dt){
    if(!f.mv)return false;const M=moveOf(f.mv),was=f.mt;f.mt+=dt;if(M.hit&&was<M.hit&&f.mt>=M.hit){
      if(f.mv==='shoot')loose(f);else if(f.hitting>=0)land(f,F[f.hitting]);f.hitting=-1}
    if(f.mt>=M.dur)f.mv=null;return true}
  function stand(f,dt,slow=1){
    // in his place with something in front of him
    f.cool-=dt;f.look-=dt;if(f.look<=0){f.look=ra(0.4,0.9);f.foe=mark(f,reachOf(f)+0.35)}
    const g=f.foe>=0?F[f.foe]:null;if(!g||!up(g)||f.mv)return false;turn(f,toward(f,g),dt,5);
    if(f.cool<=0&&Math.cos(near(toward(f,g),f.a))>0.85){start(f,f.style==='spear'?'thrust':'s:'+CUTS[Math.floor(R()*CUTS.length)]);f.hitting=g.i;f.cool=ra(1.6,3.6)/f.quick*slow;K.ev.push(['swing',f.i])}
    return true;
  }
  /* ---------- arrows ---------- */
  const flying=[];
  function loose(f){
    const L=[...ours,...theirs].filter(g=>up(g)&&g.state!=='file'&&!g.out);if(!L.length)return;const mine=L.filter(g=>g.school===TEGA||R()<0.45),g=(mine.length?mine:L)[Math.floor(R()*(mine.length||L.length))],d=dist(f,g),miss=0.6+d*0.055;
    let x=g.x+ra(-1,1)*miss,z=g.z+ra(-1,1)*miss;const sec=0.35+d/30;K.ev.push(['shoot',f.i,+x.toFixed(1),+z.toFixed(1),+sec.toFixed(2)]);flying.push({t:K.t+sec,x,z,f});
  }
  function arrows(){for(let i=flying.length-1;i>=0;i--){const q=flying[i];if(K.t<q.t)continue;flying.splice(i,1);let g=null,b=0.62;for(const o of F){if(o.school===FRAYA||!up(o)||o.state==='ride')continue;const d=Math.hypot(o.x-q.x,o.z-q.z);if(d<b){b=d;g=o}}
    let hit=0;if(g){const faces=Math.cos(near(Math.atan2(q.f.z-g.z,q.f.x-g.x),g.a))>0;if(g.hero!==null){if(g.guard&&faces){K.ev.push(['blocked',g.i,q.f.i]);hit=2}else{K.ev.push(['hit',g.i,q.f.i]);hurt(g,q.f,11*(g.soak??1));hit=1}}else if(R()<(g.school===TEGA?0.72:0.86)){K.ev.push(['clang',g.i,q.f.i]);hit=2}else{K.ev.push(['hit',g.i,q.f.i]);hurt(g,q.f,ra(18,40));hit=1}}
    K.ev.push(['arrow',+q.x.toFixed(1),+q.z.toFixed(1),hit])}}

  /* ---------- one of them, a moment on ---------- */
  function run(f,dt){
    if(f.hero!==null||f.state==='ride'||f.state==='sick'||f.state==='cut'||f.state==='raise'||f.state==='call')return;
    if(blow(f,dt)){f.v=0;if(f.mv==='s:retreat'||!f.mv)return;return}
    if(f.job){f.job(dt);return}
    const [x,z,a,v]=post(f),d=Math.hypot(x-f.x,z-f.z),far=d>(f.moving?0.12:0.4);f.moving=far;
    if(far){f.state='move';go(f,x,z,d>5?Math.max(v,3.4):d>1.5?v:Math.min(v,1.5),dt,{room:0.74});if(d<3&&f.style!=='bow')turn(f,a,dt,14)}
    else{f.v=0;f.state='fight';turn(f,a,dt,5)}
    if(f.style==='bow'&&!f.near){f.cool-=dt;if(f.cool<=0&&!far&&K.t>3&&K.tale<4&&K.over===null){turn(f,Math.atan2(W.z-f.z,W.x-f.x),1,1);start(f,'shoot');f.cool=ra(2.6,6)}return}
    if(K.tale>0&&d<2.2)stand(f,dt);
  }
  // to within reach of another and at them
  function duel(f,g,dt,{v=4.6,gap=2.3}={}){if(!up(g)||K.over!==null)return;const d=dist(f,g);if(d>gap+0.35){f.state='move';go(f,g.x+(f.x-g.x)/d*gap*0.9,g.z+(f.z-g.z)/d*gap*0.9,d>5?v:2.4,dt)}else{f.v=0;f.state='fight';turn(f,toward(f,g),dt,8);f.foe=g.i;f.look=1;stand(f,dt,0.5)}}

  /* ---------- the beasts ---------- */
  const free=(b,x,z)=>{const r=Math.hypot(x,z);if(r>SAND-1.6){x*=(SAND-1.6)/r;z*=(SAND-1.6)/r}if(r<9){x*=9/r;z*=9/r}return Math.abs((floorAt(x,z)??0)-(floorAt(b.x,b.z)??0))>0.3?null:[x,z]};
  function trot(b,to,v,dt,k=3){const da=near(to,b.a);b.a+=clamp(da,-k*dt,k*dt);b.v+=(v-b.v)*Math.min(1,dt*3);const q=free(b,b.x+Math.cos(b.a)*b.v*dt,b.z+Math.sin(b.a)*b.v*dt);if(q){b.x=q[0];b.z=q[1]}else{b.a+=dt*4*(b.seed<0.5?1:-1);b.want=b.a+(b.seed<0.5?1:-1)}}
  const heading=(b,x,z)=>Math.atan2(z-b.z,x-b.x);
  function scatter(b,dt){
    // round and round, away from the cat, from the fighting and from each other
    b.turn-=dt;if(b.turn<0){b.turn=ra(0.7,2.2);const a=Math.atan2(b.z,b.x),out=Math.hypot(b.x,b.z);b.want=a+(b.seed<0.55?1:-1)*(Math.PI/2)+(out>37?0.5:out<24?-0.5:ra(-0.5,0.5))*(b.seed<0.55?1:-1)}
    let x=Math.cos(b.want)*3,z=Math.sin(b.want)*3;const flee=(q,r,k)=>{const dx=b.x-q.x,dz=b.z-q.z,d=Math.hypot(dx,dz);if(d<r&&d>1e-3){x+=dx/d*k*(1-d/r);z+=dz/d*k*(1-d/r)}};
    flee(cat,13,9);flee({x:W.x,z:W.z},17,8);for(const o of herd)if(o!==b)flee(o,2.6,4);if(Math.hypot(b.x,b.z)>41)flee({x:b.x*1.1,z:b.z*1.1},6,9);
    for(const [hx,hz] of HILLP)flee({x:hx,z:hz},6.4,9);trot(b,Math.atan2(z,x),6.4+b.seed*1.6,dt,3.4);
  }
  function beasts(dt){
    if(K.tale<3)return;K.trap=Math.min(1,K.trap+dt/0.5);
    for(const b of B){b.t+=dt;
      if(b.st==='under'){if(since0()<b.out)continue;b.st='leap';b.t=0;b.a=Math.atan2(TRAP.z,TRAP.x)+Math.PI/2+ra(-1.1,0.9);b.v=6;b.x=TRAP.x+ra(-1,1);b.z=TRAP.z+ra(-1,1);if(b.k!=='skizat'||b.i%5===1)K.ev.push(['beast',b.i,b.k==='cat'?'roar':'leap'])}
      if(b.st==='leap'){const u=b.t/0.9;b.x+=Math.cos(b.a)*5.5*dt;b.z+=Math.sin(b.a)*5.5*dt;b.h=u<1?-3.4*(1-u)**2+Math.sin(u*Math.PI)*1.5*(u>0.3?1:u/0.3):0;if(u>=1){b.h=0;b.st='run';b.t=0}continue}
      if(b===bull){if(b.st==='run'){const d=Math.hypot(b.x-KILL.x,b.z-KILL.z);trot(b,d>10?Math.atan2(b.z,b.x)+Math.PI/2+(38-Math.hypot(b.x,b.z))*-0.06:heading(b,KILL.x,KILL.z),d<9?6.5:8.6,dt);if(d<1.5||Math.hypot(b.x-cat.x,b.z-cat.z)<2.2&&cat.st==='run'&&d<14||b.t>14){b.st='dead';b.t=0;b.v=0;K.ev.push(['beast',b.i,'killed'])}}continue}
      if(b===cat){panther(b,dt);continue}
      if(b.st==='run')scatter(b,dt);
      else if(b.st==='come'){const i=b.slot,[tx,tz]=gather(i),d=Math.hypot(tx-b.x,tz-b.z);if(d>1.1){const a=Math.atan2(b.z,b.x),to=near(Math.atan2(tz,tx),a),r=Math.hypot(b.x,b.z),q=Math.abs(to)>0.4?at(clamp(r,34,39),a+Math.sign(to)*0.2):[tx,tz];trot(b,heading(b,...q),Math.min(10,d*1.6+1.5),dt,7)}else{b.v*=1-dt*5;b.a+=near(roadAt(4).a,b.a)*dt*2}}
      else if(b.st==='ride')ride(b,dt);
    }
  }
  const HILLP=HILLS.map(h=>[h.x,h.z]);
  const since0=()=>K.t-(K.sprung??1e9);
  // in rows behind the two who lead, three and four across
  const lanes=[-1.1,1.1,...Array.from({length:HERD-2},(_,i)=>[-2.7,-0.9,0.9,2.7][i%4])],rows=[0,0,...Array.from({length:HERD-2},(_,i)=>1+(i>>2))];
  const gather=i=>{const s=6-rows[i]*2.5,q=roadAt(Math.max(0,s),lanes[i]),o=Math.min(0,s);return [q.x+Math.cos(q.a)*o,q.z+Math.sin(q.a)*o]};
  let S=0,pace=0;
  function ride(b,dt){
    const i=b.slot;b.lane+=((b.side||0)-b.lane)*Math.min(1,dt*3);const s=S+6-rows[i]*2.5,q=roadAt(Math.max(0,s),lanes[i]*(1+0.12*Math.sin(K.t*0.9+b.seed*9))+b.lane),ox=Math.min(0,s),x=q.x+Math.cos(q.a)*ox,z=q.z+Math.sin(q.a)*ox,k=Math.min(1,dt*(b.set?14:3.2));if(Math.hypot(x-b.x,z-b.z)<0.7)b.set=true;
    b.v=pace;b.a+=near(q.a,b.a)*Math.min(1,dt*8);b.x+=(x-b.x)*k;b.z+=(z-b.z)*k;
    // whoever is in the way of it
    if(pace>4)for(const g of bandits)if(up(g)&&Math.hypot(g.x-b.x,g.z-b.z)<1.35&&(K.lost[FRAYA]<LOST-1)){const by=b.by>=0?F[b.by]:R()<0.5?E:BA;K.ev.push(['hit',g.i,by.i],['beast',b.i,'trample']);down(g,by)}
  }
  function panther(b,dt){
    const prey=[E,BA,...F.filter(f=>f.hero!==null&&up(f)&&f.state!=='ride')].filter(f=>Math.hypot(f.x-b.x,f.z-b.z)<16);
    if(b.st==='run'){if(bull.st==='dead'){const d=Math.hypot(bull.x-b.x,bull.z-b.z);if(d<1.7){b.st='eat';b.t=0;b.v=0;b.a=heading(b,bull.x,bull.z)}else trot(b,heading(b,bull.x,bull.z),Math.min(10,d*2+2),dt,6)}else trot(b,heading(b,bull.x,bull.z),9.4,dt,4)}
    else if(b.st==='eat'){if(is('panther')&&prey.some(f=>Math.hypot(f.x-b.x,f.z-b.z)<8.5)){b.st='stalk';b.t=0;b.next=2.2;K.ev.push(['beast',b.i,'growl'])}}
    else if(b.st==='stalk'){
      b.at=b.at&&up(b.at)?b.at:prey.find(f=>f.hero!==null)||E;const d=Math.hypot(b.at.x-b.x,b.at.z-b.z),a=heading(b,b.at.x,b.at.z);b.next-=dt;b.a+=near(a,b.a)*Math.min(1,dt*5);
      const side=Math.sin(K.t*0.5)>0?1:-1,q=free(b,b.x+(-Math.sin(a)*side*1.3+Math.cos(a)*(d-5.2)*0.7)*dt,b.z+(Math.cos(a)*side*1.3+Math.sin(a)*(d-5.2)*0.7)*dt);if(q){b.v=Math.hypot(q[0]-b.x,q[1]-b.z)/dt;b.x=q[0];b.z=q[1]}
      if(b.next<0){const last=since()>9&&(b.hp<120||since()>17);if(last)b.at=E;const g=b.at,dd=Math.hypot(g.x-b.x,g.z-b.z);b.st='pounce';b.t=0;b.last=last;b.fx=b.x;b.fz=b.z;b.tx=g.x-Math.cos(a)*0.9;b.tz=g.z-Math.sin(a)*0.9;b.air=clamp(dd/9,0.42,0.85);b.a=a;b.bit=false;K.ev.push(['beast',b.i,'spring'])}}
    else if(b.st==='pounce'){const u=Math.min(1,b.t/b.air);b.x=b.fx+(b.tx-b.fx)*u;b.z=b.fz+(b.tz-b.fz)*u;b.h=Math.sin(u*Math.PI)*0.9;b.v=0;
      if(u>=1){b.h=0;const g=b.at;if(b.last){b.st='hurt';b.t=0;K.ev.push(['beast',b.i,'speared']);E.state='fight';E.mv=null;return}
        if(!b.bit){b.bit=true;if(up(g)&&Math.hypot(g.x-b.x,g.z-b.z)<1.9){if(g.hero!==null){if(g.guard&&Math.cos(near(Math.atan2(b.z-g.z,b.x-g.x),g.a))>0){K.ev.push(['blocked',g.i,-1]);hurt(g,null,4)}else{K.ev.push(['hit',g.i,-1]);hurt(g,null,24*(g.soak??1))}}else K.ev.push(['clang',g.i,-1])}}
        b.st='stalk';b.t=0;b.next=ra(1.9,3.1);b.at=prey[Math.floor(R()*prey.length)]||E}}
    else if(b.st==='hurt'&&b.t>1.5&&!K.fatal){K.fatal=true;start(BA,'thrust');BA.a=heading(BA,b.x,b.z)}
    else if(b.st==='hurt'&&b.t>1.95){b.st='dead';b.t=0;K.ev.push(['beast',b.i,'dead'])}
  }

  /* ---------- what the book tells of ---------- */
  const chase=[];
  function tale(dt){
    const s=since(),to=(f,x,z,v,o)=>go(f,x,z,v,dt,o);
    if(is('march')){
      W.v=1.35;W.ang=Math.min(FIELD-0.05,W.ang+dt*1.35/32.6*(K.t>1.5?1:0));V.ang=Math.max(FIELD+0.185,V.ang-dt*1.05/32.6*(K.t>1.5?1:0));wallAt();if(K.t>4&&!K.s1){K.s1=1;say(T,'rotate')}
      if(W.ang>=FIELD-0.052){next('clash');W.v=0.4}}
    else if(is('clash')){if(s>13&&!K.k1){K.k1=1;const g=theirs.filter(up).filter(f=>f.name!=='militia').sort((a,b)=>dist(a,BA)-dist(b,BA))[0];if(g&&dist(g,BA)<4.5&&up(BA)){start(BA,'thrust');K.ev.push(['hit',g.i,BA.i],['tell',BA.i,'barna']);down(g,BA)}}W.v=0.5;W.ang=FIELD-0.05+Math.sin(K.t*0.5)*0.008;wallAt();if(s>9&&!K.s2){K.s2=1;say(T,'press')}if(s>20){next('pact');for(const f of bandits)f.trail=K.t+f.fan*3}}
    else if(is('pact')){
      if(!K.told&&(s>9||K.warned!==null)){K.told=K.t;say(E,'pact')}const u=K.told?K.t-K.told:-1,line=(k,at,f,key)=>{if(u>at&&!K[k]){K[k]=1;say(f,key)}};
      line('p1',6.8,T,'forbidden');line('p2',9.6,who('vandian'),'prove');line('p3',13,who('sangi'),'sangi');line('p4',16.4,E,'slaughter');if(u>25.4){next('twist');K.sprung=K.t;K.ev.push(['trap'])}}
    else if(is('twist')){const line=(k,at,f,key)=>{if(s>at&&!K[k]){K[k]=1;say(f,key)}};line('t1',2.6,BA,'thing');line('t2',5.4,E,'majan');line('t3',11,E,'plan');line('t31',16.4,E,'bull');line('t4',25.6,T,'holdline');line('t5',29.2,who('chosk'),'chosk');if(s>32.2){say(E,'punch');next('push')}}
    else if(is('push')){W.push=Math.min(1,W.push+dt/2.2);
      if(s>2.4){for(const f of [E,BA])if(!f.out){f.out=true;stale=true;const [x,z]=spot(W,wallSlot(EZ).u+(f===BA?0.5:-0.5),-8.5);f.job=()=>{f.state='move';to(f,x,z,5.2)}}}
      if(s>5.2){W.push=0;W.ring=1;stale=true;next('three');for(const f of bandits)f.near=true;
        // three come after the two (and whoever is with them)
        const L=theirs.filter(up).filter(f=>f.name!=='militia').sort((a,b)=>dist(a,E)-dist(b,E)).slice(0,3);L.forEach((f,i)=>{chase.push(f);f.hp=f.max=i===0?46:60;f.job=dt=>{const h=F.filter(g=>g.hero!==null&&up(g)&&dist(g,E)<9),g=f.i===chase[2].i&&h[0]||(i===0?E:BA);duel(f,g,dt)}});
        E.job=dt=>duel(E,chase[0],dt);BA.job=dt=>duel(BA,chase[1],dt)}}
    else if(is('three')){
      const [a,b,c]=chase;if(s>5.5&&up(a)&&!a.mv&&dist(a,E)<3.4){K.ev.push(['hit',a.i,E.i],['tell',E.i,'bled']);down(a,E)}if(s>7&&up(b)&&dist(b,BA)<3.4){K.ev.push(['hit',b.i,BA.i]);down(b,BA)}if(s>12)for(const q of [a,b])if(up(q))down(q,q===a?E:BA);
      if(!up(a)&&!up(b)){if(up(c)){c.job=null}next('panther');say(E,'look');for(const f of [E,BA]){f.job=null}}}
    else if(is('panther')){
      const two=(f,o)=>{const d=Math.hypot(f.x-cat.x,f.z-cat.z);if(f.mv)return;if(cat.st==='hurt'){f.v=0;turn(f,heading(f,cat.x,cat.z),dt,8);if(f===BA&&d>2.3)to(f,cat.x,cat.z,4,{into:2});return}
        if(d>26||cat.st==='run'||cat.st==='eat'&&d>7.6){f.state='move';const a=Math.atan2(f.z,f.x),g=Math.atan2(cat.z,cat.x),da=near(g,a);if(Math.abs(da)>0.32){const b=a+Math.sign(da)*0.16;to(f,Math.cos(b)*36.6,Math.sin(b)*36.6,6.1)}else to(f,cat.x,cat.z,d>12?6:2.2,{into:7});return}
        const a=heading(cat,f.x,f.z)+o*dt*0.25,x=cat.x+Math.cos(a)*(cat.st==='pounce'?4.6:3.9),z=cat.z+Math.sin(a)*(cat.st==='pounce'?4.6:3.9);f.state='move';if(to(f,x,z,2.6,{into:0.3})){f.state='fight';f.v=0}turn(f,heading(f,cat.x,cat.z),dt,12);
        f.cool-=dt;if(d<4.3&&f.cool<0&&cat.st==='stalk'){f.cool=ra(2,3.2);start(f,'thrust');cat.hp=Math.max(40,cat.hp-9);K.ev.push(['beast',cat.i,'cut'])}};
      for(const [f,o] of [[E,1],[BA,-1]])if(cat.st!=='dead')two(f,o);
      if(s>34&&(cat.st==='eat'||cat.st==='run')){for(const [f,o] of [[E,3],[BA,-3]]){f.x=cat.x-6;f.z=cat.z+o}}
      if(cat.st==='dead'&&cat.t>0.8){next('head');say(E,'knife')}}
    else if(is('head')){
      const g=heading(E,bull.x,bull.z);if(Math.hypot(E.x-bull.x,E.z-bull.z)>1.5&&E.state!=='cut'){E.state='move';to(E,bull.x,bull.z,3.4,{into:1.2})}else if(E.state!=='cut'){E.state='cut';E.v=0;E.mv=null;E.a=g;K.cutAt=K.t}
      if(Math.hypot(BA.x-cat.x,BA.z-cat.z)>1.6)to(BA,cat.x,cat.z,2.6,{into:1.4});else{BA.v=0;BA.state='fight';turn(BA,heading(BA,E.x,E.z),dt,4)}
      if(K.cutAt&&K.t-K.cutAt>3.4){K.cutOff=true;E.arm='bullspear';E.state='raise';next('call');say(E,'work')}}
    else if(is('call')){
      if(s>3&&!K.c0){K.c0=1;say(BA,'hope')}
      if(s>7.6&&!K.c1){K.c1=1;BA.state='call';K.ev.push(['beast',0,'call']);
        // the nearest take the nearest places, those of the two who lead first
        const left=new Set(herd);for(let i=0;i<HERD;i++){const [x,z]=gather(i),b=[...left].sort((p,q)=>Math.hypot(p.x-x,p.z-z)-Math.hypot(q.x-x,q.z-z))[0];left.delete(b);b.slot=i;b.st='come'}}
      const front=[0,1].map(i=>herd.find(b=>b.slot===i)),near_=!!front[0]&&front.every((b,i)=>Math.hypot(b.x-gather(i)[0],b.z-gather(i)[1])<2.2);
      if((s>13&&near_||s>19.6)&&!K.c2){K.c2=K.t;for(const [f,i] of [[E,0],[BA,1]]){f.state='ride';f.v=0;f.mv=null;f.beast=front[i].i;front[i].by=f.i;K.ev.push(['ride',f.i,front[i].i])}}
      if(K.c2&&K.t-K.c2>4.5){for(const b of herd)b.st='ride';S=0;pace=0;next('ride');say(BA,'hold')}}
    else if(is('ride')){pace=Math.min(11.4,pace+dt*4);S+=pace*dt;if(S>ENTER){next('through');K.ev.push(['cry',0])}}
    else if(is('through')){S+=pace*dt;
      // Tega go at them from the other side
      if((K.fell=(K.fell||0)-dt)<0&&S>ENTER+9&&K.lost[FRAYA]<LOST){K.fell=0.5;const c=ringAt(),g=bandits.filter(up).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];if(g){const o=ours.filter(f=>up(f)&&f.hero===null&&f.state!=='ride').sort((a,b)=>dist(a,g)-dist(b,g))[0];K.ev.push(['hit',g.i,o.i]);down(g,o)}}
      if(S>ENTER+7)for(const f of bandits)if(up(f)&&!f.job)f.job=dt=>{if(f.mv)return;const a=Math.atan2(f.z,f.x),b=a+(f.fan-0.6)*0.5;f.state='move';to(f,Math.cos(b)*(18+f.fan*22),Math.sin(b)*(18+f.fan*22),4.4)};
      if(K.lost[FRAYA]>=LOST&&S>ENTER+34){K.over=K.t;K.ev.push(['horn',4]);next('end')}}
  }
  // the horns have gone: they pull up, he gets down and is sick
  function after(dt){
    const u=K.t-K.over;pace=Math.max(0,pace-dt*4.2);S+=pace*dt;beasts(dt);
    for(const f of F){if(!up(f)||f.hero!==null)continue;if(f.state==='ride'){const b=B[f.beast];f.x=b.x;f.z=b.z;f.a=b.a;f.v=0;if(f===E&&u>5.2){b.by=-1;f.state='sick';f.arm='none';const h=held(f,b.x-Math.sin(b.a)*1.1,b.z+Math.cos(b.a)*1.1);f.x=h[0];f.z=h[1]}continue}
      if(f.state==='sick')continue;f.v=0;if(f.mv){f.mt+=dt;if(f.mt>=moveOf(f.mv).dur)f.mv=null}else f.state=f.school===TEGA?'salute':'stand'}
    if(u>6.5&&!K.o1){K.o1=1;say(E,'sick')}
  }

  /* ---------- a moment of it ---------- */
  // the way in for each school, round to where it forms up
  const WAYS=[[at(40,IN[0]-0.02)],[at(40,IN[1]),at(16,2.2),at(15,1.3),at(16,0.4),at(24,-0.1)],[at(40,IN[2])]];
  K.step=dt=>{
    K.t+=dt;const t=K.t,from=t+FILE_IN+CEREMONY;if(stale)places();
    if(t<0){
      for(const f of F){if(f.hero!==null){if(from>2&&f.state==='file')f.state='wait';continue}
        const [x,z,a]=post(f);
        if(f.state==='file'){if(from<f.late*(f.school===FRAYA?0.5:0.9))continue;f.way??=[...WAYS[f.school]];const w=f.way[0];
          if(w){const d=Math.hypot(w[0]-f.x,w[1]-f.z);if(Math.hypot(f.x,f.z)>SAND-3){f.a=Math.atan2(w[1]-f.z,w[0]-f.x);f.x+=(w[0]-f.x)/d*dt*2.6;f.z+=(w[1]-f.z)/d*dt*2.6;f.v=2.6}else go(f,w[0],w[1],f.school===FRAYA?4:2.8,dt,{room:0.9});if(d<2.6)f.way.shift();f.state='file';continue}
          if(go(f,x,z,f.school===FRAYA?3.6:2.4,dt,{into:0.1,room:0.74})||from>FILE_IN+3){f.x=x;f.z=z;f.state='stand';f.v=0}else f.state='file'}
        else{turn(f,a,dt,4);f.v=0}}
      const n=from>FILE_IN-34&&K.horns<1?1:from>FILE_IN&&K.horns<2?2:0;if(n){K.horns=n;K.ev.push(['horn',n])}
      for(const [k,at,n,line] of [['s0',30,'teg','surprise'],['s01',23.2,'teg','threat'],['s02',14.2,'vandian','howdo'],['s03',11.4,'teg','withthis'],['s04',9,'vandian','how']])if(from>FILE_IN-at&&!K[k]){K[k]=1;say(who(n),line)}
      return}
    if(K.horns<3){K.horns=3;K.ev.push(['horn',3]);for(const f of F)if(f.hero===null&&f.state!=='down'){f.state='move';f.cool=ra(0,2)}}
    if(K.over!==null){after(dt);return}
    tale(dt);if(stale)places();for(const f of F){if(!up(f)||f.hero!==null){if(f.mv&&f.hero!==null&&(f.mt+=dt)>moveOf(f.mv).dur*0.8)f.mv=null;continue}run(f,dt)}
    arrows();beasts(dt);apart();
    for(const f of F)if(f.state==='ride'){const b=B[f.beast];f.x=b.x;f.z=b.z;f.a=b.a;f.v=0}
    if(t>320){K.over=t;K.ev.push(['horn',4]);next('end')}
  };
  function apart(){for(const f of F){if(!up(f)||f.hero!==null||f.state==='ride'||f.state==='cut')continue;for(const g of F){if(g===f||!up(g)||g.state==='ride')continue;const lim=g.hero!==null?0.8:f.school!==g.school?1.1:0.62,dx=f.x-g.x,dz=f.z-g.z,q=dx*dx+dz*dz;if(q<lim*lim&&q>1e-6){const l=Math.sqrt(q),k=(lim-l)*0.5,h=held(f,f.x+dx/l*k,f.z+dz/l*k);f.x=h[0];f.z=h[1]}}}}

  /* ---------- the crawlers ---------- */
  K.place=(id,{x,z,a,guard=false,soak=1})=>{const f=K.hero(id);if(!f||!up(f)||f.state==='ride')return;f.v=Math.hypot(x-f.x,z-f.z)>0.02?2:0;f.x=x;f.z=z;f.a=a;f.guard=guard;f.soak=soak;if(f.state==='file')f.state='wait'};
  K.absent=id=>{const f=K.hero(id);if(!f||!up(f)||f.state==='ride')return;f.state='safe';f.v=0;K.standing--;stale=true};
  K.sheet=(id,{hp=HP}={})=>{const f=K.hero(id);if(f)f.max=f.hp=hp};
  K.swing=id=>{const f=K.hero(id);if(f&&up(f)&&!f.mv){f.mv='thrust';f.mt=0.2}};
  const bonus=(f,n,what)=>{f.got+=n;K.points[f.hero]=(K.points[f.hero]||0)+n;K.ev.push(['bonus',f.i,n,what])};
  K.warn=id=>{const f=K.hero(id);if(!f||!up(f)||!is('pact')||K.told||K.warned!==null)return false;K.warned=id;bonus(f,POINTS.warn,'warn');return true};
  // where they are looked for just now, for whoever wants to show it: their place in the wall, or beside the two
  K.spot=id=>{const f=K.hero(id);if(!f||!up(f)||f.state==='ride')return null;if(K.tale<5&&!(is('push')&&since()>2.2)){if(stale)places();const s=order.get(f);return s?flat(spot(W,s.u,s.d)):null}return null};
  K.canMount=f=>{if(!f||!up(f)||f.state==='ride'||!(is('call')&&K.c1))return null;let b=null,d=3.1;for(const q of herd){if(q.by>=0||q.slot<2||q.st!=='come')continue;const e=Math.hypot(q.x-f.x,q.z-f.z);if(e<d){d=e;b=q}}return b};
  K.mount=id=>{const f=K.hero(id),b=K.canMount(f);if(!b)return false;f.state='ride';f.beast=b.i;b.by=f.i;bonus(f,POINTS.ride,'ride');K.ev.push(['ride',f.i,b.i]);return true};
  K.steer=(id,side)=>{const f=K.hero(id);if(f?.state==='ride')B[f.beast].side=clamp(+side||0,-2.4,2.4)};
  K.strike=(id,{reach=3,dmg=24,wide=1}={})=>{
    const f=K.hero(id);if(!f||!up(f)||K.t<=0||K.over!==null)return '';let out='';if(f.state==='ride')reach+=0.8;
    const c=Math.hypot(cat.x-f.x,cat.z-f.z);if(K.tale>3&&(cat.st==='stalk'||cat.st==='eat'||cat.st==='pounce')&&c<reach+1.1&&Math.cos(near(Math.atan2(cat.z-f.z,cat.x-f.x),f.a))>0.5){cat.hp=Math.max(40,cat.hp-dmg);K.ev.push(['beast',cat.i,'cut'],['hit',-1,f.i]);cat.at=R()<0.6?f:cat.at;if(!f.bit){f.bit=true;bonus(f,POINTS.panther,'panther')}if(cat.st==='eat'&&is('panther')){cat.st='stalk';cat.t=0;cat.next=1.4}return 'hit'}
    const L=F.filter(g=>g.school!==TEGA&&up(g)&&dist(f,g)<reach+0.3&&Math.cos(near(toward(f,g),f.a))>0.5&&sameLevel(f,g)).sort((a,b)=>dist(f,a)-dist(f,b)).slice(0,wide);
    for(const g of L){const open=g.mv&&moveOf(g.mv).hit;if(!open&&f.state!=='ride'&&Math.cos(near(toward(g,f),g.a))>0.1&&R()<g.parry*0.62){if(g.style==='spear')start(g,'block');K.ev.push(['clang',g.i,f.i]);out||='parry';continue}
      K.ev.push(['hit',g.i,f.i]);if(g.style==='spear')start(g,'reel');const cap=K.lost[g.school]>=QUOTA()[g.school]+3;g.hp-=0;hurt(g,f,dmg*ra(0.9,1.3)*(f.state==='ride'?2.2:1));if(up(g)&&!cap&&g.hp<8&&!g.hold)down(g,f);out=up(g)?out==='down'?out:'hit':'down'}
    return out;
  };

  K.durOf=mv=>moveOf(mv).dur;
  /* ---------- how they are drawn: {walk,act,at,carry,arm,y} ---------- */
  K.pose=(q,clock=K.t)=>{
    const st=q.style;if(q.state==='ride'){const b=B[q.beast];return {seat:q.beast,act:'saddle',at:undefined,walk:0,run:b?.v||0}}
    if(q.state==='sick')return {act:'sick'};if(q.state==='cut')return {act:'crouch',arm:'none'};if(q.state==='raise'||q.state==='call')return {act:q.state==='raise'?'victor':'callout'};
    if(q.mv){if(q.mv.startsWith('s:'))return {sword:q.mv.slice(2),t:q.mt};const M=MOVE[q.mv];return {act:M.act,at:M.at+Math.min(M.dur-0.02,q.mt)}}
    if(q.v>0.25)return {walk:q.v,carry:st==='spear'?(q.v>3.4?null:'wallwalk'):null};
    if(q.state==='salute')return {act:'victor'};if(K.t<=0)return st==='spear'?{act:'spearwall',at:(clock+q.i*0.37)%2.4}:{};
    if(q===T)return {act:'point'};return st==='sword'||q.near?{sword:'guard',t:(clock+q.i*0.37)%2.4}:{act:st==='bow'?'archer':'spearwall',at:(clock+q.i*0.37)%2.4}};

  /* ---------- small enough to send ---------- */
  const BST=['under','leap','run','dead','eat','stalk','pounce','hurt','come','ride'];
  K.pack=()=>{const n=F.length*8+B.length*8,b=new Uint8Array(n);let o=0;const pos=(x,z)=>{x=Math.round((x+60)*500);z=Math.round((z+60)*500);b[o]=x>>8;b[o+1]=x&255;b[o+2]=z>>8;b[o+3]=z&255},ang=a=>Math.round(((a/TAU)%1+1)%1*255);
    for(const f of F){pos(f.x,f.z);b[o+4]=ang(f.a);b[o+5]=STATES.indexOf(f.state)|(f.state==='down'&&f.front?16:0)|(f.near?32:0);b[o+6]=f.state==='down'?Math.min(255,Math.round(Math.min(5,K.t-f.dn)*50)):f.state==='ride'?f.beast:f.mv?(MOVES.indexOf(f.mv)+1)*5+Math.min(4,Math.floor(f.mt*2.5)):0;b[o+7]=Math.min(255,Math.round(f.hp/1.4)+(f.hp>0&&f.hp<2?1:0));o+=8}
    for(const q of B){pos(q.x,q.z);b[o+4]=ang(q.a);b[o+5]=BST.indexOf(q.st);b[o+6]=Math.round(clamp(q.h+4,0,8)*31);b[o+7]=Math.min(255,Math.round(Math.min(q.t,12)*21));o+=8}
    let s='';for(const v of b)s+=String.fromCharCode(v);return {h:[+K.t.toFixed(2),K.standing,K.trap>0?1:0,K.over===null?-1:+K.over.toFixed(2),K.tale,+K.taleAt.toFixed(2),K.told?1:0,K.c1?1:0,K.cutOff?1:0],l:K.lost,p:K.points,b:btoa(s)}};
  K.unpack=q=>{
    if(!Array.isArray(q?.h)||typeof q.b!=='string')return false;let s;try{s=atob(q.b)}catch{return false}if(s.length!==(F.length+B.length)*8)return false;const c=i=>s.charCodeAt(i);let o=0;
    const last=K.t;K.t=q.h[0];K.standing=q.h[1];K.trap=q.h[2];K.over=q.h[3]<0?null:q.h[3];K.tale=clamp(q.h[4]|0,0,TALE.length-1);K.taleAt=q.h[5];K.told=q.h[6];K.c1=q.h[7];K.cutOff=!!q.h[8];if(Array.isArray(q.l))K.lost=q.l.slice(0,3).map(Number);K.points=q.p||{};if(K.cutOff&&K.tale<11)E.arm='bullspear';void last;
    const pos=e=>{const x=((c(o)<<8)|c(o+1))/500-60,z=((c(o+2)<<8)|c(o+3))/500-60,d=Math.hypot(x-e.x,z-e.z);e.x=x;e.z=z;e.a=c(o+4)/255*TAU;return d};
    for(const f of F){const d=pos(f),m=c(o+5),n=c(o+6);f.v=d>0.02?Math.min(6,d*4):0;f.state=STATES[m&15]||'stand';f.near=!!(m&32);if(f.near)f.style=f.style==='bow'?'bow':f.style;f.mv=null;if(f.state==='down'){f.front=!!(m&16);f.dn=K.t-n/50}else if(f.state==='ride')f.beast=n;else if(n){f.mv=MOVES[Math.floor(n/5)-1]||null;f.mt=(n%5)/2.5}f.hp=c(o+7)*1.4;o+=8}
    for(const e of B){const d=pos(e);e.v=Math.min(13,d*4);e.st=BST[c(o+5)]||'run';e.h=c(o+6)/31-4;if(Math.abs(e.h)<0.05)e.h=0;e.t=c(o+7)/21;e.by=-1;o+=8}
    for(const f of F)if(f.state==='ride'&&B[f.beast])B[f.beast].by=f.i;return true};
  return K;
}
