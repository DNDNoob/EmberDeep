// node tools/carnival_test.mjs [rules|solo|mp]
// The carnival door room: the games' rules played headless by bots, a visit in the browser with real key presses (buying coins, playing
// every game through, pies, the moon, the purse on disk, both ways out), and two players visiting together through the door invitation.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {GAMES,GAME_IDS,CLAW,SKEE,STRIKER,HANG,PIGS,HOLLER,clawRolls,onTop,restock,skeeSpot,skeeZone,offBeat} from '../src/carnival/rules.js';
import {BULL,CANNON,cannon,POLE,greasy,BUMP} from '../src/carnival/rules-yard.js';
import {DUNK,HALL,hallMap,KNIFE,knifeAt,RANGE,tins,bounceOff} from '../src/carnival/rules-row.js';
import {FORTUNES} from '../src/carnival/fortunes.js';
import {WALL,LEDGE,wallHolds,routeUp} from '../src/carnival/climb.js';
import {PUSH,TREASURE,newBed} from '../src/carnival/pusher.js';
import {blocked} from '../src/carnival/pies.js';
import {normalizePurse,pigChance,betLimit,PRIZES,SNACKS,MAX_BET} from '../src/carnival/purse.js';
import {BOOTHS,STROLLS,collide,stand,stationAt,facing,throughGate,GATES,START} from '../src/carnival/layout.js';
import {mulberry32} from '../src/lib/rng.js';

const only=process.argv[2];let fails=0;
const ok=(v,what)=>{console.log((v?'ok   ':'FAIL ')+what);if(!v)fails++};

