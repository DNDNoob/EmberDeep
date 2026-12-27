// The carnival's on-screen pieces: the purse, the prompt at a stand, and each game's meter, count and shouted keys. frame() is the markup and only
// changes when something countable changes; live() moves the needles in place every frame, so the page is not rebuilt sixty times a second.
import {clamp} from '../lib/math.js';
import {GAMES,STRIKER,skeeZone,DARTS,BOTTLES,HANG,SACK,CLAW,PIGS,HOLLER,hangNeed} from './rules.js';
import {TUG,LOG,POLE,BUMP} from './rules-yard.js';
import {MOLE,EAT,RANGE} from './rules-row.js';
import {WALL} from './climb.js';

const ZONE={0:'#3a1a18',10:'#e8d8b0',20:'#4a90d0',30:'#3fae62',40:'#e8b23a',50:'#e0453c',100:'#9a5fe0'},STEPS=72;
/** The skee-ball meter: every strength, colored by the hoop it would drop into from where you are aiming. */
export function skeeStrip(x){
  const out=[];for(let i=0;i<STEPS;i++){const v=skeeZone(x,(i+0.5)/STEPS),q=out.at(-1);if(q&&q.v===v)q.n++;else out.push({v,n:1})}
  return out.map(q=>'<b style="width:'+(q.n/STEPS*100).toFixed(2)+'%;background:'+ZONE[q.v]+'">'+(q.v&&q.n>=(q.v>99?6:4)?q.v:'')+'</b>').join('');
}
const pct=v=>(clamp(v,0,1)*100).toFixed(1)+'%';
const strip=(name,inner='',cls='')=>'<div class="carn-meter '+cls+'"><span data-c="'+name+'">'+inner+'</span><i class="pin" data-c="pin"></i></div>';
const zone=(a,b)=>'<i class="good" style="left:'+pct(a)+';width:'+pct(b-a)+'"></i>',pips=(n,of)=>'<span class="carn-pips">'+'●'.repeat(n)+'○'.repeat(Math.max(0,of-n))+'</span>';
const bar=(name,cls='')=>'<div class="carn-bar '+cls+'"><i data-c="'+name+'"></i></div>';
const row=(a,b)=>'<div class="carn-row"><span>'+a+'</span><b>'+b+'</b></div>';

export const purseHtml=(p,practice)=>'<div class="carn-purse"><span class="coin">'+p.coins+(p.coins===1?' coin':' coins')+'</span><span class="tick">'+p.tickets+(p.tickets===1?' ticket':' tickets')+'</span>'+(practice?'<em>practice</em>':'')+'</div>';

/** The label over a stand you are looking at. */
export const promptHtml=(title,line,aside='')=>'<div class="carn-prompt"><b>'+title+'</b>'+(aside?'<i>'+aside+'</i>':'')+'<span>'+line+'</span></div>';
/** The black bars of the short film, and what is said in it. */
export const filmHtml=line=>'<div class="carn-bars"></div>'+(line?'<div class="carn-line">'+line+'</div>':'');
/** A faceful of cream, k from 1 (all of it) down to 0. */
export const creamHtml=k=>k>0?'<div class="carn-cream" style="opacity:'+Math.min(1,k*1.6).toFixed(1)+';transform:translateY('+((1-k)*24).toFixed(0)+'vh)"></div>':'';

