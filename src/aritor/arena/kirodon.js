// A Kirodon as numbers (docs/aritor.md "The Barbitseum"): a hundred fighters of five schools on the sand until fifty-two are down. Pure: the
// party's leader runs it, node tests it, arena/games.js draws whatever it says. Everything is in the arena's own frame (arena/shape.js).
//   createKirodon({seed,story,crawlers:[id]}) -> K
//     K.F   everybody: {i,school,name?,hero?,arm,style,x,z,a (the angle they face),hp,max,state,mv,mt,...}; hero: a crawler's id, moved by whoever plays them
//     K.t   seconds; below 0 they file in and stand on their stones, 0 is the last horn. K.standing, K.mark (who the tower has marked), K.over (since when)
//     K.step(dt)                         runs it on; whoever wants to hear reads K.ev after it (and empties it)
//     K.place(id,{x,z,a,guard})          where a crawler is just now
//     K.strike(id,{reach,dmg,wide})      a crawler's blow lands now -> what it met: 'hit','parry','down' or ''
//     K.pack() -> {h,b}, K.unpack(q)     the whole of it small enough to send several times a second
//   ev: ['hit',i,by] ['clang',i,by] ['blocked',i,by] ['swing',i] ['down',i,by,points] ['mark',i] ['clear',i] ['horn',n] ['say',i,key] ['cry',n]
import {STYLES,PAIRS,rootOf} from '../../assets/fight-moves.js';
import {CIRCLES,MOUTHS,HILLS,SAND,SAND_Y,TOWER_R,TEGA,floorAt} from './shape.js';
import {mulberry32} from '../../lib/rng.js';
import {TAU,clamp} from '../../lib/math.js';

export const TOTAL=100,LEFT=48,HP=100,FILE_IN=36,CEREMONY=11,SALUTE=9,REACH=2.35,APART=2.1,HIT=0.52;
export const POINTS={down:1,marked:3,own:2};
// how each school fights: what is in their hands (the more often named, the more often met), how strong, how quick, how good at parrying
const ARMS=[['scimitar','sword','axe','sword'],['battlespear','quarterstaff','battlespear','battlespear'],['sword','axe','sword','sword'],['sword','scimitar','battlespear','sword'],['warhammer','warhammer','sword','axe']];
const WAY=[{str:1.08,quick:1.05,parry:0.50,hp:0.95},{str:0.94,quick:1.05,parry:0.56,hp:0.95},{str:0.95,quick:0.88,parry:0.66,hp:1.1},{str:0.90,quick:1.22,parry:0.54,hp:0.90},{str:1.18,quick:0.88,parry:0.50,hp:1.08}];
export const styleOf=arm=>arm==='battlespear'||arm==='quarterstaff'||arm==='rystaff'?'staff':'sword';
export const STATES=['wait','file','stand','fight','move','down','safe','salute'];
const MOVES={sword:Object.keys(STYLES.sword.moves),staff:Object.keys(STYLES.staff.moves)};
const near=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// the book's own five, where they stand and what they are like. hold: they do not go down while the story needs them
export const NAMED={ezonai:{arm:'sword',parry:0.80,str:1.0,hp:1.25,shy:true,hold:true},barna:{arm:'battlespear',parry:0.86,str:1.1,hp:1.5,hold:true},teg:{arm:'warhammer',parry:0.7,str:1.7,hp:2,hold:true,brute:true},vandian:{arm:'sword',parry:0.8,str:1.1,hp:1.3,hold:true},rystaff:{arm:'rystaff',parry:0.75,str:1.2,hp:1.6,hold:true,brute:true}};

// which hill, if any, somebody is on (the ramp counts)
export function hillAt(x,z){for(const [i,h] of HILLS.entries()){const dx=x-h.x,dz=z-h.z,d=Math.hypot(dx,dz);if(d>h.top+h.ramp+0.3)continue;if(d<h.top)return i;const c=Math.cos(h.yaw),s=Math.sin(h.yaw),v=dx*c+dz*s,u=dx*s-dz*c;if(v>0&&Math.abs(u)<h.w+0.05&&v<h.top+h.ramp-0.2)return i}return -1}

