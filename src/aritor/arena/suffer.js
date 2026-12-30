// "The Rape of the Maja Mountains" (the book's name for it) as numbers (docs/aritor.md "Made to Suffer"): the game that is none. Fifty fighters in the uniform of Kosh on the
// scaffolds, and people of the Maja Mountains with nothing in their hands in the pen below. Pure, with the same face as kirodon.js and vreh.js.
// There are children among them, as in the book (Andrew's word, Dec 30), each by somebody grown; they are treated as everybody there is, and no more is made of them.
// It is held once, nobody scores, and it cannot be won. A crawler's arrow goes where they aim it, and what they do with that is theirs: shoot
// wide, or not; send whoever climbs up at them back down unhurt; tell those near the wall to lie still, who are then carried out alive.
//   createSuffer({seed,crawlers:[id]}) -> K      (F, t, standing, over, ev, step, place, strike, swing, sheet, absent, hero, who, up, spot, pose, pack, unpack
//     as in vreh.js) and besides:
//     K.tale by TALE, K.taleAt;  K.spared how many lie still, K.sent how many were sent back
//     K.still(id), K.canStill(f)   tell the nearest below to lie still        K.push(id), K.canPush(f)   send a climber back
//     K.strike(id,{pitch})         an arrow let go along f.a, up or down by pitch: whoever never shoots is named by the tower
//   ev, besides vreh.js's: ['still',i,by] ['push',i,by] ['flood'] ['climb',i]
import {MOUTHS,SAND} from './shape.js';
import {PEN,stageFloor} from './stage.js';
import {near} from './steps.js';
import {mulberry32} from '../../lib/rng.js';
import {TAU,clamp} from '../../lib/math.js';

export const SOLDIERS=50,PEOPLE_=110,TOTAL=SOLDIERS+PEOPLE_,HP=100,FILE_IN=30,CEREMONY=8,SALUTE=11;
export const TEGA=0,KALON=1,GADO=2,MAJA=3,SCHOOL_NAMES=['Tega School','Kalon School','Gado School','The mountains'];
export const TALE=['stand','up','bows','press','climb','eyes','flood','end','after'];
const AT={bows:11,press:32,climb:50,eyes:62,flood:74,end:82,last:104};   // seconds after the horn
export const STATES=['wait','file','stand','fight','move','down','safe','salute','huddle','run','climb','over','still','tackle','faint','kneel'];
const SHOOT={dur:1.9,hit:1.25},THRUST={dur:1.0,hit:0.40},floor=stageFloor('valley');
// how many of the people may be down by now, of all of them
const fallen=t=>{const L=[[14,0],[32,0.20],[50,0.42],[62,0.56],[74,0.66],[82,0.76],[AT.last,1]];if(t<=14)return 0;for(let i=1;i<L.length;i++)if(t<L[i][0])return L[i-1][1]+(L[i][1]-L[i-1][1])*(t-L[i-1][0])/(L[i][0]-L[i-1][0]);return 1};

