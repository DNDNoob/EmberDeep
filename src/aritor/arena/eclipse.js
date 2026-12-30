// The Fourth Battle as numbers (docs/aritor.md "The Fourth Battle"): every school for itself, a timber tower on the sand, and Kalon before Gado. The
// school that holds the tower when the light comes back has won. It is a Kirodon (kirodon.js) with something to fight over, three skotters let loose
// in the dark, and what the book tells of Ezonai. Pure, and with the same face.
//   createEclipse({seed,crawlers:[id],dark:{from,to}}) -> K    (kirodon.js says what is in it) and besides:
//     dark: when it is quite dark, in seconds after the last horn (the sky says: hours.js eclipseOn)
//     K.B      the skotters: {k:'skotter',st,x,z,a,v,t,by}
//     K.part by PART, K.partAt;  K.holder: the school up there, or -1;  K.fallAt: when the tower was struck, or null;  K.flagBy: who has its flag, or -1
//     K.acts   {i: act}: what somebody does that is no fighting
//     K.steady(id), K.canSteady(f)   hold the skotter's horn-rope while Ezonai talks to it        K.warn(id), K.canWarn(f)   shout to those on the tower to get off it
//   ev, besides kirodon.js's: ['part',name] ['beast',b,what] ['fall',side] ['bonus',i,points,what] ['holds',school] ['flood']
import {createKirodon,FILE_IN,CEREMONY,TOTAL} from './kirodon.js';
import {MOUTHS,SAND,TEGA,floorAt} from './shape.js';
import {TIMBER as T,stageFloor} from './stage.js';
import {near} from './steps.js';
import {mulberry32} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

export {FILE_IN,CEREMONY,TOTAL};
export const SALUTE=15,PART=['rush','hold','dark','loose','ring','calm','charge','fallen','flag','light','after'],BONUS={steady:3,warn:3,hold:1};
export const DARK={from:28,to:179},FEWEST=44;
const TOP=stageFloor('tower'),FOOT=T.half+T.ramp+0.7;
const onDeck=f=>Math.abs(f.x-T.x)<T.half&&Math.abs(f.z)<T.half,onRamp=f=>Math.abs(f.z)<T.w&&Math.abs(f.x-T.x)<T.half+T.ramp&&!onDeck(f);
// how far over the tower leans, 0..1, so many seconds after the blow
export const leanAt=s=>s<=0?0:s<0.5?0.10*(s/0.5):Math.min(1,0.10+0.90*((s-0.5)/1.7)**2.2);