export function createKirodon({seed=1,story=false,crawlers=[]}={}){
  const R=mulberry32(seed*2654435+17),ra=(a,b)=>a+(b-a)*R(),F=[],K={F,seed,story,t:-(FILE_IN+CEREMONY),standing:TOTAL,mark:-1,over:null,ev:[],points:{},horns:0,cries:0,tale:0,taleAt:0};
  /* ---------- who stands where ---------- */
  const tega=CIRCLES.filter(c=>c.school===TEGA).map(c=>c.i),named=new Map(),taken=new Set();
  if(story){
    // Ezonai's stone is the Tega one nearest a hill; the others of the story a few places off, the crawlers beside him
    const hillOf=i=>{const c=CIRCLES[i],x=Math.cos(c.a)*c.r,z=Math.sin(c.a)*c.r;return Math.min(...HILLS.map(h=>Math.hypot(h.fx-x,h.fz-z)))};
    const e=[...tega].sort((a,b)=>hillOf(a)-hillOf(b))[0],by=[...tega].sort((a,b)=>Math.abs(near(CIRCLES[a].a,CIRCLES[e].a))-Math.abs(near(CIRCLES[b].a,CIRCLES[e].a)));
    named.set(e,'ezonai');named.set(by[7],'barna');named.set(by[10],'teg');named.set(by[13],'vandian');
    const other=CIRCLES.filter(c=>c.school!==TEGA).sort((a,b)=>Math.abs(near(a.a,CIRCLES[e].a))-Math.abs(near(b.a,CIRCLES[e].a)));named.set(other[9].i,'rystaff');
    K.home=e;
  }
  const free=tega.filter(i=>!named.has(i));if(story)free.sort((a,b)=>Math.abs(near(CIRCLES[a].a,CIRCLES[K.home].a))-Math.abs(near(CIRCLES[b].a,CIRCLES[K.home].a)));
  crawlers.slice(0,8).forEach((id,n)=>{taken.add(free[n*2]);named.set(free[n*2],{hero:id})});
  const order=[0,0,0,0,0];
  for(const c of CIRCLES){
    const who=named.get(c.i),N=typeof who==='string'?NAMED[who]:null,W=WAY[c.school],arm=N?.arm||ARMS[c.school][Math.floor(R()*4)],skill=ra(0.75,1.2),m=MOUTHS[c.school*2],x=Math.cos(c.a)*c.r,z=Math.sin(c.a)*c.r;
    const hp=HP*(N?.hp??W.hp)*(0.34+0.72*R()**0.8)*(N?1.35:1);
    F.push({i:c.i,circle:c,school:c.school,name:typeof who==='string'?who:null,hero:who?.hero??null,arm,style:styleOf(arm),brute:N?!!N.brute:R()<0.34,hold:!!N?.hold,
      hp,max:hp,str:2.8*(N?.str??W.str)*(0.7+0.3*skill),quick:W.quick*skill,parry:clamp((N?.parry??W.parry)*(0.8+0.2*skill),0.2,0.92),bold:N?.shy?0:ra(0.15,1),rush:N?0:ra(12,31),shy:!!N?.shy,
      x:Math.cos(m.a)*(SAND+3.5),z:Math.sin(m.a)*(SAND+3.5),a:m.a+Math.PI,hx:x,hz:z,ha:c.a+Math.PI,late:1.2+order[c.school]*0.95+R()*0.2,state:'file',v:0,
      mv:null,mt:0,bx:0,bz:0,ba:0,foe:-1,look:0,cool:ra(0.3,1.6),idle:0,since:0,hits:0,got:0,by:-1,guard:false,flee:0,dn:0,near:0});
    order[c.school]++;
  }
  F.sort((a,b)=>a.i-b.i);
  const say=(f,key)=>f&&K.ev.push(['say',f.i,key]),who=name=>F.find(f=>f.name===name),up=f=>f&&f.state!=='down'&&f.state!=='safe';
  K.heroes=()=>F.filter(f=>f.hero!==null);K.hero=id=>F.find(f=>f.hero===id)||null;K.who=who;K.up=up;

  /* ---------- getting about ---------- */
  // step toward (tx,tz): round the tower, round the hills or up their one ramp, and never into the wall or anybody
  function go(f,tx,tz,v,dt,{into=0}={}){
    const mine=hillAt(f.x,f.z),there=hillAt(tx,tz);let x=tx,z=tz;
    if(mine>=0&&there!==mine){const h=HILLS[mine];x=h.fx;z=h.fz}
    else if(there>=0&&mine!==there){const h=HILLS[there];if(Math.hypot(h.fx-f.x,h.fz-f.z)>1.1){x=h.fx;z=h.fz}else{x=h.x;z=h.z}}
    let dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);if(d<0.03){f.v=0;return true}dx/=d;dz/=d;
    // what stands in the way is gone round on the shorter side
    if(mine<0)for(const [ox,oz,or] of [[0,0,TOWER_R+1.1],...HILLS.map((h,i)=>[h.x,h.z,i===there?0:h.top+1.5])]){if(!or)continue;const ex=ox-f.x,ez=oz-f.z,along=ex*dx+ez*dz,off=ex*dz-ez*dx,q=Math.hypot(ex,ez);
      if(along>0&&along<or+5&&Math.abs(off)<or&&along<d+or){const s=off>0?1:-1,k=clamp(1.5-(q-or)/3,0,1.6),px=-ez/q*s,pz=ex/q*s;dx=dx*(1-Math.min(1,k)*0.6)+px*k;dz=dz*(1-Math.min(1,k)*0.6)+pz*k;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l}}
    for(const g of F){if(g===f||!up(g))continue;const ex=f.x-g.x,ez=f.z-g.z,q=ex*ex+ez*ez;if(q<1.44&&q>1e-6){const l=Math.sqrt(q),k=(1.2-l)*0.9;dx+=ex/l*k;dz+=ez/l*k}}
    const l=Math.hypot(dx,dz)||1,step=Math.min(v*dt,Math.max(0,d-into));let nx=f.x+dx/l*step,nz=f.z+dz/l*step;
    [nx,nz]=held(f,nx,nz);
    f.v=Math.hypot(nx-f.x,nz-f.z)/Math.max(1e-3,dt);if(f.v>0.05)turn(f,Math.atan2(nz-f.z,nx-f.x),dt,8);f.x=nx;f.z=nz;return d<=into+0.05;
  }
  // nobody goes through the wall, the tower or the side of a hill
  function held(f,nx,nz){
    const r=Math.hypot(nx,nz);if(r>SAND-1.1&&f.state!=='file'){nx*=(SAND-1.1)/r;nz*=(SAND-1.1)/r}if(r<TOWER_R+0.6){const k=(TOWER_R+0.6)/(r||1);nx*=k;nz*=k}
    if(Math.abs(floorAt(nx,nz)-floorAt(f.x,f.z))>0.42)return Math.abs(floorAt(nx,f.z)-floorAt(f.x,f.z))<0.42?[nx,f.z]:Math.abs(floorAt(f.x,nz)-floorAt(f.x,f.z))<0.42?[f.x,nz]:[f.x,f.z];
    return [nx,nz];
  }
  const turn=(f,to,dt,k)=>{f.a+=near(to,f.a)*Math.min(1,dt*k)};
  const dist=(f,g)=>Math.hypot(f.x-g.x,f.z-g.z),toward=(f,g)=>Math.atan2(g.z-f.z,g.x-f.x),sameLevel=(f,g)=>Math.abs(floorAt(f.x,f.z)-floorAt(g.x,g.z))<0.9;

  /* ---------- the fighting ---------- */
  const start=(f,mv,late=0)=>{f.mv=mv;f.mt=late;f.bx=f.x;f.bz=f.z;f.ba=f.a};
  const enemies=(f,g)=>g.school!==f.school||g.i===K.mark&&f.bold>0.55&&!f.name||f.name==='teg'&&K.tale===4&&g.name==='ezonai'||f.name==='barna'&&K.tale===4&&g.name==='teg';
  const busyWith=i=>{let n=0;for(const g of F)if(g.foe===i&&up(g)&&g.state==='fight')n++;return n};
  function choose(f){
    f.look=ra(0.7,1.5);if(f.want!==undefined&&up(F[f.want])){f.foe=f.want;return}
    let best=1e9,pick=-1;
    for(const g of F){if(g===f||!up(g)||!enemies(f,g)||K.t<8&&f.shy)continue;let s=dist(f,g)+busyWith(g.i)*(g.foe===f.i?0.6:3.2)-(g.foe===f.i?2.5:0)-(g.i===f.foe?1.2:0);
      if(!sameLevel(f,g))s+=7;if(g.i===K.mark)s-=f.bold>0.55?13:0;if(g.hero!==null)s-=2;if(g.hold&&g.i!==K.mark&&!f.name)s+=2;
      const crowd=busyWith(g.i);if(crowd>=(g.i===K.mark?3:2)&&g.foe!==f.i&&g.i!==f.foe)s+=12;
      if(s<best){best=s;pick=g.i}}
    f.foe=pick;
  }
  function land(f,g){   // f's blow meets g
    if(!up(g)||K.over!==null&&!f.name)return;
    if(g.hero!==null){
      // a crawler: out of the way, behind a raised arm, or not
      const d=dist(f,g),facing=Math.cos(near(toward(f,g),f.a));if(d>REACH+0.35||facing<0.5||!sameLevel(f,g))return;
      if(g.guard&&Math.cos(near(toward(g,f),g.a))>-0.1){K.ev.push(['blocked',g.i,f.i]);hurt(g,f,f.str*0.2);return}
      K.ev.push(['hit',g.i,f.i]);hurt(g,f,f.str*9*ra(0.75,1.2)*(g.soak??1));return}
    if(g.parried===f.i){g.parried=-1;K.ev.push(['clang',g.i,f.i]);return}
    K.ev.push(['hit',g.i,f.i]);if(g.mv===null||g.mv.startsWith('parry')||g.mv==='guard')start(g,'retreat',0.05);hurt(g,f,f.str*ra(0.75,1.3)*(R()<0.13?4.5:1));
  }
  function hurt(g,f,n){
    f.hits++;f.idle=0;if(g.hero===null)g.idle=0;g.by=f.i;let hp=g.hp-n;
    if(g.hold)hp=Math.max(g.max*0.22,hp);else if(K.tale>0&&K.tale<6&&K.standing<=LEFT+1&&g.hero===null)hp=Math.max(4,hp);
    g.hp=hp;if(hp<=0)down(g,f);
  }
  function down(g,f){
    g.hp=0;g.state='down';g.mv=null;g.mt=0;g.v=0;g.front=R()<0.4;g.dn=K.t;K.standing--;
    const pts=g.i===K.mark?(f&&f.school===g.school?POINTS.own:POINTS.marked):POINTS.down;if(f){f.got+=pts;if(f.hero!==null)K.points[f.hero]=f.got}
    K.ev.push(['down',g.i,f?f.i:-1,pts]);if(g.i===K.mark){K.mark=-1}
  }
  function fight(f,dt){
    if(f.rush){const r=Math.hypot(f.x,f.z);let close=r<=f.rush||K.t>7;for(const g of F)if(g!==f&&up(g)&&g.school!==f.school&&dist(f,g)<3.2){close=true;break}if(close)f.rush=0;else{f.state='move';go(f,f.x*0.2,f.z*0.2,3.9,dt);return}}
    const g=f.foe>=0?F[f.foe]:null;f.look-=dt;f.cool-=dt;f.idle+=dt;
    if(f.mv){
      const M=STYLES[f.style].moves[f.mv],was=f.mt;f.mt+=dt;
      // the move carries the body with it: where it began, and how far it has gone
      const q=rootOf(f.style,f.mv,f.mt),c=Math.cos(f.ba),s=Math.sin(f.ba);if(q[0]||q[1]){const nx=f.bx+c*q[1]+s*q[0],nz=f.bz+s*q[1]-c*q[0],h=held(f,nx,nz);f.x=h[0];f.z=h[1]}
      if(M.hit&&f.hitting>=0&&was<HIT&&f.mt>=HIT){land(f,F[f.hitting]);f.hitting=-1}
      if(f.mt>=M.dur){f.mv=null;f.cool=Math.max(f.cool,ra(0.4,1.8)/f.quick)}
      f.v=0;if(g&&!M.hit)turn(f,toward(f,g),dt,3);return}
    if(f.flee>0){f.flee-=dt;run(f,dt);return}
    if(f.look<=0||!g||!up(g))choose(f);const e=f.foe>=0?F[f.foe]:null;if(!e){f.state='move';f.v=0;return}
    const d=dist(f,e);
    if(f.shy&&K.tale<3&&d<9&&hillAt(f.x,f.z)<0&&e.foe===f.i){f.flee=ra(1.5,3);return}
    if(d>APART+0.35||!sameLevel(f,e)){f.state='move';f.near=0;
      const th=toward(e,f)+((f.i*0.37)%1-0.5)*0.9,x=e.x+Math.cos(th)*APART*0.9,z=e.z+Math.sin(th)*APART*0.9;
      const [hx,hz]=hillAt(x,z)===hillAt(e.x,e.z)?[x,z]:[e.x,e.z];go(f,hx,hz,d>7?3.5*(0.85+0.15*f.quick):d>3.6?2.5:1.5,dt);return}
    // face to face
    f.state='fight';f.v=0;turn(f,toward(f,e),dt,7);f.near+=dt;
    if(d<1.25&&f.cool>-1){start(f,'retreat');return}
    if(f.cool<=0&&Math.cos(near(toward(f,e),f.a))>0.9){
      if(e.hero===null&&e.mv&&STYLES[e.style].moves[e.mv].hit&&e.mt<0.9){f.cool=0.25;return}   // (not into another's blow)
      const L=PAIRS[f.style].filter(q=>q.by!=='bind'&&q.by!=='touch'),q=L[Math.floor(R()*L.length)];start(f,q.by);f.hitting=e.i;f.cool=ra(1,2.8)/f.quick;K.ev.push(['swing',f.i]);
      if(e.hero===null&&!e.mv&&e.state!=='down'&&Math.cos(near(toward(e,f),e.a))>0.2&&R()<e.parry*(e.foe===f.i?1:0.55)){
        const p=e.style===f.style?q.to:PAIRS[e.style][Math.floor(R()*3)].to;e.a=toward(e,f);start(e,p);e.hitting=-1;e.parried=f.i;e.v=0;if(e.state!=='fight')e.state='fight'}
      return}
    if(R()<dt*0.35&&f.cool>0.7)start(f,R()<0.5?'left':'right');
  }
  // away from whoever is after him, along the edge; and when the tower has named him, up the nearest hill
  function run(f,dt){
    f.state='move';if(f.up!==undefined){const h=HILLS[f.up];if(hillAt(f.x,f.z)===f.up&&Math.hypot(f.x-h.x,f.z-h.z)<0.8){f.flee=0;return}go(f,h.x-Math.cos(h.yaw)*0.5,h.z-Math.sin(h.yaw)*0.5,3.9,dt);return}
    let bx=0,bz=0;for(const g of F){if(g===f||!up(g)||g.school===f.school)continue;const d=dist(f,g);if(d<13){const k=1/(d*d+0.5);bx+=(f.x-g.x)*k;bz+=(f.z-g.z)*k}}
    const r=Math.hypot(f.x,f.z),a=Math.atan2(f.z,f.x),s=-bx*Math.sin(a)+bz*Math.cos(a)>=0?1:-1,to=a+s*0.22,R0=clamp(r,36,41);go(f,Math.cos(to)*R0,Math.sin(to)*R0,3.7,dt);
  }

  /* ---------- the tower ---------- */
  function tower(dt){
    if(K.mark>=0){const f=F[K.mark];K.since+=dt;if(!up(f))K.mark=-1;else if(!(story&&f.name==='ezonai')&&(f.hits-K.markHits>=3||K.since>45)){K.ev.push(['clear',f.i]);K.mark=-1;for(const i of K.after||[])if(F[i].want===f.i)F[i].want=undefined;f.idle=0}return}
    if(K.t<18||K.standing<LEFT+6||(K.next??0)>K.t)return;
    let best=story&&K.tale<2?26:21,who=null;for(const f of F)if(up(f)&&f.idle>best&&!f.hold){best=f.idle;who=f}
    if(who){name(who)}
  }
  function name(f){K.mark=f.i;K.since=0;K.markHits=f.hits;K.next=K.t+30;K.ev.push(['mark',f.i]);
    // the nearest of the bold ones drop what they are doing
    if(f.name!=='ezonai')K.after=F.filter(g=>up(g)&&g!==f&&!g.name&&g.hero===null&&g.school!==f.school&&g.bold>0.4&&g.want===undefined).sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,5).map(g=>{g.want=f.i;g.look=0;return g.i})}

  /* ---------- what the book tells of ---------- */
  function tale(dt){
    if(!story||K.over!==null)return;const E=who('ezonai'),T=who('teg'),B=who('barna'),Y=who('rystaff'),next=n=>{K.tale=n;K.taleAt=K.t};
    if(K.tale===0){next(1);E.flee=6}
    else if(K.tale===1&&(K.standing<=82||K.t>70)){next(2);if(K.mark>=0)K.mark=-1;name(E);
      // five come for him, the man with the Rystaff at their head
      const L=F.filter(f=>up(f)&&!f.name&&f.hero===null&&f.school!==TEGA).sort((a,b)=>dist(a,E)-dist(b,E)).slice(0,4);for(const f of [Y,...L]){f.want=E.i;f.bold=1}K.hunters=L.map(f=>f.i);
      const h=HILLS.map((h,i)=>[Math.hypot(h.fx-E.x,h.fz-E.z),i]).sort((a,b)=>a[0]-b[0])[0][1];E.up=h;E.flee=60;K.hill=h}
    else if(K.tale===2){if(hillAt(E.x,E.z)===K.hill&&K.t-K.taleAt>6)E.flee=0;
      // the hunters quarrel over him
      if(K.t-K.taleAt>14&&!K.split){K.split=true;const [a,b]=K.hunters.map(i=>F[i]).filter(up);if(a&&b){a.want=b.i;b.want=a.i;a.school!==b.school||(b.want=undefined)}}
      if(K.standing<=LEFT+10||K.t-K.taleAt>150){next(3);K.ev.push(['cry',10]);T.want=Y.i;B.want=Y.i;Y.want=E.i;E.want=Y.i;for(const i of K.hunters)if(F[i].want===E.i)F[i].want=undefined}}
    else if(K.tale===3){const h=HILLS[K.hill];E.flee=0;
      // Teg comes up behind the man who has him
      if(dist(T,Y)<2.7&&sameLevel(T,Y)&&dist(E,Y)<4||K.t-K.taleAt>40){if(!T.mv||K.t-K.taleAt>42){if(dist(T,Y)>4){const c=Math.cos(h.yaw),s=Math.sin(h.yaw);T.x=h.x+c*1.6;T.z=h.z+s*1.6}T.a=toward(T,Y);start(T,'cutHigh');T.hitting=-1;K.fatal=K.t+HIT;next(3.5)}}}
    else if(K.tale===3.5){if(K.t>=K.fatal){if(up(Y)){Y.hold=false;K.ev.push(['hit',Y.i,T.i]);Y.hp=0;down(Y,T)}next(4);T.want=E.i;E.want=T.i;B.want=T.i;T.cool=2.2;E.cool=9;say(T,'defies')}}
    else if(K.tale===4){if(K.t-K.taleAt>4&&!K.stepped&&(dist(B,T)<3||K.t-K.taleAt>7)){K.stepped=true;say(B,'enough');T.cool=9;B.cool=1}if(K.t-K.taleAt>10){next(6);T.want=E.want=B.want=undefined;for(const f of [T,E,B])f.cool=4}}
  }

  /* ---------- a moment of it ---------- */
  K.step=dt=>{
    K.t+=dt;const t=K.t,since=t+FILE_IN+CEREMONY;
    if(t<0){
      for(const f of F){
        if(f.hero!==null){if(since>2&&f.state==='file')f.state='wait';continue}
        if(f.state==='file'){if(since<f.late)continue;const r=Math.hypot(f.x,f.z);
          if(r>SAND-3){const m=MOUTHS[f.school*2].a,q=SAND-4;const x=Math.cos(m)*q,z=Math.sin(m)*q,d=Math.hypot(x-f.x,z-f.z);if(d>0.6){f.a=Math.atan2(z-f.z,x-f.x);f.x+=(x-f.x)/d*dt*2.4;f.z+=(z-f.z)/d*dt*2.4;f.v=2.4;continue}}
          // round the edge to his own stone
          const a=Math.atan2(f.z,f.x),to=near(Math.atan2(f.hz,f.hx),a),far=Math.abs(to)*39,v=Math.min(4.4,Math.max(1.9,(far+4)/Math.max(1,FILE_IN-3-since)));
          let done;if(far>3.2){const b=a+Math.sign(to)*0.12,q=r+(38.9-r)*0.2;done=false;go(f,Math.cos(b)*q,Math.sin(b)*q,v,dt);f.state='file'}else done=go(f,f.hx,f.hz,Math.min(v,2),dt,{into:0.05});
          if(done||since>FILE_IN+3){f.x=f.hx;f.z=f.hz;f.state='stand';f.v=0}}
        else if(f.state==='stand')turn(f,f.ha,dt,4)}
      const n=since>FILE_IN-34&&K.horns<1?1:since>FILE_IN+1&&K.horns<2?2:0;if(n){K.horns=n;K.ev.push(['horn',n])}
      return}
    if(K.horns<3){K.horns=3;K.ev.push(['horn',3]);for(const f of F)if(f.state!=='down'){f.state='move';f.look=0;f.cool=ra(0,1.2)}}
    if(K.over!==null){for(const f of F)if(up(f)&&f.hero===null){f.v=0;if(f.mv){f.mt+=dt;if(f.mt>=STYLES[f.style].moves[f.mv].dur)f.mv=null}else f.state='salute'}return}
    for(const f of F){if(!up(f))continue;if(f.hero!==null){f.idle+=dt;if(f.mv&&(f.mt+=dt)>STYLES[f.style].moves[f.mv].dur*0.8)f.mv=null;continue}fight(f,dt)}
    apart();tower(dt);tale(dt);
    const cry=[75,60][K.cries];if(cry&&K.standing<=cry){K.cries++;K.ev.push(['cry',K.standing-LEFT])}
    if(K.standing<=LEFT&&!(story&&K.tale<6)||t>420){K.over=t;K.mark=-1;K.ev.push(['horn',4]);for(const f of F)f.hitting=-1}
  };
  // bodies keep out of each other
  function apart(){for(let i=0;i<F.length;i++){const f=F[i];if(!up(f)||f.hero!==null)continue;for(let j=0;j<F.length;j++){const g=F[j];if(g===f||!up(g))continue;const dx=f.x-g.x,dz=f.z-g.z,q=dx*dx+dz*dz;if(q<0.64&&q>1e-6){const l=Math.sqrt(q),k=(0.8-l)*(g.hero!==null?0.8:0.4),h=held(f,f.x+dx/l*k,f.z+dz/l*k);f.x=h[0];f.z=h[1];f.bx+=dx/l*k;f.bz+=dz/l*k}}}}
  K.place=(id,{x,z,a,guard=false,soak=1})=>{const f=K.hero(id);if(!f||!up(f))return;f.v=Math.hypot(x-f.x,z-f.z)>0.02?2:0;f.x=x;f.z=z;f.a=a;f.guard=guard;f.soak=soak;if(f.state==='file')f.state='wait'};
  // a crawler who is not on the sand (any more): one fewer, and nobody's point
  K.absent=id=>{const f=K.hero(id);if(!f||!up(f))return;f.state='safe';f.v=0;K.standing--;if(K.mark===f.i)K.mark=-1};
  K.swing=id=>{const f=K.hero(id);if(f&&up(f)&&!f.mv){f.mv='cutHigh';if(f.style==='staff')f.mv=PAIRS.staff[0].by;f.mt=0.22}};
  // a crawler's own strength, once: how much they can take, of the same hundred everybody has
  K.sheet=(id,{hp=HP,arm='sword',look}={})=>{const f=K.hero(id);if(!f)return;f.max=f.hp=hp;f.arm=arm;f.style=styleOf(arm)};
  K.strike=(id,{reach=2.4,dmg=24,wide=1}={})=>{
    const f=K.hero(id);if(!f||!up(f)||K.t<=0||K.over!==null)return '';let out='';
    const L=F.filter(g=>g!==f&&up(g)&&g.hero===null&&(g.school!==f.school||g.i===K.mark)&&dist(f,g)<reach+0.25&&Math.cos(near(toward(f,g),f.a))>0.45&&sameLevel(f,g)).sort((a,b)=>dist(f,a)-dist(f,b)).slice(0,wide);
    for(const g of L){
      const open=g.mv&&STYLES[g.style].moves[g.mv].hit&&!g.mv.startsWith('parry'),faces=Math.cos(near(toward(g,f),g.a))>0.1;
      if(!open&&faces&&R()<g.parry*0.85){g.a=toward(g,f);start(g,PAIRS[g.style][Math.floor(R()*3)].to,0.36);g.hitting=-1;K.ev.push(['clang',g.i,f.i]);f.idle=0;g.foe=f.i;g.look=1.4;out||='parry';continue}
      K.ev.push(['hit',g.i,f.i]);const mid=g.hitting>=0&&g.mt<HIT;if(mid&&R()<0.45)g.hitting=-1;if(!mid)start(g,R()<0.5?'retreat':'left',0.05);g.cool=Math.min(g.cool,ra(0.2,0.7));g.foe=f.i;g.look=1.6;hurt(g,f,dmg*0.52*ra(0.8,1.2)*(faces?1:1.4));out=up(g)?out==='down'?out:'hit':'down'}
    return out;
  };

  /* ---------- small enough to send ---------- */
  K.pack=()=>{const b=new Uint8Array(F.length*8);F.forEach((f,k)=>{const o=k*8,x=Math.round((f.x+60)*500),z=Math.round((f.z+60)*500);b[o]=x>>8;b[o+1]=x&255;b[o+2]=z>>8;b[o+3]=z&255;b[o+4]=Math.round(((f.a/TAU)%1+1)%1*255);
      b[o+5]=STATES.indexOf(f.state)|(f.mv?(MOVES[f.style].indexOf(f.mv)+1)<<3:f.front?8:0);b[o+6]=Math.min(255,Math.round((f.state==='down'?Math.min(5,K.t-f.dn):f.mt)*50));b[o+7]=Math.min(255,Math.round(f.hp/2)+(f.hp>0&&f.hp<2?1:0))});
    let s='';for(const v of b)s+=String.fromCharCode(v);return {h:[+K.t.toFixed(2),K.standing,K.mark,K.over===null?-1:+K.over.toFixed(2),K.tale,K.hill??-1],p:K.points,b:btoa(s)}};
  K.unpack=q=>{
    if(!Array.isArray(q?.h)||typeof q.b!=='string')return false;let s;try{s=atob(q.b)}catch{return false}if(s.length!==F.length*8)return false;const c=i=>s.charCodeAt(i);
    [K.t,K.standing,K.mark]=q.h;K.over=q.h[3]<0?null:q.h[3];K.tale=q.h[4];K.hill=q.h[5]<0?undefined:q.h[5];K.points=q.p||{};
    F.forEach((f,k)=>{const o=k*8,x=((c(o)<<8)|c(o+1))/500-60,z=((c(o+2)<<8)|c(o+3))/500-60,d=Math.hypot(x-f.x,z-f.z);f.v=d>0.02?Math.min(4,d*8):0;f.x=x;f.z=z;f.a=c(o+4)/255*TAU;const m=c(o+5);f.state=STATES[m&7];
      if(f.state==='down'){f.front=!!(m>>3);f.dn=K.t-c(o+6)/50;f.mv=null}else{f.mv=m>>3?MOVES[f.style][(m>>3)-1]:null;f.mt=c(o+6)/50}f.hp=c(o+7)*2});
    return true;
  };
  return K;
}
