// The company at the middle table of the lounge under the nobles' seats, on the day of Vreh's Valley (docs/aritor.md "The lounge"): what they say
// before the horn and while they watch the mirror, and one of them who leaves in a hurry. arena/games.js runs it; the mirrors are gado.js's.
//   createLounge({P,cast,talk,glass}) -> {inside(me), update(dt,{me,near,bout,early,late,speaking}), talkers}
//     cast(k,at): puts a person of script.js PEOPLE somewhere; talk(name,text,{at}); bout: the run of games.js or null; early: before the horn;
//     late: for a while after it is over; tale: 'suffer' for the nameless game, when he is in no hurry at all and two others sit with him
import {TALE} from './vreh.js';
import {TALE as LATER} from './suffer.js';
import {SUFFER} from './later-lines.js';
import {COMPANY,LEAVES} from '../civic/arenalounge.js';
import {LINES} from './valley-lines.js';

const L=LINES.lounge,NAMES={aritea:'Aritea',vania:'Vania',dantin:'Dantin',yetan:'Yetan',kalri:'Kalri',lordA:'A lord',lordB:'Another lord'},after=n=>TALE.indexOf(n);
// who is at the table on the day of the nameless game
const GRIM=SUFFER.lounge,TABLE={aritea:COMPANY.aritea,kalri:COMPANY.kalri,lordA:COMPANY.vania,lordB:COMPANY.yetan},grim=n=>LATER.indexOf(n);
export function createLounge({P,cast=()=>null,talk=()=>{},glass=null}){
  const H=P.civic?.find(b=>b.id==='arenalounge'),talkers=[],queue=[],said=new Set(),path=[COMPANY.kalri,...LEAVES];
  let bleak=false,gone=0,who='',run=null,greet=false,since=0,tale=-1;
  const inside=me=>{if(!H||Math.abs(me.y-H.F)>3)return false;const [x,z]=H.local(me.x,me.z);return x>-10.8&&x<7&&z>-5.1&&z<17};
  const spot=(k,x,z,yaw,o={})=>{const [wx,wz]=H.world(x,z);return cast(k,{x:wx,y:H.F,z:wz,yaw:H.yaw+yaw,...o})};
  const say=(...L)=>{for(const q of L)queue.push(q)};
  // what they have to say about what the mirror shows, each thing once a battle
  const on=(k,when)=>{if(when&&!said.has(k)){said.add(k);while(queue.length&&!queue[0][2])queue.shift();say(...L[k].map(q=>[...q,true]))}};
  function watch(K){
    if(K.tale!==tale){tale=K.tale;since=K.t}const t=K.t-since,at=n=>K.tale===after(n),cat=K.B?.at(-1);
    on('loop',at('pact')&&t>4);on('cat',cat&&cat.st!=='under'&&cat.st!=='dead'&&K.tale>=after('twist'));
    on('again',at('three')&&t>0.8);on('mad',at('panther')&&t>0.5);
    on('eaten',at('panther')&&t>9);on('done',cat?.st==='dead'&&K.tale<=after('call'));on('head',at('call')&&t>1.5||at('head')&&t>5);on('same',K.over!==null&&K.t>K.over+6);
    // a battle joined late: nobody goes over what is past
    if(K.tale>after('panther')){for(const k of ['loop','cat','again','mad','eaten'])said.add(k);if(!gone)gone=1e3}
  }
  const seats=()=>bleak?TABLE:COMPANY,cells=k=>(bleak?GRIM:L).cells[k];
  // on the day of the nameless game: one of them talks, and Aritea looks at the wall
  function grieve(K){const on=(k,when)=>{if(when&&!said.has(k)){said.add(k);say(...GRIM[k])}},at=n=>grim(n);
    if(K.t>62&&!said.size)for(const k of ['start','boast'])said.add(k);on('start',K.tale>=at('bows')&&K.t<40);on('boast',K.tale>=at('press')&&K.t>40);on('faint',K.tale===at('flood')&&K.t-K.taleAt>4.5);on('done',K.over!==null&&K.t>K.over+3)}
  return {
    talkers,inside,
    update(dt,{me,near=false,bout=null,early=false,late=false,speaking=0,tale:kind='vreh'}){
      const dark=kind==='suffer';if(dark!==bleak){for(const k in NAMES)cast(k,null);bleak=dark;queue.length=0;said.clear();gone=0}
      talkers.length=0;const here=near&&!!H&&(early||late||bout);
      if(!here){for(const k in NAMES)if(who||k==='kalri')cast(k,null);who='';glass?.star(null);greet=false;queue.length=0;return}
      if(bout!==run){run=bout;if(bout){said.clear();gone=0;tale=-1}}
      const in_=inside(me),K=bout?.K;
      if(in_&&early&&!greet){greet=true;say(...(dark?GRIM:L).before)}
      if(dark){if(in_&&K&&K.t>0)grieve(K)}else if(in_&&K&&K.t>0)watch(K);else if(K&&K.tale>after('panther')&&!gone)gone=1e3;
      // one line, then the next
      if(speaking<=0){who='';if(in_&&queue.length){const [k,text,brief]=queue.shift(),c=seats()[k]||COMPANY[k];if(!(k==='kalri'&&gone)){who=k;const [x,z]=H.world(c[0],c[1]);talk(NAMES[k],text,{at:{x,z},...(K?.t>0&&(brief||bleak)&&{hold:queue.length?3.2:5})});if(L.leaving===text)gone=0.001}}else if(!in_)queue.length=0}
      const busy=!!K&&K.t>0&&K.over===null,tense=busy&&K.tale>=after('panther');
      for(const k in seats()){const [x,z,yaw,seat]=seats()[k];
        if(k==='kalri'&&gone){
          // he goes round the tables to the door, and does not look back
          if(!(speaking>0&&who==='kalri'))gone+=dt;let s=(gone-0.6)*1.75,i=0;while(i<path.length-1){const d=Math.hypot(path[i+1][0]-path[i][0],path[i+1][1]-path[i][1]);if(s<d)break;s-=d;i++}
          if(i>=path.length-1){cast(k,null);continue}
          const [a,b]=[path[i],path[i+1]],d=Math.hypot(b[0]-a[0],b[1]-a[1]),q=Math.max(0,s)/d;spot(k,a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,s>0?Math.atan2(-(b[0]-a[0]),-(b[1]-a[1])):yaw,{walk:s>0?1.75:0,talk:who===k?1:0});continue}
        const talks=who===k?1:0,act=seat?'sit':talks?null:k==='dantin'&&said.has('done')&&K?.over===null&&K.tale<=after('call')?'cheer':dark?(busy&&k!=='aritea'?'browse':null):tense?'watch':busy&&k!=='aritea'?'browse':null;
        const o={act,talk:talks};
        if(k==='aritea'&&glass){const [wx,wz]=H.world(x,z),y=H.yaw+yaw,look=dark?null:!who||talks?busy?0:null:COMPANY[who],to=look?Math.atan2(-(look[0]-x),-(look[1]-z))-yaw:0;
          if(glass.star(Math.hypot(wx-me.x,wz-me.z)<16?{x:wx,y:H.F,z:wz,yaw:y,talk:talks,gaze:Math.max(-0.9,Math.min(0.9,Math.atan2(Math.sin(to),Math.cos(to))))}:null,dt)){cast(k,null);talkers.push({k,g:{x:wx,y:H.F,z:wz,act:null},lines:cells(k)});continue}}
        const g=spot(k,x,z,yaw,o);if(g?.on&&!busy)talkers.push({k,g,lines:cells(k)})}
    },
  };
}