/** K: what to call each control on this device {hit, back, mash, aim, move}. */
export function gameHtml(id,G,K,again=''){
  const g=GAMES[id],shots=G.shots?row('Left',G.left):'',keys=s=>'<small>'+s+'</small>';
  if(G.phase==='done'){
    const n=G.tickets;
    if(g.free)return '<div class="carn-card end"><b class="big">'+g.name+'</b><span>'+(G.line||'')+'</span><small>'+K.hit+' ask again (1 coin) · '+K.back+' step away</small></div>';
    if(id==='wall'&&n===10)return '<div class="carn-card end"><b class="big">+10 tickets</b><span>'+(G.line||'')+'</span><small>There is a wingsuit hanging on the flagpole<br>'+K.hit+' put it on and jump · '+K.back+' step away</small></div>';
    return '<div class="carn-card end"><b class="big">'+(n?'+'+n+(n===1?' ticket':' tickets'):'No tickets')+'</b><span>'+(G.line||'')+'</span><small>'+(again||K.hit+(id==='pigs'?' race again':' play again (1 coin)'))+' · '+K.back+' step away</small></div>';
  }
  let mid='',foot='',shout='';
  if(id==='skee'){
    mid=shots+row('Score',G.score)+(G.last?row('Last',G.last.pts):'')+strip('zones','','zones');
    foot=G.phase==='power'?K.hit+' when the mark is over the hoop you want!':G.phase==='aim'?K.side+' aim · '+K.hit+' start the roll<br>The colors are the hoops in line with your aim':'Roll...';
  }else if(id==='darts'){
    mid=row('Time','<span data-c="time"></span>')+row('Points',G.score)+row('Streak','×'+G.mult);foot=K.move+' or look to aim · '+K.hit+' throw, as fast as you like<br>Gold 3 · black −5 · five in a row raises the streak';
  }else if(id==='bottles'){
    mid=shots+row('Down',G.score)+row('Stack',(G.round+1)+' of 3')+strip('wind',zone(0.85/BOTTLES.strain,1.12/BOTTLES.strain)+'<i class="bad" style="left:'+pct(1.12/BOTTLES.strain)+';right:0"></i>');
    foot=G.phase==='next'?'Next stack!':K.move+' or look to aim · hold '+K.use+' to wind up, let go to throw<br>The red dot is where it will hit. Hold too long and your arm shakes';
  }else if(id==='rings'){
    const hop=G.phase==='hop'||G.phase==='fly';mid=shots+row('Points',G.score)+(hop?row('Leans',pips(G.q.leans,4)):'');
    foot=hop?'Tap '+K.move+' to lean the ring while it bounces!':K.move+' or look to aim · '+K.hit+' toss<br>Gold 7 · red 2 · green 1';
  }else if(id==='pusher'){
    mid=row('Coins',G.left)+row('Tickets',G.score);foot=K.side+' slide the chute · '+K.hit+' drop a coin<br>Brass 1 · red 5 · rolls 5 and 20 · the big things are heavy';if(G.prize&&G.t-G.gain<2.2)shout=G.prize.toUpperCase()+'!';else if(G.gained>=5&&G.t-G.gain<1.2)shout='+'+G.gained+'!';
  }else if(id==='bull'){
    mid=row('Time','<span data-c="time"></span>')+'<div class="carn-dish"><i data-c="dot"></i></div>';foot=K.move+' lean the other way from where he throws you<br>He dips his head that way first';if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';
  }else if(id==='cannon'){
    mid=row('Shots',G.left)+(G.best||G.score?row('Best',G.score):'')+(G.phase==='load'?bar('fill'):'');foot=G.phase==='aim'?K.move+' or look to aim · hold '+K.use+' for powder<br>Airbag 4 · pool 8 · teacup 20 · hoops 2 each':G.phase==='load'?'Let go to light the fuse!':G.phase==='fly'?K.move+' steer!':G.phase==='fuse'?'Any second now...':G.last?.pts?'+'+G.last.pts:'Ow.';
  }else if(id==='tug'){
    mid=bar('fill')+(G.phase==='pull'?strip('reach',zone(TUG.good[0]/1.6,TUG.good[1]/1.6)):'');foot=K.hit+' in the green to haul · hold '+(K.touch?'the stick down':'S')+' to dig in when he heaves';
    if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';else if(G.phase==='pull'&&(G.tell||G.mode==='heave'))shout='DIG IN!';else if(G.phase==='pull'&&G.mt<0.5&&G.t>1)shout='PULL!';
  }else if(id==='log'){
    mid=row('Time','<span data-c="time"></span>')+strip('bal',zone(0.3,0.7));foot=(K.touch?'Stick left, right, left, right':K.side.replace(' / ',', ')+', '+K.side.replace(' / ',', '))+': a foot at a time, as fast as the log turns';if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';else if(G.t<1.6)shout=G.foot===-1?'RIGHT!':'LEFT!';
  }else if(id==='rope'){
    mid=bar('fill','slim')+strip('bal',zone(0.35,0.65));foot=K.fore+' walk · '+K.side+' or look to lean the pole · '+K.hit+' shoo the birds'+(G.cool>0?' (catching your breath)':'');
  }else if(id==='pole'){
    mid=row('Height','<span data-c="high"></span>')+row('Time','<span data-c="time"></span>')+bar('grip');foot=K.mash+' climb · hold '+K.use+' to wrap your legs and rest · '+K.side+' shuffle round to a dry side';if(G.weak>0)shout='ARMS GONE!';else if(G.oily&&G.h>0.6)shout='GREASE!';else if(G.t<1.2)shout='MASH '+K.mash+'!';
  }else if(id==='bumper'){
    mid=row('Time','<span data-c="time"></span>')+row('Points',G.score)+row('Hits',G.hits);foot=K.move+' drive. You score the hits you give; harder is better';if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';else if(G.last&&G.t-G.last.at<0.7&&G.last.pts>=5)shout='WHAM! +'+G.last.pts;
  }else if(id==='dunk'){
    mid=shots+row('Dunked',G.score);foot=K.move+' or look to aim · '+K.hit+' throw. The ball is heavy: aim high<br>Do not dawdle. He is watching you';
  }else if(id==='mole'){
    mid=row('Time','<span data-c="time"></span>')+row('Points',G.score);foot=K.move+' or look to move · '+K.hit+' whack<br>Gold 4 · helmets take two · blue ones dodge · gloves hit back';if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';else if(G.stun>0.3)shout='BONK!';
  }else if(id==='eat'){
    mid=row('Place','<span data-c="place"></span>')+'<div class="carn-duo"><span>Cheeks</span>'+bar('mouth','slim')+'<span>Breath</span>'+bar('air','slim')+'</div>'+bar('fill','slim');foot=K.mash+' bite · '+K.hit+' swallow · hold '+(K.touch?'the stick down':'S')+' to come up for air';
    if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';else if(G.cough>0)shout=G.why==='air'?'*GASP*':'*COUGH*';else if(G.mouth>0.85)shout='SWALLOW!';else if(G.air<0.25)shout='BREATHE!';
  }else if(id==='hall'){
    mid=row('Time','<span data-c="time"></span>');foot=(K.touch?'Stick to walk, drag to look':'W A S D walk, look around')+' · find the green light<br>One of them is not you';
  }else if(id==='range'){
    mid=row('Shots',G.left)+row('Points',G.score)+row('Time','<span data-c="time"></span>');foot=K.move+' or look to aim · '+K.hit+' fire<br>Duck 1 · rabbit 2 · plate 3 · and nobody has rung the bell in years';if(G.rung&&G.t-G.rung<1.1)shout='DING!';
  }else if(id==='knives'){
    mid=row('Knives',G.left)+row('Points',G.score);foot=K.hit+' throw. The knife goes in at the arrow<br>Wood 1 · gold 3 · not her, and not the other knives';if(G.last&&G.t-G.last.at<0.9&&G.last.what==='her')shout='"HEY!"';
  }else if(id==='guess'){
    const q=G.asks[G.round];mid='<p class="carn-ask">'+(q?q.line:'')+'</p>'+(G.phase==='pick'?'<div class="carn-pick"><b class="'+(G.pick?'':'on')+'">He\'s right</b><b class="'+(G.pick?'on':'')+'">He\'s wrong</b></div>':G.phase==='tell'?'<div class="carn-pick"><b class="'+(G.last.won?'yes':'no')+'">'+(G.last.late?'Too slow':G.last.won?'You had him':'He had you')+' (it was '+G.last.n+')</b></div>':'<div class="carn-pick"></div>');
    foot=row('Question',Math.min(G.round+1,G.asks.length)+' of '+G.asks.length)+row('Right',G.score)+'<br>'+K.side+' choose · '+K.hit+' say it';
  }else if(id==='fortune'){mid='';foot='"Hush. It is coming..."';
  }else if(id==='striker'){
    mid=G.phase==='ready'||G.phase==='mash'?row('Time','<span data-c="time"></span>')+row('Hits','<span data-c="n"></span>')+bar('fill'):'';
    if(G.phase==='ready')shout='MASH '+K.mash+'!';foot='Ten seconds from your first '+K.mash;
  }else if(id==='ladder'){
    mid=bar('fill','slim');foot=K.fore+' crawl · '+K.side+' balance';if(G.need)shout='PRESS '+(K.touch?(G.need==='A'?'LEFT':'RIGHT'):G.need)+'!';
  }else if(id==='ducks'){mid=shots+row('Points',G.score)+(G.streak>1?row('Streak','+'+Math.min(3,G.streak)):'');foot=K.move+' or look to aim · '+K.hit+' toss. Lead your duck!<br>Top hat 5 · pink 2 · yellow 1 · mind the shark';if(G.bite!==undefined&&G.t-G.bite<1)shout='CHOMP!'}
  else if(id==='hang'){
    mid=row('Time','<span data-c="time"></span>')+'<div class="carn-freq"><i class="low" data-c="low"></i><i class="needle" data-c="rate"></i><em data-c="hz"></em></div>'+bar('grip','slim');
    foot='Keep the needle out of the red for '+HANG.secs+' seconds';if(G.phase==='ready')shout='GET READY';else if(G.tickle)shout='FASTER!';else if(G.phase==='hang'&&(G.t<1.6||G.slip>0.3))shout=K.mash+' '+K.mash+' '+K.mash+'!';
  }else if(id==='claw'){mid=G.phase==='move'?row('Time','<span data-c="time"></span>'):'';foot=G.phase==='move'?K.move+' move · '+K.hit+' drop<br>Dead center, clear on top, and let it stop swinging':'Come on, come on...'}
  else if(id==='pigs'){const cry=G.phase==='race'&&G.first<0;mid=row('Your pig',PIGS[G.mine])+row('Bet',G.bet+' tickets')+(G.phase==='gate'||cry?row('Hollers',pips(G.cheers,HOLLER.max))+strip('beat',zone(0.5-HOLLER.good,0.5+HOLLER.good)):'');foot=G.phase==='gate'?'They are in the gate... '+K.hit+' on the beat to holler him on':cry?K.hit+' on the beat! +2% to win for every good one':'RUN, '+PIGS[G.mine].toUpperCase()+'!'}
  else if(id==='wall'){
    mid=row('Height','<span data-c="high"></span>')+row('Ropes left',G.ropes)+bar('grip')+bar('fill','slim');
    foot=G.phase==='fall'?(G.why==='grip'?'Your fingers let go!':'Missed it!'):G.phase==='charge'?'Let go when the mark is on the hold!':K.wall;
  }else if(id==='cups'){mid=row('Round',(G.round+1)+' of 3');foot=G.phase==='show'?'Watch the ball':G.phase==='mix'?'Keep your eye on it':G.phase==='pick'?K.side+' choose · '+K.hit+' lift it':G.right?'There it is!':'Not that one...'}
  else if(id==='sack'){
    mid=row('Place','<span data-c="place"></span>')+bar('fill','slim');if(G.phase==='ready')shout=Math.max(1,Math.ceil(G.wait))+'';else if(G.t<1.2)shout='MASH '+K.mash+'!';foot='Every '+K.mash+' is a hop';
  }
  return '<div class="carn-card'+(['wall','ladder','hang','bull','rope','pole','hall','bumper','cannon','log','tug'].includes(id)?' side':'')+'"><b>'+g.name+'</b>'+mid+'<small>'+foot+'</small></div>'+(shout?'<div class="carn-shout">'+shout+'</div>':'');
}
/** The wingsuit, from the leap to the landing. F: src/carnival/wingsuit.js. */
export function flightHtml(F,K,hoops){
  if(F.phase==='down')return '<div class="carn-card end"><b class="big">'+(F.tickets?'+'+F.tickets+' tickets':'No tickets')+'</b><span>'+F.line+'</span><small>'+F.n+' of '+hoops+' hoops'+(F.pay?' · +'+F.pay+' for the landing':'')+'</small></div>';
  const fly=F.phase==='fly',foot=fly?'Look where you want to go · '+K.fore+' dive and pull up · '+K.side+' bank<br>Dive for speed, pull up to spend it · '+K.hit+' opens the parachute':K.side+' steer · '+(K.touch?'stick down':'S')+' slows you for a soft landing<br>Aim for the target under the beam of light';
  return '<div class="carn-card side"><b>Wingsuit</b>'+row('Height',Math.max(0,Math.round(F.y))+' m')+row('Speed',Math.round(F.v*3.6)+' km/h')+row('Hoops',F.n+' of '+hoops)+'<small>'+foot+'</small></div>'+(fly&&F.y<28?'<div class="carn-shout">PULL!</div>':fly&&F.t<1.1?'<div class="carn-shout">JUMP!</div>':'');
}
const hex=c=>'#'+c.toString(16).padStart(6,'0');
/** How everyone in a match stands. rows: createVersus().board(). note: what is being waited for, or the result. */
export const boardHtml=(rows,note='',big='')=>'<div class="carn-board">'+rows.map(q=>'<div class="'+(q.me?'me ':'')+(q.up?'up ':'')+(q.gone?'gone':'')+'"><i style="background:'+(q.color?hex(q.color):'#fff')+'"></i><span>'+esc(q.name)+'</span><b>'+q.text+(q.over&&!q.gone?' ✓':'')+'</b></div>').join('')+(note?'<small>'+note+'</small>':'')+'</div>'+(big?'<div class="carn-shout">'+big+'</div>':'');
const esc=s=>String(s).slice(0,24).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const NTH=['1st','2nd','3rd','4th','5th','6th'];
/** Move the parts that change every frame. root is the HUD element. */
export function gameLive(root,id,G){
  const el=k=>root.querySelector('[data-c="'+k+'"]'),text=(k,v)=>{const e=el(k);if(e&&e.textContent!==v)e.textContent=v},wide=(k,v)=>{const e=el(k);if(e)e.style.width=pct(v)},left=(k,v)=>{const e=el(k);if(e)e.style.left=pct(v)};
  if(id==='skee'){const e=el('zones'),x=G.phase==='aim'?G.x:G.ax??0,k=x.toFixed(2);if(e&&e.dataset.x!==k){e.dataset.x=k;e.innerHTML=skeeStrip(x)}left('pin',G.phase==='aim'?0:G.m);return}
  if(id==='darts'){text('time',Math.max(0,DARTS.secs-G.t).toFixed(1));return}
  if(id==='bottles'){left('pin',G.phase==='wind'?G.wind/BOTTLES.strain:0);return}
  if(id==='bull'){text('time',G.t.toFixed(1));const e=el('dot');if(e){e.style.left=pct(0.5+G.x*0.5);e.style.top=pct(0.5+G.z*0.5)}return}
  if(id==='cannon'){wide('fill',G.powder);return}
  if(id==='tug'){wide('fill',(G.p+1)/2);left('pin',G.reach/1.6);return}
  if(id==='log'){text('time',Math.max(0,LOG.secs-G.t).toFixed(1));left('pin',0.5+G.a*0.5);return}
  if(id==='rope'){wide('fill',G.p);left('pin',0.5+G.tilt*0.5);return}
  if(id==='pole'){text('high',G.h.toFixed(1)+' of '+POLE.height+' m');text('time',Math.max(0,POLE.secs-G.t).toFixed(0));wide('grip',G.arms/100);return}
  if(id==='bumper'){text('time',Math.max(0,BUMP.secs-G.t).toFixed(0));return}
  if(id==='mole'){text('time',Math.max(0,MOLE.secs-G.t).toFixed(0));return}
  if(id==='eat'){text('place',NTH[G.place||0]);wide('mouth',G.mouth);wide('air',G.air);wide('fill',G.eaten/(EAT.pies*EAT.bites));return}
  if(id==='hall'){text('time',G.t.toFixed(0));return}
  if(id==='range'){text('time',Math.max(0,RANGE.secs-G.t).toFixed(0));return}
  if(id==='pigs'){left('pin',(G.t/HOLLER.beat+0.5)%1);return}
  if(id==='striker'){text('time',Math.max(0,STRIKER.secs-(G.phase==='mash'?G.t:0)).toFixed(1));text('n',''+G.n);wide('fill',G.n/STRIKER.jackpot)}
  else if(id==='ladder')wide('fill',G.p);
  else if(id==='hang'){text('time',Math.max(0,HANG.secs-G.t).toFixed(1));wide('low',hangNeed(G.t)/12);left('rate',G.rate/12);text('hz',G.rate.toFixed(1)+' a second');wide('grip',1-G.slip)}
  else if(id==='claw')text('time',Math.max(0,CLAW.secs-G.t).toFixed(0));
  else if(id==='wall'){text('high',Math.round(G.y)+' of '+WALL.height+' m');wide('grip',G.grip/100);wide('fill',G.y/WALL.height);const e=el('grip');if(e)e.style.background=G.grip<30?'#ff5a3c':''}
  else if(id==='sack'){text('place',NTH[G.place||0]);wide('fill',G.x/SACK.length)}
}
/** What must be the same for the markup to stand. */
export const gameKey=(id,G,K)=>[id,G.phase,G.left,G.score,G.need&&id==='ladder'?G.need:'',G.ropes,G.round,G.mult,G.streak,G.cheers,G.first,G.q?.leans,G.last?.pts,!!G.tickle,G.bite!==undefined&&G.t-G.bite<1,id==='pusher'&&G.t-G.gain<1.2?G.gained:0,id==='pusher'&&G.t-G.gain<2.2?G.prize:'',G.right,G.mode,!!G.tell,G.foot,G.cool>0,G.weak>0,G.oily&&G.h>0.6,G.hits,G.stun>0.3,G.cough>0,G.mouth>0.85,G.air<0.25,G.pick,G.rung&&G.t-G.rung<1.1,G.last?.at!==undefined&&G.t-G.last.at<0.9,G.bonk,G.phase==='ready'?Math.ceil(G.wait):0,id==='tug'?G.mt<0.5&&G.t>1:0,(id==='log'||id==='pole')&&G.t<1.6,id==='pole'&&G.t<1.2,id==='hang'?(G.t<1.6?1:0)+(G.slip>0.3?2:0):'',id==='sack'?(G.phase==='ready'?Math.ceil(G.wait):G.t<1.2):'',K.hit].join('|');
