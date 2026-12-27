// The game show behind the shutter at the foot of the stairs, as a visit: who is on it, the state of play and who keeps it, what everybody on the stage is doing, the cameras, the
// misfortunes, the seat in the audience, and how it ends. The rules are rules.js, the misfortunes trials.js; this file only plays them out.
// One contestant's machine leads: it alone moves the rules along, and sends the state round after every change. If it goes quiet, the next in line takes over.
import * as THREE from 'three';
import {clamp,ease,smoothstep} from '../lib/math.js';
import {mulberry32,hash2} from '../lib/rng.js';
import {EMOTES,emotePose} from '../emotes.js';
import {createShow,tick,act,pack,unpack,current,playing,hidden,pot,wheelAt,wordsOf,categoryOf,LIMIT,LONG,MAX_PLAYERS} from './rules.js';
import {layOut,LETTERS} from './puzzles.js';
import {TRIALS,ARENA,begin,step} from './trials.js';
import {createSeat,stepSeat} from './seat.js';
import {planStudio,place,hotSeat,BOARD_Z,WALL} from './studio.js';
import {createTrialView} from './trial-view.js';
import {shot} from './director.js';
import {line} from './lines.js';
import {showHtml,trialHtml,trialLive,seatHtml} from './hud.js';

const WAIT=20,GONE=9000,STEP=2*Math.PI/20,HOME=[0,-4.55],ASIDE=[-3.2,-10.4];
const SIT={bend:0.12,crouch:0.55,legs:[0.95,0.9],L:[0.14,0.02,-0.16],R:[0.14,0.02,0.16],head:0},IDLE={turn:0,lean:0,lift:0,bend:0.02,crouch:0.02,legs:[0,0],bare:true,L:[0.1,0.08,-0.15],R:[0.1,0.08,0.15],head:0};
/** toStage(q): a place in the room as {x,z} on the stage; toRoom(x,z): the other way; yaw0: which way the room calls facing the board. b: the player's body.
 *  tell(d): to everybody on this visit; pay(n): the winnings, and the hammer; lose(): that is all. */