// ---- rules ------------------------------------------------------------------------------------------------------------------------
if(!only||only==='rules'){
  const idle=()=>({ax:0,ay:0,mx:0,my:0,turn:0,up:false,down:false,hit:false,hold:false,left:false,right:false,mash:0}),dt=1/60;
  const run=(id,bot,seed,ctx,max=900)=>{const r=mulberry32(seed),G=GAMES[id].start(r,ctx);let ax=0,ay=0;for(let n=0;!G.over&&n<60*max;n++){const I=Object.assign(idle(),bot(G,n));I.left||=I.ax<-0.5&&ax>=-0.5;I.right||=I.ax>0.5&&ax<=0.5;I.up=I.ay>0.5&&ay<=0.5;I.down=I.ay<-0.5&&ay>=-0.5;ax=I.ax;ay=I.ay;GAMES[id].step(G,dt,I,r)}return G};
  const facts=[4,0,31,120,9,2].map(n=>({n,say:s=>'"'+s+' things."'}));
  const mash=rate=>{let a=0;return()=>{a+=dt*rate;if(a>=1){a--;return {mash:1}}return {}}};
  const poke=(G,n)=>n%43===0?{hit:true,hold:true}:{ax:Math.sin(n*0.05),ay:Math.cos(n*0.031),hold:n%43<36};
  ok(GAME_IDS.length===29&&GAME_IDS.every((id,i)=>GAMES[id].n===i+1)&&Object.keys(BOOTHS).sort().join()===[...GAME_IDS,'pies'].sort().join(),'twenty-nine games, a stand for each and one for pies');
  {
    const bad=[];
    for(const id of GAME_IDS)for(let s=1;s<=12;s++){
      const G=run(id,GAMES[id].mash?mash(3+s*0.6):poke,s*77,{pig:1,bet:40,chance:0.3,facts}),n=G.tickets,most={striker:20,hang:100,claw:100,pigs:80,pusher:300,cannon:26}[id]||10;
      if(!G.over||!Number.isInteger(n)||n<0||n>most)bad.push([id,s,n]);
    }
    ok(!bad.length,'every game ends, and pays what it should '+JSON.stringify(bad));
  }
  ok(run('striker',mash(8.2),1).tickets===STRIKER.pay&&run('striker',mash(7.6),1).tickets<=10&&run('striker',mash(1.5),1).tickets===0,'High Striker: 80 presses in 10 s pays 20, less pays 0 to 10');
  ok(run('hang',mash(9),1).tickets===HANG.pay&&run('hang',mash(7.2),1).tickets===0&&run('hang',()=>({}),1).tickets===0,'Dead Hang: all or nothing, and 7 a second is not enough');
  ok(run('sack',mash(8.5),3).tickets===10&&run('sack',mash(4),3).tickets===0,'Sack race: fast wins, slow loses to children');
  {let w=0;for(let s=1;s<=1500;s++){const G=run('pigs',()=>({}),s*13,{pig:2,bet:50,chance:0.66});if(G.win)w++;assert.equal(G.win,G.first===2)}ok(Math.abs(w/1500-0.66)<0.04,'pigs: the odds on the board are the odds')}
  {const G=run('pigs',()=>({}),5,{pig:1,bet:30,chance:1}),L=run('pigs',()=>({}),5,{pig:1,bet:30,chance:0});ok(G.tickets===60&&L.tickets===0&&G.p[1]>=Math.max(...G.p)-1e-9,'pigs: a win doubles the bet, a loss takes it')}
  {const G=run('pigs',G=>({hit:G.phase==='race'&&offBeat(G.t)<0.02}),5,{pig:1,bet:30,chance:0.3}),B=run('pigs',G=>({hit:G.phase==='race'&&offBeat(G.t)>0.4}),5,{pig:1,bet:30,chance:0.3});ok(G.cheers===HOLLER.max&&B.cheers===0,'pigs: hollering on the beat counts, off it does not')}
  ok(Math.abs(pigChance({corn:true,goggles:true,slop:true})-0.66)<1e-9&&betLimit(1000)===MAX_BET&&betLimit(13)===10&&betLimit(3)===0,'pigs: snacks add up, bets stop at 100');
  {
    const right=G=>{const w=G.slot[G.ball];return G.phase==='pick'?w<G.pick?{left:true}:w>G.pick?{right:true}:{hit:true}:{}},wrong=G=>G.phase==='pick'?(G.slot[G.ball]===G.pick?(G.pick?{left:true}:{right:true}):{hit:true}):{};
    ok(run('cups',right,4).tickets===10&&run('cups',wrong,4).tickets===0,'cups: the ball is where it was shuffled to');
  }
  {
    const right=G=>({ay:Math.abs(G.tilt)<0.5?1:0,left:G.need==='A',right:G.need==='D'});
    const G=run('ladder',right,2),N=run('ladder',()=>({ay:1}),2);ok(G.tickets>=6&&N.phase==='done'&&N.tickets<4,'rope ladder: the shouted key rights you, and nobody makes it without ('+G.tickets+', '+N.tickets+')');
  }
  {   // the second street
    ok(run('bull',()=>({}),3).t<8&&run('bull',G=>{const b=G.buck,x=G.x+0.45*G.vx+(b?b.d[0]*0.35:0),z=G.z+0.45*G.vz+(b?b.d[1]*0.35:0);return {ax:Math.abs(x)>0.13?-Math.sign(x):0,ay:Math.abs(z)>0.13?Math.sign(z):0}},3).t>BULL.secs*0.7,'bull: lean against him and stay on; sit there and do not');
    const shoot=(want,seed)=>run('cannon',G=>{const q=G.targets.find(t=>t.id===want);if(G.phase==='aim'){const d=Math.atan2(q.x,-q.z)-G.yaw;return Math.abs(d)<0.02?{hit:true,hold:true}:{ax:Math.sign(d)}}
      if(G.phase==='load')return {hold:G.powder<{net:0.4,pool:0.62,cup:0.8}[want]&&G.lt<1.2};if(G.phase==='fly'){const b=G.b,T=(b.vy+Math.sqrt(b.vy*b.vy+2*CANNON.g*Math.max(0,b.y-0.4)))/CANNON.g;return {ax:Math.max(-1,Math.min(1,(q.x-b.x-b.vx*T-0.5*G.wind*T*T)*2)),ay:Math.max(-1,Math.min(1,-(q.z-b.z-b.vz*T)*2))}}return {}},seed);
    const landed=['net','pool','cup'].map(w=>[1,2,3,4,5].filter(s=>shoot(w,s).score>=CANNON.targets.find(t=>t.id===w).pts).length);ok(landed.every(n=>n>=4)&&shoot('cup',2).tickets>=20&&cannon.aim({yaw:0,pitch:1}).y>1.9,'cannonball: every target can be steered into '+landed);
    const tug=run('tug',G=>G.phase!=='pull'?{}:G.mode==='heave'||G.tell?{ay:-1}:{hit:G.reach>=1},4);ok(tug.won&&tug.tickets>=8&&run('tug',(G,n)=>({hit:n%10===0}),4).tickets===0,'tug of war: dig in, then haul; snatching at it loses');
    const log=run('log',(()=>{let w=0,f=1;return G=>{if(G.phase!=='roll')return {};w+=dt;if(w>1/Math.max(0.8,G.w+G.a*3)){w=0;f=-f;return {ax:f}}return {ax:0}}})(),6);ok(log.tickets===10&&run('log',()=>({}),6).t<8,'log roll: keep step with it and he goes in first');
    const walk=run('rope',G=>{const l=G.birds.filter(b=>!b.off&&b.t>1.5).reduce((a,b)=>a+b.side,0),x=G.tilt+0.5*G.w+0.12*l;return {ax:Math.abs(x)>0.09?-Math.sign(x):0,ay:Math.abs(G.tilt)<0.55?1:0,hit:Math.abs(l)>=2&&G.cool<=0}},5);ok(walk.tickets>=8&&run('rope',()=>({ay:1}),5).tickets<=1,'tightrope: lean against the birds to get across');
    let climbs=0;for(let s=1;s<=20;s++){let a=0,c=0,rest=false;const G=run('pole',G=>{rest=G.arms<(rest?92:12);c+=dt;const up=Math.min(8.9,G.h+0.5);if(c>0.3&&(greasy(G)||greasy(G,up))){for(const d of [1,-1])if(!greasy(G,G.h,(G.side+d+4)%4)&&!greasy(G,up,(G.side+d+4)%4)){c=0;return {ax:d}}}if(rest)return {hold:true};a+=dt*7.5;if(a>=1){a--;return {mash:1}}return {}},s);if(G.tickets===10)climbs++}
    ok(climbs>=10&&POLE.rows===10,'greased pole: dry sides and rests get you to the ham ('+climbs+' of 20)');
    const chase=run('bumper',G=>{const c=G.cars[0],q=G.cars.slice(1).filter(o=>o.cool<=0).sort((a,b)=>Math.abs(Math.hypot(a.x-c.x,a.z-c.z)-3)-Math.abs(Math.hypot(b.x-c.x,b.z-c.z)-3))[0];if(!q)return {ay:1};const d=((Math.atan2(q.x-c.x,-(q.z-c.z))-c.a+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;return {ax:Math.max(-1,Math.min(1,d*3)),ay:1}},7);
    ok(chase.tickets>=6&&run('bumper',()=>({}),7).tickets<=3&&chase.cars.every(c=>Math.abs(c.x)<=BUMP.hw&&c.z<=0&&c.z>=-BUMP.back),'bumper cars: chasing scores, parking does not, and nobody leaves the floor ('+chase.score+')');
    const dunk=run('dunk',G=>{const [x,y]=DUNK.spots[G.spot],dx=x-G.x,dy=y+DUNK.drop-G.y,q=Math.hypot(dx,dy);return G.phase!=='aim'||G.wet>0?{}:q<0.03?{hit:true}:{ax:dx/q,ay:dy/q}},3);ok(dunk.score===DUNK.balls&&run('dunk',G=>G.t<9?{ax:Math.sign(1.25-G.x),ay:Math.sign(1.17-G.y)}:{},3,{},9).yank>0,'dunk tank: a high ball sinks him, and he moves the disc if you stare at it');
    ok(run('mole',G=>{const m=G.up.find(m=>!m.out&&m.t>0.3);if(!m||G.phase!=='go')return {};const dx=m.hole%3-G.hole%3,dy=Math.floor(m.hole/3)-Math.floor(G.hole/3);return dx?{left:dx<0,right:dx>0}:dy?{ay:dy<0?1:-1}:{hit:G.cool<=0&&G.swing<0}},9).score>25,'moles: whacked where they come up');
    const eat=slow=>{let a=0,up=false;return G=>{if(G.phase!=='eat'||G.cough>0)return {};up=G.air<(up?0.95:0.2);if(up)return {ay:-1};if(G.mouth>=0.88)return {hit:G.gulp<=0};a+=dt*slow;if(a>=1&&G.gulp<=0){a--;return {mash:1}}return {}}};ok(run('eat',eat(9),2).tickets===10&&run('eat',(G,n)=>({mash:n%8===0?1:0}),2).tickets<=3,'pie eating: chew, swallow, breathe; just mashing chokes');
    let ways=0;for(let s=1;s<=60;s++){const G=GAMES.hall.start(mulberry32(s));if(hallMap(G.g,G.ex,G.ey)[1][1]<999&&G.g[G.ey][G.ex]===0)ways++}ok(ways===60,'hall of mirrors: there is always a way out');
    const out=run('hall',(()=>{let t=null;return G=>{const c=HALL.cell,cx=Math.floor(G.x/c),cy=Math.floor(G.y/c);if(!t||Math.hypot(t[0]-G.x,t[1]-G.y)<0.12){const b=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,q])=>G.g[cy+q]?.[cx+a]===0).sort((p,q)=>G.to[cy+p[1]][cx+p[0]]-G.to[cy+q[1]][cx+q[0]])[0];t=[(cx+b[0]+0.5)*c,(cy+b[1]+0.5)*c]}const d=((Math.atan2(t[0]-G.x,-(t[1]-G.y))-G.yaw+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;return {mx:Math.max(-0.08,Math.min(0.08,d)),ay:Math.abs(d)<0.5?1:0}}})(),4);
    const lost=run('hall',()=>({}),4);ok(out.tickets>=9&&!out.caught&&lost.caught>0&&lost.tickets===0,'hall of mirrors: walk out and win; stand still and he finds you');
    const s=RANGE.steel[1],at=bounceOff(s,s.x,s.y);ok(Math.hypot(at.x-RANGE.bell.x,at.y-RANGE.bell.y)<1e-9&&run('range',G=>{const t=tins(G).filter(q=>!q.down&&Math.abs(q.x)<1.2)[0];return t?{ax:Math.max(-1,Math.min(1,(t.x-G.x)*9)),ay:Math.max(-1,Math.min(1,(t.y-G.y)*9)),hit:Math.hypot(t.x-G.ax,t.y-G.ay)<0.05}:{}},5).score>=10,'gallery: tin falls, and the middle of the steel finds the bell');
    const sure=run('knives',G=>({hit:G.cool<=0&&!G.shot&&['wood','gold'].includes(knifeAt(G,KNIFE.at-(G.turn+G.v*KNIFE.fly)))&&!['her','knife'].includes(knifeAt(G,KNIFE.at-(G.turn+G.v*KNIFE.fly)+0.05))&&!['her','knife'].includes(knifeAt(G,KNIFE.at-(G.turn+G.v*KNIFE.fly)-0.05))}),8);ok(sure.stuck.length>=9&&!sure.yelps,'knife wheel: wait for the wood and she never minds ('+sure.stuck.length+')');
    const know=run('guess',G=>G.phase==='pick'?(G.t>0.2?{hit:true}:G.asks[G.round].right?{left:true}:{right:true}):{},5,{facts});ok(know.tickets===10&&know.asks.every(q=>typeof q.right==='boolean'),'guess your weight: knowing yourself pays');
    ok(FORTUNES.length>=6&&new Set(FORTUNES.map(f=>f.id)).size===FORTUNES.length&&FORTUNES.every(f=>f.line&&f.later&&typeof f.come==='function')&&FORTUNES.some(f=>f.id===run('fortune',()=>({}),3).id),'the fortunes are well formed');
  }
  {   // skee-ball: where you put it is where it scores
    const roll=(x,m)=>run('skee',G=>G.phase==='aim'?Math.abs(x-G.x)<0.02?{hit:true}:{ax:Math.sign(x-G.x)}:G.phase==='power'?{hit:G.mt%2<1&&Math.abs(G.m-m)<0.012}:{},7).balls;
    const mid=h=>[h.x/0.4,(h.y-0.12)/1.32+0.2],right=SKEE.hoops.map(h=>{const [x,m]=h.pts===20?[0.55,0.5]:mid(h);return [h.pts,skeeZone(x,m),roll(x,m).filter(p=>p===h.pts).length]});
    ok(right.every(([p,z,n])=>p===z&&n>=5),'skee-ball: a ball lands in the pocket of the hoop it was rolled into '+JSON.stringify(right));
    ok(roll(0,0.1).every(p=>p===0)&&roll(0.9,0.36).every(p=>p===10)&&Math.abs(skeeSpot(1,0.5).x-0.4)<1e-9,'skee-ball: too soft scores nothing, the open board runs down to 10');
  }
  {   // the claw: careful grabs of a free roll come home, the biggest takes digging and many coins
    const go=(T,rolls,pity,seed)=>run('claw',G=>{if(G.phase!=='move')return {};const dx=T.x-G.x,dy=T.y-G.y;return Math.hypot(dx,dy)<0.006&&Math.hypot(G.ox,G.oy)<0.006&&Math.hypot(G.vx,G.vy)<0.02?{hit:true}:{ax:Math.max(-1,Math.min(1,dx*5)),ay:Math.max(-1,Math.min(1,-dy*5))}},seed,{rolls,pity});
    const coins=(v,s)=>{let rolls=clawRolls(mulberry32(s)),n=0,G;const r=mulberry32(s*7);do{const free=rolls.filter(q=>q.v===v&&!onTop(rolls,q).length),T=free[0]||onTop(rolls,rolls.filter(q=>q.v===v).sort((a,b)=>onTop(rolls,a).length-onTop(rolls,b).length)[0]).sort((a,b)=>b.z-a.z)[0];G=go(T,rolls,Math.min(8,n),s*50+n);rolls=G.rolls;if(G.paid&&G.paid.v!==v)restock(rolls,G.paid.v,r);n++}while(G.tickets!==v&&n<90);return n};
    const mean=v=>{let t=0;for(let s=1;s<=14;s++)t+=coins(v,s);return t/14},small=mean(5),big=mean(100);
    ok(clawRolls(mulberry32(4)).length>=120&&Object.values(CLAW.stock).every(n=>n>=4),'claw: the case is heaped full');
    ok(small>1.05&&small<3&&big>5&&big<40,'claw: a small roll takes a coin or three, the biggest a good many ('+small.toFixed(1)+', '+big.toFixed(1)+')');
    ok(run('claw',(G,n)=>n===5?{hit:true}:{},1).tickets===0&&Object.values(CLAW.sizes).every((s,i,a)=>!i||s.r>a[i-1].r&&s.reach<a[i-1].reach),'claw: nothing for nothing, and bigger rolls slip sooner');
  }
  {
    let stuck=0,side=0,leaps=0;
    for(let s=1;s<=60;s++){const H=wallHolds(mulberry32(s));for(let k=0;k<WALL.ledges;k++){const w=routeUp(H,k*LEDGE);if(!w)stuck++;else{side+=w.filter(m=>Math.abs(m.to.y-m.from.y)<0.2).length;leaps+=w.filter(m=>m.leap).length}}}
    ok(!stuck&&side/60>6&&leaps/60>6,'rock wall: 60 walls all have a way up, with climbing sideways and leaping in it ('+(side/60).toFixed(1)+', '+(leaps/60).toFixed(1)+')');
    const climber=()=>{let path=null,rest=null,wait=0;return G=>{
      if(G.phase==='charge'){const m=G.plan,d=Math.hypot(m.to.x-G.at.x,m.to.y-G.at.y);return {ax:m.dir[0],ay:m.dir[1],hold:G.charge<(d-WALL.leap[0])/(WALL.leap[1]-WALL.leap[0])}}
      if(G.phase!=='hold'){wait=0;return {}}wait+=dt;if(rest!==G.rest){rest=G.rest;path=routeUp(G.holds,rest.y)}
      const m=path.find(q=>q.from===G.at);if(!m)return G.at.type==='ledge'?{ax:-Math.sign(G.at.x)}:{ay:-1};if(wait<0.25||G.at.type!=='crimp'&&G.grip<85)return {};G.plan=m;return {ax:m.dir[0],ay:m.dir[1],hit:m.leap,hold:m.leap}}};
    let top=0,secs=0;for(let s=1;s<=10;s++){const G=run('wall',climber(),s*31);if(G.tickets===10){top++;secs+=G.t}}
    ok(top>=9&&secs/top>150&&secs/top<330,'rock wall: a careful climber tops out in minutes, not seconds ('+top+' of 10, '+Math.round(secs/top)+' s)');
    ok([1,2,3,4,9].every(s=>run('wall',()=>({ay:1}),s).best<60)&&run('wall',()=>({}),9,{},20).phase==='hold','rock wall: just holding W is not a way up, and nothing pulls you off a rest');
  }
  {
    const drop=()=>{let w=0;return()=>{w+=dt;if(w>0.4){w=0;return {hit:true,ax:Math.sin(w)}}return {}}};let bed=newBed(mulberry32(2)),sum=0,most=0;const start=bed.discs.length;
    for(let s=1;s<=30;s++){const G=run('pusher',drop(),s,{bed});sum+=G.tickets;most=Math.max(most,bed.discs.length);if(s===1)ok(G.left===0&&G.shots===PUSH.tokens,'coin pusher: ten coins a go')}
    ok(sum/30>4&&sum/30<16&&most<220&&bed.discs.length>60&&TREASURE.length===5&&start>70,'coin pusher: pays about what it should, and the pile neither empties nor grows forever ('+(sum/30).toFixed(1)+' a go, '+start+' then '+bed.discs.length+' discs)');
    ok(bed.discs.every(d=>Number.isFinite(d.x)&&Math.abs(d.x)<=PUSH.hw+0.1&&d.y<=PUSH.back),'coin pusher: everything stays in the case');
  }
  ok(blocked(-10.2,0.5,15.4)&&blocked(12,1.5,68.2)&&!blocked(12,1.5,54)&&!blocked(-11,1.5,15.4)&&blocked(-13.4,1.5,15.4)&&!blocked(0,1.5,5),'pies stop at counters and back walls, and nowhere else');
  ok(JSON.stringify(run('darts',poke,8))===JSON.stringify(run('darts',poke,8)),'the same dice give the same game');
  {const p=normalizePurse({coins:-4,tickets:12.7,pity:99,snacks:{corn:'x',slop:2},best:{skee:7,'<b>':3},won:[1,'hat']});ok(p.coins===0&&p.tickets===12&&p.pity===8&&p.snacks.corn===0&&p.snacks.slop===2&&p.best.skee===7&&p.pies===0&&!('<b>' in p.best)&&p.won.join()==='hat'&&normalizePurse(null).coins===0,'a damaged save still opens')}
  ok(PRIZES.some(q=>q.id==='tonic'&&q.cost===1000&&q.once)&&PRIZES.every(q=>q.id&&q.name&&q.cost>0&&q.line)&&SNACKS.length===3,'the prize shelf is well formed');
  {
    const bad=[];for(const id of Object.keys(BOOTHS)){const s=stand(id),y=facing(BOOTHS[id]),b={...s};collide(b);if(stationAt(s.x,s.z,Math.sin(y),-Math.cos(y))!==id||Math.hypot(b.x-s.x,b.z-s.z)>0.01)bad.push(id)}
    ok(!bad.length,'every stand can be reached and used '+bad);
    const b={...START};let out=null;for(let i=0;i<400&&!out;i++){b.z+=0.05;collide(b);out=throughGate(b.x,b.z)}
    const e={x:20,z:GATES[1].z};let out2=null;for(let i=0;i<400&&!out2;i++){e.x+=0.05;collide(e);out2=throughGate(e.x,e.z)}
    const w={x:9,z:85};for(let i=0;i<400;i++){w.z+=0.05;collide(w)}
    ok(out===GATES[0]&&out2===GATES[1]&&w.z<90.6&&!throughGate(START.x,START.z),'both gates lead out, the fence does not');
    ok(STROLLS.every(l=>l.length>5),'people have somewhere to stroll');
  }
}

// ---- in the browser ------------------------------------------------------------------------------------------------------------------
if(only==='rules'){console.log(fails?fails+' FAILED':'carnival rules ok');process.exit(fails?1:0)}
const {chromium}=createRequire(import.meta.url)('playwright');
const server=await serve(fileURLToPath(new URL('../',import.meta.url)));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],init=()=>{
  localStorage.setItem('emberdeep.quality','"low"');window.__norender=true;
  window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 0};
  window.tick=(n=1)=>{for(let i=0;i<n;i++)nextFrame(window.clock=(window.clock??performance.now())+1000/60)};
  window.key=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,key:code.replace('Key','').toLowerCase(),bubbles:true}));
  window.tap=(code,n=2)=>{key(code,true);tick(n);key(code,false);tick(1)};
  window.full=0;Element.prototype.requestFullscreen=()=>{window.full++;return Promise.resolve()};
  // stand at a stand and look at it
  window.goTo=id=>{__game.ROOMS.state().goTo(id);tick(3)};
  // play the game that is up with real keys until it ends; returns its state
  // let the short film about the moon run out
  window.sitThrough=()=>{const S=__game.ROOMS.state();let n=0,line='';while(S.film.playing()&&n<60*30){tick(1);n++;line=S.film.line||line}tick(3);return {secs:n/60,line}};
  window.playOut=(max=60*400)=>{
    const S=__game.ROOMS.state(),down={};const hold=(c,on)=>{if(!!down[c]!==!!on){down[c]=on;key(c,on)}};let wait=0,m=0;
    for(let n=0;n<max&&S.game&&!S.game.G.over;n++){
      const {id,G}=S.game;let ax=0,ay=0,hit=false;wait++;
      let held=false;
      if(['striker','hang','sack'].includes(id)){m+=id==='striker'?(window.soft?6:8.6)/60:9.4/60;if(m>=1){m--;hold('KeyF',true)}else hold('KeyF',false)}
      else if(id==='pole'){m+=8/60;if(m>=1){m--;hold('KeyF',true)}else hold('KeyF',false)}
      else if(id==='eat'){m+=8/60;const up=G.air<0.3||down.KeyS&&G.air<0.95;if(up)ay=-1;else if(G.mouth>0.85)hit=wait>2;else if(m>=1){m=0;hold('KeyF',true)}else hold('KeyF',false)}
      else if(id==='log'){m+=Math.max(0.8,G.w+G.a*3)/60;if(m>=1){m=0;window.foot=-(window.foot||1);wait=0}ax=wait<4?window.foot||1:0}
      else if(id==='bull'){const b=G.buck,x=G.x+0.45*G.vx+(b?b.d[0]*0.35:0),z=G.z+0.45*G.vz+(b?b.d[1]*0.35:0);ax=Math.abs(x)>0.13?-Math.sign(x):0;ay=Math.abs(z)>0.13?Math.sign(z):0}
      else if(id==='tug'){if(G.mode==='heave'||G.tell)ay=-1;else hit=G.reach>1&&wait>3}
      else if(id==='rope'){const x=G.tilt+0.5*G.w;ax=Math.abs(x)>0.09?-Math.sign(x):0;ay=Math.abs(G.tilt)<0.55?1:0}
      else if(id==='cannon'){hit=G.phase==='aim'&&wait>20;held=G.phase==='load'&&G.powder<0.4;ay=0}
      else if(id==='bumper'){ay=1;ax=Math.sin(n*0.03)}
      else if(['dunk','mole','range','knives'].includes(id))hit=wait>26;
      else if(id==='guess')hit=G.phase==='pick'&&wait>20;
      else if(id==='hall'){if(n===30)__game.ROOMS.look(120,0);ay=1}
      else if(id==='skee')hit=G.phase==='aim'?wait>10:G.phase==='power'&&G.m>0.66&&G.mt%2<1&&wait>6;
      else if(id==='pusher'){ax=Math.sin(n*0.02);hit=wait>22}
      else if(id==='pigs')hit=G.phase==='race'&&G.first<0&&wait>40;
      else if(['darts','bottles','rings'].includes(id)){
        const b=(G.balloons||[]).filter(b=>b.kind!=='black'&&b.y>0.1&&b.y<0.9)[0],T={darts:b?[b.sx,b.y+0.05]:[0,0.5],bottles:[0,0.14],rings:[0,-0.08]}[id];
        const dx=T[0]-G.x,dy=(T[1]-G.y)*(id==='rings'?-1:1);
        if(['aim','go','wind'].includes(G.phase)){ax=Math.abs(dx)>0.03?Math.sign(dx):0;ay=Math.abs(dy)>0.03?Math.sign(dy):0;if(G.phase==='wind')held=G.wind<0.95;else hit=!ax&&!ay&&wait>15}
      }else if(id==='ducks')hit=G.phase==='aim'&&wait>50;
      else if(id==='claw'&&G.phase==='move'){const t=G.rolls.filter(r=>r.v===5).sort((a,b)=>b.z-a.z)[0],dx=t.x-G.x,dy=t.y-G.y;ax=Math.abs(dx)>0.012?Math.sign(dx):0;ay=Math.abs(dy)>0.012?-Math.sign(dy):0;hit=!ax&&!ay&&Math.hypot(G.ox,G.oy)<0.02}
      else if(id==='cups'&&G.phase==='pick'){const w=G.slot[G.ball];if(wait>8){if(w<G.pick)ax=-1;else if(w>G.pick)ax=1;else hit=true;if(ax)wait=0}}
      else if(id==='ladder'){ay=Math.abs(G.tilt)<0.5?1:0;if(G.need&&wait>7){ax=G.need==='A'?-1:1;wait=0}}
      else if(id==='wall')ay=1;
      hold('KeyA',ax<0);hold('KeyD',ax>0);hold('KeyW',ay>0);hold('KeyS',ay<0);if(hit)wait=0;hold('KeyE',hit||held);tick(1);
    }
    for(const c in down)hold(c,false);tick(2);const g=S.game;return g&&{id:g.id,over:g.G.over,tickets:g.G.tickets,line:g.G.line};
  };
  window.purse=()=>JSON.parse(localStorage.getItem('emberdeep.room.carnival')||'null');
};
const start=async(page,seed)=>{
  await page.goto(server.url+'index.html?intro=0');await page.waitForFunction(()=>window.__game?.genFloor,null,{timeout:90000});
  const s=await page.evaluate(()=>{for(let i=0;i<900;i++)if(__game.genFloor('CN'+i,1).sdoors.some(d=>d.kind==='carnival'))return 'CN'+i;return ''});
  await page.evaluate(s=>{__game.startRun(s,1,true)},s);
  for(let i=0;i<200;i++){if(await page.evaluate(()=>{tick(2);return __game.state==='play'}))break;await page.waitForTimeout(40)}
  return s;
};
const enter=async page=>{
  await page.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}const d=g.F.sdoors.find(d=>d.kind==='carnival');Object.assign(g.P,{x:d.tx+.5,z:d.ty+.5,yaw:Math.atan2(d.dz,d.dx)});g.onTileChange();tick(1);g.sdoorOpen(d)});
  for(let i=0;i<200;i++){if(await page.evaluate(()=>{tick(2);return __game.state==='room'&&__game.ROOMS.kind==='carnival'}))return true;await page.waitForTimeout(40)}
  return false;
};
try{
  if(!only||only==='solo'){
    const page=await browser.newPage({viewport:{width:900,height:560}});page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(init);
    await page.addInitScript(()=>{localStorage.setItem('emberdeep.wallet','1000')});
    const ev=(f,a)=>page.evaluate(f,a);
    ok(await start(page),'a floor-1 seed has the striped door');
    ok(await ev(()=>{const d=__game.F.sdoors.find(d=>d.kind==='carnival');return d&&!!__game.ROOMS}),'the door stands in the maze');
    ok(await enter(page),'walking through it opens the carnival');
    let r=await ev(()=>{tick(60);const S=__game.ROOMS.state();return {z:S.walker.b.z,people:S.crowd.people.length,clowns:S.crowd.clowns.length,rides:S.ground.rides.length,hud:document.getElementById('roomHud').textContent}});
    ok(r.z>84&&r.people>=25&&r.clowns>=4&&r.rides>=2&&/0 coins/.test(r.hud),'arrive at the gate: people, clowns, running coasters, an empty purse '+JSON.stringify(r));
    r=await ev(()=>{const S=__game.ROOMS.state(),a=S.ground.rides.map(q=>q.userData.where(S.t).p.toArray());tick(90);return S.ground.rides.map((q,i)=>{const p=q.userData.where(S.t).p;return Math.hypot(p.x-a[i][0],p.y-a[i][1],p.z-a[i][2])})});
    ok(r.every(d=>d>2),'the coasters are running '+r.map(d=>d.toFixed(1)));
    r=await ev(()=>{goTo('darts');tap('KeyE');return {game:!!__game.ROOMS.state().game,hud:document.getElementById('roomHud').textContent}});
    ok(!r.game,'no coin, no game');
    r=await ev(()=>{const S=__game.ROOMS.state(),g0=__game.wallet;S.put(0,16.9,0);tick(3);tap('KeyE');const open=S.panel;tap('ArrowDown');tap('KeyE');tap('KeyE');tap('KeyE');tap('KeyE');const q=purse();tap('ArrowDown');tap('KeyE');const spent=g0-__game.wallet,b=purse();tap('KeyQ');return {open,coins:q?.coins,tickets:b.tickets,spent,closed:!S.panel}});
    ok(r.open==='tickets'&&r.coins===20&&r.tickets===10&&r.spent===450&&r.closed,'the ticket booth: 20 gems a coin, 10 tickets for 50 '+JSON.stringify(r));
    await ev(()=>{__game.ROOMS.state().purse.coins=60;__game.ROOMS.state().saveNow()});
    for(const id of ['striker','pusher','skee','darts','bottles','ladder','ducks','hang','claw','rings','wall','cups','sack','bull','cannon','tug','log','rope','pole','bumper','dunk','mole','eat','range','knives','guess','fortune','hall']){
      r=await ev(id=>{const S=__game.ROOMS.state(),a=purse();goTo(id);const at=S.at;tap('KeyE');const on=S.game?.id,mode=__game.ROOMS.controlMode();window.soft=id==='striker';const g=playOut(id==='wall'?60*60:undefined);window.soft=false;tick(60);let q=purse();if(!g?.over){tap('KeyQ');q=purse()}const gain=q.tickets-a.tickets,paid=a.coins-q.coins;if(S.game)tap('KeyQ');return {at,on,mode,g,gain,paid,away:!S.game,y:S.walker.b.y,full:window.full}},id);
      ok(r.at===id&&r.on===id&&r.mode==='table'&&r.paid===1&&r.away&&r.y===0&&!r.full&&(id==='wall'||r.g?.over&&r.gain===r.g.tickets),GAMES[id].name+' plays through: '+r.gain+' tickets'+(r.g?.line?' ('+r.g.line+')':'')+(r.full?' FULLSCREEN':''));
      if(id==='hang')ok(r.gain===100,'a minute on the bar pays 100');
    }
    r=await ev(()=>{const S=__game.ROOMS.state(),a=purse();goTo('pigs');tap('KeyE');const open=S.panel;tap('ArrowDown');tap('ArrowRight');tap('ArrowRight');for(let i=0;i<4;i++)tap('ArrowDown');tap('KeyE');const on=S.game?.id,b=purse(),bet=S.game?.G.bet;playOut();const win=S.game?.G.win;tick(60);const q=purse();tap('KeyQ');return {open,on,bet,win,took:a.tickets-b.tickets,got:q.tickets-b.tickets}});
    ok(r.open==='pigs'&&r.on==='pigs'&&r.bet===35&&r.took===35&&r.got===(r.win?70:0),'Pork Chop Speedway takes the bet and pays double or nothing '+JSON.stringify(r));
    r=await ev(()=>{const a=purse();goTo('skee');tap('KeyE');tick(30);const pose=__game.ROOMS.partyPose(),snap=JSON.stringify(__game.ROOMS.snap()).length;tap('KeyQ');tick(40);tap('KeyF');return {left:!__game.ROOMS.state().game,coin:a.coins-purse().coins,full:window.full,pose:pose.every(Number.isFinite),snap,ach:['carnival','carnivalHang'].map(k=>!!__game.ACH[k])}});
    ok(r.left&&r.coin===1&&r.full===1&&r.pose&&r.snap<400&&r.ach.every(Boolean),'you can step away any time, and F is fullscreen again '+JSON.stringify(r));
    r=await ev(()=>{
      const S=__game.ROOMS.state(),g=__game,tonic=()=>JSON.parse(localStorage.getItem('emberdeep.up')||'{}').tonic|0,a=tonic(),card=n=>[...document.querySelectorAll('.carn-grid [data-room-choice]')].findIndex(b=>b.textContent.includes(n));S.put(0,16.9,0);tick(2);tap('KeyE');for(let i=0;i<3;i++)tap('ArrowDown');tap('KeyE');const open=S.panel,cards=document.querySelectorAll('.carn-grid [data-room-choice]').length,i=card('Strongman');
      const at=i=>{S.sel=i;S.choose(i);tick(2)};S.purse.tickets=999;at(i);const poor=tonic();S.purse.tickets=1003;S.sel=0;S.choose(i);const looked=tonic();S.choose(i);const rich=tonic(),left=purse().tickets;S.purse.tickets=5000;at(i);const again=S.purse.tickets;
      const n=card('Cotton');for(let k=0;k<11;k++)at(n);const candy=g.PZ.count('candy');at(card('Clown nose'));at(card('Straw boater'));at(card('Rubber mallet'));at(card('Goldfish'));at(card('Goldfish'));tick(70);
      const pics=[...document.querySelectorAll('.carn-grid img')].filter(i=>i.src.length>400).length;tap('KeyQ');return {a,open,cards,poor,looked,rich,left,again,candy,wear:g.PZ.bits(),mallet:!!g.smith.own.mallet,fish:g.PZ.S.fish,paid:5000-S.purse.tickets,pics,cross:document.getElementById('roomCross').style.visibility};
    });
    ok(r.open==='prizes'&&r.cards===21&&r.pics===21&&r.a===0&&r.poor===0&&r.looked===0&&r.rich===1&&r.left===3&&r.again===5000,'the prize shelf: 21 pictures, a first look costs nothing, 1000 tickets buys the tonic once '+JSON.stringify(r));
    ok(r.candy===9&&r.mallet&&r.fish?.water===1&&(r.wear&3)===3&&r.paid===9*25+120+175+300+50,'prizes land in your pocket up to what it holds, and hats go straight on');
    r=await ev(()=>{const R=__game.R,q=R.fortune&&{...R.fortune};return {q,d:R.depth}});
    ok(r.q&&r.q.depth>r.d,'the fortune waits in the run for a later floor '+JSON.stringify(r));
    r=await ev(()=>{   // pies: buy three, throw one at a stroller, one at a clown
      const S=__game.ROOMS.state(),a=purse();goTo('pies');const at=S.at;tap('KeyE');const got=purse().pies,paid=a.coins-purse().coins;
      const face=(p,d)=>{S.put(p.x+Math.sin(p.ry)*d,p.z+Math.cos(p.ry)*d);S.yaw=Math.atan2(p.x-S.walker.b.x,-(p.z-S.walker.b.z));S.pitch=0.02};
      const p=S.crowd.people.find(p=>p.watch&&p.o.role==='goer'&&p.watch!=='wall');face(p,-2);tick(1);S.at='';tap('KeyQ');for(let i=0;i<60&&!p.anger;i++)tick(1);tick(2);const hit=p.anger>0&&p.cream>0&&p.cross;
      const c=S.crowd.clowns[1];face(c,3);tick(1);tap('KeyE');for(let i=0;i<60&&!c.anger;i++)tick(1);const clown=c.anger>0;let back=false;for(let i=0;i<400&&!back;i++){tick(1);back=!!document.querySelector('.carn-cream')}tick(260);
      return {at,got,paid,hit,clown,back,clean:!document.querySelector('.carn-cream'),left:purse().pies,calm:!S.crowd.mood()};
    });
    ok(r.at==='pies'&&r.got===3&&r.paid===1&&r.hit&&r.clown&&r.back&&r.clean&&r.left===1&&r.calm,'pies: three for a coin, people mind, and clowns throw them back '+JSON.stringify(r));
    r=await ev(()=>{const S=__game.ROOMS.state(),a=purse();goTo('striker');const whole=!S.ground.moonGone();tap('KeyE');playOut();const on=S.film.playing(),bars=!!document.querySelector('.carn-bars');const f=sitThrough(),q=purse();tick(5);const card=document.getElementById('roomHud').textContent;tap('KeyQ');tick(30);goTo('darts');const darts=document.getElementById('roomHud').textContent;S.rain(0);let fell=0;const snd=S.meteorAt;S.put(2,50,0);snd(2,50.6);for(let i=0;i<200;i++){tick(1);fell=Math.max(fell,S.walker.b.y)}return {whole,on,bars,fell,...f,gone:S.ground.moonGone(),mood:S.crowd.mood(),all:S.crowd.people.every(p=>p.cross),gain:q.tickets-a.tickets,card:/\+20 tickets/.test(card),hud:darts,ach:!!__game.ACH.carnivalStriker}});
    ok(r.whole&&r.on&&r.bars&&r.secs>10&&r.secs<22&&r.line==="What's wrong with you?"&&r.gone&&r.gain===20&&r.card&&r.ach,'80 presses: the puck takes out the moon, and the man has something to say '+JSON.stringify(r));
    ok(r.fell>0.5,'pieces of it come down, and a near miss throws you ('+r.fell.toFixed(1)+' m)');
    ok(r.mood&&r.all&&/pointed away from the sky/.test(r.hud),'and everybody is mad at you');
    r=await ev(()=>{const S=__game.ROOMS.state(),b=S.walker.b,was=purse();S.put(0,88,Math.PI);key('KeyW',true);for(let i=0;i<200&&__game.state==='room';i++)tick(1);key('KeyW',false);tick(3);return {state:__game.state,hud:document.getElementById('roomHud').textContent,coins:was.coins,kept:purse().coins}});
    ok(r.state==='play'&&!r.hud&&r.coins===r.kept,'walking out of the gate goes back to the maze with the purse kept');
    await ev(()=>{__game.F.sdoors.find(d=>d.kind==='carnival').used=false});
    ok(await enter(page)&&await ev(()=>{tick(20);const S=__game.ROOMS.state(),r=!S.ground.moonGone()&&!S.crowd.mood()&&!S.film.playing();S.put(0,88,Math.PI);key('KeyW',true);for(let i=0;i<200&&__game.state==='room';i++)tick(1);key('KeyW',false);tick(3);return r}),'next visit the moon is back and nobody remembers');
    r=await ev(()=>{__game.previewRoom('carnival',3);tick(5);const S=__game.ROOMS.state(),w=__game.wallet;S.start('darts');playOut();tick(5);const calm=!S.crowd.mood()&&!S.ground.moonGone(),same=__game.wallet===w;S.stop();S.put(25.5,-14.5,Math.PI/2);tick(2);tap('KeyE');tick(3);return {same,calm,state:__game.state,coins:purse().coins}});
    ok(r.same&&r.calm&&r.state==='play'&&r.coins>=0,'a preview is practice only, and the east gate leads out too');
    await page.close();
  }
  if(!only||only==='mp'){
    const context=await browser.newContext({viewport:{width:640,height:360}});await context.addInitScript(init);const pages=[];
    const open=async(q='')=>{const p=await context.newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.message));await p.goto(server.url+'index.html?intro=0&net=local'+q);await p.waitForFunction(()=>window.__game?.hub,null,{timeout:90000});return p};
    const until=async(label,cond)=>{for(let i=0;i<260;i++){const r=await Promise.all(pages.map(p=>p.evaluate(s=>{tick(6);return Function('return ('+s+')')()(__game)},cond.toString())));if(r.every(Boolean))return true;await new Promise(q=>setTimeout(q,60))}console.log('timed out: '+label);return false};
    const host=await open();await until('lobby',g=>g.hub.lobbyReady);
    const code=await host.evaluate(()=>{document.getElementById('hostBtn').click();return __game.MP.code}),guest=await open('&room='+code);
    await until('connect',g=>g.hub.lobbyReady&&g.MP.peers.size===1&&(g.MP.host||g.MP.hostId));
    await Promise.all(pages.map(p=>p.evaluate(()=>{__game.hub.place(0,-8.6,0,0);tick()})));
    await host.evaluate(()=>{tap('KeyE');const seed=document.getElementById('seedIn');for(let i=0;i<900;i++)if(__game.genFloor('CN'+i,1).sdoors.some(d=>d.kind==='carnival')){seed.value='CN'+i;break}document.getElementById('liftDestination').requestSubmit()});
    ok(await until('floor 1',g=>g.state==='play'&&g.R.depth===1&&[...g.MP.peers.values()].every(p=>p.run&&p.d===1)),'both players reach floor 1');
    await host.evaluate(()=>{const g=__game;for(const s of g.F.shades){s.x=s.z=-99;s.dead=true}const d=g.F.sdoors.find(d=>d.kind==='carnival');Object.assign(g.P,{x:d.tx+.5,z:d.ty+.5,yaw:Math.atan2(d.dz,d.dx)});g.onTileChange();tick(1);g.sdoorOpen(d)});
    await host.evaluate(()=>document.getElementById('doorPartyInvite').click());
    await guest.locator('#doorPartyJoin').click();
    ok(await until('inside',g=>g.state==='room'&&g.ROOMS.kind==='carnival'),'the usual invitation brings a friend in');
    await host.evaluate(()=>{const S=__game.ROOMS.state();S.put(2,24,0)});
    ok(await until('see',g=>{window.__norender=false;tick(1);window.__norender=true;return g.ROOMS.peerAvatars().some(a=>a.visible)}),'friends see each other on the midway');
    await guest.evaluate(()=>{const S=__game.ROOMS.state();S.purse.coins=3;goTo('striker');tap('KeyE');if(S.panel==='duel')tap('KeyE');window.won=playOut();tick(5);sitThrough()});
    await host.evaluate(()=>{window.heard=0;const S=__game.ROOMS.state(),f=S.partyInput;S.partyInput=(...a)=>{window.heard++;f(...a)}});
    const w=await guest.evaluate(()=>({t:window.won?.tickets,moon:__game.ROOMS.state().ground.moonGone()}));
    ok(w.moon&&await until('moon',g=>g.ROOMS.state().ground.moonGone()),'when a friend shoots down the moon, it is gone for you too');
    ok(!await host.evaluate(()=>__game.ROOMS.state().crowd.mood()),'but nobody blames you');
    await guest.evaluate(()=>{const S=__game.ROOMS.state();if(S.game){tick(60);tap('KeyE')}window.won=playOut();tick(5)});
    ok(w.t===20&&await until('heard',g=>g.MP.host?window.heard>0:true),'a friend\'s big win rings out for everyone');
    await guest.evaluate(()=>{const S=__game.ROOMS.state();if(S.game)S.stop();S.purse.pies=2;S.put(2,20,Math.PI*0);tick(5)});await host.evaluate(()=>{const S=__game.ROOMS.state();if(S.game)S.stop();S.put(2,17.5,0);tick(5)});
    await until('close',g=>true);await until('close',g=>true);await guest.evaluate(()=>{const S=__game.ROOMS.state();S.yaw=0;S.pitch=0;for(const p of S.crowd.people)if(Math.hypot(p.x-2,p.z-19)<2.5)p.x=p.z=999;tick(1);S.throwPie();tick(40)});
    let pied=false;for(let i=0;i<30&&!pied;i++){pied=await host.evaluate(()=>{tick(3);return !!document.querySelector('.carn-cream')});await new Promise(q=>setTimeout(q,40))}
    ok(pied,'a pie thrown at a friend lands on their screen');
    // the host takes the seat over the water; the guest throws
    await host.evaluate(()=>{const S=__game.ROOMS.state();goTo('dunk');S.sit();tick(40)});await until('seated',g=>true);await until('seated',g=>true);
    const asked=await guest.evaluate(()=>{const S=__game.ROOMS.state();S.purse.coins=3;goTo('dunk');tap('KeyE');const open=S.panel;tap('KeyE');return {open,on:S.game?.id}});
    await guest.evaluate(()=>{const S=__game.ROOMS.state(),G=S.game.G;for(let i=0;i<400&&!G.score;i++){if(G.phase==='aim'){G.x=G.tx;G.y=G.ty+0.42;tap('KeyE')}tick(4)}});
    let wet=false;for(let i=0;i<40&&!wet;i++){wet=await host.evaluate(()=>{tick(3);const S=__game.ROOMS.state();return S.walker.b.y<0.4});await new Promise(q=>setTimeout(q,40))}
    ok(asked.open==='dunk'&&asked.on==='dunk'&&wet,'a friend on the seat of the dunk tank gets dunked '+JSON.stringify(asked));
    await host.evaluate(()=>{tick(200);tap('KeyQ');tick(5)});ok(await host.evaluate(()=>__game.ROOMS.state().walker.b.y===0&&__game.ROOMS.controlMode()==='walk'),'and can climb down again');
    await guest.evaluate(()=>{const S=__game.ROOMS.state();if(S.game)S.stop()});
    const own=await Promise.all(pages.map(p=>p.evaluate(()=>__game.ROOMS.state().purse.tickets)));
    ok(own[0]===0&&own[1]>=40,'each player keeps their own tickets '+own);
    await guest.evaluate(()=>{const S=__game.ROOMS.state();S.stop();S.put(0,90,Math.PI);key('KeyW',true);tick(60);key('KeyW',false)});
    const st=await Promise.all(pages.map(p=>p.evaluate(()=>{tick(6);return __game.state})));
    ok(st[0]==='room'&&st[1]==='play','one can leave while the other stays '+st);
    await context.close();
  }
  ok(!errors.length,'no page errors '+errors.slice(0,3).join(' | '));
}finally{await browser.close();server.close()}
console.log(fails?fails+' FAILED':'carnival ok');
process.exit(fails?1:0);