export function createEclipse({seed=1,crawlers=[],dark=DARK}={}){
  const R=mulberry32(seed*48271+5),ra=(a,b)=>a+(b-a)*R();
  // how many are to stand yet at a time: the fighting lasts as long as the dark does
  const fewest=t=>{const L=[[20,98],[dark.from+13,90],[dark.from+34,80],[dark.to-50,64],[dark.to-28,56],[dark.to,FEWEST]];if(t<=20)return 98;for(let i=1;i<L.length;i++)if(t<L[i][0])return L[i-1][1]+(L[i][1]-L[i-1][1])*(t-L[i-1][0])/(L[i][0]-L[i-1][0]);return FEWEST};
  let K=null;const floor=(x,z)=>K&&K.fallAt!==null?floorAt(x,z):TOP(x,z);
  K=createKirodon({seed:seed+900,cast:true,left:0,mark:false,floor,think,spare:()=>K.standing<=fewest(K.t),crawlers});
  const {F,who,up}=K,{go,turn,dist}=K.steps,step=K.step,pack=K.pack,unpack=K.unpack,B=[];
  Object.assign(K,{kind:'eclipse',B,part:0,partAt:0,holder:-1,fallAt:null,side:1,flagBy:-1,acts:{},salute:SALUTE,dark,floor,start:-(FILE_IN+CEREMONY)});
  const E=who('ezonai'),BA=who('barna'),TE=who('teg'),V=who('vandian');
  for(const f of F){f.keen=f.school===1?0.95:f.school===TEGA?0.2+R()*0.45:0.30+R()*0.6;f.spot=[ra(-T.half+0.5,T.half-0.5),ra(-T.half+0.6,T.half-0.6)]}
  E.keen=0;
  const next=n=>{K.part=PART.indexOf(n);K.partAt=K.t;K.ev.push(['part',n])},is=n=>PART[K.part]===n,since=()=>K.t-K.partAt,say=(f,key)=>f&&K.ev.push(['say',f.i,key]);
  for(let i=0;i<3;i++){const m=MOUTHS[[1,5,9][i]];B.push({i:-10-i,n:i,k:'skotter',st:'in',x:Math.cos(m.a)*(SAND+3),z:Math.sin(m.a)*(SAND+3),a:m.a+Math.PI,home:m.a,v:0,t:0,by:-1,at:null,cool:0,shut:1})}
  const lead=B[1],line=(k,when,f,key)=>{if(when&&!K['_'+k]){K['_'+k]=1;say(f,key)}},once=(k,when,fn)=>{if(when&&!K['_'+k]){K['_'+k]=1;fn()}};

  /* ---------- what they are after ---------- */
  // up the nearer ramp to a place on the boards; whoever meets somebody on the way fights them there
  function climb(f,dt,v=3.6){
    if(onDeck(f)){if(go(f,T.x+f.spot[0],f.spot[1],1.6,dt,{into:0.3,room:0.8}))f.v=0;f.state='move';return}
    const s=f.x>=T.x?1:-1;if(onRamp(f)){f.state='move';go(f,T.x+s*(T.half-0.9),f.z*0.6,2.6,dt,{room:0.75});return}
    // round the corner of it to the foot of the ramp
    const fx=T.x+s*FOOT,fz=0;let x=fx,z=fz;if(Math.abs(f.x-T.x)<T.half+T.ramp&&Math.abs(f.z)<7){x=fx+s*1.2;z=Math.sign(f.z||1)*3.2}
    f.state='move';if(Math.hypot(f.x-fx,f.z-fz)<1.5){f.a=Math.atan2(0,-s);f.x+=-s*2.4*dt;f.z*=1-dt*2;f.v=2.4;return}go(f,x,z,v,dt,{room:0.9})}
  const foe=(f,r)=>{for(const g of F)if(g.school!==f.school&&up(g)&&dist(f,g)<r&&Math.abs(floor(f.x,f.z)-floor(g.x,g.z))<0.9)return true;return false};
  function think(f,dt){
    if(!K.steps||K.over!==null)return false;
    if(f===E)return hero(dt);
    if(f.away>0){f.away-=dt;f.state='move';const a=Math.atan2(f.z,f.x)+(f.i%2?0.2:-0.2);go(f,Math.cos(a)*36,Math.sin(a)*36,4.4,dt);return true}
    if((f===BA||f===TE||f===V)&&K.part>=7){const o={barna:0.6,teg:2.7,vandian:4.4}[f.name],x=T.x+Math.cos(o)*2.6,z=Math.sin(o)*2.6;if(foe(f,3))return false;f.rush=0;if(dist(f,{x,z})>0.7){f.state='move';go(f,x,z,4.2,dt)}else{f.v=0;f.state='fight';turn(f,o,dt,5)}return true}
    if(f===BA&&K.part>=4){if(foe(f,3))return false;const a=Math.atan2(BA.z-E.z,BA.x-E.x),x=E.x+Math.cos(a)*2.6,z=E.z+Math.sin(a)*2.6;f.rush=0;f.state='move';if(go(f,x,z,4.2,dt,{into:0.4}))f.v=0;return true}
    if(f.want===E.i&&up(E))return false;
    if(K.fallAt!==null||f.keen<0.35)return false;
    if(foe(f,onDeck(f)?3.4:f.keen>0.68?1.6:2.7))return false;
    // (not all at once: the tower holds some twenty)
    if(!onDeck(f)&&!onRamp(f)&&K.up_>=16&&f.keen<0.8)return false;
    f.rush=0;climb(f,dt,3.3+f.keen);return true;
  }
  // Ezonai, who keeps out of it until the light goes
  function hero(dt){
    const f=E;f.rush=0;if(is('calm')||is('charge')||is('fallen')||is('flag')||is('light')){return ez(dt)}
    if(is('ring'))return false;
    if(foe(f,2.6))return false;const a=Math.atan2(f.z,f.x),b=(f.z>=0?1:-1)*(2.05+Math.sin(K.t*0.11)*0.15),d=near(b,a),r=33;f.state='move';if(Math.abs(d)>0.06){const q=a+clamp(d,-0.16,0.16);go(f,Math.cos(q)*r,Math.sin(q)*r,3.6,dt)}else{f.v=0;f.state='fight';turn(f,Math.atan2(-f.z,T.x-f.x),dt,3)}return true}
  function ez(dt){
    const f=E;f.mv=null;
    if(is('calm')){f.state='fight';f.v=0;K.acts[f.i]='plead';turn(f,Math.atan2(lead.z-f.z,lead.x-f.x),dt,6);return true}
    if(is('charge')){f.v=0;f.state='move';f.x=lead.x;f.z=lead.z;f.a=lead.a;return true}
    const on=dist(f,{x:T.x,z:-K.side*0.6});delete K.acts[f.i];if(is('fallen')&&since()<2.8){f.state='fight';f.v=0;return true}if(on>0.5){f.state='move';go(f,T.x,-K.side*0.6,2.6,dt,{into:0.3})}else{f.v=0;f.state='fight';if(K.flagBy<0){K.flagBy=f.i;say(f,'flag')}K.acts[f.i]='victor';turn(f,0,dt,3)}return true}

  /* ---------- the skotters ---------- */
  function trample(b){for(const g of F){if(!up(g)||g===E||b.by>=0&&g.school===TEGA)continue;if(Math.hypot(g.x-b.x,g.z-b.z)>1.35||b.v<2.2||Math.abs(floor(g.x,g.z)-floor(b.x,b.z))>0.8||(g.bumped||-9)>K.t-2.5)continue;g.bumped=K.t;
      if(g.hero!==null){K.ev.push(['hit',g.i,E.i]);g.hp=Math.max(g.max*0.15,g.hp-20*(g.soak??1));continue}
      K.ev.push(['hit',g.i,E.i],['beast',b.n,'toss']);if(!g.hold&&K.standing>fewest(K.t)&&R()<0.6)K.fell(g,null);else if(!g.mv)K.begin(g,'retreat',0.05)}}
  function beasts(dt){
    if(K.part<3)return;
    for(const b of B){b.t+=dt;b.shut=0;
      if(b.st==='in'){if(since()<b.n*1.3&&is('loose'))continue;b.st='run';b.t=0;K.ev.push(['beast',b.n,'snort'])}
      if(b.st==='run'){
        // at whoever is thickest on the ground, a few seconds at a time
        b.cool-=dt;if(!b.at||b.cool<0||!up(b.at)){b.cool=ra(3,6);const L=F.filter(f=>up(f)&&f!==E&&!onDeck(f)&&!onRamp(f));b.at=L.sort((p,q)=>Math.abs(Math.hypot(p.x-b.x,p.z-b.z)-11)-Math.abs(Math.hypot(q.x-b.x,q.z-b.z)-11))[Math.floor(R()*Math.min(4,L.length))]||null;if(b.at){b.tx=b.at.x+(b.at.x-b.x)*0.5;b.tz=b.at.z+(b.at.z-b.z)*0.5}}
        const d=Math.hypot((b.tx??0)-b.x,(b.tz??0)-b.z);if(d<1.5)b.cool=0;run(b,b.tx??0,b.tz??0,5.0,dt);trample(b);
        if(b!==lead&&K.part>=5&&b.t>40){b.st='out'}}
      else if(b.st==='out'){const x=Math.cos(b.home)*(SAND-3),z=Math.sin(b.home)*(SAND-3);b.shut=0;if(Math.hypot(x-b.x,z-b.z)<1.6||b.free){b.free=true;b.a+=near(b.home,b.a)*dt*5;b.x+=Math.cos(b.home)*3*dt;b.z+=Math.sin(b.home)*3*dt;b.v=3;if(Math.hypot(b.x,b.z)>SAND+4){b.st='gone';b.shut=1}}else run(b,x,z,4,dt)}
      else if(b.st==='come'){const d=Math.hypot(E.x-b.x,E.z-b.z);if(d>2.5)run(b,E.x,E.z,Math.min(5.4,(d-1.9)*1.5+0.4),dt);else{b.st='calm';b.t=0;b.v=0;K.ev.push(['beast',b.n,'halt'])}}
      else if(b.st==='calm'){b.v=0;b.a+=near(Math.atan2(E.z-b.z,E.x-b.x),b.a)*dt*2}
      else if(b.st==='ride'){
        const w=b.road[0];if(w){const last=b.road.length===1,d=Math.hypot(w[0]-b.x,w[1]-b.z);if(last){const to=Math.atan2(w[1]-b.z,w[0]-b.x);b.a+=near(to,b.a)*Math.min(1,dt*6);b.v=Math.min(6.6,b.v+dt*3.5);b.x+=Math.cos(b.a)*b.v*dt;b.z+=Math.sin(b.a)*b.v*dt}else run(b,w[0],w[1],4.6,dt);trample(b);if(d<(last?0.6:1.6)||last&&Math.abs(b.z)<T.half+1.15&&Math.abs(b.x-T.x)<T.half+0.4){b.road.shift();if(last)strike(b)}}}
      else if(b.st==='stand')b.v=Math.max(0,b.v-dt*9);
    }}
  // (they are fighters to the steps they take: round what stands in the way)
  function run(b,x,z,v,dt){const h=b.v;go(b,x,z,v,dt,{room:0.1});b.v=h+(v-h)*Math.min(1,dt*3)}
  function strike(b){
    K.fallAt=K.t;b.st='stand';b.by=-1;b.t=0;K.ev.push(['fall',K.side],['beast',b.n,'ram']);E.x=b.x+1.3;E.z=b.z-K.side*0.4;
    for(const f of F){if(!up(f)||!(onDeck(f)||onRamp(f)))continue;if(f.hero!==null){K.ev.push(['hit',f.i,E.i]);f.hp=Math.max(f.max*0.12,f.hp-(K.warned!=null?10:26)*(f.soak??1));continue}
      if(f.hold||K.standing<=FEWEST||onRamp(f)){f.away=2;continue}K.fell(f,E)}
    next('fallen')}

  /* ---------- how it goes ---------- */
  let hold=0,look=0;
  function tell(dt){
    const t=K.t,s=since(),D=dark;
    if((look-=dt)<0){look=0.4;const n=[0,0,0,0,0];K.up_=0;for(const f of F)if(up(f)&&(onDeck(f)||onRamp(f)))K.up_++,onDeck(f)&&n[f.school]++;const m=Math.max(...n),h=K.fallAt!==null?(K.flagBy>=0?TEGA:-1):m>=2&&m>n.reduce((a,b)=>a+b)/2?n.indexOf(m):-1;if(h!==K.holder){K.holder=h;if(h>=0)K.ev.push(['holds',h])}}
    // a point for a crawler for each ten seconds up there with their own
    if(K.fallAt===null&&K.holder===TEGA&&(hold+=dt)>10){hold=0;for(const f of F)if(f.hero!==null&&up(f)&&onDeck(f))bonus(f,BONUS.hold,'hold')}
    if(is('rush')&&t>Math.min(18,D.from-6)){next('hold')}
    line('a',t>D.from-9,V,'sky');
    if(is('hold')&&t>D.from){next('dark');say(E,'feel');K.ev.push(['flood'])}
    line('b',is('dark')&&s>5,BA,'still');
    if(is('dark')&&s>13){next('loose');say(who('teg'),'skotters')}
    if(is('loose')&&t>D.from+34){next('ring');const L=F.filter(f=>up(f)&&f.school!==TEGA&&!f.name&&f.hero===null&&!onDeck(f)).sort((a,b)=>dist(a,E)-dist(b,E)).slice(0,8);K.ring=L.map(f=>f.i);for(const f of L){f.want=E.i;f.look=0;f.rush=0}E.parry=0.97;E.str*=1.6;E.quick*=1.5}
    if(is('ring')){const L=K.ring.map(i=>F[i]).filter(up);line('c',s>5,E,'behind');
      // one after another, as if he had seen each blow before it came
      if(L.length&&s>6+(K.ring.length-L.length)*6.8){const g=[...L].sort((a,b)=>dist(a,E)-dist(b,E))[0];if(dist(g,E)<3.2||s>13+(K.ring.length-L.length)*6.8){K.ev.push(['hit',g.i,E.i]);g.hp=0;K.fell(g,E)}}
      if(!L.length&&t>D.to-54||t>D.to-49){for(const i of K.ring)F[i].want=undefined;lead.st='come';lead.at=E;next('calm');say(BA,'move')}}
    if(is('calm')){if(lead.st==='calm'){line('d',lead.t>0.8,E,'easy');if(lead.t>5.5){const z=lead.z>=0?1:-1;K.side=-z;lead.st='ride';lead.by=E.i;lead.t=0;const r=[[T.x+7,z*12.5],[T.x+0.4,z*13]];lead.road=[...(Math.hypot(lead.x-r[1][0],lead.z-r[1][1])<9?[]:Math.atan2(lead.z,lead.x)*z>0&&Math.abs(Math.atan2(lead.z,lead.x))<1.9?[[Math.cos(z*2.0)*31,Math.sin(z*2.0)*31]]:[]),r[1],[T.x,0]];next('charge');delete K.acts[E.i];say(E,'tower')}}
      else if(s>16){lead.x=E.x+2.4;lead.z=E.z;lead.st='calm';lead.t=0}}
    if(is('charge')){line('e',s>2.5,V,'off');if(s>26){lead.x=T.x;lead.z=(lead.z>=0?1:-1)*(T.half+1.1);strike(lead)}}
    if(is('fallen')&&s>2.6)next('flag');
    line('f',is('flag')&&s>7,TE,'round');
    if((is('flag')||is('fallen'))&&t>D.to){next('light');K.ev.push(['cry',0])}
    if(is('light')&&s>3.5&&K.flagBy>=0||t>D.to+16){K.over=t;for(const f of F)f.hitting=-1;K.ev.push(['horn',4]);next('after')}
    // nobody is left with too few to fight on
    if(K.standing<=FEWEST)for(const f of F)if(up(f)&&f.hero===null)f.hp=Math.max(f.hp,f.max*0.4);
  }
  // it is over: he holds the blade out at somebody in the seats, and is pulled down again
  function after(dt){
    const u=since();if(up(E)){E.state='salute';E.v=0;const a=0.449;turn(E,Math.atan2(Math.sin(a)*56-E.z,Math.cos(a)*56-E.x),dt,3);K.acts[E.i]=u<4.5?'victor':u<9?'point':'';if(!K.acts[E.i])delete K.acts[E.i]}
    if(up(BA)&&u>6.5){BA.state='move';const x=E.x-0.2,z=E.z+1.0;if(go(BA,x,z,2.6,dt,{into:0.2,room:0.6})){BA.v=0;BA.state='fight'}}line('g',u>8.6,BA,'smile');
    for(const b of B)if(b.st==='run'||b.st==='stand')b.v=Math.max(0,b.v-dt*6)}
  const bonus=(f,n,what)=>{f.got+=n;K.points[f.hero]=(K.points[f.hero]||0)+n;K.ev.push(['bonus',f.i,n,what])};

  K.step=dt=>{const was=K.over;step(dt);if(K.t<=0)return;if(K.over!==null){if(was===null){K.over=K.t;if(!is('after'))next('after')}after(dt);return}beasts(dt);tell(dt)};
  K.canSteady=f=>f&&up(f)&&is('calm')&&lead.st==='calm'&&!f.held&&Math.hypot(lead.x-f.x,lead.z-f.z)<3.2?lead:null;
  K.steady=id=>{const f=K.hero(id);if(!K.canSteady(f))return false;f.held=true;lead.t+=1.2;bonus(f,BONUS.steady,'steady');K.ev.push(['beast',lead.n,'soft']);return true};
  K.canWarn=f=>!!f&&up(f)&&is('charge')&&K.warned==null&&Math.hypot(f.x-T.x,f.z)<34;
  K.warn=id=>{const f=K.hero(id);if(!K.canWarn(f))return false;K.warned=id;bonus(f,BONUS.warn,'warn');for(const g of F)if(up(g)&&onDeck(g)&&g.hero===null&&R()<0.6){const s=g.x>=T.x?1:-1;g.x=T.x+s*(T.half+T.ramp+0.8);g.z=g.spot[1]*0.4;g.away=5;g.mv=null}return true};

  const ST=['in','run','out','come','calm','ride','stand','gone'];
  K.pack=()=>{const q=pack();q.x=[K.part,+K.partAt.toFixed(2),K.holder,K.fallAt===null?-1:+K.fallAt.toFixed(2),K.side,K.flagBy];q.B=B.map(b=>[ST.indexOf(b.st),+b.x.toFixed(2),+b.z.toFixed(2),+b.a.toFixed(2),+b.v.toFixed(1),b.by,+Math.min(b.t,99).toFixed(1)]);q.a=K.acts;return q};
  K.unpack=q=>{if(!Array.isArray(q?.x)||!Array.isArray(q.B)||q.B.length!==B.length||!unpack(q))return false;
    K.part=clamp(q.x[0]|0,0,PART.length-1);K.partAt=+q.x[1]||0;K.holder=q.x[2]|0;K.fallAt=q.x[3]<0?null:+q.x[3];K.side=q.x[4]<0?-1:1;K.flagBy=q.x[5]|0;K.acts=q.a&&typeof q.a==='object'?q.a:{};
    q.B.forEach((r,i)=>{if(!Array.isArray(r)||!r.every(Number.isFinite))return;const b=B[i];b.st=ST[r[0]]||'run';[b.x,b.z,b.a,b.v,b.by,b.t]=r.slice(1);b.shut=b.st==='in'||b.st==='gone'?1:0});return true};
  return K;
}
