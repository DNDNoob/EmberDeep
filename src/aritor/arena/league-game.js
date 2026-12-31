// A round of the league as numbers (docs/aritor.md "The league"): a Kirodon (kirodon.js) between five of the eight schools, each of which fights in its own
// way, held in one of four forms (league.js FORMS) and now and then with a twist from the Watch Tower. Pure, and with the same face.
//   createRound({seed,form,twist,five:[school of league.js, by gate],men:[{id,school,skill}],steel:[ids],gift,crawlers:[id]}) -> K   (kirodon.js says what is in it) and besides:
//     K.form, K.twist, K.five;  F[i].star: the id of a man the city knows, or undefined
//     K.sum() -> points by gate;  K.tally: what a school has that is nobody's own (hills held, beasts brought down)
//     K.B      beasts: {n,k:'skotter'|'skizat',st,x,z,a,v,hp,by}  by: who rides it, or -1
//     K.hold   who has each of the four hills, by gate, or -1;  K.crown: the hill that is worth two, or -1;  K.light {x,z}|null
//     K.fires  [{x,z,t}] burning oil;  K.smoke [{x,z,t}];  F[i].net: till when they are caught in a net
//     K.foeOf(id): in a game of pairs, whom that crawler is to fight, or null;  K.end: when the time is up, or 0
//   ev, besides kirodon.js's: ['shoot',i,x,z,sec] ['arrow',x,z,hit] ['oil',i,x,z,sec] ['fire',x,z] ['net',i,g] ['up',i] ['beast',n,what] ['hill',h,gate] ['bonus',i,points,what] ['pair',i,g]
import {createKirodon,FILE_IN,CEREMONY,SALUTE,LEFT} from './kirodon.js';
import {MOUTHS,HILLS,SAND,TEGA,TOWER_R,floorAt} from './shape.js';
import {near,hillAt} from './steps.js';
import {SCHOOLS,FORMS,MIGHT,TEGA as TEGA_SCHOOL} from './league.js';
import {STYLES} from '../../assets/fight-moves.js';
import {mulberry32} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

export {FILE_IN,CEREMONY};
export const TIME={hills:150,beasts:190},PAIRS_LEFT=10,HOLD=5,WORTH={beast:5,wound:1,hill:1},LIGHT_R=5,FIRE={r:1.7,life:8},SMOKE={r:3.2,life:9},NET=2.6,BEAST_HP={skotter:620,skizat:90};
const BEASTS=5,WAVES=[3,3,38,38,72],TRAP_AT=44,RIDERS=2,ARCHERS=7,NETS=5,OILS=3;
const styleOf=a=>a==='battlespear'||a==='quarterstaff'?'staff':'sword';

