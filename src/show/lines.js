// What the host says. He has read the cards so many times that he no longer looks at them. line(G, name): what is being said at this moment of the show, or ''.
import {TRIALS} from './trials.js';
import {current,BOTS} from './rules.js';

export const HOST='Chip Gallows';
const of=(a,G)=>a[(G.round*7+G.n)%a.length];
/** [from, to, text] for the opening, in seconds; the director's shots go by the same times. */
export const OPENING=[[5.6,9.6,'Good evening, good evening, and welcome to WHEEL OF MISFORTUNE!'],[9.9,13.4,'I am your host, Chip Gallows, and I have never felt better.'],
  [13.8,17.2,'On my left, still undefeated, still under warranty: UNIT 1, UNIT 2 and UNIT 3!'],[17.5,21.0,G=>'And on my right, all the way down the stairs without being asked: '+list(G.players.map(p=>p.name))+'!'],[21.3,25.6,'And our wonderful audience! They have not missed a show in years.']];
const list=a=>a.join(', ').replace(/, ([^,]*)$/,' and $1');
export function line(G){
  const p=current(G),who=p?.name||'',T=TRIALS[G.fate]?.name;
  switch(G.phase){
    case 'intro':{const q=OPENING.find(q=>G.t>=q[0]&&G.t<q[1]);return q?typeof q[2]==='function'?q[2](G):q[2]:''}
    case 'title':return G.round>10?'It is a TIE! One more puzzle. Somebody in this room is about to have a terrible time!':G.round===1?'Round one! Here is your puzzle.':of(['Round '+G.round+'! Eyes on the board!','Round '+G.round+'! I have a good feeling about this one.','On to round '+G.round+'! We have not lost anybody important.'],G);
    case 'turn':return G.side?of([who+', it is all yours. Give it a spin!','Over to '+who+'!',who+'! The wheel is waiting, and so am I.'],G):of([who+' is at the wheel.','Here comes '+who+'.',who+' has done the math.'],G);
    case 'guess':return G.t<2.4?G.heart&&G.said.startsWith('freed')?'A heart! And somebody in the audience is waking up!':G.heart?'A HEART!':G.value+' tickets a letter. Give me a letter!':'';
    case 'reveal':return G.hits?(G.hits>1?['Two','Three','Four','Five','Six'][G.hits-2]||'So many':'One')+' '+G.letter+(G.hits>1?'s':'')+'!':'No '+G.letter+'. Oh, that is a shame.';
    case 'miss':return G.said==='time'?'Time! Time is up!':G.said==='wrong'?'That is NOT it! What a guess, though.':of(['And the turn moves on.','No good! Next!','Could not have happened to a nicer '+(G.side?'person.':'unit.')],G);
    case 'solve':return G.t<2.5?who+' would like to solve the puzzle!':'';
    case 'robosolve':return G.t<1.4?who+' would like to solve.':'';
    case 'won':return G.winner?of(['THAT IS IT! The puzzle goes to our guests!','CORRECT! I did not see that coming!','YES! Look at them go!'],G):of(['And the robots have it! Give them a hand!','Solved! They make it look so easy.','The robots take the round! What a team!'],G);
    case 'flip':return of(['And you know what THAT means... TURN IT OVER!','Every puzzle has a loser! TURN IT OVER!','Somebody has to pay for this! TURN IT OVER!'],G);
    case 'fatespin':return G.t<2.2?'Around and around it goes...':G.t>5.1?'':'';
    case 'ready':return T.toUpperCase()+'! '+of(['Oh, this is a good one.','My personal favorite.','We are not insured for this one.'],G);
    case 'robofate':return G.t<2.4?T.toUpperCase()+' for '+BOTS[G.hurt[0]]+'!':G.t>5.9?G.lost.length?'Oh! OH! Somebody get a broom!':'Not a scratch! Remarkable machine.':'';
    case 'result':{if(G.winner)return G.lost.length?G.robots[G.hurt[0]].hearts>0?BOTS[G.hurt[0]]+' loses a heart. It did not have one, so we took a pump.':BOTS[G.hurt[0]]+' will not be back after the break.':'No harm done. We will do better next time.';
      const L=G.players.filter(q=>G.lost.includes(q.id));return L.length?'A heart from '+list(L.map(q=>q.name))+'! Thank you for playing!':'They all lived! Well. There is always the next round.'}
    case 'seat':{const L=G.players.filter(q=>q.hearts<=0&&!q.wired);return L.length?'Out of hearts! We have a seat for you right down in front.':'What a grip! Back to your place, then.'}
    case 'score':return G.wins[0]===G.wins[1]?'All square at '+G.wins[0]+' each!':G.wins[1]>G.wins[0]?'Our guests are ahead, '+G.wins[1]+' to '+G.wins[0]+'!':'The robots lead, '+G.wins[0]+' to '+G.wins[1]+'!';
    case 'end':return G.winner?G.t<4.5?'WE HAVE A WINNER! I do not have a card for this!':G.t<9?'All those tickets, and this lovely hammer. Mind the windows!':'Good night, everybody! Do not touch anything on the way out!':G.t<5?'And that is our show! The robots remain UNDEFEATED!':G.t<9.5?'But do not get up. You will not be going anywhere.':'Good night, everybody!';
  }
  return '';
}
