// Door room: the city of Aritor on Koran Lake, streamed round the player. Its renderer, plan and models live in src/aritor/ (see docs/aritor.md).
// A shared visit: the leader's time and the Tryst dial's count are everyone's, the first one's market salt and day set the prices, and everybody
// sees the others as the people they made of themselves.
import {aritorRoom,warmCity,validStep} from '../aritor/room.js';
import {validDragon} from '../aritor/dragon-ride.js';
import {validMount} from '../aritor/mounts/kinds.js';
import {validTime} from '../aritor/clock.js';
import {validAboard} from '../aritor/ferry-ride.js';
import {validRider} from '../aritor/carriage-ride.js';

export default {
  id:'aritor',name:'a marble door carved with rings',look:'aritor',fadeIn:1.6,
  loads:true,preload:false,   // too big to build ahead on a floor; the plan alone is worked out early
  warm:()=>warmCity(),
  ownLeave:true,clearOnEmpty:true,
  hostEvent:(m,id,room,io)=>{
    const d=m.data,now=room.shared?.step||0;
    if(m.kind==='hour'){if(!validStep(d)||d<=now||d>now+6)return;room.shared={...room.shared,step:d}}
    // the city's time: from the leader, or from whoever has just turned the dial; kept for late comers, and only ever later
    else if(m.kind==='time'){
      const kept=room.shared?.t;
      if(!d||!validTime(d.t)||!(d.jump===true||!io.leader||io.leader(room)===id)||validTime(kept)&&d.t<=kept)return;
      room.shared={...room.shared,step:validStep(d.step)&&d.step>now?d.step:now,t:d.t};
    }
    // the street events (src/aritor/events/): the first start of each number wins, and only the current one can be acted on
    else if(m.kind==='ev'){
      const ev=room.shared?.ev;if(!d||!Number.isInteger(d.n)||JSON.stringify(d).length>3000)return;
      if(d.op==='start'){if(d.n<=(ev?.n||0))return;room.shared={step:now,...room.shared,ev:{n:d.n,id:d.id,place:d.place,seed:d.seed,s:null}}}
      else if(!ev||d.n!==ev.n||(d.op!=='do'&&d.op!=='sync'))return;
      else if(d.s)room.shared={...room.shared,ev:{...ev,s:d.s}};
    }
    // Oboras's tide walk (src/aritor/tidewalk/): the first start of each day wins, the leader says where it stands, anybody may answer
    else if(m.kind==='tide'){
      const t=room.shared?.tide;if(!d||!Number.isInteger(d.n)||JSON.stringify(d).length>300)return;
      if(d.op==='start'){if(d.n<=(t?.n||0))return;room.shared={step:now,...room.shared,tide:{op:'state',n:d.n,k:0,bt:0,s:0,h:0,fresh:1}}}
      else if(!t||d.n!==t.n)return;
      else if(d.op==='state'){if(io.leader&&io.leader(room)!==id)return;room.shared={...room.shared,tide:d}}
      else if(d.op!=='answer')return;
    }
    // the Bard's evening (src/aritor/bardshow/): told alike; his cake goes to the first who takes it
    else if(m.kind==='bard'){
      const t=room.shared?.bard;if(!d||!Number.isInteger(d.n)||JSON.stringify(d).length>200)return;
      if(d.op==='start'){if(d.n<=(t?.n||0))return;room.shared={step:now,...room.shared,bard:{op:'state',n:d.n,t:-0.01,c:0}}}
      else if(!t||d.n!==t.n)return;
      else if(d.op==='state'){if(io.leader&&io.leader(room)!==id||!Number.isFinite(d.t))return;room.shared={...room.shared,bard:t.c===2?{...d,c:2}:d}}
      else if(d.op==='cake'){if(t.c===2)return;room.shared={...room.shared,bard:{...t,c:2}}}
      else return;
    }
    // the Kirodon (src/aritor/arena/): the first start of each day wins; how it stands is the leader's to say, and the rest say who has put their
    // name down, when they raise their guard and when they strike
    else if(m.kind==='games'){
      const g=room.shared?.games;if(!d||!Number.isInteger(d.n)||d.n<0||d.n>1e7||JSON.stringify(d).length>4000)return;const boss=!io.leader||io.leader(room)===id;
      if(d.op==='start'){if(!boss||d.n<=(g?.n||0))return;room.shared={step:now,...room.shared,games:{op:'state',n:d.n,kind:d.kind,story:d.story,who:d.who,o:d.o}}}
      else if(d.op==='state'){if(!boss||d.n!==g?.n)return;room.shared={...room.shared,games:{...d,ev:[]}}}
      else if(!['sign','guard','swing','hit','warn','mount','steer','still','push','steady'].includes(d.op))return;
    }
    // the morning at the Tega School (src/aritor/arena/school.js): the leader says how far the duel has come, the rest how they helped
    else if(m.kind==='tega'){
      if(!d||!Number.isInteger(d.n)||d.n<0||d.n>1e7||!Number.isInteger(d.b)||d.b<0||d.b>20||JSON.stringify(d).length>600)return;const boss=!io.leader||io.leader(room)===id;
      if(d.op==='duel'){if(!boss||!Number.isFinite(d.t)||!Array.isArray(d.h)||d.h.length>12)return;room.shared={step:now,...room.shared,tega:d}}
      else if(d.op!=='help'||!['warn','rope','pull','behind'].includes(d.k))return;
    }
    // the metal dragon (src/aritor/dragon-ride.js): one rider at a time, and the first to ask has it
    else if(m.kind==='dragon'){
      const q=room.shared?.dragon||{by:null,at:null},taken=q.by!==null&&q.by!==id&&room.members.has(q.by);
      if(d?.op==='on'){if(taken){io.publish('input',{i:m.i,id,kind:'dragon',data:{op:'no',...q},all:true},id);return}room.shared={step:now,...room.shared,dragon:{by:id,at:q.at}}}
      else if((d?.op==='at'||d?.op==='off')&&q.by===id&&validDragon(d.at))room.shared={step:now,...room.shared,dragon:{by:d.op==='at'?id:null,at:d.at}};
      else return;
    }
    // the market (src/aritor/trade/): the first salt and day win; a later one is told which those were (an older client sends no day)
    else if(m.kind==='market'){
      if(!d||!Number.isInteger(d.salt)||d.salt<0||d.salt>1e6)return;const kept=room.shared?.market,on=room.shared?.marketDay;
      const day=Number.isInteger(d.day)&&d.day>=0&&d.day<=1e7?d.day:undefined;
      if(kept!==undefined){if(kept!==d.salt||on!==undefined&&on!==day)io.publish('input',{i:m.i,id,kind:'market',data:on===undefined?{salt:kept}:{salt:kept,day:on},all:true},id);return}
      room.shared={step:now,...room.shared,market:d.salt,...(day===undefined?{}:{marketDay:day})};
    }
    // how each of them made themselves (src/aritor/self/bodies.js), for as long as they are here
    else if(m.kind==='self'){
      if(!d||typeof d!=='object'||JSON.stringify(d).length>600)return;
      const selves={...room.shared?.selves,[id]:{people:d.people,look:d.look}};for(const k of Object.keys(selves))if(!room.members.has(k))delete selves[k];
      room.shared={step:now,...room.shared,selves};
    }
    // the day's jobs (src/aritor/jobs/): the leader's list is everybody's
    else if(m.kind==='jobs'){if(io.leader&&io.leader(room)!==id||!d||!Array.isArray(d.ai)||d.ai.length>3||JSON.stringify(d).length>9000)return;room.shared={step:now,...room.shared,jobs:{day:d.day,ai:d.ai}}}
    // a name somebody's AI has given a made thing (src/aritor/items/words.js): the first one stands, and is kept for late comers
    else if(m.kind==='named'){
      if(!d||typeof d.id!=='string'||d.id.length>40||typeof d.name!=='string'||typeof d.about!=='string'||JSON.stringify(d).length>420)return;
      const kept=room.shared?.named||[];if(kept.some(q=>q.id===d.id))return;
      room.shared={step:now,...room.shared,named:[...kept,{id:d.id,name:d.name,about:d.about}].slice(-24)};
    }
    // what a side quest has changed at its place (jobs/places-state.js): passed on, not kept, as it is told again and again
    else if(m.kind==='quest'){if(!d||!Array.isArray(d.c)||d.c.length!==6||JSON.stringify(d).length>200)return}
    // who sits where, and who rides which ferry and where on its deck (sit.js, ferry-ride.js): passed on, not kept, as each is told again and again
    else if(m.kind==='seat'){if(d!==null&&(!d||!Number.isFinite(d.x)||!Number.isFinite(d.z)||d.fb!==undefined&&!(Array.isArray(d.fb)&&d.fb.length===2&&d.fb.every(Number.isInteger))))return}
    // whose mount is where, and who is in the saddle (src/aritor/mounts/): passed on, not kept, as it is told again and again
    else if(m.kind==='mount'){if(!validMount(d))return}
    // who is at work at a bench (src/aritor/craft/): passed on, not kept
    else if(m.kind==='work'){if(d!==null&&d?.act!=='hammer'&&d?.act!=='mend')return}
    // the street and the hunt as friends see them (src/aritor/street/party.js): passed on, not kept
    else if(m.kind==='street'){if(!d||typeof d.op!=='string'||d.op.length>8||JSON.stringify(d).length>4000)return}
    else if(m.kind==='aboard'){if(d!==null&&!validAboard(d)&&!validRider(d))return}   // (or which carriage or cart: carriage-ride.js)
    else return;
    // (handed to whoever walks in later)
    for(const to of room.members.keys())if(to!==id)io.publish('input',{i:m.i,id,kind:m.kind,data:d,all:true},to);
  },
  mobs:['aritor-tidewalker','aritor-padayipm','aritor-basodor','aritor-bruskav','aritor-jecooth','aritor-horse',
    'aritor-skotter','aritor-goat','aritor-dog','aritor-cat','aritor-pig','aritor-donkey','aritor-deer','aritor-rabbit','aritor-dragon','aritor-flomgogem','aritor-treeosk','aritor-vinebug','aritor-skizat','aritor-panther'],
  achievements:[{id:'aritorRider',title:'Four legs, or two',desc:'Ride a mount of your own in Aritor'},{id:'aritorRing',title:"Gado's Thoroughfare",desc:'Walk the whole ring road around Aritor in one visit'},
    {id:'aritorTideWalk',title:"The tide that shouldn't grow",desc:'Hear a scholar out at the edge of the lake'},
    {id:'aritorKirodon',title:'Black ring',desc:'Fight in a Kirodon'},{id:'aritorStanding',title:'One of forty-eight',desc:'Be on your feet when the last horn of a Kirodon sounds'},
    {id:'aritorVreh',title:'An example of what not to do',desc:"Fight in the Battle of Vreh's Valley"},{id:'aritorStampede',title:'Hold the yacaks',desc:'Be on the back of something fast when the last horn sounds'},
    {id:'aritorStill',title:'Written down as dead',desc:'Get somebody out of the Barbitseum alive who was not meant to leave it'},{id:'aritorOverheard',title:'Nobody is to know',desc:'Be in earshot of a secret outside the Barbitseum'},{id:'aritorEclipse',title:'First light',desc:'Fight in the Fourth Battle'},
    {id:'aritorLeague',title:'One of eight',desc:'Fight in a round of the league'},{id:'aritorRanked',title:'Cloth on the wall',desc:'Be one of the ten'},{id:'aritorSeason',title:'Nobody ever goes free',desc:'Be first of all the fighters when a season ends'},
    {id:'aritorVeil',title:'You never saw me',desc:'Carry something, and an answer to it'},{id:'aritorSponsored',title:'A better sword',desc:'Be in the courtyard when somebody has good news for once'},
    {id:'aritorTega',title:'The black cloth',desc:'Sign on with the Tega School'},{id:'aritorLesson',title:'Swinging begins with standing',desc:'Take a sword lesson at dawn'},
    {id:'aritorKeda',title:'A poor excuse for a warrior',desc:'Be in the courtyard when Teg trains the new boy'},{id:'aritorSpar',title:'Wood only',desc:'Win a bout in the sparring ring'},{id:'aritorYard',title:'First in the yard',desc:'Beat everybody there is to beat at the Tega School'}],
  build:c=>aritorRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear}),
};
