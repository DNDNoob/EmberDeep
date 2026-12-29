// The census taker's round: who opens, what is asked and answered, and when. All of it follows from the seed and the ways between the doors, so a
// party hears the same round. Pure: no THREE, no city. census.js walks it.
//   censusPlan(seed,ways) -> {calls:[{from,at,knock,open,shut,leave,cues,none}],cues,end}      ways: meters to each door in turn, then away at the end
//     from..at: on the way there; knock; open..shut: somebody stands in the door; leave: goes on. cues: [{at,for,who (taker, helper or door),call,line,act?}]
//   TAKER, HELPER: who they are (people/passers.js `as`). ASIDES: what he tells anybody who stops him, in turn
// To add a household: a row in DOORS. Whoever opens is an ordinary neighbor; the joke is on the counting, never on them.
import {mulberry32} from '../../lib/rng.js';
import {secs} from './duel-script.js';

export const TAKER={name:'Pellam Reedson',short:'Pellam',role:'the census taker',work:'I count people. Every door, every name, once a year. They move about while I do it.',
  details:['Pellam carries the census of the city from door to door in a ledger that weighs as much as a small child.','Pellam wrote down over fifty boys born last year in Aritor alone, every one of them named Gadrian Farmerson.','Pellam dreams about the name Gadrian Farmerson, and does not enjoy it.'],
  about:[['gadrian farmerson|gadrian|farmerson|gadrians','Gadrian Farmerson. Over fifty boys born last year, in Aritor alone, and every one of them Gadrian Farmerson. I have asked for a second ledger.'],
    ['census|ledger|count|counting','A name, an age, who sleeps under the roof. It sounds easy. Then somebody asks if the grandmother counts.']]};
export const HELPER={role:'the census taker\'s helper',work:'I carry the other ledgers. There are more Gadrians in the top one than anybody ought to carry.',
  about:[['gadrian farmerson|gadrian|farmerson','Do not say that name near Pellam. Please. It has been a long street.']]};
export const ASIDES=['Over fifty boys born last year, in Aritor alone. All named Gadrian Farmerson. I counted twice, because I hoped I was wrong.','A nice name. I have nothing against the name. I would only like to write down another one.','Do you live on this street? No? Then I need not write you down. You have no idea how glad I am.'];

// t the taker, r whoever opens, h the helper. *: he writes meanwhile
const D=s=>s.split('|').map(q=>({w:q[0],write:q[1]==='*',line:q.slice(q[1]==='*'?3:2)}));
export const DOORS=[
  D('t:Good day. The census. How many sleep under this roof?|r:Four. Five, with my mother.|t:Does your mother sleep here?|r:She says she never sleeps at all.|t*:Five.'),
  D('t:The census. Any children born last year?|r:One! A boy. We named him after nobody at all, we wanted something of his own.|t:Gadrian.|r:How did you know?|t*:A guess.'),
  D('t:Good day. The census.|r:Is this about money?|t:It is about numbers.|r:That is how it starts.|t:How many live here?|r:Who wants to know?|t*:One. And suspicious.'),
  D('t:Any boys born last year?|r:Twins!|t:Congratulations. Their names?|r:Gadrian, for my father. And Gadrian, for his.|t:Both of them.|r:We could not be unfair.|t*:Gadrian Farmerson. And below that, Gadrian Farmerson.'),
  D('t:The census. How many are you?|r:Three, and the padayipm.|t:The padayipm does not count.|r:You have not seen what he eats.|t*:Three.'),
  D('t:The census, neighbor. How many?|r:No fish today, thank you.|t:I am not selling fish.|r:Then what is your friend carrying?|h:Gadrians, mostly.|t*:One. Hard of hearing.'),
  D('t:Good day. Names and ages, please, for the census.|r:You were here last year.|t:I am here every year.|r:We are the same people. Only older.|t*:I wish they all said it so well.'),
  D('t:The census. Any children?|r:A boy. Born last spring.|t:Please.|r:What?|t:Nothing. His name?|r:Gadrian. Gadrian Farmerson. Is something wrong?|t*:Nothing is wrong. It is a fine name.'),
  D('t:The census. How many under this roof?|r:Six. No. My brother left. Five. No, he came back.|t:Is he here now?|r:Who can say?|t*:Six, in pencil.'),
];
const NOBODY=['Nobody in. I shall have to come back. I always have to come back.','Not a sound. They are holding their breath in there, I can tell.'];
const SIGHS=['Next.','On we go. Mind the ledgers.','And that is only this side of the street.','I could have been a baker.','Turn the page, will you? No, the other book.','My hand hurts.'];
const AGAIN=['Another one. That is another one.','Over fifty. Over fifty, and the street is not done.','I am going to need a bigger book.'],HELPS=['Shall I just write a G and leave the rest open?','We are out of lines on that page.','You are doing very well.'];
const LAST=['Enough for this street. Tomorrow the next one. Somebody will be named Gadrian there too.','That is the street. Let us find a bench before I find another Gadrian.'];

export const PACE=1.2,KNOCK=2.4;
export function censusPlan(seed,ways){
  const rand=mulberry32((seed|0)*2654435+91),pick=L=>L[Math.floor(rand()*L.length)],pool=DOORS.map((d,i)=>[rand(),i]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]);
  // a Gadrian within the first two doors, whatever the shuffle says
  const born=i=>DOORS[i].some(c=>c.line.includes('Gadrian')&&c.w!=='h');if(!pool.slice(0,2).some(born)){const k=pool.findIndex(born);[pool[1],pool[k]]=[pool[k],pool[1]]}
  const calls=[],cues=[],n=ways.length-1,empty=n>3?2+Math.floor(rand()*(n-3)):-1;let t=2,at=0;
  const say=(call,who,line,o={})=>{cues.push({at:t,for:secs(line),who,call,line,...o});t+=secs(line)+0.4};
  for(let c=0;c<n;c++){
    const C={from:t,none:c===empty};t+=ways[c]/PACE+0.5;C.at=t;C.knock=t;t+=KNOCK+(C.none?1.6:0.9);
    if(C.none){C.again=t;t+=KNOCK+1.5;say(c,'taker',pick(NOBODY));C.open=C.shut=null}
    else{
      C.open=t;t+=1.3;const L=DOORS[pool[at++%pool.length]];
      for(const q of L)say(c,q.w==='t'?'taker':q.w==='h'?'helper':'door',q.line,q.write?{write:true}:{});
      C.write=t;t+=2.6;C.shut=t;t+=0.8;
      if(born(DOORS.indexOf(L))){say(c,'taker',pick(AGAIN),{sigh:true});if(rand()<0.6)say(c,'helper',pick(HELPS))}else if(c<n-1)say(c,'taker',pick(SIGHS),{sigh:true});
    }
    if(c===n-1)say(c,'taker',pick(LAST));
    C.leave=t;calls.push(C);
  }
  return {calls,cues,off:t,end:t+ways[n]/PACE+1};
}
