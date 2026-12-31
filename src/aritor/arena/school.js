// The Tega School lived in (docs/aritor.md "The Tega School"): its named people through their day, talked with like anybody in the city, Barna's
// sword lesson at dawn, the morning Teg trains Ezonai (duel.js), the letter read at the long table, sparring in the ring (bout.js) and what a place
// on its ladder is worth, a crawler's own cell. school-script.js has the words, yard.js draws rope, swords and water. No page, no THREE.
//   createSchool({P,life,yard,...}) -> {update(dt,me,sky,{watching,aloft}),recv(m,id),block(b),topics(personId),pick(personId,key),dispose(),
//     aimed,used,label,speaking,busy,fade,hud,grip,actOf(id),bout,terms,skill,record,test}
//   me: {x,y,z,yaw,fx,fz,press,guard,crouch}. In a party the leader runs the duel and the others tell it how they helped (kind 'tega',
//   door-rooms/aritor.js); lessons, bouts and places in the yard are each crawler's own.
import {createDuel,BEATS} from './duel.js';
import {createBout} from './bout.js';
import {SUFFER,ECLIPSE} from './later-lines.js';
import {VEIL} from './league-lines.js';
import {fixture,roundOn} from './league.js';
import {SAVE_KEY,PRE,FOLK,NAMED,FEAST,EVENING,WOKE,NIGHT,SENT,seat as seatAt,partOf,placeFor,LADDER,TERMS,canSpar,foeOf,RING_LINES,DUEL_LINES,LINES} from './school-script.js';
import {isGameDay,nextGame,WHEN,GIFTED} from './script.js';
import {CELLS,CORNER,HALL,POLES,ROPE,RING,WELL,SPARE} from '../civic/tegaschool.js';
import {aritorLook} from '../../assets/aritor-people.js';
import {momentOf,STYLES,PAIRS} from '../../assets/fight-moves.js';
import {readTime} from '../../conversation.js';
import {clamp} from '../../lib/math.js';

const NEAR=110,PACE=1.45,TELL=0.5,FORMS=['guard','cutHigh','parryRight','cutBack','parryHigh','thrust','cutLow','parryLow'],HIT=STYLES.sword.moves.cutHigh.hit;
// who stands round to watch, in the school's frame
const RINGSIDE=[[-10.2,-7.4],[-10.8,-4.4],[-10.7,-1.2],[-9.6,6.0],[-5.0,6.4],[-1.4,6.6],[3.4,6.3],[10.4,3.6],[10.9,-0.6],[10.2,-3.9],[2.7,-11.4],[-2.4,-11.6],[-6.6,-10.9]];
const SPOTS={vandian:[POLES[0][0]-0.42,POLES[0][1]-0.12],barna:[9.4,1.4],chosk:RINGSIDE[4],brosk:RINGSIDE[5],sangi:RINGSIDE[8]};