export function createShowroom({o,cam,root,low,snd,say,rumble,me,name,friends,tell,party,make,dress,b,toStage,toRoom,floor,yaw0,turn,pay,lose,fade}){
  const S=planStudio({low,o}),view=createTrialView({boss:id=>o.mazeBoss?.(id),low}),joined=new Map(),seen=new Map();S.group.add(view.root);
  let mode='',G=null,key='',wait=0,sent=0,open=0,opening=false,busy=-1e9,T=null,Trng=null,done=0,bot=null,seat=null,emotes=new Map(),sel=0,typed='',said='',saidAt=-9,talk=0,blip=0,html='',tickN=0,mood=0,moodK=0,freed=0,glide=null,last=null,filmed=true,swing=9,heartSeen='',tm=0,hostAt=[...HOME],walked=0,typing=false,frozen=0,ended=false,won=false,down=0;
  const P={x:0,z:0,y:0},V=new THREE.Vector3(),W=new THREE.Vector3(),rig=new THREE.Object3D(),Z=new THREE.Vector3(0,0,1),Q=new THREE.Quaternion();
  const mine=()=>G?.players.find(p=>p.id===me()),myTurn=()=>!!G&&G.side===1&&current(G)?.id===me(),index=()=>G?G.players.findIndex(p=>p.id===me()):-1;
  const present=id=>id===me()||performance.now()-(seen.get(id)||0)<GONE,leader=()=>(G?.players.find(p=>!p.gone&&present(p.id))||{}).id,leads=()=>!party()||leader()===me();
  const cheer=(v,k=1)=>{mood=v;moodK=k;S.signs.forEach(f=>f(v<0?'BOO':'APPLAUSE',true));snd(v<0?'showBoo':'showCheer',{v:0.5+0.5*k})};

  // ---- who is playing
  function join(){mode='lobby';joined.set(me(),performance.now());wait=friends().length?WAIT:0.4;tell({a:'in'});snd('showSting')}
  function start(){const ids=[...joined.keys()].sort().slice(0,MAX_PLAYERS);G=createShow({seed:(Math.random()*4294967296)|0,players:ids.map(id=>({id,name:id===me()?name(''):name(id)}))});enter();send()}
  function enter(){
    mode='show';key='';ended=false;won=false;freed=0;S.seatPlayers(G.players.length,i=>{const id=G.players[i].id;return make(id===me()?'':id)});for(const q of G.players)seen.set(q.id,performance.now());o.freeCursor?.(true);listen(true);
  }
  const send=()=>{sent=0;if(party())tell({a:'state',s:pack(G)})};
  function push(k,v){if(leads()){if(act(G,me(),k,v))send()}else tell({a:'act',k,v})}
  function hear(id,d){
    if(!d||id===me())return;seen.set(id,performance.now());
    if(d.a==='in'){if(!G){joined.set(id,performance.now());opening=true;if(!mode)say(name(id)+' has gone in. The shutter is open.',4)}}
    else if(d.a==='state'){
      const q=unpack(d.s);if(!q)return;if(!mode&&!q.players.some(p=>p.id===me())){busy=q.phase==='over'?-1e9:performance.now();return}
      const mi=q.players.findIndex(p=>p.id===me()),hi=q.players.findIndex(p=>p.id===id);if(hi<0)return;
      if(mi<0){if(mode==='lobby'){mode='';joined.clear();busy=performance.now();return 'late'}return}
      if(G&&leads()&&hi>mi)return;if(ended)return;const fresh=!G;G=q;if(fresh)enter();
    }
    else if(d.a==='act'&&G&&leads()){if(act(G,id,d.k,d.v))send()}
    else if(d.a==='emote'&&G)emotes.set(id,d.v);
  }

  // ---- letters come straight from the keyboard while there is something to spell
  const keyed=e=>{
    if(!typing||e.ctrlKey||e.metaKey||e.altKey)return;const c=e.key.length===1?e.key.toUpperCase():'',digit=G?.phase==='won'&&/^[1-9]$/.test(e.key)?+e.key:0;
    if(digit){if(EMOTES[digit-1])choose(39+digit)}else if(G?.phase==='guess'&&LETTERS.includes(c)&&c)choose(LETTERS.indexOf(c));else if(G?.phase==='solve'&&(LETTERS.includes(c)&&c||e.key==='Backspace'||e.key==='Enter'))choose(c?LETTERS.indexOf(c):e.key==='Enter'?27:26);else return;
    e.preventDefault();e.stopImmediatePropagation();
  };
  const listen=on=>{if(typeof window==='undefined')return;window.removeEventListener('keydown',keyed,true);if(on)window.addEventListener('keydown',keyed,true)};
  const gaps=()=>[...wordsOf(G)].filter(c=>LETTERS.includes(c)&&!G.used.includes(c)).length;
  function choose(i){
    if(!G||mode!=='show')return false;const p=G.phase;
    if(i===32&&p==='intro'){push('skip');return true}
    if(i>=40&&p==='won'&&G.winner){const n=i-40;if(EMOTES[n]){emotes.set(me(),n);if(party())tell({a:'emote',v:n});snd('showTap')}return true}
    if(!myTurn())return false;
    if(p==='turn'){if(i===30)push('spin');else if(i===31){typed='';sel=0;push('try')}else return false;return true}
    if(p==='guess'&&i>=0&&i<26){if(G.used.includes(LETTERS[i])){snd('showNope');return true}snd('showTap');push('letter',LETTERS[i]);return true}
    if(p==='solve'){if(i<26&&typed.length<gaps()){typed+=LETTERS[i];snd('showTap')}else if(i===26){typed=typed.slice(0,-1);snd('showTap')}else if(i===27){let k=0;push('solve',[...wordsOf(G)].map(c=>!LETTERS.includes(c)||G.used.includes(c)?c:typed[k++]||'?').join(''))}return true}
    return false;
  }
  function navigate(press,edge){
    const go=(dx,dy)=>{const grid=G.phase==='guess'||G.phase==='solve',N=G.phase==='solve'?28:26;if(!grid){const list=G.phase==='turn'?[30,31]:G.phase==='won'?EMOTES.map((_,i)=>40+i):[32],k=Math.max(0,list.indexOf(sel));sel=list[(k+dx+dy+list.length)%list.length]}else{if(sel>=N||sel<0)sel=0;sel=(sel+dx+dy*13+N*2)%N}snd('showTap',{v:0.5})};
    if(edge('navLeft'))go(-1,0);if(edge('navRight'))go(1,0);if(edge('navUp'))go(0,-1);if(edge('navDown'))go(0,1);if(press)choose(sel);
  }

  // ---- a new moment of the show
  function turned(){
    const p=G.phase,m=mine(),bot0=G.side===0;sel=p==='turn'?30:p==='won'?40+(emotes.get(me())??4):p==='intro'?32:0;frozen=0;S.signs.forEach(f=>f('APPLAUSE',false));moodK*=0.4;
    if(p==='intro')snd('showTheme');
    if(p==='title'){emotes.clear();snd('showRound');heartSeen=''}
    if(p==='turn'&&myTurn()){snd('showYours');rumble(140,0.3,0.4)}
    if(p==='spin')snd('showSpin');if(p==='guess'&&G.heart)snd('showHeart');
    if(p==='reveal'){if(G.hits){snd('showDing',{n:G.hits});cheer(bot0?1:-1,0.35)}else{snd('showBuzz');cheer(bot0?-1:1,0.35)}}
    if(p==='miss'&&(G.said==='wrong'||G.said==='time'))snd('showBuzz');
    if(p==='robosolve')snd('showRobot');
    if(p==='won'){snd(G.winner?'showWin':'showLost');cheer(G.winner?-1:1,1);rumble(500,0.6,0.8)}
    if(p==='flip'){snd('showFlip');rumble(1500,0.5,0.9)}if(p==='fatespin')snd('showDoom');
    if(p==='ready'){snd('showCard');view.warm(TRIALS[G.fate])}
    if(p==='fate'){if(m&&!m.wired&&m.hearts>0)enterTrial();else T=null;done=0}else if(T){T=null;view.clear()}
    if(p==='robofate'){const r=mulberry32(G.fate*31+G.round);view.warm(TRIALS[G.fate]);bot={T:begin(G.fate,r),r,x:3,z:3,ry:0,go:0,a:0.8}}else if(bot){bot=null;view.clear()}
    if(p==='result'){const L=G.winner?G.lost.length:G.lost.length;snd(L?'showHurt':'showPhew');cheer(G.winner?L?-1:1:L?1:-1,0.6)}
    if(p==='seat'){seat=m&&m.hearts<=0&&!m.wired?{G:createSeat(G.asks,mulberry32(G.round*97+index())),r:0,sent:false}:null;snd('showAlarm')}else seat=null;
    if(p==='end'){cheer(G.winner?-1:1,1);snd(G.winner?'showWin':'showLost')}
  }
  function enterTrial(){
    const T0=TRIALS[G.fate];Trng=mulberry32((G.round*7919+G.fate*104729+G.r)>>>0);T=begin(G.fate,Trng);const i=index(),n=G.players.length,x=(i-(n-1)/2)*1.1;Object.assign(b,{...toRoom(x,5.4),y:floor()+0.001,vx:0,vy:0,vz:0});turn(yaw0,0);o.freeCursor?.(!!T.lock);if(T0.kind==='boss')snd('showBoss');else snd('showGo');
  }

  // ---- the misfortune the player is in
  const EV={hurt:'showOuch',hit:'showBonk',roar:'showRoar',thud:'belowBang',eat:'showMunch',squish:'showSquish',burn:'showBurn',pop:'showPop',throw:'showThrow',smash:'showGlass',beat:'showBeat',wave:'showWave',sour:'showNope',light:'showLight',blow:'belowSnuff',choke:'showMunch',note:'showDing',cuckoo:'showCuckoo',swap:'showSwap',bite:'showMunch',snap:'showSnap',warn:'showWarn',zap:'showZap',crash:'showCrash',good:'showDing',boom:'showCrash',bees:'showBees',drop:'showDrop',splat:'carnSplat',onair:'showBuzz',clear:'showTap',buzz:'showDing'};
  const BURST={hit:[14,[3,2.4,0.8]],smash:[12,[0.7,1.6,0.6]],burn:[18,[3,1,0.2]],crash:[12,[2.6,2.2,1.4]],boom:[30,[3,1.1,0.2]],snap:[10,[2,2,2.2]],pop:[8,[1.4,1.2,2]],thud:[8,[1.2,1,0.9]]};
  function sounds(q,v=1){for(const e of q.ev){const k=e.k.startsWith('tone')?'showTone':EV[e.k];if(k)snd(k,{v,n:e.k.startsWith('tone')?+e.k[4]:1});const c=BURST[e.k];if(c&&(e.x!==undefined||e.k==='boom'))view.burst(e.x||0,0.7,e.z||0,...c);if(e.k==='hurt'&&v===1){rumble(300,0.8,0.8);o.hurtFx?.()}if(e.k==='crash'||e.k==='thud'||e.k==='boom')quake=Math.max(quake,0.1*v)}q.ev.length=0}
  let quake=0;
  function play(dt,inp,press,edge){
    const p=toStage(b);Object.assign(P,{x:p.x,z:p.z,y:Math.max(0,b.y-floor())});
    const vx=dt>0?(P.x-(play.x??P.x))/dt:0,vz=dt>0?(P.z-(play.z??P.z))/dt:0,I={x:P.x,z:P.z,y:P.y,vx,vz,go:Math.hypot(b.vx||0,b.vz||0),jump:P.y>0.12,crouch:(b.crouchBlend||0)>0.45,hit:press,l:edge('navLeft'),r:edge('navRight'),u:edge('navUp'),d:edge('navDown')};if(press){swing=0;if(TRIALS[G.fate].kind==='boss')snd('showSwish')}
    if(!T.won&&!T.lost){step(T,dt,I,Trng);sounds(T);if(T.push&&!T.lock){let x=P.x+T.push[0]*dt,z=P.z+T.push[1]*dt;const d=Math.hypot(x,z);if(d>ARENA-0.35){x*=(ARENA-0.35)/d;z*=(ARENA-0.35)/d}Object.assign(b,toRoom(x,z))}
      if(T.won||T.lost){done=0;snd(T.won?'showWin':'showLost');if(T.lost)rumble(700,1,1)}}
    else if(done>=0&&(done+=dt)>1.7){push('result',T.won);done=-1}
    const q=toStage(b);play.x=q.x;play.z=q.z;
  }
  /** A robot's turn at it: it runs about among the same things, and at the end either walks away or does not. */
  function botPlays(t,dt){
    const q=bot,r=S.robots[G.hurt[0]||0],end=G.t>4.7,out=G.lost.length>0;if(!r)return;
    if(!end){q.a+=dt*(1.0+0.4*Math.sin(t*1.7));const R=4.3+1.5*Math.sin(t*1.1),x=Math.sin(q.a)*R,z=-Math.cos(q.a)*R,k=Math.min(1,dt*4),nx=q.x+(x-q.x)*k,nz=q.z+(z-q.z)*k;q.ry=Math.atan2(nx-q.x,-(nz-q.z));q.go=Math.hypot(nx-q.x,nz-q.z);q.x=nx;q.z=nz;q.roll=(q.roll||0)+q.go;
      q.T.hp=99;if(q.T.foe!==undefined)q.T.foe=Math.max(2,q.T.foe);step(q.T,dt,{x:q.x,z:q.z,y:0,vx:0,vz:0,go:4,jump:false,crouch:false,hit:Math.sin(t*4)>0.95,l:0,r:0,u:0,d:0},q.r);q.T.won=q.T.lost=false;q.T.ev=q.T.ev.filter(e=>e.k!=='hurt');sounds(q.T,0.6)}
    else if(!q.end){q.end=G.t;if(out){snd('showCrash');snd('showZap');view.burst(q.x,1,q.z,40,[3,1.4,0.3]);quake=0.25;rumble(700,1,1)}else snd('showWin')}
    const e=end?G.t-4.7:0,fly=out?clamp(e/1.1,0,1):0;r.visible=true;r.position.set(q.x*(1+0.35*fly),out?2.6*Math.sin(fly*Math.PI)*(e<1.1?1:0):0,q.z*(1+0.35*fly));r.rotation.set(out?-1.35*ease(fly):0,-q.ry+(out?fly*7:0),0,'YXZ');
    r.userData.pose(t,{act:end?out?'dead':'win':'run',k:clamp(e*2,0,1),roll:q.roll||0});if(!end)view.show(q.T,t,dt);else view.show(q.T,t,dt);if(out&&end&&Math.sin(t*31)>0.8)view.burst(r.position.x,1,r.position.z,2,[2.4,2.6,3.4]);
  }

  // ---- the seat in the audience
  function sit(dt,press,edge){
    const q=seat.G,wasT=q.t;stepSeat(q,dt,{l:edge('navLeft'),r:edge('navRight'),u:edge('navUp'),d:edge('navDown'),hit:press});
    if(wasT<q.lead&&q.t>=q.lead)snd('showWarn');for(const e of q.ev)snd({good:'showDing',slip:'showZap',free:'showWin',wired:'showCap'}[e]),e==='slip'&&(quake=0.12,rumble(300,0.9,0.7));q.ev.length=0;if(q.done&&!seat.sent&&(seat.r+=dt)>0.9){seat.sent=true;push('seat',q.done==='free')}
  }

  // ---- everybody on the stage
  function cast(t,dt){
    const p=G.phase,g=G.t,away=p==='fate'||p==='robofate'||p==='ready'&&g>2.2;down=away?1:0;const y=-2.4*down,F=flipOf();
    const a=wheelAt(G),spd=Math.abs(a-(cast.a??a))/Math.max(1e-3,dt),n=Math.floor(a/STEP);cast.a=a;if(n!==tickN&&spd>0.02){tickN=n;if(p==='spin'||p==='fatespin')snd('showTick',{v:clamp(0.4+spd*0.06,0,1)})}cast.kick=Math.max(0,(cast.kick||0)-dt*9);if(spd>0.05)cast.kick=Math.max(cast.kick,1-((a/STEP)%1));
    S.wheel.visible=!away;S.wheel.position.y=y;if(!away)S.wheel.userData.pose(t,{spin:a,flip:F.flip,rise:F.rise,bad:F.bad,kick:cast.kick});
    // the host
    let to=HOME,ha='mic',hk=1,hl=[0,0];if(p==='intro'){to=g<5.6?[-3.4,-11.2]:HOME;ha=g<9.7?'open':g<13.6?'mic':g<17.4?'point':g<21?'aim':'open'}
    if(p==='won')ha=G.winner?'clap':g<3?'open':'clap';if(p==='flip')ha='up';if(p==='fatespin')ha='shrug';if(p==='miss')ha='shrug';if(p==='reveal')ha=G.hits?'point':'shrug';if(p==='ready')ha='open';if(p==='turn')ha=G.side?'aim':'point';if(p==='end')ha=G.winner?g<5?'clap':'open':g<5?'open':'bow';if(away||p==='flip'||p==='fatespin')to=p==='ready'||p==='flip'||p==='fatespin'?[0,-5.4]:ASIDE;if(p==='end'&&G.winner&&g>4.5&&g<9.3){const q=place(1,Math.max(0,index()),G.players.length);to=[q.x-q.out[0]*1.35-1.0*q.out[1],q.z-q.out[1]*1.35+1.0*q.out[0]];hostAt=[...to]}
    const dx=to[0]-hostAt[0],dz=to[1]-hostAt[1],d=Math.hypot(dx,dz),v=d>5&&p!=='intro'?1e3:1.75,m=Math.min(d,v*dt),go=d>0.05&&v<10?1:0;if(d>1e-4){hostAt[0]+=dx/d*m;hostAt[1]+=dz/d*m}if(go)walked+=m;
    S.host.position.set(hostAt[0],0,hostAt[1]);let hy=go?Math.atan2(dx,dz):0;if(p==='end'&&G.winner&&g>4.5&&g<9.3){const q=place(1,Math.max(0,index()),G.players.length);hy=Math.atan2(q.x-hostAt[0],q.z-hostAt[1])}else if(p==='turn'||p==='miss')hl=[(G.side?1:-1)*0.6,0];S.host.rotation.y+=((hy-S.host.rotation.y+Math.PI*3)%(2*Math.PI)-Math.PI)*Math.min(1,dt*8);
    if(p==='intro'&&g>7.2&&g<9.8)ha='bow';S.host.userData.pose(t,{walk:walked,go,act:ha,k:hk,talk,look:hl});
    // the robots
    S.robots.forEach((r,i)=>{if(p==='robofate'&&i===G.hurt[0])return;const q=place(0,i,3),dead=G.robots[i].hearts<=0,turn_=G.side===0&&G.who===i;r.visible=!away;S.stands[i].visible=!away;S.stands[i].position.y=0;r.position.set(q.x,0,q.z);r.rotation.set(0,-q.yaw,0);
      let k='',u=1;if(dead)k='dead';else if(turn_&&(p==='turn'||p==='spin')){k='press';u=clamp(g*2,0,1)}else if(turn_&&(p==='guess'||p==='robosolve'))k='think';else if(turn_&&p==='miss'){k='slump';u=clamp(g*2,0,1)}else if(p==='won'||p==='end')k=G.winner?'slump':'win';else if(p==='result'&&G.winner&&i===G.hurt[0])k=G.lost.length?'slump':'win';
      r.userData.pose(t+i*1.7,{act:k,k:u,look:[0.35*Math.sin(t*0.5+i*2),0]});S.stands[i].userData.show({name:G.robots[i].name,hearts:G.robots[i].hearts,on:turn_&&['turn','spin','guess','reveal'].includes(p)})});
    // the players
    G.players.forEach((q,i)=>{const c=S.cast[i];if(!c)return;const turn_=G.side===1&&G.who===i,out=G.phase==='seat'&&q.hearts<=0&&!q.wired&&!G.saved.includes(q.id),gone=q.wired||out;c.stand.visible=!away;c.stand.position.y=-1.3*(p==='won'&&G.winner||p==='end'&&G.winner?smoothstep(1,1.7,g):0);c.stand.userData.show({name:q.name,n:q.tickets,hearts:q.hearts,on:turn_&&['turn','spin','guess','reveal','solve'].includes(p)});
      c.g.visible=!away&&!(out&&q.id===me());if(!c.a||away)return;let y0=0;let A={...IDLE},x=c.at.x,z=c.at.z,ry=c.at.yaw,v=t*1.0+i*2.3;
      if(gone){const h=hotSeat(i);x=h.x;z=h.z;ry=h.yaw;const caught=q.wired;A={...SIT,turn:0,lean:0,lift:0,bare:true,bend:caught?0.34:0.12,head:0};if(caught&&moodK>0.05&&mood>0)A={...A,bend:-0.05,L:[0.17,0.42,-0.05],R:[0.17,0.42,0.05]};else if(out)A={...A,L:[0.2,0.38+0.05*Math.sin(t*17),-0.08],R:[0.2,0.38-0.05*Math.sin(t*19),0.08]}}
      else if(p==='won'&&G.winner&&g>1.0||p==='end'&&G.winner){A={...emotePose(emotes.get(q.id)??4,t+i*0.13),bare:true}}
      else if(p==='won'||p==='end'||turn_&&p==='miss'||p==='result'&&G.lost.includes(q.id))A={...IDLE,bend:0.24,L:[0.12,-0.04,-0.12],R:[0.12,-0.04,0.12],head:0.05*Math.sin(t*3)};
      else if(turn_&&(p==='turn'||p==='spin'))A={...IDLE,bend:0.16,L:[0.26,0.12+0.02*Math.sin(t*4),-0.08],R:[0.26,0.12-0.02*Math.sin(t*4),0.08]};
      else if(turn_&&(p==='guess'||p==='solve'))A={...IDLE,L:[0.12,0.1,0.06],R:[0.13,0.27,0.05],head:0.1*Math.sin(t*1.3)};
      else if(p==='intro'&&g>17.4&&g<21.4)A={...IDLE,R:[0.05,0.46,0.18+0.07*Math.sin(t*9)]};
      A.head=(A.head||0)+0.05*Math.sin(v);c.g.position.set(x,y0,z);c.g.rotation.set(0,-ry,0);c.a.userData.act=A;const B={x:0,y:0,z:0,vx:0,vz:0,bob:0,crouchBlend:0};c.a.userData.pose(t,B,0,q.wired&&!(moodK>0.05&&mood>0)?-0.6:0,1.6);dress(c.a,q.id===me()?'':q.id,t)});
    chairs(t);nurse(t,dt);
    // the audience
    moodK=Math.max(0,moodK-dt*(moodK>0.99?0.12:0.28));if(moodK<=0.02)S.signs.forEach(f=>f('APPLAUSE',false));if(p==='intro'&&g>22.6&&!cast.hi){cast.hi=true;cheer(1,0.9)}if(p!=='intro')cast.hi=false;if(p==='end'&&G.winner&&g>9.3)freed=Math.min(1,freed+dt*0.6);
    S.audience.userData.pose(t,{mood,k:moodK,free:freed});
    const R=G.puzzle>=0&&p!=='intro'&&p!=='end'?layOut(wordsOf(G)):[],show=!['title','turn','spin','guess','reveal','miss','solve','robosolve'].includes(p);
    S.board.userData.show(p==='intro'?{big:'WELCOME!',title:'WHEEL OF MISFORTUNE'}:p==='end'?{big:G.winner?'WINNERS!':'GOOD NIGHT',title:'WHEEL OF MISFORTUNE',left:'ROBOTS '+G.wins[0],right:'PLAYERS '+G.wins[1]}:p==='title'&&g<1.1?{big:G.round>10?'TIEBREAKER':'ROUND '+G.round,title:'WHEEL OF MISFORTUNE',left:'ROBOTS '+G.wins[0],right:'PLAYERS '+G.wins[1]}:p==='score'?{big:G.wins[0]+' TO '+G.wins[1],title:'ROBOTS AGAINST PLAYERS'}:{rows:R,used:p==='reveal'&&g<0.35?G.used.slice(0,-1):G.used,lit:p==='reveal'&&g>0.35?G.letter:'',title:categoryOf(G),left:'ROBOTS '+G.wins[0],right:'PLAYERS '+G.wins[1],all:show});
    // the hammer
    const H=p==='end'&&G.winner&&g>4.6;S.hammer.visible=H;if(H){const q=place(1,Math.max(0,index()),G.players.length),u=ease(clamp((g-4.6)/2.2,0,1));S.hammer.position.set(q.x-q.out[0]*0.75,5.5-4.35*u+0.04*Math.sin(t*2),q.z-q.out[1]*0.75);S.hammer.rotation.set(0.35,t*1.4,0.2)}
  }
  const flipOf=()=>{const p=G.phase,g=G.t;if(p==='flip'){const u=clamp((g-0.4)/1.1,0,1),v=clamp((g-1.3)/1.5,0,1),w=clamp((g-2.9)/0.9,0,1);return {rise:3.6*ease(u)*(1-w*w),flip:v<1?ease(v):1,bad:1}}const over=p==='fatespin'||p==='ready';return {rise:0,flip:over?1:0,bad:over?1:0}};
  let seats=null;function chairs(){   // front-row seats, one for each contestant: empty until they are not
    if(!seats){const c=S.audience.children[0],g=new THREE.Group();for(let i=0;i<MAX_PLAYERS;i++){const h=hotSeat(i),m=new THREE.Mesh(c.geometry,c.material);m.position.set(h.x,0,h.z);m.rotation.y=Math.PI-h.yaw;m.visible=false;g.add(m)}S.group.add(g);seats=g}seats.children.forEach((m,i)=>{m.visible=i<G.players.length&&G.phase!=='fate'&&G.phase!=='robofate'});
  }
  function nurse(t){
    const i=G.phase==='seat'?G.players.findIndex(q=>q.id===me()&&q.hearts<=0&&!q.wired):-1,j=i>=0?i:G.phase==='seat'?G.players.findIndex(q=>q.hearts<=0&&!q.wired&&!G.saved.includes(q.id)):-1,k=j>=0?j:G.phase==='seat'?G.players.findIndex(q=>q.hearts<=0||G.saved.includes(q.id)):-1;S.nurse.visible=k>=0;S.cap.visible=k>=0;if(k<0)return;
    const h=hotSeat(k),u=ease(clamp(G.t/2.6,0,1)),r=2.6-1.45*u,x=h.x-Math.sin(h.a)*r,z=h.z+Math.cos(h.a)*r,on=seat?seat.G.on:0.35+0.25*Math.sin(t*2.6),up=1.45+(1-on)*0.75+(1-u)*1.4+(seat?.G.done==='free'?1.2*Math.min(1,seat.r*2):0);S.nurse.position.set(x,0,z);S.nurse.rotation.set(0,-Math.atan2(h.x-x,-(h.z-z)),0);S.nurse.userData.pose(t,{act:seat?.G.done==='free'?'slump':u>0.7?'plug':'run',k:1,look:[0,0.1]});
    const f=seat?0.44-0.22*on:0.05;S.cap.position.set(h.x-Math.sin(h.a)*f,seat?up-1.45-0.75*(1-on)+1.67-0.33*on:up,h.z+Math.cos(h.a)*f);   // yours is held where you can see it coming
S.cap.rotation.y=-h.a;S.cap.userData.pose(t,{on});
  }

  // ---- light
  const lamps=[],LIGHT={hemi:[1,0.86,0.8],floor:[0.35,0.2,0.36],hemiI:0.6,fill:0.25,fog:[0.03,0.012,0.04],density:0.012,lamps};
  function light(t){
    lamps.length=0;const p=G?.phase||'',L=(x,y,z,c,k,r=16)=>lamps.push([x,y,z,c,k,r]),bad=p==='flip'||p==='fatespin'||p==='ready',dark=T&&p==='fate'?T.dark||0:bot?bot.T.dark||0:0,strobe=p==='flip'?0.5+0.5*Math.sign(Math.sin(t*14)):1,gay=p==='won'||p==='end'&&G?.winner;
    LIGHT.hemiI=(bad?0.32:!G?0.4:0.72)*(1-0.8*dark);LIGHT.fill=(bad?0.05:0.35)*(1-0.9*dark);LIGHT.hemi=bad?[1,0.5,0.45]:[1,0.88,0.82];LIGHT.fog=bad?[0.05,0.006,0.01]:[0.03,0.012,0.04];
    const hue=i=>gay?[0.6+0.5*Math.sin(t*5+i*2),0.6+0.5*Math.sin(t*5+i*2+2.1),0.6+0.5*Math.sin(t*5+i*2+4.2)]:null,d=1-0.88*dark;
    if(dark>0.05&&T){const s=T.th.star,wax=Object.values(T.th).filter(q=>q.k==='candle'&&q.c>0.5);if(s)L(s.x,3.2,s.z,[1,0.92,0.75],40,8);for(const q of wax.slice(0,low?1:3))L(q.x,1.7,q.z,[1,0.7,0.35],16,7)}
    L(0,5.6,2.6,bad?[1,0.16,0.12]:hue(0)||[1,0.93,0.82],(bad?60*strobe:62)*d,18);L(-1,4.6,BOARD_Z+4.6,bad?[1,0.2,0.2]:[1,0.9,0.8],34*d,13);L(-7,4.2,3.5,hue(1)||[0.55,0.62,1],26*d,13);L(7,4.2,3.5,hue(2)||[1,0.6,0.62],26*d,13);L(0,6.2,9.5,mood<0&&moodK>0.05?[1,0.25,0.2]:[0.7,0.85,1],(10+26*Math.min(1,moodK*2))*d,12);
    if(low&&lamps.length>2)lamps.length=2;S.rim.color.setRGB(bad?2.6*strobe:1.8,bad?0.15:1.1,bad?0.1:0.4);const c=0.6+0.4*Math.sin(t*2)+1.4*moodK;S.core.color.setRGB(0.5*c+(mood<0?moodK*2:0),1.2*c,1.7*c);
    S.beams.forEach((g,i)=>{const w=gay||p==='flip'?3.1:0.5,a=t*w+i*1.7;g.rotation.set(0.35*Math.sin(a),0,0.35*Math.cos(a*0.8))});S.beamM.opacity=(bad?0.14:0.09)*(1-0.6*dark);if(bad)S.beamM.color.setRGB(1,0.2,0.15);else S.beamM.color.setRGB(1,0.88,0.7);return LIGHT;
  }

  // ---- the frame
  const filming=()=>mode==='show'&&!!G&&!(G.phase==='fate'&&T&&done>=0);
  return {group:S.group,studio:S,steps:S.steps,on:()=>mode==='show',mode:()=>mode,G:()=>G,trial:()=>T,seat:()=>seat,view,won:()=>won,busy:()=>performance.now()-busy<4000,open:()=>open,filming,hear,choose,wait:()=>wait,joined,leads,
    /** Is the player on their own feet? */ free:()=>mode==='show'&&G.phase==='fate'&&!!T&&done===0&&!T.lock&&!T.lost,
    choice:()=>mode==='show'&&!(G.phase==='fate'&&T&&!T.lock),
    raise(){if(performance.now()-busy<4000)return false;opening=true;snd('showShutter');return true},
    /** Somebody walking about in here, before or after. at: where they are, on the stage. */
    walkIn(at,dt,press){
      open=clamp(open+(opening&&mode!=='show'?dt/2.4:-dt/0.5),0,1);
      if(!mode&&!won&&opening&&at.z<WALL-4.6&&at.z>-20)join();
      if(mode==='lobby'){wait-=dt;if([...joined.keys()].sort()[0]===me()&&(wait<=0||press&&wait<WAIT-1.5))start()}
    },
    update(t,dt,inp,press,back,edge){
      if(mode!=='show')return;tm=t;open=clamp(open-dt/0.5,0,1);const now=performance.now();for(const f of friends())seen.set(f.id,now);
      if(!ended){if(leads()){sent+=dt;if(party())for(const p of G.players)if(!p.gone&&!present(p.id))act(G,p.id,'gone');if(tick(G,dt)||sent>1.1)send()}else G.t+=dt}
      const k=G.n+G.phase;if(k!==key){key=k;turned()}
      typing=myTurn()&&(G.phase==='guess'||G.phase==='solve')||G.phase==='won'&&!!G.winner;
      if(G.phase==='fate'&&T)play(dt,inp,press,edge);else if(seat)sit(dt,press,edge);else if(myTurn()&&['turn','guess','solve'].includes(G.phase)||G.phase==='won'&&G.winner&&mine()&&!mine().wired||G.phase==='intro'&&G.t>2&&press)navigate(press,edge);
      swing+=dt;
      // the host: a caption, and a voice that is only a noise
      const l=line(G);if(l!==said){said=l;saidAt=t;if(l)blip=0}const speaking=l&&t-saidAt<0.5+l.length*0.052;talk+=((speaking?1:0)-talk)*Math.min(1,dt*10);if(speaking&&(blip-=dt)<0){blip=0.085+0.06*Math.random();snd('showTalk',{n:hash2(l.length,Math.floor(t*9),3)})}
      if(G.phase==='end'&&G.t>(LONG.end-1.2))fade(clamp((G.t-LONG.end+1.2)/1.1,0,1)*(G.winner?1:1));
      if(G.phase==='over'||G.phase==='end'&&G.t>=LONG.end){if(!ended){ended=true;if(leads()){if(G.phase==='end'){G.phase='over';G.n++}send()}listen(false);if(G.winner){won=true;pay(pot(G),G);return 'won'}lose(G);return 'lost'}}
      return '';
    },
    /** Somebody has come down again: another night, another show. */
    reset(){if(mode==='show')return;mode='';won=false;opening=false;open=0;freed=0;joined.clear();wait=0},
    /** After a win: off the air. Everybody is unplugged, the lights are down, and the shutter stays up. */
    strike(){mode='';T=bot=seat=null;typing=false;freed=1;opening=true;view.clear();S.nurse.visible=S.cap.visible=S.host.visible=S.hammer.visible=false;for(const c of S.cast||[])c.g.visible=false;S.robots.forEach((r,i)=>{r.visible=true;const q=place(0,i,3);r.position.set(q.x,0,q.z);r.rotation.set(0,-q.yaw,0);r.userData.pose(0,{act:'dead',k:1})});S.wheel.visible=true;S.wheel.position.y=0;S.wheel.userData.pose(0,{spin:0});for(const s of S.stands)s.visible=true;S.signs.forEach(f=>f('APPLAUSE',false));G=null;moodK=0},
    draw(t,dt){
      quake*=Math.exp(-dt*5);if(G&&mode==='show'){cast(t,dt);if(bot)botPlays(t,dt);if(T&&G.phase==='fate')view.show(T,t,dt)}else{S.audience.userData.pose(t,{mood:0,k:0,free:freed});if(!won){S.host.visible=false;S.robots.forEach((r,i)=>{const q=place(0,i,3);r.position.set(q.x,0,q.z);r.rotation.set(0,-q.yaw,0);r.userData.pose(t+i,{})})}}if(mode==='show')S.host.visible=true;
      const M=S.mallet,on=mode==='show'&&T&&G.phase==='fate'&&TRIALS[G.fate].kind==='boss'&&!T.lock&&done>=0;if(on&&!M.parent)root.add(M);M.visible=!!on;if(on){const u=clamp(swing/0.32,0,1),h=u<1?Math.sin(u*Math.PI):0;M.position.copy(cam.position).add(V.set(0.5-0.24*h,-0.72+0.2*h,-0.95-0.25*h).applyQuaternion(cam.quaternion));M.quaternion.copy(cam.quaternion).multiply(Q.setFromEuler(E.set(0.15-1.25*h,0,-0.12+0.3*h)))}
      return light(t);
    },
    /** The picture, while the cameras have it. Returns the field of view. */
    eye(t,p,q){
      let s;if(seat){const h=hotSeat(index()),n=wobble(t);s={cut:'me',p:[h.x+n,1.2,h.z],look:[h.x-Math.sin(h.a)*2,1.25+0.35*(1-Math.min(1,seat.G.t/2))+(seat.G.done==='wired'?-0.6*Math.min(1,seat.r*1.5):0),h.z+Math.cos(h.a)*2],fov:78,roll:0.05*Math.sin(t*2.3)}}
      else{const r=bot&&S.robots[G.hurt[0]||0];s=shot(G,{me:index(),mine:myTurn(),host:hostAt,bot:r?[r.position.x,r.position.z]:[0,0],hero:r?r.position.y:0,t})}
      if(last&&s.cut!==last.cut)glide=s.glide?{p:last.p,look:last.look,fov:last.fov,t:0,long:s.glide}:null;if(glide){glide.t+=1/60;const k=ease(clamp(glide.t/glide.long,0,1));const m=(a,c)=>a.map((v,i)=>v+(c[i]-v)*k);s={...s,p:m(glide.p,s.p),look:m(glide.look,s.look),fov:glide.fov+(s.fov-glide.fov)*k};if(k>=1)glide=null}last=s;
      S.group.updateWorldMatrix(true,false);S.group.localToWorld(V.set(...s.p));S.group.localToWorld(W.set(...s.look));if(quake>0.003)V.add(E3.set(Math.sin(t*71),Math.sin(t*59+1),Math.sin(t*67+2)).multiplyScalar(quake));rig.position.copy(V);rig.up.set(0,1,0);rig.lookAt(2*V.x-W.x,2*V.y-W.y,2*V.z-W.z);p.copy(V);q.copy(rig.quaternion).multiply(Q.setFromAxisAngle(Z,s.roll));return cam.aspect<1?Math.min(92,s.fov*1.5):s.fov;
    },
    shake:()=>quake,
    hud(K,root_,show){
      if(mode==='lobby')return show('<div class="sh-panel"><b class="sh-head">The show starts in '+Math.max(0,Math.ceil(wait))+'</b><small>'+[...joined.keys()].map(id=>id===me()?'You':name(id)).join(', ')+(joined.size>1?' are':' are')+' on the stage. Friends who walk in before then are on your team.'+([...joined.keys()].sort()[0]===me()?'<br>'+K.use+' to start now':'')+'</small></div>');
      if(G.phase==='fate'&&T&&done>=0){const TT=TRIALS[G.fate];show(trialHtml(TT,K));if(root_?.querySelector)trialLive(root_,T,TT);return}
      if(seat){show(seatHtml(seat.G,K));const f=root_?.querySelector?.('[data-fuse]');if(f)f.style.width=(100-100*seat.G.k/seat.G.each).toFixed(0)+'%';return}
      const lim=LIMIT[G.phase];show(G.phase==='fate'?'<div class="sh-panel"><small>'+(done<0?T?.won?'You made it. Waiting for the others.':'Down you go. Waiting for the others.':'You are watching from your seat.')+'</small></div>':showHtml(G,{me:mine(),mine:myTurn(),sel,typed,line:said,emote:emotes.get(me())??4,K,left:myTurn()&&lim?lim-G.t:0}));
    },
    /** Where a friend is, if the show says so: 'hide' while the stage has its own likeness of them. */
    peer:id=>mode==='show'&&G.players.some(p=>p.id===id)?!(G.phase==='fate'&&playing(G,1).some(p=>p.id===id)&&!G.lost.includes(id)&&!G.saved.includes(id))?'hide':'':'',
    test:{set:q=>{Object.assign(G,q);key=''},push,begin:i=>{G.fate=i;G.phase='fate';G.t=0;G.n++}},
    clear(){listen(false);view.clear()},
  };
}
const E=new THREE.Euler(),E3=new THREE.Vector3(),wobble=t=>0.03*Math.sin(t*3.1);