export function createRound({seed=1,form='half',twist=null,five=[0,1,2,3,4],men=[],steel=[],gift=false,crawlers=[]}={}){
  const R=mulberry32(seed*69621+11),ra=(a,b)=>a+(b-a)*R(),idOf=g=>SCHOOLS[five[g]].id,size=FORMS[form].fighters,home=five.indexOf(TEGA_SCHOOL)===TEGA;
  let K=null;
  const fair=(f,g)=>form==='beasts'?false:form==='pairs'?f.want===g.i:!(g.under||f.under);
  // (in the light it counts double)
  const extra=g=>K.light&&Math.hypot(g.x-K.light.x,g.z-K.light.z)<LIGHT_R?2:1;
  K=createKirodon({seed:seed+4200,cast:home,left:form==='half'?LEFT:0,mark:form==='half'||form==='hills',ways:five.map(s=>SCHOOLS[s]),fair,extra,hard:form==='pairs'?2.6:1,think,crawlers,spare:()=>form==='pairs'&&K.standing<=PAIRS_LEFT});
  const {F,up}=K,{go,turn,dist,toward,sameLevel,held}=K.steps,step=K.step,pack=K.pack,unpack=K.unpack,strike=K.strike,B=[],air=[];
  Object.assign(K,{kind:'league',form,twist,five,B,tally:[0,0,0,0,0],hold:[-1,-1,-1,-1],crown:-1,light:null,fires:[],smoke:[],end:TIME[form]||0,start:-(FILE_IN+CEREMONY),salute:SALUTE,acts:{}});
  const E=K.who('ezonai');if(E){E.shy=false;E.bold=0.8;E.rush=ra(12,24);if(gift){E.str*=1.35;E.parry=Math.min(0.92,E.parry+0.05);E.max=E.hp*=1.2;E.arm='patronsword'}}
  {const Y=K.who('rystaff');if(Y)Object.assign(Y,{name:null,hold:false,brute:false,arm:'sword',style:'sword',str:2.8,parry:0.5,bold:0.6,rush:ra(12,30)});const b=K.who('bookkeeper');if(b)b.name=null}
  // (nobody but Ezonai is kept on his feet here)
  for(const f of F)if(f.name&&f!==E)f.hold=form==='pairs'?false:f.hold;

  /* ---------- who is on the sand ---------- */
  const mates=g=>F.filter(f=>f.school===g&&f.hero===null);
  if(size<20)for(let g=0;g<5;g++){const L=F.filter(f=>f.school===g);const keep=[...L.filter(f=>f.hero!==null||f.name),...L.filter(f=>f.hero===null&&!f.name)].slice(0,Math.max(size,L.filter(f=>f.hero!==null).length));for(const f of L)if(!keep.includes(f)){f.state='safe';f.out=true;K.standing--}}
  for(const f of F)if(f.hero===null){const m=f.might=MIGHT[form][five[f.school]];f.str*=m;f.max*=m;f.hp=f.max}
  // the men the city knows by name
  for(let g=0;g<5;g++){const L=men.filter(m=>m.school===five[g]),S=mates(g).filter(f=>up(f)&&!f.name).sort((a,b)=>b.max-a.max);for(const m of L){const f=m.id===40?K.who('teg'):S.shift();if(!f)continue;f.star=m.id;if(!f.name){const k=0.9+m.skill*0.35+(steel.includes(m.id)?0.18:0);f.str*=k*1.45;f.parry=clamp(f.parry*(0.92+m.skill*0.25),0.3,0.93);f.max=f.hp=100*(0.6+0.4*f.might)*(0.8+m.skill*0.6+(steel.includes(m.id)?0.2:0));f.bold=0.9}else if(steel.includes(m.id))f.str*=1.15}}
  // what each school brings
  for(let g=0;g<5;g++){const id=idOf(g),L=mates(g).filter(f=>up(f)&&!f.name&&f.star===undefined);
    if(id==='fraya'){let n=form==='pairs'?0:Math.round(ARCHERS*size/20);for(const f of L){const bow=n>0;if(bow)n--;f.arm=bow?'bow':f.arm==='bow'?'scimitar':f.arm;f.style=styleOf(f.arm);if(bow){f.archer=true;f.shot=ra(1,4);f.arm0='sword'}}for(const f of mates(g))if(f.arm==='bow'&&!f.archer){f.arm='sword';f.style='sword'}}
    else if(id==='gado')L.slice(0,NETS).forEach(f=>{f.nets=2;f.cast=ra(3,12)});
    else if(id==='kalon'){for(const f of mates(g)){f.rush=f.rush?ra(8,14):0;f.quick*=1.04}if(form!=='pairs'&&form!=='beasts')L.slice(0,OILS).forEach(f=>{f.oil=2;f.cast=ra(9,24)})}
    else if(id==='kagasti'&&(form==='half'||form==='hills')){for(const f of L.slice(0,Math.floor(size*0.45))){f.state='safe';f.under=true;f.rise=ra(9,40);f.x=f.z=0}}
    else if(id==='jada'&&form!=='pairs')L.slice(0,RIDERS).forEach((f,i)=>{f.mount=B.length;B.push(beast('skizat',f.school*2,f.i));f.arm='battlespear';f.style='staff';void i})}
  function beast(k,mouth,by=-1){const m=MOUTHS[mouth];return {n:B.length,k,st:'in',x:Math.cos(m.a)*(SAND+3+ra(0,1)),z:Math.sin(m.a)*(SAND+3+ra(0,1)),a:m.a+Math.PI,home:m.a,v:0,t:0,by,at:null,cool:ra(0,2),hp:BEAST_HP[k],max:BEAST_HP[k],wound:0,rest:0,after:0}}
  if(form==='beasts')for(let i=0;i<BEASTS;i++){const b=beast('skotter',[1,5,9,3,7][i]);b.after=WAVES[i];B.push(b)}
  if(twist==='trap')for(let i=0;i<2;i++){const b=beast('skotter',[3,7][i]);b.after=TRAP_AT+i*1.5;b.under=true;B.push(b)}
  if(twist==='crown')K.crown=Math.floor(R()*4);
  const say=(...e)=>K.ev.push(e),bonus=(f,n,what)=>{f.got+=n;if(f.hero!==null)K.points[f.hero]=f.got;say('bonus',f.i,n,what)};
  const foes=(f,r)=>{let n=0;for(const g of F)if(g.school!==f.school&&up(g)&&dist(f,g)<r&&sameLevel(f,g))n++;return n};

  /* ---------- what each of them has in mind ---------- */
  // true: that is all he does in this moment; false: he fights as anybody would (kirodon.js)
  function think(f,dt){
    if(K.over!==null)return false;
    if(f.net>K.t){f.state='fight';f.v=0;f.cool=0.4;return true}
    if(f.mount!==undefined&&B[f.mount].by===f.i){f.v=0;f.state='move';return true}
    if(f.away>0){f.away-=dt;f.state='move';const a=Math.atan2(f.z-f.az,f.x-f.ax);go(f,f.x+Math.cos(a)*6,f.z+Math.sin(a)*6,4.2,dt);return true}
    if(form==='pairs')return pairs(f,dt);
    if(form==='beasts')return hunt(f,dt);
    if(f.cast!==undefined&&(f.cast-=dt)<0&&throws(f))return true;
    if(f.archer)return archer(f,dt);
    if(form==='hills')return climb(f,dt,f.goal??=pick(f),2.9);
    const id=idOf(f.school);
    // armored, and climbers: they take the nearest hill and make the others come up
    if(id==='tomah'){if(f.goal===undefined){f.goal=HILLS.map((h,i)=>[Math.hypot(h.x-f.hx,h.z-f.hz)+(f.i%3===0?0:9)*(i%2),i]).sort((a,b)=>a[0]-b[0])[0][1]}if(K.t>95)return false;return climb(f,dt,f.goal,3.2)}
    // together, and forward: nobody of theirs is left on his own
    if(id==='tega'&&!f.name){if(foes(f,4.6))return false;const c=wall(f.school);if(!c||dist(f,c)<4.5&&foes(f,9))return false;f.rush=0;f.state='move';const o=f.i*2.4,d=1.2+(f.i%5)*0.7;go(f,c.x+Math.cos(o)*d,c.z+Math.sin(o)*d,3.4,dt);return true}
    // one against one, or not at all: a duelist with two before him gives ground
    if(id==='vando'&&f.near>0.2&&foes(f,2.7)>1&&f.cool>0.1&&R()<dt*1.1){f.away=0.7;let g=null;for(const q of F)if(up(q)&&q.school!==f.school&&dist(f,q)<2.7){g=q;break}f.ax=g.x;f.az=g.z}
    return false;
  }
  // where a school that stays together is going: at whoever is nearest to the middle of it
  const walls={};
  function wall(g){const w=walls[g]??={t:-9,x:0,z:0};if(K.t-w.t<0.5)return w.n?w:null;let x=0,z=0,n=0;for(const f of F)if(f.school===g&&up(f)&&!f.under){x+=f.x;z+=f.z;n++}w.t=K.t;w.n=n;if(!n)return null;x/=n;z/=n;let best=1e9,to=null;for(const q of F)if(q.school!==g&&up(q)&&hillAt(q.x,q.z)<0){const d=Math.hypot(q.x-x,q.z-z);if(d<best){best=d;to=q}}
    if(to){const d=Math.max(1,best);x+=(to.x-x)/d*Math.min(d,4);z+=(to.z-z)/d*Math.min(d,4)}const r=Math.hypot(x,z);if(r<TOWER_R+3){x*=(TOWER_R+3)/(r||1);z*=(TOWER_R+3)/(r||1)}w.x=x;w.z=z;return w}
  // up a hill, and stay there; whoever is met within r of him he fights
  function climb(f,dt,h,r){
    if(foes(f,r))return false;f.rush=0;f.near=0;const H=HILLS[h],o=f.i*2.399,q=0.6+(f.i*0.618%1)*1.7,x=H.x+Math.cos(o)*q,z=H.z+Math.sin(o)*q;f.state='move';
    if(hillAt(f.x,f.z)===h&&Math.hypot(f.x-H.x,f.z-H.z)<H.top-0.2){let g=null,d=9;for(const u of F)if(up(u)&&u.school!==f.school&&dist(f,u)<d){d=dist(f,u);g=u}if(Math.hypot(f.x-x,f.z-z)>0.5)go(f,x,z,1.5,dt,{into:0.3,room:0.75});else{f.v=0;f.state='fight'}if(g&&f.v<0.2)turn(f,toward(f,g),dt,5);return true}
    go(f,x,z,3.3*(0.85+0.15*f.quick),dt,{room:0.85});return true}
  // which hill is worth going to: near, not one's own yet, and with not too many of one's own on the way there
  const pick=f=>{let best=-1e9,h=0;for(let i=0;i<4;i++){let own=0;for(const g of F)if(g!==f&&g.school===f.school&&up(g)&&g.goal===i)own++;const s=(K.crown===i?5:0)+(K.hold[i]===f.school?0:3)-own*(idOf(f.school)==='tomah'?0.55:0.95)-Math.hypot(HILLS[i].x-f.x,HILLS[i].z-f.z)*0.16+ra(0,3);if(s>best){best=s;h=i}}return h};

  /* ---------- bows, nets and oil ---------- */
  function archer(f,dt){
    let g=null,b=1e9;for(const q of F)if(up(q)&&q.school!==f.school){const d=dist(f,q)+(q.i===f.foe?-3:0);if(d<b){b=d;g=q}}if(!g){f.v=0;return true}
    const d=dist(f,g);if(d<3.4&&sameLevel(f,g)){f.arm='sword';return false}f.arm='bow';f.rush=0;f.foe=-1;f.shot-=dt;
    if(d>27||d<9&&f.shot>0.8){f.state='move';const a=toward(f,g)+(d<9?Math.PI+(f.i%2?0.5:-0.5):0),r=Math.hypot(f.x+Math.cos(a)*5,f.z+Math.sin(a)*5);go(f,f.x+Math.cos(a)*5*(r>SAND-3?0.3:1),f.z+Math.sin(a)*5*(r>SAND-3?0.3:1),d<9?3.9:3.2,dt);return true}
    f.state='fight';f.v=0;turn(f,toward(f,g),dt,6);if(f.shot<=0&&Math.cos(near(toward(f,g),f.a))>0.96){f.shot=ra(3.6,6.2);shoot(f,g)}return true}
  function shoot(f,g){const s=dist(f,g)/26,e=ra(0,1.3),o=ra(0,6.28),x=g.x+Math.cos(o)*e,z=g.z+Math.sin(o)*e;f.loose=K.t;air.push({k:'arrow',at:K.t+s,x,z,by:f.i});say('shoot',f.i,+x.toFixed(2),+z.toFixed(2),+s.toFixed(2))}
  function throws(f){
    let g=null,b=1e9;for(const q of F)if(up(q)&&q.school!==f.school&&!(q.net>K.t)&&sameLevel(f,q)){const d=dist(f,q);if(d<b){b=d;g=q}}f.cast=0.6;if(!g)return false;
    if(f.nets&&b>1.4&&b<4.6){f.nets--;f.cast=ra(11,20);f.a=toward(f,g);g.net=K.t+(g.hero!==null?NET*0.7:NET);g.mv=null;g.hitting=-1;g.foe=f.i;f.foe=g.i;f.look=2;f.flung=K.t;say('net',f.i,g.i);return true}
    if(f.oil&&b>3.5&&b<13){for(const q of F)if(up(q)&&q.school===f.school&&Math.hypot(q.x-g.x,q.z-g.z)<FIRE.r+0.8)return false;f.oil--;f.cast=ra(14,26);f.a=toward(f,g);f.flung=K.t;const s=0.45+b/16;air.push({k:'oil',at:K.t+s,x:g.x,z:g.z,by:f.i});say('oil',f.i,+g.x.toFixed(2),+g.z.toFixed(2),+s.toFixed(2));return true}
    return false}
  const wound=(g,by,n)=>{if(!up(g))return;g.by=by?.i??-1;if(g.hero===null)g.idle=0;let hp=g.hp-n;if(g.hold)hp=Math.max(g.max*0.22,hp);if(form==='pairs'&&g.hero===null&&K.standing<=PAIRS_LEFT)hp=Math.max(4,hp);g.hp=hp;if(by)by.hits++;if(hp<=0)K.fell(g,by||null)};
  function flying(){
    for(let i=air.length-1;i>=0;i--){const q=air[i];if(K.t<q.at)continue;air.splice(i,1);const f=F[q.by];
      if(q.k==='oil'){K.fires.push({x:q.x,z:q.z,t:K.t,by:q.by});say('fire',+q.x.toFixed(2),+q.z.toFixed(2));continue}
      let g=null,b=0.75;for(const u of F)if(up(u)&&u.school!==f.school&&u.i!==q.by){const d=Math.hypot(u.x-q.x,u.z-q.z);if(d<b){b=d;g=u}}say('arrow',+q.x.toFixed(2),+q.z.toFixed(2),g?1:0);if(!g)continue;
      if(g.hero!==null&&g.guard&&Math.cos(near(toward(g,f),g.a))>0){say('blocked',g.i,f.i);continue}
      say('hit',g.i,f.i);wound(g,f,(f.might||1)*(g.hero!==null?15*(g.soak??1):hillAt(g.x,g.z)>=0?7:11)*ra(0.7,1.3))}
    for(let i=K.fires.length-1;i>=0;i--){const q=K.fires[i];if(K.t-q.t>FIRE.life){K.fires.splice(i,1);continue}
      for(const f of F){if(!up(f)||Math.abs(K.floor(f.x,f.z))>0.6||Math.hypot(f.x-q.x,f.z-q.z)>FIRE.r)continue;if((f.burnt||-9)>K.t-0.5)continue;f.burnt=K.t;const by=F[q.by];say('hit',f.i,-1);wound(f,f.school===by.school?null:by,f.hero!==null?7*(f.soak??1):9);if(f.hero===null&&!f.mv){f.away=0.8;f.ax=q.x;f.az=q.z}}}
    for(let i=K.smoke.length-1;i>=0;i--)if(K.t-K.smoke[i].t>SMOKE.life)K.smoke.splice(i,1)}
  // up through the floor, behind somebody who is on his own
  function rise(){for(const f of F){if(!f.under||K.t<f.rise)continue;let g=null,b=-1e9;for(const u of F){if(!up(u)||u.school===f.school||hillAt(u.x,u.z)>=0||Math.hypot(u.x,u.z)>SAND-5||Math.hypot(u.x,u.z)<TOWER_R+3)continue;let pal=9;for(const v of F)if(v!==u&&v.school===u.school&&up(v))pal=Math.min(pal,dist(u,v));const s=pal+ra(0,3)-(u.i===f.foe?4:0);if(s>b){b=s;g=u}}
      if(!g){f.rise=K.t+3;continue}f.under=false;const x=g.x-Math.cos(g.a)*1.9,z=g.z-Math.sin(g.a)*1.9,open=Math.hypot(x,z)<SAND-1.6&&Math.hypot(x,z)>TOWER_R+1&&hillAt(x,z)<0;f.x=open?x:g.x+1.2;f.z=open?z:g.z+1.2;f.a=toward(f,g);f.state='move';f.rush=0;f.mv=null;f.foe=g.i;f.want=g.i;f.look=2;f.cool=0.2;f.rose=K.t;say('hit',g.i,f.i);wound(g,f,g.hero!==null?12*(g.soak??1):22);K.smoke.push({x:f.x,z:f.z,t:K.t});say('up',f.i)}
    // in the smoke nobody but they knows where a blow comes from
    for(const f of F)if(f.blind!==undefined&&!K.smoke.some(q=>Math.hypot(q.x-f.x,q.z-f.z)<SMOKE.r)){f.parry=f.blind;f.blind=undefined}for(const q of K.smoke)for(const f of F)if(f.blind===undefined&&up(f)&&idOf(f.school)!=='kagasti'&&Math.hypot(q.x-f.x,q.z-f.z)<SMOKE.r){f.blind=f.parry;f.parry*=0.5}
    for(const f of F)if(f.want!==undefined&&form!=='pairs'&&f.rose!==undefined&&K.t-f.rose>7)f.want=undefined}

  /* ---------- one against one ---------- */
  let pairIn=0;
  function pairs(f,dt){
    const g=f.want!==undefined?F[f.want]:null;if(g&&up(g))return false;f.want=undefined;
    // he has won, or has nobody yet: he looks for a place out of the way
    f.state='move';f.rush=0;f.foe=-1;const a=Math.atan2(f.z,f.x),r=Math.hypot(f.x,f.z);if(r<SAND-6&&!foes(f,3)){if(f.stand===undefined)f.stand=a+ra(-0.2,0.2);go(f,Math.cos(f.stand)*(SAND-5),Math.sin(f.stand)*(SAND-5),1.7,dt)}else{f.v=0;f.state='fight';turn(f,a+Math.PI,dt,3);if(K.t-(f.wonAt||-9)<3)K.acts[f.i]='victor';else delete K.acts[f.i]}
    return true}
  function match(){
    for(const f of F)if(up(f)&&f.want!==undefined&&!up(F[f.want])){f.want=undefined;f.wonAt=K.t;f.hp=Math.min(f.max,f.hp+f.max*0.25);f.stand=undefined}
    if(K.t<pairIn)return;pairIn=K.t+1.5;const L=F.filter(f=>up(f)&&f.want===undefined&&K.t-(f.wonAt??-9)>4).sort((a,b)=>(b.hero!==null)-(a.hero!==null));
    for(const f of L){if(f.want!==undefined)continue;let g=null,b=1e9;for(const q of L)if(q!==f&&q.want===undefined&&q.school!==f.school&&!(q.hero!==null&&f.hero!==null)){const d=dist(f,q);if(d<b){b=d;g=q}}if(!g)continue;f.want=g.i;g.want=f.i;for(const u of [f,g]){u.foe=u.want;u.look=2;delete K.acts[u.i];u.stand=undefined}if(f.hero!==null)say('pair',f.i,g.i);if(g.hero!==null)say('pair',g.i,f.i)}}
  K.foeOf=id=>{const f=K.hero(id);return f&&up(f)&&f.want!==undefined&&up(F[f.want])?F[f.want]:null};

  /* ---------- the beasts ---------- */
  function hunt(f,dt){
    let g=null,b=1e9;for(const q of B){if(q.k!=='skotter'||q.st==='in'||q.st==='down'||q.st==='gone')continue;let n=0;for(const u of F)if(u!==f&&u.prey===q.n&&up(u))n++;const d=dist(f,q)+Math.max(0,n-9)*2.4-(f.prey===q.n?4:0);if(d<b){b=d;g=q}}f.prey=g?.n;f.rush=0;f.foe=-1;
    if(!g){f.v=0;f.state='fight';return true}const d=dist(f,g),W=f.archer?22:2.3;f.cool-=dt;
    if(f.archer){f.arm='bow';f.shot-=dt;if(d>W){f.state='move';go(f,g.x,g.z,3.4,dt);return true}if(d<6&&g.v>2){f.away=0.8;f.ax=g.x;f.az=g.z;return true}f.state='fight';f.v=0;turn(f,toward(f,g),dt,6);if(f.shot<=0){f.shot=ra(2.6,4.2);f.loose=K.t;const s=d/26;say('shoot',f.i,+g.x.toFixed(2),+g.z.toFixed(2),+s.toFixed(2));hurtBeast(g,f,9*(f.might||1))}return true}
    // out of the way of one that runs, and at it when it stands
    if(g.v>2.6&&d<6.5&&Math.cos(near(Math.atan2(f.z-g.z,f.x-g.x),g.a))>0.75){f.state='move';const s=f.i%2?1:-1,x=f.x-Math.sin(g.a)*s*4,z=f.z+Math.cos(g.a)*s*4;go(f,x,z,4.3,dt);return true}
    if(d>W){f.state='move';const o=f.i*2.399,r=1.7;go(f,g.x+Math.cos(o)*r,g.z+Math.sin(o)*r,d>7?3.7:2.8,dt,{room:0.8});return true}
    f.state='fight';f.v=0;turn(f,toward(f,g),dt,8);if(f.cool<=0){const L=['cutHigh','cutLow','cutBack','thrust'],m=f.style==='staff'?Object.keys(STYLES.staff.moves).find(k=>STYLES.staff.moves[k].hit):L[Math.floor(R()*3)];K.begin(f,m);f.hitting=-1;f.cool=ra(1.3,2.6)/f.quick;say('swing',f.i);hurtBeast(g,f,f.str*ra(2.6,4.2)*(f.might||1))}return true}
  function hurtBeast(b,f,n){
    if(b.st==='down'||b.st==='gone')return;b.hp-=n;f.hits++;f.idle=0;say('beast',b.n,'cut');b.wound+=n;(b.from??={})[f.school]=(b.from[f.school]||0)+n;
    if(f.hero!==null&&(b.mine=(b.mine||0)+n)>70){b.mine=0;bonus(f,WORTH.wound,'wound')}
    if(b.k==='skizat'){if(b.hp<=0)unseat(b);return}
    if(b.hp<=0){b.st='down';b.t=0;b.v=0;const n=form==='beasts'?WORTH.beast:2;f.got+=n;if(f.hero!==null){K.points[f.hero]=f.got;say('bonus',f.i,n,'beast')}say('beast',b.n,'down')}}
  function unseat(b){const f=b.by>=0?F[b.by]:null;b.by=-1;b.st='out';b.t=0;if(f&&up(f)){f.mount=undefined;const a=b.a+Math.PI/2;[f.x,f.z]=held(f,b.x+Math.cos(a)*1.1,b.z+Math.sin(a)*1.1);f.state='move';say('beast',b.n,'throw')}}
  // at whoever is thickest on the ground, then a few seconds to breathe; one that is ridden goes where its rider wants, through and out again
  function beasts(dt){
    for(const b of B){b.t+=dt;
      if(b.st==='in'){if(K.t<b.after)continue;if(b.under){const a=Math.atan2(b.z,b.x),q=24;b.x=Math.cos(a)*q;b.z=Math.sin(a)*q;K.smoke.push({x:b.x,z:b.z,t:K.t-4});say('trap',+b.x.toFixed(1),+b.z.toFixed(1))}b.st='run';b.t=0;say('beast',b.n,'snort')}
      if(b.st==='down'||b.st==='gone'){b.v=0;continue}
      const f=b.by>=0?F[b.by]:null;if(b.by>=0&&!up(f))unseat(b);
      if(b.st==='run'){const ride=b.by>=0,v=ride?7.2:5.2;
        if(b.rest>0){b.rest-=dt;b.v=Math.max(0,b.v-dt*9);if(b.v<0.3&&b.at)b.a+=near(Math.atan2(b.tz-b.z,b.tx-b.x),b.a)*Math.min(1,dt*1.5)}
        else{b.cool-=dt;if(!b.at||b.cool<0){b.cool=ra(3.5,6);const L=F.filter(u=>up(u)&&u!==f&&(!ride||u.school!==f.school)&&hillAt(u.x,u.z)<0),want=ride?14:12;b.at=L.sort((p,q)=>Math.abs(dist(p,b)-want)-Math.abs(dist(q,b)-want))[Math.floor(R()*Math.min(4,L.length))]||null;if(b.at){b.tx=b.at.x+(b.at.x-b.x)*(ride?0.9:0.45);b.tz=b.at.z+(b.at.z-b.z)*(ride?0.9:0.45);const r=Math.hypot(b.tx,b.tz),m=SAND-4;if(r>m){b.tx*=m/r;b.tz*=m/r}}}
          if(Math.hypot((b.tx??0)-b.x,(b.tz??0)-b.z)<1.8){b.cool=0;if(!ride)b.rest=ra(1.8,3.2);b.at=ride?null:b.at}move(b,b.tx??0,b.tz??0,v,dt);trample(b,f)}
        if(!ride&&b.under&&b.t>34)b.st='out'}
      else if(b.st==='out'){const x=Math.cos(b.home)*(SAND-3),z=Math.sin(b.home)*(SAND-3);if(b.free||Math.hypot(x-b.x,z-b.z)<1.7){b.free=true;b.a+=near(b.home,b.a)*dt*5;b.x+=Math.cos(b.home)*3.4*dt;b.z+=Math.sin(b.home)*3.4*dt;b.v=3.4;if(Math.hypot(b.x,b.z)>SAND+4)b.st='gone'}else move(b,x,z,5,dt)}
      if(b.by>=0){const g=F[b.by];g.x=b.x;g.z=b.z;g.a=b.a;g.v=0;if(g.hp<g.max*0.4)unseat(b)}}}
  function move(b,x,z,v,dt){const h=b.v;go(b,x,z,v,dt,{room:0.1});b.v=h+(v-h)*Math.min(1,dt*3)}
  function trample(b,rider){if(b.v<2.4)return;for(const g of F){if(!up(g)||g===rider||rider&&g.school===rider.school||(g.bumped||-9)>K.t-2.6||Math.hypot(g.x-b.x,g.z-b.z)>(b.k==='skotter'?1.35:1.1)||Math.abs(K.floor(g.x,g.z)-K.floor(b.x,b.z))>0.8)continue;g.bumped=K.t;say('hit',g.i,rider?rider.i:-1);say('beast',b.n,'toss');
      const n=(b.k==='skotter'?24:(g.hero!==null?18:10)*(rider?.might||1))*ra(0.7,1.3);if(g.hero===null&&!g.mv)K.begin(g,'retreat',0.05);if(rider)rider.idle=0;wound(g,rider,g.hero!==null?n*(g.guard?0.5:1)*(g.soak??1):n)}}

  /* ---------- hills, light and time ---------- */
  let hold=HOLD,heroHold=0;
  function hills(dt){
    if(form!=='hills')return;const n=[0,1,2,3].map(()=>[0,0,0,0,0]);for(const f of F)if(up(f)&&!f.under){const h=hillAt(f.x,f.z);if(h>=0&&K.floor(f.x,f.z)>1.2)n[h][f.school]++}
    for(let h=0;h<4;h++){const m=Math.max(...n[h]),all=n[h].reduce((a,b)=>a+b),s=m>=2&&m>all/2?n[h].indexOf(m):all===0?K.hold[h]:-1;if(s!==K.hold[h]){K.hold[h]=s;say('hill',h,s)}}
    if((hold-=dt)<=0){hold=HOLD;for(let h=0;h<4;h++)if(K.hold[h]>=0)K.tally[K.hold[h]]+=WORTH.hill*(K.crown===h?2:1);for(const f of F)if(up(f)&&R()<0.10&&!f.star&&f.hero===null)f.goal=undefined}
    if((heroHold+=dt)>8){heroHold=0;for(const f of F)if(f.hero!==null&&up(f)){const h=hillAt(f.x,f.z);if(h>=0&&K.hold[h]===f.school&&K.floor(f.x,f.z)>1.2)bonus(f,1,'hill')}}}
  K.floor=floorAt;
  function light(){if(twist!=='light')return;const t=K.t,a=t*0.075+seed,r=24+11*Math.sin(t*0.113+seed*2);K.light={x:Math.cos(a)*r,z:Math.sin(a)*r}}
  const finish=()=>{K.over=K.t;K.mark=-1;say('horn',4);for(const f of F)f.hitting=-1;K.light=null};
  K.sum=()=>{const n=[...K.tally];for(const f of F)n[f.school]+=f.got;return n};
  // what it came to: by school of the league, by the men the city knows, and who of them is on his feet
  K.result=()=>{const s=K.sum(),schools={},M={},stood={};five.forEach((id,g)=>schools[id]=s[g]);for(const f of F)if(f.star!==undefined){M[f.star]=f.got;stood[f.star]=up(f)?1:0}const first=five[s.indexOf(Math.max(...s))];return {schools,men:M,stood,first}};

  K.step=dt=>{
    const was=K.over;if(K.t<0&&form==='pairs'&&K.t>-CEREMONY&&!pairIn){pairIn=0.01;match()}step(dt);if(K.t<=0)return;if(K.over!==null){if(was===null)K.light=null;for(const b of B)b.v=Math.max(0,b.v-dt*8);return}
    light();flying();rise();beasts(dt);hills(dt);if(form==='pairs')match();
    if(form==='pairs'&&(K.standing<=PAIRS_LEFT||K.t>240||pairsStuck())||K.end&&K.t>=K.end||form==='beasts'&&(B.every(b=>b.k!=='skotter'||b.st==='down')||K.standing<=16))finish()};
  // (nobody is left for anybody: the last ones are all of one school)
  const pairsStuck=()=>{const L=F.filter(up);return L.every(f=>f.school===L[0].school)};
  K.strike=(id,q={})=>{const f=K.hero(id);if(!f||!up(f)||K.t<=0||K.over!==null)return '';if(f.net>K.t)return '';
    const b=B.filter(b=>b.st==='run'&&(b.by<0||F[b.by].school!==f.school)&&dist(f,b)<(q.reach||2.4)+0.7&&Math.cos(near(toward(f,b),f.a))>0.35)[0];
    if(b&&(form==='beasts'||b.k==='skizat'||b.under)){say('hit',-1,f.i);hurtBeast(b,f,(q.dmg||24)*ra(0.8,1.2)*(form==='beasts'?1.1:1));return 'hit'}return strike(id,q)};

  /* ---------- small enough to send ---------- */
  const ST=['in','run','out','down','gone'];
  K.pack=()=>{const q=pack();q.B=B.map(b=>[ST.indexOf(b.st),+b.x.toFixed(1),+b.z.toFixed(1),+b.a.toFixed(2),+b.v.toFixed(1),b.by,+Math.min(b.t,99).toFixed(1)]);q.l=[K.hold,K.tally,K.light?[+K.light.x.toFixed(1),+K.light.z.toFixed(1)]:0,K.crown];
    q.g=F.filter(f=>f.got).map(f=>[f.i,f.got]);const N=F.filter(f=>f.net>K.t).map(f=>[f.i,+(f.net-K.t).toFixed(1)]);if(N.length)q.w=N;const S=F.filter(f=>f.want!==undefined&&f.hero!==null).map(f=>[f.i,f.want]);if(S.length)q.v=S;const L=F.filter(f=>K.t-(f.loose??-9)<1.2).map(f=>[f.i,+(K.t-f.loose).toFixed(1)]);if(L.length)q.s=L;
    if(K.fires.length||K.smoke.length)q.j=[K.fires,K.smoke].map(L=>L.map(o=>[+o.x.toFixed(1),+o.z.toFixed(1),+(K.t-o.t).toFixed(1)]));return q};
  K.unpack=q=>{if(!Array.isArray(q?.l)||!Array.isArray(q.B)||q.B.length!==B.length||!unpack(q))return false;const nums=r=>Array.isArray(r)&&r.every(Number.isFinite);
    q.B.forEach((r,i)=>{if(!nums(r))return;const b=B[i];b.st=ST[r[0]]||'run';[b.x,b.z,b.a,b.v,b.by,b.t]=r.slice(1)});if(nums(q.l[0]))K.hold=q.l[0].slice(0,4);if(nums(q.l[1]))K.tally=q.l[1].slice(0,5);K.light=nums(q.l[2])?{x:q.l[2][0],z:q.l[2][1]}:null;K.crown=q.l[3]|0;
    for(const f of F){f.got=0;f.want=undefined;f.net=0}for(const r of q.g||[])if(nums(r)&&F[r[0]])F[r[0]].got=r[1];for(const r of q.w||[])if(nums(r)&&F[r[0]])F[r[0]].net=K.t+r[1];for(const r of q.v||[])if(nums(r)&&F[r[0]])F[r[0]].want=r[1];for(const r of q.s||[])if(nums(r)&&F[r[0]])F[r[0]].loose=K.t-r[1];
    const [a,b]=q.j||[[],[]],puff=L=>(Array.isArray(L)?L:[]).filter(nums).slice(0,20).map(r=>({x:r[0],z:r[1],t:K.t-r[2]}));K.fires=puff(a);K.smoke=puff(b);return true};
  return K;
}