export function createSchool({P,life,yard=null,say=()=>{},voice=null,snd=()=>{},send=()=>{},load=()=>null,save=()=>{},achieve=()=>{},news=()=>{},peers=()=>[],lead=()=>true,mine=()=>'me',kirodon=()=>null,games=d=>isGameDay(d,true),next:next_=()=>undefined,
  crawler=()=>null,kind=()=>'kirodon',put=()=>{},jump=()=>{},hurt=()=>{},rumble=()=>{},arm=()=>{},enroll=()=>{},listed=()=>'',watching:spectator=false,rng=Math.random}){
  const H=P.civic?.find(b=>b.id==='tegaschool'),kept=load(SAVE_KEY),rec=kept&&typeof kept==='object'&&kept.v===1?{...kept}:{v:1,lessons:0,rank:0};
  const keep=()=>{if(!spectator)save(SAVE_KEY,rec)};
  let me={x:0,y:0,z:0,yaw:0,fx:0,fz:-1},lx=0,lz=0,sky=null,day=0,f=0,was=-9,gone=false,watching=false,aimed=false,used=false,label='',fade=0,speaking=0,clock=0,dt_=0,hint='',early=null,first=true,held=false,quiet=0;
  const waits=[],later=(s,fn)=>waits.push({t:s,fn}),line=new Map(),next=(k,L)=>{const i=(line.get(k)??-1)+1;line.set(k,i);return L[i%L.length]};
  const at=(x,z)=>H.world(x,z),heard=(name,x,z,range,o={})=>{const d=Math.hypot(x-lx,z-lz),v=clamp(1-d/range,0,1);if(v>0)snd(name,{...o,vol:v*v*(o.vol??1)})};
  const talk=(k,text,{pos,hold}={})=>{const s=Math.min(hold||9,readTime(text)/1000+0.6),g=folk.get(k);speaking=Math.max(speaking,s);if(g)g.talkFor=s;say(FOLK[k].name+': "'+text+'"',s);
    Promise.resolve(voice?.(text,{speaker:'aritor:m:'+k,pos:pos||g&&{x:g.x,z:g.z}||null})).catch(()=>{})};
  const chat=(L,gap=0.7)=>{let t=0;for(const [k,text] of L){later(t,()=>{if(Math.hypot((folk.get(k)?.x??1e9)-me.x,(folk.get(k)?.z??1e9)-me.z)<26)talk(k,text)});t+=readTime(text)/1000+0.6+gap}hush=Math.max(hush,t);return t};let hush=0;   // (hush: nobody greets the crawler in the middle of it)

  /* ---------- the ground, to walk about on ---------- */
  const S=0.5,NX=113,NZ=74,X0=-28.25,Z0=-18.5;let grid=null;
  const inRoom=(x,z,m=0)=>H.def.rooms.find(r=>x>r.x0-m&&x<r.x1+m&&z>r.z0-m&&z<r.z1+m);
  function free(x,z,r=0.26){const [X,Z]=at(x,z);for(const s of H.solids){if(s.top<H.F+0.5||(s.bot??-9)>H.F+1.7||s.off)continue;const dx=X-s.x,dz=Z-s.z,c=Math.cos(s.yaw),n=Math.sin(s.yaw);if(Math.abs(dx*c-dz*n)<s.w/2+r&&Math.abs(dx*n+dz*c)<s.d/2+r)return false}return true}
  // (1: open, and one can get there from the middle of the yard; the pocket behind a bench is nobody's way)
  const cells=()=>{if(grid)return grid;const G=new Uint8Array(NX*NZ);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)G[j*NX+i]=free(X0+i*S,Z0+j*S)?2:0;
    const [i,j]=cellAt(0.6,1.2),q=[j*NX+i];G[q[0]]=1;while(q.length){const k=q.pop(),x=k%NX;for(const n of [x&&k-1,x<NX-1&&k+1,k-NX,k+NX])if(n>0&&G[n]===2){G[n]=1;q.push(n)}}for(let k=0;k<G.length;k++)if(G[k]!==1)G[k]=0;return grid=G};
  const cellAt=(x,z)=>[clamp(Math.round((x-X0)/S),0,NX-1),clamp(Math.round((z-Z0)/S),0,NZ-1)];
  function nearest(x,z){const G=cells(),[i,j]=cellAt(x,z);for(let r=0;r<7;r++)for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){if(Math.max(Math.abs(a),Math.abs(b))!==r)continue;const u=i+a,v=j+b;if(u>=0&&v>=0&&u<NX&&v<NZ&&G[v*NX+u])return v*NX+u}return -1}
  const D8=[[1,0,2],[-1,0,2],[0,1,2],[0,-1,2],[1,1,3],[1,-1,3],[-1,1,3],[-1,-1,3]];
  // the way from one place to another: cells outward from the end, then downhill, corners cut where nothing is in between
  function way(x0,z0,x1,z1){
    const G=cells(),a=nearest(x0,z0),b=nearest(x1,z1);if(a<0||b<0)return [[x1,z1]];const D=new Uint16Array(NX*NZ).fill(65535),Q=[[b]];D[b]=0;
    for(let d=0;d<Q.length&&d<1200;d++)for(const k of Q[d]||[]){if(D[k]!==d)continue;if(k===a){d=1e9;break}const i=k%NX,j=k/NX|0;for(const [u,v,c] of D8){const p=i+u,q=j+v,n=q*NX+p;if(p<0||q<0||p>=NX||q>=NZ||!G[n]||u&&v&&(!G[j*NX+p]||!G[q*NX+i]))continue;if(d+c<D[n]){D[n]=d+c;(Q[d+c]??=[]).push(n)}}}
    if(D[a]===65535)return [[x1,z1]];const L=[];let k=a;while(k!==b&&L.length<400){L.push([X0+(k%NX)*S,Z0+(k/NX|0)*S]);const i=k%NX,j=k/NX|0;let best=k,bd=D[k];for(const [u,v] of D8){const p=i+u,q=j+v,n=q*NX+p;if(p<0||q<0||p>=NX||q>=NZ||u&&v&&(!G[j*NX+p]||!G[q*NX+i]))continue;if(D[n]<bd){bd=D[n];best=n}}if(best===k)break;k=best}
    const out=[];let from=[x0,z0],i=0;while(i<L.length){let far=i;for(let n=Math.min(L.length-1,i+24);n>i;n--)if(open(from,L[n])){far=n;break}out.push(L[far]);from=L[far];i=far+1}out.push([x1,z1]);return out}
  const open=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(l/0.22);for(let i=1;i<n;i++)if(!free(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,0.2))return false;return true};
  const floorY=(x,z)=>{if(inRoom(x,z,0.55))return H.F;const [X,Z]=at(x,z);return P.heightAt(X,Z)};

  /* ---------- the people ---------- */
  const folk=new Map(),looks=new Map(),extras=[];
  function lookOf(k){let L=looks.get(k);if(L)return L;const q=FOLK[k];L=aritorLook(q.seed,{people:q.people,body:q.body,role:'fighter'});Object.assign(L,q.look);if(q.body==='brute')L.cloth=L.skin;L.face={...L.face,...q.face};if(k==='ezonai'&&rec.gift!==undefined)Object.assign(L,GIFTED);looks.set(k,L);return L}
  // who can be here: all of them, but for Ezonai before the story has brought him; and on the morning of a game the yard is empty
  const away=k=>k==='ezonai'&&kirodon()?.seen===undefined||(isGameDay(day,kirodon()?.seen!==undefined)||games(day))&&f>=WHEN.morning-0.01&&f<WHEN.after-0.06;
  const make=k=>{enroll();const g={id:PRE+k,person:PRE+k,k,on:false,x:0,y:0,z:0,lx:0,lz:0,yaw:0,ly:0,look:lookOf(k),walk:0,talk:0,act:null,at:undefined,near:1,arm:null,carry:null,path:null,want:null,talkFor:0};life?.guests?.add(g);folk.set(k,g);return g};
  const set=(g,x,z,yaw)=>{g.lx=x;g.lz=z;g.ly=yaw;[g.x,g.z]=at(x,z);g.y=floorY(x,z)+0.02;g.yaw=H.yaw+yaw};
  // the wooden sword's forms, a pair at practice, one against a pole; each its own clip, on the school's clock
  function busy_(g,w){
    if(w.act==='forms'){const n=Math.floor(clock/1.5)+NAMED.indexOf(g.k)*3,t=clock%1.5,m=FORMS[n%FORMS.length];g.act='sword';g.arm='woodsword';g.at=momentOf('sword',m,m==='guard'?t:Math.min(t,STYLES.sword.moves[m].dur))}
    else if(w.act==='pair'){const o=folk.get(w.with);g.arm='woodsword';g.act='sword';if(!o?.on||o.path||o.want?.act!=='pair'){g.at=momentOf('sword','guard',clock%2.4);return}
      const T=2.5,n=Math.floor(clock/T),t=clock%T,L=PAIRS.sword.filter(q=>!q.end),q=L[(n*5+3)%L.length],first=n%2===w.to,m=first?q.by:q.to,d=STYLES.sword.moves[m].dur;g.at=t<d?momentOf('sword',m,t):momentOf('sword','guard',(t-d)%2.4);
      if(first&&t>=HIT&&t-dt_<HIT)heard('aritorStaves',g.lx,g.lz,17,{vol:0.55})}
    else if(w.act==='pell'){const T=2.1,n=Math.floor(clock/T),t=clock%T,m=['cutHigh','cutLow','cutBack'][n%3];g.arm='woodsword';g.act='sword';g.at=t<1.25?momentOf('sword',m,t):momentOf('sword','guard',t-1.25);if(t>=HIT&&t-dt_<HIT)heard('aritorStaves',g.lx,g.lz,20,{hard:true,vol:0.7})}
    else{g.arm=w.arm||null;g.carry=w.carry||null;g.act=w.act||null;g.at=undefined}
  }
  function move(g,dt){
    if(!g.path)return false;let left=dt*(g.fast||PACE);while(left>0&&g.path.length){const [x,z]=g.path[0],dx=x-g.lx,dz=z-g.lz,d=Math.hypot(dx,dz);if(d>1e-3){const to=Math.atan2(-dx,-dz);g.ly+=Math.atan2(Math.sin(to-g.ly),Math.cos(to-g.ly))*Math.min(1,dt*9)}if(d<=left){g.lx=x;g.lz=z;left-=d;g.path.shift()}else{g.lx+=dx/d*left;g.lz+=dz/d*left;left=0}}
    if(!g.path.length)g.path=null;[g.x,g.z]=at(g.lx,g.lz);const y=floorY(g.lx,g.lz)+0.02;g.y+=clamp(y-g.y,-dt*1.2,dt*1.2);g.yaw=H.yaw+g.ly;g.walk=g.fast?0:PACE;g.act=g.fast?'run':null;g.at=undefined;g.arm=g.want?.arm||null;g.carry=g.want?.carry||null;return true}
  function people(dt){
    const part=partOf(f),st=stage();
    for(const k of NAMED){
      const g=folk.get(k)||make(k);if(away(k)){g.on=false;g.want=null;continue}
      g.talkFor=Math.max(0,g.talkFor-dt);g.talk=g.talkFor>0?1:0;if(g.busy)continue;   // (somebody else has them just now)
      let w=st?.[k]||placeFor(k,part,{after:rec.duel!==undefined});if(!w){g.on=false;continue}
      // (the ring is cleared for a bout: whoever trains there stands at the stones and looks on)
      if(bout&&Math.hypot(w.x-RING.x,w.z-RING.z)<RING.r+0.4){const a=[2.6,0.5,3.6,-0.4,1.6][NAMED.indexOf(k)%5],x=RING.x+Math.sin(a)*(RING.r+0.8),z=RING.z+Math.cos(a)*(RING.r+0.8);w={x,z,yaw:Math.atan2(x-RING.x,z-RING.z),act:'watch'};
        if(!g.out){g.out=true;g.path=null;set(g,x,z,w.yaw)}}   // (at once, while the picture is dark)
      else if(!bout)g.out=false;
      const same=g.want&&g.want.x===w.x&&g.want.z===w.z;
      if(!g.on||first){g.on=true;g.path=null;set(g,w.x,w.z,w.yaw)}else if(!same&&Math.hypot(g.lx-w.x,g.lz-w.z)>0.12)g.path=way(g.lx,g.lz,w.x,w.z);
      g.want=w;g.fast=w.run?4.4:0;if(move(g,dt))continue;
      g.walk=0;if(Math.hypot(g.lx-w.x,g.lz-w.z)>0.02||g.act===null&&!g.facing)set(g,w.x,w.z,g.facing?g.ly:w.yaw);busy_(g,w);
      // somebody spoken to stands easy and turns round; the seated only listen
      const mind=listed()===g.id||g.talkFor>0&&!st,d=Math.hypot(g.x-me.x,g.z-me.z);g.facing=false;
      if((mind||!g.act&&d<3)&&!scene?.at[k]&&d<5&&!['sit','drink','lie','floor','lean'].includes(g.act)&&Math.abs(g.y-me.y)<1.6){if(mind&&g.act==='sword'){g.act=null;g.at=undefined}if(!g.act){g.yaw=Math.atan2(g.x-me.x,g.z-me.z);g.facing=true}}
      else if(!g.path)g.yaw=H.yaw+w.yaw;
    }
    first=false;
  }

  /* ---------- the day of the duel ---------- */
  let D=null,tell=0,struck='',sick=false,letter=0,quietWell=0;
  const storyDay=()=>{const s=kirodon()?.seen;return s!==undefined&&rec.duel===undefined&&day>s&&!games(day)};
  const pendingDuel=()=>!D&&storyDay()&&f>=0.255&&f<0.47;
  function startDuel(b=0,t=0,h=[]){
    if(D||watching&&!early)return;D=createDuel();if(b||t)D.jump(b,t,h);struck='';tell=0;if(L)leave('');if(bout){bout.close();foe.busy=false;foe.want=null;bout=foe=over_=null;arm('')}
    RINGSIDE.forEach(([x,z],i)=>{if([4,5,8].includes(i))return;const seed=1500+i*17,look=aritorLook(seed,{role:'fighter',body:i%4?'fighter':'brute'});look.cloth=i%4?[0.075,0.07,0.066]:look.skin;look.second=[0.09,0.085,0.08];const g={on:true,x:0,y:0,z:0,yaw:0,look,walk:0,talk:0,act:'watch',at:undefined,near:1,arm:null,carry:null,lx:x,lz:z};const [X,Z]=at(x,z);g.x=X;g.z=Z;g.y=floorY(x,z)+0.02;g.yaw=H.yaw+Math.atan2(x,z+2.5);extras.push(g);life?.guests?.add(g)});
  }
  function endDuel(){for(const g of extras)life?.guests?.delete(g);extras.length=0;for(const k of ['ezonai','teg'])if(folk.get(k))folk.get(k).busy=false;yard?.rope({lie:ROPE});yard?.swords([]);D=null}
  let mood='watch',moodFor=0;
  function duel(dt){
    D.step(dt);const boss=lead(),Z=folk.get('ezonai'),T=folk.get('teg'),d0=Math.hypot(lx-D.ez.x,lz-D.ez.z);
    for(const [n,...a] of D.ev.splice(0))event(n,a);
    for(const [g,q] of [[Z,D.ez],[T,D.teg]]){if(!g)continue;g.busy=true;g.on=true;g.path=null;set(g,q.x,q.z,q.yaw);Object.assign(g,{act:q.act,at:q.at,walk:q.walk,arm:q.arm,want:null})}
    yard?.rope(D.rope);yard?.swords([D.sword,D.dropped]);
    if((moodFor-=dt)<=0)mood='watch';for(const g of extras){g.act=mood;g.yaw=H.yaw+Math.atan2(g.lx-(D.ez.x+D.teg.x)/2,g.lz-(D.ez.z+D.teg.z)/2)}
    if(boss&&!watching&&(tell-=dt)<=0){tell=TELL;send({op:'duel',n:day,b:D.b,t:+D.t.toFixed(2),h:Object.entries(D.helps)})}
    // what the crawler might do about it
    hint='';const a=D.ask;
    if(a&&!watching&&d0<22){
      const help=k=>{if(lead())D.help(k);else{D.help(k);send({op:'help',n:day,b:D.b,k})}used=true};
      if(a.k==='warn')offer('call out: he is about to swing!',()=>{help('warn');say('You: "'+next('shout',['Now! Move!','He\'s coming, go!','Behind the pole!','Duck, Ezonai!'])+'"',1.6);snd('aritorShout',{vol:0.5})});
      else if(a.k==='rope'){const near=Math.hypot(lx-ROPE[0],lz-ROPE[1])<3.4;if(near)offer('throw Ezonai the rope',()=>{help('rope');snd('aritorLeaves',{vol:0.4})});else hint='The rope! It lies by the pole near the outdoor tables.'}
      else if(a.k==='pull'){const near=Math.hypot(lx-1.7,lz+1.1)<3.4||Math.hypot(lx-POLES[2][0],lz-POLES[2][1])<3;offer(near?'haul on the rope with him':'call out: pull!',()=>{help('pull');if(near)rumble(0.4,200);else{say('You: "Now! Pull!"',1.4);snd('aritorShout',{vol:0.5})}})}
      else if(a.k==='behind'){const near=d0<2.7;offer(near?'step in front of the blow':'shout: behind you!',()=>{if(near){help('behind');struck=mine()}else{struck='late';say('You: "Behind you!"',1.4);snd('aritorShout',{vol:0.6})}})}
    }else if(D.b>=1&&D.b<4&&d0<30)hint=D.b<2?'Stay close. Somebody might have to help him.':'There is a pile of rope by the pole near the outdoor tables.';
    if(D.over){
      if(Math.hypot(lx,lz)<60&&!watching){const n=D.count;rec.duel=day;rec.helped=n;rec.took=D.helps['11behind']!==undefined&&struck===mine();keep();achieve('aritorKeda');news('tega')}
      endDuel();sick=true;fade=1;first=true;later(0.2,()=>say('Barna and Vandian carry Ezonai to his cell.',4))}
  }
  function event(n,a){
    const p=a[0]?.length?a[0]:[D.ez.x,D.ez.z];
    if(n==='say')talk(a[0],DUEL_LINES[a[1]]);
    else if(n==='pulse')heard('aritorHeart',D.teg.x,D.teg.z,26,{vol:0.9});
    else if(n==='wood')heard('aritorStaves',...p,40,{hard:true});else if(n==='clack')heard('aritorStaves',...p,40,{hard:true});
    else if(n==='thwack'||n==='struck'){heard('aritorStrike',...p,40,{hard:true});if(n==='struck')heard('aritorGasp',...p,60)}
    else if(n==='miss')heard('aritorWhoosh',...p,26);else if(n==='late'){heard('aritorStrike',...p,30,{vol:0.6});if(Math.hypot(lx-D.ez.x,lz-D.ez.z)<20)say('Nobody warned him in time. That one will leave a mark.',2.2)}
    else if(n==='thud')heard('aritorThud',D.teg.x,D.teg.z,60);
    else if(n==='cast'||n==='catch'||n==='taut')heard('aritorWhoosh',...p,24,{vol:0.7});
    else if(n==='roarCrowd'||n==='crowd'||n==='clap'){mood=n==='clap'?'clap':'cheer';moodFor=n==='crowd'?1.4:n==='clap'?2:3;heard(n==='clap'?'aritorClap':'aritorCheer',D.ez.x,D.ez.z,70,{vol:n==='crowd'?0.5:1})}
    else if(n==='groan'||n==='gasp')heard('aritorGasp',D.ez.x,D.ez.z,60);else if(n==='roar')heard('aritorGrunt',D.teg.x,D.teg.z,40,{hard:true});
    else if(n==='took'){heard('aritorStrike',...p,40,{hard:true});if(struck===mine()&&!watching){hurt();rumble(1,420);const dx=D.ez.x-D.teg.x,dz=D.ez.z-D.teg.z,l=Math.hypot(dx,dz)||1;const x=lx+dx/l*0.9,z=lz+dz/l*0.9;if(free(x,z)){const [X,Z]=at(x,z);put(X,Z,me.yaw,me.y)}say('The blow lands across your back instead of his.',3)}}
  }
  // where the others are told to be while something is going on
  /* ---------- the evening after Vreh's Valley: Fayodan pays for a feast ---------- */
  // after the nameless game Ezonai lies in his cell till somebody is there to hear him wake, the afternoon after; and the talk at the table after the Fourth Battle
  const spent=()=>{const n=kirodon()?.suffer;return n!==undefined&&(day===n&&f>0.52||day===n+1&&rec.wake!==n)},cellSpot=()=>{const [s,i]=CELLS.ezonai,w=(HALL.z1-HALL.z0)/7;return [HALL.x+s*1.4,HALL.z0+w*(i+0.5)]};
  function aftermath(){
    if(watching||waits.length||speaking>0)return;const n=kirodon()?.suffer,e=kirodon()?.eclipse,[cx,cz]=cellSpot();
    if(n!==undefined&&day===n+1&&rec.wake!==n&&f>0.50&&Math.hypot(lx-cx,lz-cz)<3.4&&folk.get('barna')?.on){rec.wake=n;woken=day;keep();hush=chat(SUFFER.wake,0.6)+40}
    else if(e===day&&rec.supper!==day&&f>=0.785&&f<0.93&&inRoom(lx,lz)?.id==='mess'){rec.supper=day;keep();chat(ECLIPSE.after,0.5)}}
  let woken=-1;const bedOf=()=>({...placeFor('ezonai','night')});
  const feasting=()=>{const k=kirodon();return !!k&&k.vrehAt===day&&f>=0.775&&f<0.925&&!D};
  const guests_=[];   // who fills the last seats that evening
  function fill(on){if(on===guests_.length>0)return;if(!on){for(const g of guests_)life?.guests?.delete(g);guests_.length=0;return}
    SPARE.forEach(([x,z,yaw],i)=>{const look=aritorLook(1700+i*23,{role:'fighter',body:i%3?'fighter':'brute'});look.cloth=i%3?[0.075,0.07,0.066]:look.skin;look.second=[0.09,0.085,0.08];const [X,Z]=at(x,z),g={on:true,x:X,y:H.F+0.02,z:Z,yaw:H.yaw+yaw,look,walk:0,talk:0,act:i%4===3?'sit':'drink',at:undefined,near:1,arm:null,carry:null};life?.guests?.add(g);guests_.push(g)})}
  let teg_='';   // where Teg has got to: '' out in the yard, 'door', 'gone'
  function feast(){
    fill(feasting());if(!feasting()){teg_='';return}
    if(rec.feast===day||watching||!inRoom(lx,lz)||inRoom(lx,lz).id!=='mess'||waits.length)return;rec.feast=day;keep();const F=FEAST,rode=kirodon().rode===day;
    heard('aritorCheer',-4,14,40,{vol:0.6});let t=chat(rode?[...F.toast,...F.rode]:F.toast);later(F.at,()=>heard('aritorCheer',-4,14,40,{vol:0.8}));
    const L=[[F.tales,0.9],[F.teg,1.2]];const run=i=>{if(i>=L.length){teg_='gone';play(NIGHT.say,0.34);return}if(!feasting()){teg_=teg_&&'gone';return}if(i===1){teg_='door';later(5,()=>{later(chat(L[1][0]),()=>{teg_='gone';later(2,()=>run(2))})});return}later(chat(L[i][0]),()=>run(i+1))};later(t,()=>run(0))}
  /* ---------- the scenes that are played through (school-script.js EVENING, WOKE, NIGHT) ---------- */
  let scene=null;const eve=()=>{const k=kirodon();return !!k&&k.seen===day&&rec.eve===undefined&&rec.duel===undefined&&f>=0.79&&f<0.93};
  const play=(L,span,at={})=>{scene={L,i:0,t:0,did:-1,at:{...at},until:sky.t+span}};
  function acts(dt){
    const p=scene;if(!p)return;const q=p.L[p.i];if(!q||sky.t>p.until||D){scene=null;return}
    if(Array.isArray(q)){if(speaking>0)return;const g=folk.get(q[0]);if(!g?.on||Math.hypot(g.x-me.x,g.z-me.z)>14)return;hush=Math.max(hush,1);talk(...q);p.i++;p.t=0;return}
    if(p.did!==p.i){if(speaking>0&&!q.send)return;p.did=p.i;p.t=0;for(const [k,w] of Object.entries({...q.send,...q.go}))p.at[k]=w;for(const k in q.act||{})p.at[k]={...p.at[k],act:q.act[k],arm:null,carry:null};if(q.plate)yard?.plate(NIGHT.plate);if(q.tell)say(q.tell,3)}
    if(q.near&&Math.hypot(lx-q.near[0],lz-q.near[1])>q.near[2])return;
    for(const k in q.go||{}){const g=folk.get(k),w=q.go[k];if(g?.path||g&&Math.hypot(g.lx-w.x,g.lz-w.z)>0.15){p.t=0;return}}
    if((p.t+=dt)>=(q.wait||0)){p.i++;p.t=0}
  }
  function evening(){if(!scene&&eve()&&!watching&&!waits.length&&speaking<=0&&inRoom(lx,lz)?.id==='barracks'&&lz>-3){rec.eve=day;keep();play(EVENING.say,0.3,EVENING.at)}}
  // the Veiled Mistress's purse has come to Fayodan: he calls Ezonai out of the yard's practice the next time a crawler is there to see it
  function sponsored(){if(kirodon()?.league?.veil!=='sent'||rec.gift!==undefined||scene||watching||waits.length||speaking>0||D||L||bout||partOf(f)!=='train'||spent()||Math.hypot(lx-CORNER.x+3,lz-CORNER.z)>13)return;
    rec.gift=day;keep();play(SENT(VEIL.told),0.12);later(24,()=>{looks.delete('ezonai');const g=folk.get('ezonai');if(g)g.look=lookOf('ezonai')});achieve('aritorSponsored')}
  const stage=()=>{const s=staged();return scene?{...s,...scene.at}:s};
  function staged(){
    if(eve())return EVENING.at;
    if(feasting())return {barna:seatAt(2,'drink'),ezonai:seatAt(3),chosk:seatAt(0,'drink'),brosk:seatAt(1,'drink'),sangi:seatAt(4,'drink'),vandian:seatAt(5,'drink'),fayodan:{x:-23.55,z:-12.4,yaw:-Math.PI/2,act:'sit',in:true},teg:teg_==='door'?{x:2.6,z:12.0,yaw:-Math.PI+0.7,act:null,in:true}:{x:3.4,z:4.6,yaw:0.4,act:'floor'}};
    if(D){const b=D.b,out={},w=(k,x,z,act='watch',o={})=>{out[k]={x,z,yaw:Math.atan2(x-(D.ez.x+D.teg.x)/2,z-(D.ez.z+D.teg.z)/2),act:mood==='watch'?act:mood,...o}};
      if(b<11||b===11&&D.t<2.7){for(const k of ['chosk','brosk','sangi','barna'])w(k,...SPOTS[k],null);w('vandian',...SPOTS.vandian,'lean');out.vandian.act='lean';out.vandian.yaw=Math.PI*0.25;out.fayodan={x:-23.55,z:-12.4,yaw:-Math.PI/2,act:'sit',in:true}}
      else{for(const k of ['chosk','brosk','sangi'])w(k,...SPOTS[k],null);const T=D.teg,held=b===12&&D.t>1.4,s=[-1,1];['barna','vandian'].forEach((k,i)=>{const a=T.yaw+s[i]*1.25;out[k]={x:held?T.x-Math.sin(a)*0.72:T.x-Math.sin(a)*0.8,z:held?T.z-Math.cos(a)*0.72:T.z-Math.cos(a)*0.8,yaw:Math.atan2(-Math.sin(a+Math.PI),-Math.cos(a+Math.PI)),act:held?'point':null,run:!held}});out.fayodan={x:-15.2,z:-12.2,yaw:-Math.PI/2-0.6,act:null}}
      return out}
    // till the meal after it Ezonai lies in his cell, Barna by him
    if(sick||rec.duel===day&&f<0.475&&f>0.25){const [s,i]=CELLS.ezonai,w=(HALL.z1-HALL.z0)/7,z=HALL.z0+w*(i+0.5),x=HALL.x+s*4.05;return {ezonai:rec.sat===day?{x:x-s*0.25,z:z+w/2-0.95,yaw:-s*Math.PI/2,act:'sit',in:true}:{x,z:z+w/2-0.62,yaw:Math.PI/2,act:'lie',in:true},barna:{x:x-0.9,z:z-0.25,yaw:-2.2,act:null,in:true},vandian:{x:HALL.x+0.35,z:z+0.2,yaw:-Math.PI/2,act:null,in:true},teg:{x:CELLS.teg[0]*4.05+HALL.x,z:HALL.z0+w*(CELLS.teg[1]+1)-0.62,yaw:Math.PI/2,act:'lie',in:true}}}
    if(spent()||woken===day&&f<0.735){const [s,i]=CELLS.ezonai,w=(HALL.z1-HALL.z0)/7,z=HALL.z0+w*(i+0.5),x=HALL.x+s*4.05,up=woken===day;return {ezonai:{x:up?x-s*0.25:x,z:up?z+w/2-0.95:z+w/2-0.62,yaw:up?-s*Math.PI/2:Math.PI/2,act:up?'sit':'lie',in:true},barna:{x:x-0.9,z:z-0.25,yaw:-2.2,act:null,in:true},vandian:{x:HALL.x+0.35,z:z+0.2,yaw:-Math.PI/2,act:null,in:true}}}
    if(letter===2||letter===3)return {fayodan:{x:2.6,z:12.3,yaw:Math.PI,act:null,in:true}};
    if(L?.on)return {barna:null};return null}

  /* ---------- the letter ---------- */
  // the table talks, Fayodan walks over from his office and reads, and the table talks again. 0 nothing, 1 the table, 2 he is on his way, 3 he reads, 4 it is done
  function meal(){
    const here=lz>11&&lz<17.6&&lx>-16&&lx<7.6;
    if(letter===2){const g=folk.get('fayodan');if(g?.on&&Math.hypot(g.lx-2.6,g.lz-12.3)<0.3&&!g.path){letter=3;later(0.4,()=>{const u=chat([...LINES.bastard,...LINES.letter.map(x=>['fayodan',x])],0.5);later(u,()=>{letter=4;const v=chat(LINES.after);later(v,()=>{if(!here_())return;rec.letter=day;keep();say('The next battle: Vreh\'s Valley. The game masters have yet to name the day.',5)})})})}}
    else if(!letter&&rec.duel!==undefined&&rec.letter===undefined&&partOf(f)==='meal'&&here&&!watching&&speaking<=0){letter=1;later(chat(LINES.table)*0.6,()=>{letter=2;heard('aritorHouseDoor',2.6,11,30)})}
    else if(!here&&Math.hypot(lx,lz)>40)letter=0;   // (gone off in the middle of it: another day, then)
  }
  const here_=()=>Math.hypot(lx,lz-14)<34;

  /* ---------- Barna's lesson ---------- */
  let L=null;const swing={t:-1,wait:0,struck:false,block:0};
  const barnaAt=()=>folk.get('barna');
  function lesson(){
    const g=barnaAt();if(!g?.on||L)return;const story=pendingDuel();L={on:true,step:'open',t:0,n:0,mv:null,mt:0,story,said:0};g.busy=true;g.path=null;arm('woodsword');swing.t=-1;
    talk('barna',story?LINES.lesson.here:LINES.lesson.plain)}
  const stepTo=(s,text,k=0)=>{L.step=s;L.t=-k;L.n=0;L.mv=null;L.at=undefined;if(text)talk('barna',text)};
  function strikeBy(m){L.mv=m;L.mt=0;L.hit=false}
  function leave(text){const g=barnaAt();if(g)g.busy=false;L=null;arm('');if(text)talk('barna',text)}
  function teach(dt){
    const g=barnaAt(),d=Math.hypot(me.x-g.x,me.z-g.z);if(!g){L=null;return}if(d>7.5){leave(LINES.lesson.left);return}
    L.t+=dt;L.mt+=dt;hint='';const yaw=Math.atan2(g.x-me.x,g.z-me.z);g.yaw=yaw;g.arm='woodsword';g.on=true;g.walk=0;
    // he keeps at a sword's distance
    const want=2.0,[gx,gz]=H.local(g.x,g.z);if(Math.abs(d-want)>0.25&&!L.mv){const s=clamp(d-want,-1,1)*dt*1.5,x=gx+(lx-gx)/d*s,z=gz+(lz-gz)/d*s;if(free(x,z,0.3)){set(g,x,z,0);g.yaw=yaw;g.walk=Math.abs(s/dt)>0.4?1:0}}
    const M=L.mv&&STYLES.sword.moves[L.mv],hitAt=M?.hit??0.52;let struckNow=false;
    // slow at first: he waits with the sword drawn back
    if(L.mv){const hold=L.slow?0.55:0.2,t=L.mt<0.3?L.mt:L.mt<0.3+hold?0.3:L.mt-hold;struckNow=t>=hitAt&&!L.hit;if(struckNow)L.hit=true;g.act='sword';g.at=momentOf('sword',L.mv,Math.min(t,M.dur));if(t>M.dur)L.mv=null}
    else{g.act='sword';g.at=momentOf('sword','guard',clock%2.4)}
    // the crawler's own wooden sword
    swing.wait-=dt;swing.block+=((me.guard&&swing.t<0?1:0)-swing.block)*Math.min(1,dt*12);let mineHit=false;
    if(me.press&&swing.wait<=0&&swing.t<0&&!me.guard&&L.t>0.4){swing.t=0;swing.struck=false;swing.wait=0.7;snd('swingSteel',{vol:0.4})}if(me.press)used=true;
    if(swing.t>=0){swing.t+=dt/0.7;if(!swing.struck&&swing.t>0.44){swing.struck=true;mineHit=d<2.9&&((g.x-me.x)*me.fx+(g.z-me.z)*me.fz)/(d||1)>0.7}if(swing.t>=1)swing.t=-1}
    const S_=L.step,A=(n)=>LINES.lesson[n];
    if(S_==='open'){hint='Barna holds out a wooden sword. You take it.';if(L.t>3.6)stepTo('sweep')}
    else if(S_==='sweep'){if(!L.mv&&!L.n){L.slow=false;strikeBy('cutLow');L.n=1}if(struckNow){heard('aritorStrike',lx,lz,20,{hard:true});hurt();rumble(0.9,300);L.down=1;later(0.7,()=>talk('barna',A('guard')));later(4.6,()=>L&&talk('barna',A('free')));later(12.6,()=>L&&talk('barna',A('price')))}if(L.t>20)stepTo('stand',A('stand'))}
    else if(S_==='stand'){hint='Crouch, and hold it: knees bent, on the balls of your feet';if(me.crouch)L.n+=dt;else if(L.n>0.2&&!L.more&&L.t>5){L.more=true;talk('barna',A('more'))}if(L.n>2.2)stepTo('block',A('block'),1.2)}
    else if(S_==='block'||S_==='both'){
      hint=S_==='block'?'Raise your guard before the blow lands: '+Math.min(3,L.n)+' of 3':'Guard, then strike back at once: '+Math.min(3,L.n)+' of 3';
      if(!L.mv&&L.t>(L.next??1.6)){L.slow=S_==='block';strikeBy(['cutHigh','cutBack','cutLow','thrust'][Math.floor(rng()*4)]);L.next=L.t+(S_==='block'?3.3:3.0)+rng()*0.8}
      if(struckNow){if(swing.block>0.5){heard('aritorStaves',lx,lz,20,{hard:true});rumble(0.3,120);if(S_==='block'){L.n++;if(L.n===1)talk('barna',A('eased'));if(L.n>=3)stepTo('strike',A('strike'),0.6)}else L.window=L.t+1.5}else{heard('aritorStrike',lx,lz,20);hurt();rumble(0.6,200);if(speaking<=0)talk('barna',A('late'))}}
      if(S_==='both'&&mineHit){heard('aritorStaves',gx,gz,20,{hard:true});if(L.t<(L.window??-1)){L.n++;L.window=-1;if(speaking<=0)talk('barna',A('good'));if(L.n>=3)finish()}}}
    else if(S_==='strike'){hint='Strike at him: '+Math.min(3,L.n)+' of 3';if(mineHit){heard('aritorStaves',gx,gz,20,{hard:true});L.n++;L.mv='parryHigh';L.mt=0.42;L.hit=true;L.slow=false;if(L.n===2)talk('barna',A('good'));if(L.n>=3)stepTo('both',A('both'),1.6)}}
  }
  function finish(){const story=L.story;rec.lessons=(rec.lessons||0)+1;rec.lesson=day;keep();achieve('aritorLesson');leave(LINES.lesson.end);later(3.4,()=>say(rec.lessons<=3?'You stand steadier. Your blows land a little harder now, here and on the sand.':'It is all in your feet now.',4.5));if(story)later(6,()=>{if(pendingDuel())begin()})}
  const begin=()=>{if(D||!lead())return;startDuel();send({op:'duel',n:day,b:0,t:0,h:[]})};

  /* ---------- a bout in the ring ---------- */
  let bout=null,foe=null,anim={who:null,t:9,mv:null},over_=null;
  function spar(k){
    const g=folk.get(k),c=crawler();if(!g?.on||!c||bout)return;foe=g;g.busy=true;g.path=null;over_=null;arm('woodsword');swing.t=-1;swing.block=0;
    const [X,Z]=at(RING.x+1.05,RING.z);fade=1;put(X,Z,-(H.yaw+Math.PI/2),undefined);set(g,RING.x-1.05,RING.z,-Math.PI/2);
    talk(k,RING_LINES.start[k]);
    bout=createBout({c,foe:foeOf(k,c.level),rng,onLine(kind){anim={kind,t:0};if(kind==='mine'||kind==='missed'){swing.t=0;later(0.32,()=>heard(kind==='mine'?'aritorStrike':'aritorStaves',lx,lz,20,{hard:true}))}
      else if(kind==='hit'||kind==='dodged')later(0.5,()=>{heard(kind==='hit'?'aritorStrike':'aritorWhoosh',lx,lz,20,{hard:kind==='hit'});if(kind==='hit'){hurt();rumble(0.5,160)}});else if(kind==='down')later(0.4,()=>{heard('aritorThud',lx,lz,30);heard('aritorCheer',lx,lz,40,{vol:0.6})});else if(kind==='fell')rumble(1,400)},
      onOver(how){over_={how,t:0,k};rec.bouts=(rec.bouts||0)+1;rec.met={...(rec.met||{}),[k]:day};let note='';
        if(how==='won'){const i=LADDER.findIndex(q=>q.k===(k==='brosk'?'chosk':k));if(i===(rec.rank||0)){rec.rank=i+1;note=' You are '+LADDER[i].place+' in the yard now.';if(rec.rank>=LADDER.length)achieve('aritorYard')}achieve('aritorSpar')}
        keep();talk(k,RING_LINES[how][k]);if(note)later(3.2,()=>say(note.trim()+(TERMS[rec.rank].cut<TERMS[rec.rank-1].cut?' Fayodan keeps less of what you win.':''),4.5))}})}
  function sparring(dt){
    const g=foe,k=g.k;anim.t+=dt;swing.block+=((bout.on&&bout.B.dodge?1:0)-swing.block)*Math.min(1,dt*8);if(swing.t>=0){swing.t+=dt/0.7;if(swing.t>=1)swing.t=-1}
    g.yaw=Math.atan2(g.x-me.x,g.z-me.z);g.arm='woodsword';g.act='sword';g.walk=0;const t=anim.t,m={mine:'hurt',missed:'parryHigh',hit:'cutHigh',dodged:'cutBack',tell:'cutHigh',down:null}[anim.kind],T=m&&STYLES.sword.moves[m];
    if(anim.kind==='down'||over_?.how==='won'){g.act='floor';g.at=undefined;g.arm=null}else if(anim.kind==='tell')g.at=momentOf('sword','cutHigh',Math.min(t,0.3));else if(T&&t<T.dur*(m==='hurt'?0.6:1))g.at=momentOf('sword',m,t);else g.at=momentOf('sword','guard',clock%2.4);
    bout.update(dt);
    const far=Math.hypot(lx-RING.x,lz-RING.z)>RING.r+1.6;if(far&&bout.on){bout.close();over_={how:'yielded',t:0,k};talk(k,RING_LINES.yielded[k])}
    if(over_&&(over_.t+=dt)>2.6){g.busy=false;g.want=null;bout=null;foe=null;over_=null;arm('')}
  }

  /* ---------- what one may do, and say ---------- */
  function offer(t,fn){if(aimed)return;aimed=true;label=t;if(me.press){used=true;fn()}}
  const signed=()=>rec.signed!==undefined;
  function offers(){
    if(watching||D||L||bout)return;
    // one's own cell
    if(signed()){const x=HALL.x+CELLS.self[0]*4.05,w=(HALL.z1-HALL.z0)/7,z=HALL.z0+w*(CELLS.self[1]+1)-0.62;if(Math.hypot(lx-x,lz-z)<1.9){const t=f<0.243?day+0.243:day+1.243;return offer('sleep until dawn',()=>{fade=1;held=true;later(0.35,()=>{jump(t);first=true;later(0.6,()=>say(rec.lesson===day?'':'Dawn. Wood is clacking somewhere in the courtyard, round the corner.',4.5))})})}}
  }
  const sparTime=()=>['breakfast','train','rest'].includes(partOf(f));
  const K=id=>typeof id==='string'&&id.startsWith(PRE)?id.slice(PRE.length):'';
  function topics(id){
    const k=K(id),out=[];if(!k||watching)return out;
    if(k==='fayodan'){if(!signed())out.push({key:'sign',label:'I want to train here'});else out.push({key:'rank',label:'Where do I stand?'});out.push({key:'game',label:'When is the next game?'})}
    if(k==='barna'&&['dawn','breakfast','train'].includes(partOf(f))&&!sick)out.push({key:'lesson',label:'Teach me the sword'});
    if(k==='ezonai'&&rec.duel!==undefined&&!rec.thanked)out.push({key:'duel',label:'That was quite a fight'});
    if(canSpar(k)&&sparTime()&&!pendingDuel()&&!D&&!folk.get(k)?.busy)out.push({key:'spar',label:'Spar with me'});
    return out;
  }
  function pick(id,key){
    const k=K(id);if(!k)return {line:''};
    if(key==='sign'){if(!signed()){rec.signed=day;keep();later(5.5,()=>say('You have signed on with the Tega School. Your cell is in the barracks: in by the door, third on the left.',6));achieve('aritorTega')}return {line:LINES.sign}}
    if(key==='rank')return {line:LINES.rank(Math.min(5,rec.rank||0))};
    if(key==='game'){const t=Math.floor(next_(sky.t)??nextGame(sky.t,kirodon()?.seen!==undefined));return {line:LINES.game(t-day,kind(t),kind(t)==='league'&&!fixture(roundOn(t)??0).five.includes(4))}}
    if(key==='lesson'){if(rec.lesson===day)return {line:LINES.lesson.done};if(Math.hypot(lx-CORNER.x,lz-CORNER.z)>9)return {line:'Not here. Round the corner, by the skideram tree.'};later(0.05,lesson);return null}
    if(key==='duel'){rec.thanked=true;keep();const T=LINES.thanks;return {line:rec.took?T.took:(rec.helped||0)>=5?T.full:(rec.helped||0)>0?T.some:T.none}}
    if(key==='spar'){
      if(!signed())return {line:'Ask Fayodan first. You want to swing wood in here, you wear the black.'};
      if(rec.met?.[k]===day)return {line:'Once a day is enough for these bones. Tomorrow.'};
      const i=LADDER.findIndex(q=>q.k===(k==='brosk'?'chosk':k));if(i>(rec.rank||0))return {line:k==='teg'?'You? Come back when there is nobody left between us.':'Start lower down. '+FOLK[LADDER[rec.rank||0].k].name+' is the one you want first.'};
      if(!crawler())return {line:'Not today.'};later(0.05,()=>spar(k));return null}
    return {line:''};
  }

  const api={
    update(dt,m,state,{watching:w=false,aloft=false}={}){
      if(gone||!H)return;me=m;sky=state;watching=w;dt_=dt;clock+=dt;aimed=used=false;label='';hint='';speaking=Math.max(0,speaking-dt);hush=Math.max(0,hush-dt);if(Math.abs(sky.t-was)>0.008){first=true;scene=null}was=sky.t;const nd=Math.floor(sky.t);   // (a leap of the clock: everybody is where they would be)
      if(nd!==day){day=nd;sick=false}f=sky.t-day;[lx,lz]=H.local(me.x,me.z);
      for(let i=waits.length-1;i>=0;i--)if((waits[i].t-=dt)<=0)waits.splice(i,1)[0].fn();
      if(fade>0&&!held)fade=Math.max(0,fade-dt*0.9);if(held&&waits.length===0)held=false;if(held&&(quiet+=dt)>1){held=false;quiet=0}
      const near=Math.hypot(lx,lz)<NEAR;
      if(!near&&!D){if(!first){for(const g of folk.values()){g.on=false;g.busy=false}first=true;scene=null;fill(false);if(L)L=null;if(bout){bout.close();bout=null}}yard?.update(dt,me.eye||me);return}
      if(early){const q=early;early=null;api.recv(q)}
      if(sick&&f>=0.475)sick=false;
      // it begins when the lesson is over, or when somebody is about and the sun is well up
      if(!L&&!D&&!bout&&!aloft&&lead()&&!w&&pendingDuel()&&(f>0.33||rec.lesson===day)&&Math.hypot(lx,lz)<34&&speaking<=0&&!waits.length)begin();
      if(D)duel(dt);people(dt);if(L)teach(dt);if(bout)sparring(dt);meal();feast();aftermath();evening();sponsored();acts(dt);if(!scene)yard?.plate(null);offers();
      if(sick&&!rec.cell&&!watching&&Math.hypot(lx-(HALL.x+1.4),lz-(HALL.z0+(HALL.z1-HALL.z0)/7*4.5))<3.2){rec.cell=true;rec.sat=day;keep();play(WOKE,0.2,{ezonai:bedOf()})}
      // a word about the yard to whoever comes in for the first time
      if(!signed()&&!rec.met0&&Math.hypot(lx,lz+13)<4&&folk.get('fayodan')?.on&&!D&&!w&&partOf(f)==='train'){rec.met0=1;talk('fayodan',LINES.offer[0])}
      if(!D)yard?.rope({lie:ROPE});yard?.well(f<0.30||f>0.93);yard?.update(dt,me.eye||me);
      if((f<0.30||f>0.93)&&(quietWell-=dt)<0){quietWell=2.4;heard('aritorWell',WELL.x,WELL.z,22)}
    },
    recv(m,from){
      if(gone||!m||typeof m!=='object')return;if(!sky){if(m.op==='duel')early=m;return}
      if(m.op==='duel'){if(lead()&&from!==undefined&&D||m.n!==day||!Number.isInteger(m.b))return;const h=Array.isArray(m.h)?m.h.slice(0,12):[];if(!D){if(rec.duel===day)return;startDuel(m.b,m.t,h);return}if(D.b!==m.b||Math.abs(D.t-m.t)>0.4||h.length>Object.keys(D.helps).length)D.jump(m.b,m.t,h)}
      else if(m.op==='help'&&lead()&&D&&m.b===D.b&&['warn','rope','pull','behind'].includes(m.k)){if(m.k==='behind')struck=String(from);D.help(m.k)}
    },
    topics,pick,
    block(b){if(!H||Math.abs(b.x-H.x)>45||Math.abs(b.z-H.z)>45)return;const push=(x,y,z,r)=>{if(Math.abs(y-b.y)>1)return;const dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz);if(d<r&&d>1e-4){b.x=x+dx/d*r;b.z=z+dz/d*r}};
      for(const g of folk.values())if(g.on&&g.act!=='lie'&&g.act!=='drop')push(g.x,g.y,g.z,g.busy?0.7:0.52);for(const g of extras)push(g.x,g.y,g.z,0.5)},
    actOf(id){if(id!=='me'&&String(id)!==String(mine())||!(L||bout))return null;return {arm:'woodsword',act:'sword',at:swing.t>=0?momentOf('sword','cutHigh',swing.t*1.1):momentOf('sword',swing.block>0.5?'parryHigh':'guard',swing.block>0.5?0.5:clock%2.4)}},
    get grip(){return (L&&L.t>1.4||L&&L.step!=='open'||bout)&&!watching?{swing:swing.t,block:swing.block,t:clock}:null},
    get hud(){return hint?{hint}:null},get bout(){return bout?.on?bout:null},get busy(){return !!(L||bout||D&&!watching&&Math.hypot(lx-D.ez.x,lz-D.ez.z)<18)},get training(){return !!L},
    get aimed(){return aimed},get used(){return used},get label(){return label},get fade(){return fade},get speaking(){return speaking>0||hush>0},
    get terms(){return signed()?TERMS[Math.min(5,rec.rank||0)]:TERMS[0]},get skill(){return Math.min(3,rec.lessons||0)},get record(){return rec},
    test:{folk,extras,get scene(){return scene},get D(){return D},get L(){return L},get bout(){return bout},spar,lesson,begin,way,free,event,BEATS,get stage(){return stage()},H,fresh:()=>{first=true}},
    dispose(){if(gone)return;gone=true;endDuel();fill(false);for(const g of folk.values())life?.guests?.delete(g);folk.clear();bout?.close();yard?.dispose()},
  };
  return api;
}
