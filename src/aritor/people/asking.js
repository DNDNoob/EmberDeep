// Asking somebody in the street the way (docs/aritor.md "Asking the way"): who tells and who will not, and the asking itself, which thinks a
// little each frame so that a long way through the city never holds a frame up. ./society.js runs it for the talk list and ./chat.js for what
// is said or typed. The places are ./where.js, the words of the way ./directions.js. No THREE and no page.
//   createAsking({P,person,context,feel,rng}) -> {find(text), want(key), menu(page,me), wont(id) -> why they will not ('' when they will),
//     no(id,why) -> their words for it, start(id,want,{who,me,done(told)}), update(), cancel(), busy (whose id), last, streets (./directions.js),
//     ways, places}
//   told: {text,at,found}: what is said, what to point at, and where it is
import {createWays,villageWays} from '../ways.js';
import {createPlaces,asksWay} from './where.js';
import {createDirections} from './directions.js';
import {voiceOf,bandOf,gruff,fill} from './lines.js';

const L=s=>s.split('|'),SLICE=4;
// why somebody will not say, and how they put it
const NO={
  gruff:{
    guard:L('Do I look like a signpost? Move along.|Read the plates on the corners. That is what they are for.|I guard the street. I do not explain it.'),
    noble:L('I am not a street plan. Good day.|Ask somebody with less to do.|Kalon\'s fire, is there nobody else to ask?'),
    low:L('What stoning business is it of mine where you want to go?|Find it your mucking self.|You have eyes. Use them.|Stones, do I look like your mother?'),
    scholar:L('I am in the middle of a thought. Was.|There are maps. Consult one.'),
    plain:L('Stones! Do I look like a signpost?|You have two feet and two eyes. Work it out.|I have my own day to get through. Ask somebody else.|By Kalon\'s fire, another one who is lost. No.|If I stopped for every stoning fool who lost the way, I would never get home.|No idea. And if I had one, I would keep it.'),
  },
  cross:{
    child:L('You were mean. I am not telling.|No! You are horrible.'),
    guard:L('After the way you spoke to me? Find it yourself.|I remember your manners. Move along.'),
    noble:L('After your last remarks? I think not.|One does not insult a person and then ask for directions.'),
    plain:L('You? After what you said to me? Ask a wall.|I would sooner direct a skotter. Go on, get away.|I have not forgotten how you spoke to me. Find your own way.|For you? There is more than one way to milk a skot, and not one of them is asking me.'),
  },
  known:{
    child:L('Mam says I am not to talk to you.|You are the one they talk about! I am not telling you anything.'),
    guard:L('I know your face, and not from anything good. Keep walking.|You want to know where things are? I would rather know where you are.'),
    royal:L('You are known to us. Move along.'),
    noble:L('Your name has reached this quarter. You will find no help here.'),
    low:L('Heard about you. No.|You bring the Guard with you wherever you go. Muck off.'),
    plain:L('I have heard about you. I am not helping you find anything.|You are the one they talk about. Find it yourself.|Stones, no. I know what you did.|So that you can rob the place? No.'),
  },
  post:{royal:L('The King\'s Guard does not give directions. Ask the City Guard.|I am on duty. Ask in the street.|I am not a signpost. Move along.')},
};

export function createAsking({P,person,context=()=>({}),feel=()=>0,rng=Math.random,places=createPlaces(P),ways=createWays(P),village=villageWays(P)}){
  const D=createDirections(P,{places,ways,village});
  let job=null,last=null;
  const pick=l=>l[Math.floor(rng()*l.length)%l.length];
  function wont(id){
    const p=person(id),band=bandOf(context(id)),fond=band==='warm'||band==='dear'||feel(id)>0,v=voiceOf(p);
    if(feel(id)<0&&band!=='dear')return 'cross';
    if(['enemy','wanted','hated','cold'].includes(band)||band==='watched'&&(v==='guard'||v==='royal'))return 'known';
    if(v==='royal'&&!fond)return 'post';
    return gruff(p)&&!fond?'gruff':'';
  }
  return {
    places,ways,streets:D,wont,want:places.want,menu:places.menu,
    // what a sentence asks the way to, or null
    find:text=>asksWay(text)?places.find(text):null,
    no(id,why){const p=person(id),t=NO[why]||NO.gruff;return fill(pick(t[voiceOf(p)]||t.plain||t.royal),p,context(id))},
    // who and me: {x,z} (and y), read again as the answer is worded, since the two may have moved a step
    start(id,want,{who,me,done}){last=want;job={id,want,who,me,done,it:D.find(want,me)}},
    // a slice of the thinking; the answer goes to `done`
    update(ms=SLICE){
      if(!job)return;
      const until=performance.now()+ms;let r;
      do{r=job.it.next();if(r.done)break}while(performance.now()<until);
      if(!r.done)return;
      const j=job;job=null;const p=person(j.id);
      j.done(r.value?{...D.tell(r.value,{who:j.who,me:j.me,voice:voiceOf(p),curt:gruff(p),rng}),found:r.value}:{text:'I could not tell you that. Ask somebody who has lived here longer.',at:null,found:null});
    },
    cancel(){job=null},
    get busy(){return job?.id||''},
    get last(){return last},
  };
}