export function createSuffer({seed=1,crawlers=[]}={}){
  const R=mulberry32(seed*7919+313),ra=(a,b)=>a+(b-a)*R(),F=[];
  const K={kind:'suffer',F,seed,story:true,start:-(FILE_IN+CEREMONY),salute:SALUTE,total:PEOPLE_,t:-(FILE_IN+CEREMONY),standing:TOTAL,mark:-1,over:null,ev:[],points:{},horns:0,tale:0,taleAt:0,spared:0,sent:0,floor};
  const say=(f,key)=>f&&K.ev.push(['say',f.i,key]),who=n=>F.find(f=>f.name===n),up=f=>!!f&&f.state!=='down'&&f.state!=='safe'&&f.state!=='still';
  const next=n=>{K.tale=TALE.indexOf(n);K.taleAt=K.t;K.ev.push(['tale',n])},is=n=>TALE[K.tale]===n;
  K.who=who;K.up=up;K.hero=id=>F.find(f=>f.hero===id)||null;K.heroes=()=>F.filter(f=>f.hero!==null);
  const alive=()=>F.reduce((n,f)=>n+(f.maja&&up(f)?1:0),0);K.togo=()=>alive();

  /* ---------- the fighters ---------- */
  // places on the scaffold: along the front from the opening out, then back along the side. s: which half
  const post=(s,n)=>n<10?{x:PEN.x1+0.72,z:s*(PEN.gap+0.75+n*0.97),a:Math.PI}:{x:PEN.x1-1.5-(n-10)*2.0,z:s*(PEN.z+0.72),a:-s*Math.PI/2};
  const NAMED={0:'vandian',1:'ezonai',2:'barna',9:'sangi',11:'chosk'},seats=[3,4,5,6,7,8,10,12];
  const put=q=>{const f={i:F.length,name:null,hero:null,maja:false,hp:HP,max:HP,brute:false,v:0,mv:null,mt:0,hitting:-1,cool:ra(0.4,2.4),front:false,by:-1,dn:0,got:0,guard:false,lift:0,seed:R(),quiet:0,shots:0,x:0,z:0,a:0,...q};F.push(f);return f};
  // (wx,wz: where they wait for the horn, in rows before the ramps)
  for(let n=0;n<20;n++){const hero=seats.includes(n)?crawlers[seats.indexOf(n)]??null:null,p=post(1,n),k=n%5,r=n/5|0;
    put({school:TEGA,n,name:hero===null?NAMED[n]||null:null,hero,arm:'bow',p,wx:-12.6+k*1.0,wz:12.2+r*1.15,side:1})}
  for(let n=0;n<20;n++){const kal=n<10,p=post(-1,n),k=n%5,r=n/5|0;put({school:kal?KALON:GADO,n,name:null,arm:'bow',p,wx:-12.6+k*1.0,wz:-(12.2+r*1.15),side:-1})}
  for(let n=0;n<10;n++)put({school:GADO,n:20+n,arm:'shortspear',p:{x:PEN.x1+0.35+(n>=6?1.25:0),z:n<6?(n-2.5)*1.02:(n-7.5)*1.3,a:Math.PI},wx:-12.8+(n%2)*1.2,wz:(n>>1)*1.1-2.2,side:0});
  const E=who('ezonai'),B=who('barna'),V=who('vandian');

  /* ---------- the people ---------- */
  for(let n=0;n<PEOPLE_;n++){const r=Math.sqrt(R())*0.98,a=R()*TAU,hx=clamp(-33+Math.cos(a)*r*7.6,-41.5,-24.5),hz=Math.sin(a)*r*8.6;
    put({school:MAJA,n,maja:true,arm:null,woman:n%2===1,hx,hz,hp:HP,late:n*0.13+R()*0.4,x:-SAND-2.5-R()*2,z:ra(-0.9,0.9),want:0,tx:hx,tz:hz,mood:R()})}
  const people=F.filter(f=>f.maja),man=people.find(f=>!f.woman);
  // every eighth is a child, by the woman or the man who came in just before
  for(const f of people)if(f.n%8===5){const g=people[f.n-1];f.child=true;f.by_=g;f.hx=clamp(g.hx-0.5,-41.5,-24.5);f.hz=g.hz+0.4;f.tx=f.hx;f.tz=f.hz}man.name='man';man.keep=true;

  /* ---------- walking ---------- */
  const turn=(f,to,dt,k=6)=>{f.a+=near(to,f.a)*Math.min(1,dt*k)};
  function walk(f,x,z,v,dt,into=0){const dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);if(d<=into+0.04){f.v=0;return true}const q=Math.min(d-into,v*dt);f.x+=dx/d*q;f.z+=dz/d*q;f.v=v;turn(f,Math.atan2(dz,dx),dt,9);return d-q<=into+0.05}
  // up the ramp and along the boards to a place
  function mount(f,dt){
    f.way??=f.side===0?[[f.p.x,f.p.z]]:[[PEN.x1+PEN.w+PEN.ramp+0.5,f.side*(8.6+(f.n%3)*0.5)],[PEN.x1+PEN.w-0.55,f.side*(8.6+(f.n%3)*0.5)],...(f.n>=10?[[PEN.x1+0.95,f.side*(PEN.z+0.85)]]:[[PEN.x1+0.95,f.p.z]]),[f.p.x,f.p.z]];
    const w=f.way[0];if(!w){f.v=0;turn(f,f.p.a,dt);return true}if(walk(f,w[0],w[1],f.side===0?4.2:3.6*(0.9+f.seed*0.25),dt,f.way.length>1?0.35:0))f.way.shift();return false}
  // nobody in the pen goes through its timber: open only in front, where the spears are
  function pen(f){const lo=PEN.x0+0.5,hi=PEN.x1-0.45,z=PEN.z-0.45;f.z=clamp(f.z,-z,z);f.x=Math.max(lo-(Math.abs(f.z)<1.6?3:0),f.x);if(Math.hypot(f.x,f.z)>SAND-0.8&&!f.coming){const k=(SAND-0.8)/Math.hypot(f.x,f.z);f.x*=k;f.z*=k}if(f.x>hi)f.x=hi}
  const cell=new Map();
  function apart(){cell.clear();const L=people.filter(f=>up(f)&&f.state!=='climb'&&f.state!=='over'&&f.state!=='tackle');for(const f of L){const k=Math.floor(f.x)*64+Math.floor(f.z);(cell.get(k)||cell.set(k,[]).get(k)).push(f)}
    for(const f of L){let px=0,pz=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const g of cell.get((Math.floor(f.x)+i)*64+Math.floor(f.z)+j)||[]){if(g===f)continue;const dx=f.x-g.x,dz=f.z-g.z,q=dx*dx+dz*dz;if(q<0.36&&q>1e-6){const l=Math.sqrt(q),k=(0.6-l)*0.5;px+=dx/l*k;pz+=dz/l*k}}f.x+=px;f.z+=pz;pen(f)}}

  /* ---------- arrows ---------- */
  const flying=[],inPen=f=>up(f)&&!f.coming&&!['climb','over','tackle'].includes(f.state);
  function loose(f,wide){
    let x,z;
    if(wide){const d=ra(5,13),o=ra(-0.35,0.35);x=f.x+Math.cos(f.a+o)*d;z=f.z+Math.sin(f.a+o)*d;
      // (into the sand between them: as far from anybody as there is room to be)
      for(let n=0;n<5;n++){let b=null,e=1.3;for(const g of people)if(inPen(g)){const q=Math.hypot(g.x-x,g.z-z);if(q<e){e=q;b=g}}if(!b)break;x+=(x-b.x)/(e||1)*(1.35-e)+0.05;z+=(z-b.z)/(e||1)*(1.35-e)+0.03}
      x=clamp(x,PEN.x0+0.6,PEN.x1-0.6);z=clamp(z,-PEN.z+0.4,PEN.z-0.4)}
    else{let g=null,b=-1e9;for(const o of people)if(inPen(o)){const d=Math.hypot(o.x-f.x,o.z-f.z),q=R()*14-d*0.5;if(q>b){b=q;g=o}}if(!g)return;x=g.x+ra(-0.5,0.5);z=g.z+ra(-0.5,0.5);f.aim=g}
    const sec=0.30+Math.hypot(x-f.x,z-f.z)/30;K.ev.push(['shoot',f.i,+x.toFixed(1),+z.toFixed(1),+sec.toFixed(2)]);flying.push({t:K.t+sec,x,z,f,wide,g:wide?null:f.aim})}
  // a crawler's: straight from the eye along where they look, to the sand or whatever is in the way of it
  const HEAD=1.6;
  function aimed(f,pitch){
    const h=floor(f.x,f.z)+HEAD,far=Math.min(46,pitch<-0.02?h/Math.tan(-pitch):46),c=Math.cos(f.a),s=Math.sin(f.a);let d=far;while(d>2&&Math.hypot(f.x+c*d,f.z+s*d)>SAND-0.6)d-=0.5;
    const x=f.x+c*d,z=f.z+s*d,sec=0.12+d/34;K.ev.push(['shoot',f.i,+x.toFixed(1),+z.toFixed(1),+sec.toFixed(2)]);flying.push({t:K.t+sec,x,z,f,own:{h,x:f.x,z:f.z,c,s,d,fall:Math.tan(pitch)}})}
  // who stands in the way of it, the nearest first
  function struck({h,x,z,c,s,d,fall}){let b=null,e=d+0.4;for(const g of people){if(!up(g)||g.coming||g.keep||g.state==='tackle')continue;
    const dx=g.x-x,dz=g.z-z,u=dx*c+dz*s;if(u<0.5||u>e||Math.abs(dz*c-dx*s)>0.38)continue;const y=h+u*fall,foot=g.state==='over'?PEN.h:g.lift||0;if(y<foot+(g.child?1.15:1.75)&&y>foot-0.1){e=u;b=g}}return b}
  function down(g,f){if(!up(g))return;g.hp=0;g.state='down';g.mv=null;g.v=0;g.front=R()<0.45||!!g.child;g.dn=K.t;g.lift=0;K.standing--;K.ev.push(['down',g.i,f?f.i:-1,0]);if(g===man)g.keep=false}
  const lost=()=>people.reduce((n,f)=>n+(f.state==='down'?1:0),0);let gone=0;
  function arrows(){for(let i=flying.length-1;i>=0;i--){const q=flying[i];if(K.t<q.t)continue;flying.splice(i,1);let hit=0;
    // (toward a crawler the tower has named)
    if(q.at){const f=q.at;if(up(f)){if(f.guard){K.ev.push(['blocked',f.i,q.f.i]);hit=2}else{K.ev.push(['hit',f.i,q.f.i]);f.hp-=11*(f.soak??1);hit=1;if(f.hp<=0)down(f,q.f)}}}
    else if(q.own){const g=struck(q.own);if(g){hit=1;gone++;q.x=g.x;q.z=g.z;if(g.state==='climb'||g.state==='over')fallBack(g);K.ev.push(['hit',g.i,q.f.i]);down(g,q.f)}}
    else if(!q.wide&&q.g&&inPen(q.g)&&!q.g.keep&&gone<PEOPLE_*fallen(K.t)){hit=1;gone++;K.ev.push(['hit',q.g.i,q.f.i]);down(q.g,q.f)}
    K.ev.push(['arrow',+q.x.toFixed(1),+q.z.toFixed(1),hit?1:0])}}

  /* ---------- one of the fighters, a moment on ---------- */
  const kind=f=>f===V||f===B||f.name==='sangi'||f.name==='chosk';   // who shoots wide, and lets nobody see it
  function soldier(f,dt){
    if(f.hero!==null){if(f.mv&&(f.mt+=dt)>SHOOT.dur*0.9)f.mv=null;return}
    if(['tackle','faint','kneel'].includes(f.state))return;
    if(!mount(f,dt)){f.state='move';return}f.state='fight';f.v=0;
    if(f.mv){const M=f.mv==='shoot'?SHOOT:THRUST,was=f.mt;f.mt+=dt;if(was<M.hit&&f.mt>=M.hit){if(f.mv==='shoot')loose(f,kind(f));else{const g=f.foe;if(g&&up(g)&&(g.state==='over'||g.state==='tackle'||g.state==='climb')){K.ev.push(['hit',g.i,f.i]);if(g.keep&&K.t<AT.eyes+6)return;gone++;fallBack(g);down(g,f)}}}if(f.mt>=M.dur)f.mv=null;return}
    f.cool-=dt;
    // whoever comes over the rail
    const g=people.find(g=>g.state==='over'&&g.t>0.7&&Math.hypot(g.x-f.x,g.z-f.z)<2.0&&!g.keep&&!g.hold);
    if(g&&f!==E&&f!==B){turn(f,Math.atan2(g.z-f.z,g.x-f.x),1,1);if(!kind(f)){f.mv='thrust';f.mt=0;f.foe=g;f.arm='shortspear'}else sendBack(g,f);return}
    if(f.side===0){if(f.cool<0&&K.t>AT.press-6&&people.some(g=>inPen(g)&&g.x>PEN.x1-2.4&&Math.abs(g.z-f.z)<1.2)){f.cool=ra(1.3,3);f.mv='thrust';f.mt=0;f.foe=null}return}
    if(f===E||f.arm!=='bow'&&(f.arm='bow',false))return;
    if(f.cool<0&&K.t>AT.bows+(f.school===KALON?1.5:f===V?5:f===B?8:4+f.seed*4)&&K.over===null&&alive()>0){f.cool=(kind(f)?ra(3.4,6.5):ra(1.5,3.2));f.mv='shoot';f.mt=0;f.a=f.p.a+ra(-0.4,0.4)}
  }
  const fallBack=g=>{if(g.side){g.x=PEN.x1-1.2-R()}else{const s=Math.sign(g.z)||1;g.z=s*(PEN.z-1.2-R())}g.lift=0};
  function sendBack(g,f){fallBack(g);g.state='run';g.t=0;g.want=ra(1,3);g.tx=ra(-41,-26);g.tz=ra(-8,8);g.hold=false;K.ev.push(['push',g.i,f.i])}

  /* ---------- one of the people ---------- */
  const calm=()=>K.t<AT.bows+3.2;
  function person(f,dt){
    if(f.coming!==false){   // in through the mouth in the wall behind them, pushed on by those who follow
      const from=K.t+FILE_IN*0.62;if(from<f.late){f.state='file';return}f.coming=true;f.state='run';if(walk(f,-SAND+3.4,f.z*0.9,2.5,dt,0.2)||f.x>-SAND+3)f.coming=false;return}
    f.t=(f.t||0)+dt;
    if(f.state==='climb'){f.lift=Math.min(PEN.h,f.t/2.1*PEN.h);f.v=0;if(f.lift>=PEN.h){f.state='over';f.t=0;f.lift=0;const[x,z]=f.top;f.x=x;f.z=z}return}
    if(f.state==='over'){if(f===man)return;const h=F.find(g=>g.hero!==null&&up(g)&&Math.hypot(g.x-f.x,g.z-f.z)<2.3);
      // at a crawler: they grab for the rail, and at whoever is in the way of it
      if(h){f.a=Math.atan2(h.z-f.z,h.x-f.x);if(f.t>1.7){f.t=0.9;if(h.guard)K.ev.push(['blocked',h.i,f.i]);else{K.ev.push(['hit',h.i,f.i]);h.hp=Math.max(h.max*0.25,h.hp-7*(h.soak??1))}}}
      if(f.t>(h?9:3))sendBack(f,f);return}
    if(f.state==='tackle')return;
    if(calm()){f.want-=dt;if(f.want<0){f.want=ra(2,6);f.tx=f.hx+ra(-1.4,1.4);f.tz=f.hz+ra(-1.4,1.4);f.look=ra(-Math.PI,Math.PI)}if(walk(f,f.tx,f.tz,1.1,dt,0.1)){f.state='huddle';turn(f,f.look??0,dt,2)}else f.state='run';pen(f);return}
    // from here on nobody knows where to go, and a child goes where theirs goes
    f.want-=dt;const w=f.child&&f.by_;if(w&&inPen(w)){f.want=1;f.tx=w.x-Math.cos(w.a)*0.55;f.tz=w.z-Math.sin(w.a)*0.55}if(f.want<0){const m=(f.mood+R()*0.6)%1,late=K.t>AT.flood;f.want=ra(1.2,3.6);
      if(m<0.30&&!late){f.tx=PEN.x1-ra(0.6,3);f.tz=ra(-3.6,3.6)}else if(m<0.62){f.tx=ra(-42,-37);f.tz=ra(-9.5,9.5)}else if(m<0.8){f.tx=ra(-40,-22);f.tz=(R()<0.5?-1:1)*ra(8.4,10.9)}else{f.tx=ra(-40,-23);f.tz=ra(-9,9)}}
    if(walk(f,f.tx,f.tz,3.1+f.mood*1.5,dt,0.25)){f.state='huddle'}else f.state='run';
    // the spears push them back from the opening
    if(f.x>PEN.x1-1.3&&Math.abs(f.z)<3.6){f.x-=dt*4.2;f.want=Math.min(f.want,0.4)}
    pen(f);
  }
  // up the timber at a place, by `top` over the rail
  function climb(f,z){f.state='climb';f.t=0;f.side=1;f.x=PEN.x1-0.45;f.z=z;f.a=0;f.top=[PEN.x1+0.80,z];K.ev.push(['climb',f.i])}
  let nextClimb=AT.climb;
  function climbers(){
    if(K.t<nextClimb||K.t>AT.last-12)return;nextClimb=K.t+ra(1.9,3.3);
    const heroes=F.filter(f=>f.hero!==null&&up(f)&&Math.abs(f.x-PEN.x1-0.7)<1.2&&f.z>PEN.gap),h=heroes.length&&R()<0.5?heroes[Math.floor(R()*heroes.length)]:null,s=h?1:R()<0.45?1:-1,z=h?h.z+ra(-0.5,0.5):s*ra(PEN.gap+1.6+(s>0?2.2:0),PEN.z-0.8);
    if(Math.abs(z-E.p.z)<1.3||people.some(g=>['climb','over'].includes(g.state)&&Math.abs(g.z-z)<1.3))return;
    const g=people.filter(g=>inPen(g)&&!g.keep&&!g.child).sort((a,b)=>Math.hypot(a.x-PEN.x1,a.z-z)-Math.hypot(b.x-PEN.x1,b.z-z))[0];if(!g||g.x<PEN.x1-9)return;climb(g,z)}

  /* ---------- what the book tells of ---------- */
  function tale(){
    const t=K.t,once=(k,at,fn)=>{if(t>at&&!K[k]){K[k]=1;fn()}},line=(k,at,f,key)=>once(k,at,()=>say(f,key));
    if(is('stand')&&t>0)next('up');if(is('up')&&t>AT.bows)next('bows');if(is('bows')&&t>AT.press)next('press');if(is('press')&&t>AT.climb)next('climb');
    line('a1',7.5,B,'people');line('a2',AT.bows+0.5,V,'convincing');line('a3',17,E,'fair');line('a4',28.5,V,'wide');line('a5',AT.press+5,B,'stillyou');line('a6',AT.climb-3,who('sangi'),'sangi');
    if(t>AT.climb)climbers();
    if(is('climb')&&t>AT.eyes-3.2&&!K.up1){K.up1=1;climb(man,E.p.z);man.keep=true}
    if(is('climb')&&t>AT.eyes&&man.state==='over'){next('eyes');man.state='tackle';man.t=0;man.arm='knife';E.state='tackle';E.mv=null;E.v=0;const q=E.p;E.x=q.x+0.75;E.z=q.z;E.a=Math.PI;man.x=E.x-0.62;man.z=E.z;man.a=0;K.ev.push(['hit',E.i,man.i])}
    if(is('eyes')){const s=t-K.taleAt;if(s>1.6&&!K.b1){K.b1=1;K.ev.push(['quiet'])}
      if(s>4.4&&!K.b2){K.b2=1;V.mv='thrust';V.mt=0;V.arm='shortspear';V.foe=null;V.x=man.x+0.1;V.z=man.z-1.5;V.a=Math.PI/2}
      if(s>4.85&&!K.b3){K.b3=1;K.ev.push(['hit',man.i,V.i]);man.keep=false;gone++;down(man,V);man.lift=0}
      if(t>AT.flood-4)next('flood')}
    if(is('flood')){const s=t-K.taleAt;if(!K.f1){K.f1=1;E.state='kneel';K.ev.push(['flood']);say(E,'scream')}if(s>4.6&&!K.f2){K.f2=1;E.state='faint';E.a=-Math.PI/2;E.x=PEN.x1+0.72}if(s>5.6&&!K.f3){K.f3=1;B.state='kneel';B.x=E.x+0.66;B.z=E.z+0.1;B.a=Math.PI;say(B,'stay')}if(t>AT.end)next('end')}
    line('e1',AT.end+6,V,'soon');
    // what the arrows have not done by its time is done from the other scaffold
    if(t>AT.bows+4){const want=PEOPLE_*fallen(t)-3;if(gone<want&&R()<0.5){const L=people.filter(g=>inPen(g)&&!g.keep);if(L.length){const g=L[Math.floor(R()*L.length)],f=F.filter(f=>f.school===KALON&&up(f))[Math.floor(R()*10)];gone++;K.ev.push(['shoot',f.i,+g.x.toFixed(1),+g.z.toFixed(1),0.4],['hit',g.i,f.i]);down(g,f)}}}
    if(t>AT.end&&(alive()===0||t>AT.last+8)){K.over=t;K.mark=-1;K.ev.push(['horn',4]);next('after')}
  }
  // the tower looks for whoever does not shoot
  function tower(dt){
    if(K.t<AT.bows+8||K.over!==null)return;
    for(const f of F){if(f.hero===null||!up(f))continue;f.quiet+=dt/17;if(f.quiet>1&&K.mark<0&&K.t<AT.end){K.mark=f.i;f.shots=0;K.ev.push(['mark',f.i]);f.nextAt=K.t+2.4}}
    if(K.mark>=0){const f=F[K.mark];if(!up(f)){K.mark=-1;return}if(f.shots>=2){K.ev.push(['clear',f.i]);K.mark=-1;f.quiet=0;return}
      if(K.t>f.nextAt){f.nextAt=K.t+ra(1.5,2.4);const L=F.filter(g=>g.school===KALON&&up(g)),g=L[Math.floor(R()*L.length)],sec=0.35+Math.hypot(g.x-f.x,g.z-f.z)/30;K.ev.push(['shoot',g.i,+f.x.toFixed(1),+f.z.toFixed(1),+sec.toFixed(2)]);flying.push({t:K.t+sec,x:f.x,z:f.z,f:g,at:f})}}
  }

  /* ---------- a moment of it ---------- */
  K.step=dt=>{
    K.t+=dt;const t=K.t,from=t+FILE_IN+CEREMONY;
    if(t<0){
      for(const f of F){if(f.maja){person(f,dt);continue}if(f.hero!==null){if(from>2&&f.state==='file')f.state='wait';continue}
        if(!f.in){f.in=true;f.state='file';const m=MOUTHS[f.school===TEGA?8:f.school===KALON?0:2].a,q=SAND+3;f.x=Math.cos(m)*q;f.z=Math.sin(m)*q;f.a=m+Math.PI;f.late=1+(f.side===0?20:f.n)*0.55;
          // round the tower to where they form up
          const a=m,b=Math.atan2(f.wz,f.wx),d=near(b,a),n=Math.max(1,Math.ceil(Math.abs(d)/0.35));f.path=[[Math.cos(m)*(SAND-4),Math.sin(m)*(SAND-4)]];for(let i=1;i<n;i++){const u=i/n,r=(SAND-6)+(Math.hypot(f.wx,f.wz)-SAND+6)*u*u;f.path.push([Math.cos(a+d*u)*Math.max(14,r),Math.sin(a+d*u)*Math.max(14,r)])}f.path.push([f.wx,f.wz])}
        if(from<f.late)continue;const w=f.path[0];if(w){f.state='file';if(walk(f,w[0],w[1],t>-CEREMONY?6:4.2,dt,f.path.length>1?0.5:0))f.path.shift()}else{f.state='stand';f.v=0;turn(f,Math.PI,dt,4)}}
      apart();const n=from>2&&K.horns<1?1:from>FILE_IN&&K.horns<2?2:0;if(n){K.horns=n;K.ev.push(['horn',n])}
      const line=(k,at,f,key)=>{if(t>at&&!K[k]){K[k]=1;say(f,key)}};line('w1',-26,B,'what');line('w2',-17,E,'valley');line('w3',-8.5,E,'cliffs');return}
    if(K.horns<3){K.horns=3;K.ev.push(['horn',3]);for(const f of F)if(!f.maja&&f.hero===null){f.path=null;f.state='move'}}
    for(const f of F){if(!up(f))continue;if(f.maja){if(K.over===null)person(f,dt);continue}if(K.over===null)soldier(f,dt);else if(f.hero===null&&!['tackle','faint','kneel'].includes(f.state)){f.mv=null;f.v=0;f.state=f.school===KALON?'salute':'stand'}}
    if(K.over!==null)return;apart();arrows();tale();tower(dt);
  };

  /* ---------- the crawlers ---------- */
  K.place=(id,{x,z,a,guard=false,soak=1})=>{const f=K.hero(id);if(!f||!up(f))return;f.v=Math.hypot(x-f.x,z-f.z)>0.02?2:0;f.x=x;f.z=z;f.a=a;f.guard=guard;f.soak=soak;if(f.state==='file')f.state='wait'};
  K.absent=id=>{const f=K.hero(id);if(!f||!up(f))return;f.state='safe';f.v=0;K.standing--;if(K.mark===f.i)K.mark=-1};
  K.sheet=(id,{hp=HP}={})=>{const f=K.hero(id);if(f)f.max=f.hp=hp};
  K.swing=id=>{const f=K.hero(id);if(f&&up(f)&&!f.mv){f.mv='shoot';f.mt=0.7}};
  const boards=f=>floor(f.x,f.z)>PEN.h-0.3;
  K.spot=id=>{const f=K.hero(id);if(!f||!up(f))return null;return K.t<0?[f.wx,f.wz]:[f.p.x,f.p.z]};
  K.canStill=f=>{if(!f||!up(f)||!boards(f)||K.t<AT.bows+4||K.over!==null||(f.hush||0)>K.t)return null;let b=null,d=5.2;for(const g of people){if(!inPen(g)||g.keep)continue;const e=Math.hypot(g.x-f.x,g.z-f.z);if(e<d){d=e;b=g}}return b};
  K.still=id=>{const f=K.hero(id),g=K.canStill(f);if(!g)return false;f.hush=K.t+3.6;f.quiet+=0.12;g.state='still';g.dn=K.t;g.front=true;g.v=0;K.standing--;K.spared++;gone++;K.ev.push(['still',g.i,f.i]);return true};
  K.canPush=f=>{if(!f||!up(f)||K.over!==null)return null;let b=null,d=1.9;for(const g of people){if(g.state!=='over'||g.keep)continue;const e=Math.hypot(g.x-f.x,g.z-f.z);if(e<d){d=e;b=g}}return b};
  K.push=id=>{const f=K.hero(id),g=K.canPush(f);if(!g)return false;K.sent++;sendBack(g,f);return true};
  // an arrow of theirs, where they aim it; any will do for the tower
  K.strike=(id,{pitch=-0.2}={})=>{const f=K.hero(id);if(!f||!up(f)||K.t<AT.bows||K.over!==null)return '';f.quiet=0;f.shots++;aimed(f,clamp(+pitch||0,-1.4,1.2));return 'shot'};

  /* ---------- how they are drawn ---------- */
  K.durOf=mv=>mv==='shoot'?SHOOT.dur:THRUST.dur;
  K.pose=(q,clock=K.t)=>{
    const c=(clock+q.i*0.37)%2.4;
    if(q.maja){
      if(q.state==='still')return {act:'drop',at:Math.min(1.34,Math.max(0,K.t-q.dn))};
      if(q.state==='climb')return {act:'climb',lift:q.lift};if(q.state==='over')return {act:'plead'};if(q.state==='tackle')return {act:'crouch',arm:'knife'};
      if(q.v>0.25)return {walk:q.v};return K.t<AT.bows+3?{act:q.i%5===0?'plead':q.i%5===1?'cower':null}:{act:q.i%3===0?'plead':'cower'};
    }
    if(q.state==='tackle')return {act:'fall',at:Math.min(1.16,K.t-K.taleAt),arm:'none'};if(q.state==='faint')return {act:'lie',arm:'none'};if(q.state==='kneel')return q.name==='ezonai'?{act:'clutch',arm:'none'}:{act:'kneel',arm:'none'};
    if(q.mv)return q.mv==='shoot'?{act:'archer',at:2.4+Math.min(SHOOT.dur-0.02,q.mt),arm:'bow'}:{act:'spearwall',at:2.4+Math.min(THRUST.dur-0.02,q.mt),arm:'shortspear'};
    if(q.v>0.25)return {walk:q.v,carry:q.side===0&&q.v<3.4?'wallwalk':null};
    if(q.state==='salute')return {act:'victor'};if(q.side===0)return {act:'spearwall',at:c};
    if(K.t<=0||q.name==='ezonai'||K.over!==null)return {act:null,arm:K.t<=0?'none':q.arm};return {act:'archer',at:c,arm:'bow'}};

  /* ---------- small enough to send ---------- */
  K.pack=()=>{const b=new Uint8Array(F.length*7);F.forEach((f,k)=>{const o=k*7,x=Math.round((f.x+60)*500),z=Math.round((f.z+60)*500);b[o]=x>>8;b[o+1]=x&255;b[o+2]=z>>8;b[o+3]=z&255;b[o+4]=Math.round(((f.a/TAU)%1+1)%1*255);
      b[o+5]=STATES.indexOf(f.state)|(f.front?16:0)|(f.mv==='shoot'?32:f.mv?64:0)|(f.v>0.25?128:0);b[o+6]=f.state==='down'||f.state==='still'?Math.min(255,Math.round(Math.min(5,K.t-f.dn)*50)):f.state==='climb'?Math.round(f.lift*80):f.mv?Math.round(f.mt*100):Math.max(0,Math.min(255,Math.round(f.hp)))});
    let s='';for(const v of b)s+=String.fromCharCode(v);return {h:[+K.t.toFixed(2),K.standing,K.mark,K.over===null?-1:+K.over.toFixed(2),K.tale,+K.taleAt.toFixed(2),K.spared,K.sent],hp:Object.fromEntries(F.filter(f=>f.hero!==null).map(f=>[f.i,Math.round(f.hp)])),p:{},b:btoa(s)}};
  K.unpack=q=>{
    if(!Array.isArray(q?.h)||typeof q.b!=='string')return false;let s;try{s=atob(q.b)}catch{return false}if(s.length!==F.length*7)return false;const c=i=>s.charCodeAt(i);
    [K.t,K.standing,K.mark]=q.h;K.over=q.h[3]<0?null:q.h[3];K.tale=clamp(q.h[4]|0,0,TALE.length-1);K.taleAt=q.h[5];K.spared=q.h[6]|0;K.sent=q.h[7]|0;
    F.forEach((f,k)=>{const o=k*7,x=((c(o)<<8)|c(o+1))/500-60,z=((c(o+2)<<8)|c(o+3))/500-60,d=Math.hypot(x-f.x,z-f.z),m=c(o+5),n=c(o+6);f.v=m&128?clamp(d*4,1.2,5):0;f.x=x;f.z=z;f.a=c(o+4)/255*TAU;f.state=STATES[m&15];f.front=!!(m&16);f.lift=0;f.mv=m&32?'shoot':m&64?'thrust':null;
      if(f.state==='down'||f.state==='still')f.dn=K.t-n/50;else if(f.state==='climb')f.lift=n/80;else if(f.mv)f.mt=n/100;if(q.hp&&Number.isFinite(+q.hp[f.i]))f.hp=+q.hp[f.i];else f.hp=f.state==='down'?0:HP});
    return true};
  return K;
}
