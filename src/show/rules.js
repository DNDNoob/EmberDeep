// Wheel of Misfortune, the rules of the show. Pure: no THREE, no page, no clock of its own. One contestant's machine (the lead) runs tick and act for
// everybody and sends the state on (pack, unpack); the rest only play it back. Everything seen or heard is worked out from the state and phase.
//
// Two teams, three robots and up to six players. The turn goes robot 1, player 1, robot 2, player 2 ... and each keeps it for as long as their letters
// are on the board. Whoever solves the puzzle wins the round for their team. The other team faces the wheel, turned over: twenty misfortunes (trials.js).
// Three hearts each. Ten rounds, and an eleventh if it is a tie.
import {clamp} from '../lib/math.js';
import {PUZZLES,LETTERS,sameWords} from './puzzles.js';
import {TRIALS} from './trials.js';

export const ROUNDS=10,HEARTS=3,MAX_PLAYERS=6,SOLVED=25;
export const WEDGES=[5,15,10,'heart',10,25,5,15,10,20,5,10,50,5,15,10,20,5,40,10];
export const BOTS=['UNIT 1','UNIT 2','UNIT 3'];
/** How long each phase lasts, in seconds; null: until somebody does something (with a limit for the slow). */
export const LONG={intro:26,title:3.4,turn:null,spin:3.9,guess:null,reveal:1.7,miss:1.9,solve:null,robosolve:3,won:8.5,flip:4.2,fatespin:6,ready:5.5,fate:null,robofate:8,result:5.5,seat:null,score:3.4,end:15,over:1e9};
export const LIMIT={turn:25,guess:20,solve:30,seat:16};
const next=G=>{G.r=(Math.imul(G.r^G.r>>>15,1|G.r)+0x6D2B79F5)|0;let t=Math.imul(G.r^G.r>>>14,61|G.r);return ((t^t>>>12)>>>0)/4294967296},pick=(G,a)=>a[Math.floor(next(G)*a.length)];

export function createShow({seed,players}){
  const G={r:seed|0||1,phase:'intro',t:0,round:0,wins:[0,0],players:players.slice(0,MAX_PLAYERS).map(p=>({id:p.id,name:p.name,hearts:HEARTS,tickets:0,wired:false})),robots:BOTS.map(name=>({name,hearts:HEARTS})),
    k:-1,side:1,who:0,puzzle:0,used:'',spin:{from:0,to:0,wedge:0},value:0,hits:0,letter:'',said:'',winner:0,fate:-1,lost:[],hurt:[],asks:0,seen:[],fates:[],n:0,saved:[],heart:false};
  return G;
}
export const wordsOf=G=>PUZZLES[G.puzzle][1],categoryOf=G=>PUZZLES[G.puzzle][0];
export const hidden=G=>[...new Set(wordsOf(G))].filter(c=>LETTERS.includes(c)&&!G.used.includes(c));
/** side 0: the robots, 1: the players. */
const team=(G,s)=>s?G.players:G.robots;
export const playing=(G,s)=>team(G,s).filter(p=>p.hearts>0&&!p.wired);
export const current=G=>team(G,G.side)[G.who];
const go=(G,phase)=>{G.phase=phase;G.t=0;G.n++};

function startRound(G){
  G.round++;let i;do i=Math.floor(next(G)*PUZZLES.length);while(G.seen.includes(i)&&G.seen.length<PUZZLES.length-1);G.seen.push(i);
  Object.assign(G,{puzzle:i,used:'',letter:'',said:'',value:0,hits:0,fate:-1,lost:[],hurt:[],saved:[]});go(G,'title');
}
/** The next one up: k counts every turn there has been; even ones are robots, odd ones players, each team in its own order. */
function passTurn(G){
  for(let i=0;i<40;i++){G.k++;const s=G.k%2,all=team(G,s),j=Math.floor(G.k/2)%all.length;if(all[j].hearts>0&&!all[j].wired){G.side=s;G.who=j;go(G,'turn');return}}
}
const wheelTurn=(G,wedge,turns)=>{const from=G.spin.to%(2*Math.PI),step=2*Math.PI/20,to=turns*2*Math.PI-(wedge+0.2+0.6*next(G))*step;G.spin={from,to:to+(to<from+8?4*Math.PI:0),wedge}};
function won(G,side){G.winner=side;G.wins[side?0:1]++;const c=current(G);if(side&&c)c.tickets+=SOLVED;G.used+=hidden(G).join('');go(G,'won')}
/** After a round: on to the next, or to the end. */
function onward(G){
  if(!G.players.some(p=>!p.wired&&p.hearts>0)){G.winner=0;go(G,'end');return}
  if(!G.robots.some(r=>r.hearts>0)){G.winner=1;go(G,'end');return}
  if(G.round>=ROUNDS&&G.wins[0]!==G.wins[1]){G.winner=G.wins[0]>G.wins[1]?1:0;go(G,'end');return}
  startRound(G);
}
function letter(G,c){
  G.letter=c;G.used+=c;G.hits=[...wordsOf(G)].filter(q=>q===c).length;if(G.hits&&G.side)current(G).tickets+=G.value*G.hits;go(G,'reveal');
}
/** What a robot does with its turn: true when it has a go at the whole puzzle. They are quick, not perfect. */
function robotThinks(G){
  const left=hidden(G).length,all=[...new Set(wordsOf(G))].filter(c=>LETTERS.includes(c)).length,done=1-left/all;return done>0.86||done>0.62&&next(G)<0.42;
}
const COMMON='ETAONISRHLDCUMFGPWYBVKJXQZ';
function robotLetter(G){
  const h=hidden(G),wrong=[...COMMON].filter(c=>!G.used.includes(c)&&!h.includes(c));const right=[...COMMON].filter(c=>h.includes(c));if(!wrong.length||right.length&&next(G)<0.63)return right[Math.floor(next(G)**1.6*right.length)]||h[0];return wrong[Math.floor(next(G)**1.8*wrong.length)];
}
/** One step of the show, by whoever leads it. Returns true when the phase changed. */
export function tick(G,dt){
  G.t+=dt;const n=G.n,long=LONG[G.phase],bot=G.side===0,over=long!==null&&G.t>=long;
  switch(G.phase){
    case 'intro':if(over)startRound(G);break;
    case 'title':if(over)passTurn(G);break;
    case 'turn':if(bot){if(G.t>1.1){if(robotThinks(G))go(G,'robosolve');else doSpin(G)}}else if(G.t>LIMIT.turn){G.said='time';go(G,'miss')}break;
    case 'spin':if(over){const w=WEDGES[G.spin.wedge];G.heart=w==='heart';if(G.heart){G.value=5;gain(G)}else G.value=w;go(G,'guess')}break;
    case 'guess':if(bot){if(G.t>1.3)letter(G,robotLetter(G))}else if(G.t>LIMIT.guess){G.letter='';G.said='time';go(G,'miss')}break;
    case 'reveal':if(over){if(!G.hits)go(G,'miss');else if(!hidden(G).length)won(G,G.side);else go(G,'turn')}break;
    case 'miss':if(over){G.said='';passTurn(G)}break;
    case 'robosolve':if(over)won(G,0);break;
    case 'solve':if(G.t>LIMIT.solve){G.said='time';go(G,'miss')}break;
    case 'won':if(over){wheelFate(G);go(G,'flip')}break;
    case 'flip':if(over)go(G,'fatespin');break;
    case 'fatespin':if(over){G.fate=G.spin.wedge;go(G,G.winner?'robofate':'ready')}break;
    case 'ready':if(over)go(G,'fate');break;
    case 'fate':if(playing(G,1).every(p=>G.lost.includes(p.id)||G.saved.includes(p.id))||G.t>TRIALS[G.fate].secs+9)settle(G);break;
    case 'robofate':if(over){const r=G.robots[G.hurt[0]];if(r&&G.lost.length)r.hearts--;go(G,'result')}break;
    case 'result':if(over){if(G.players.some(p=>p.hearts<=0&&!p.wired)){G.saved=[];G.asks++;go(G,'seat')}else go(G,'score')}break;
    case 'seat':{const up=G.players.filter(p=>p.hearts<=0&&!p.wired&&!G.saved.includes(p.id));if(!up.length||G.t>LIMIT.seat){for(const p of up)p.wired=true;for(const p of G.players)if(G.saved.includes(p.id))p.hearts=1;go(G,'score')}break}
    case 'score':if(over)onward(G);break;
    case 'end':if(over)go(G,'over');break;
  }
  return G.n!==n;
}
function doSpin(G){wheelTurn(G,Math.floor(next(G)*20),3);go(G,'spin')}
/** A heart from the wheel: for whoever spun it, or a teammate still wired up, who is let go. */
function gain(G){
  if(!G.side){const r=current(G);r.hearts=Math.min(HEARTS,r.hearts+1);return}
  const mate=G.players.find(p=>p.wired),p=current(G);if(p.hearts>=HEARTS&&mate){mate.wired=false;mate.hearts=1;G.said='freed '+mate.name}else if(p.hearts<HEARTS)p.hearts++;else p.tickets+=25;
}
/** The wheel is turned over and decides; not the same misfortune twice until they have all been. */
function wheelFate(G){
  if(G.fates.length>=TRIALS.length)G.fates=[];let i;do i=Math.floor(next(G)*TRIALS.length);while(G.fates.includes(i));G.fates.push(i);wheelTurn(G,i,4);G.lost=[];G.saved=[];
  if(G.winner){const alive=G.robots.map((r,j)=>j).filter(j=>G.robots[j].hearts>0);G.hurt=[pick(G,alive)];if(next(G)<0.6)G.lost=['robot']}
}
function settle(G){for(const p of playing(G,1))if(!G.saved.includes(p.id)){if(!G.lost.includes(p.id))G.lost.push(p.id);p.hearts--}go(G,'result')}
/** Something a player did. id: who. Returns true when it counted. */
export function act(G,id,k,v){
  const p=G.players.find(q=>q.id===id);if(!p)return false;const mine=G.side===1&&current(G)===p,n=G.n;
  if(k==='skip'&&G.phase==='intro'&&G.t>2)startRound(G);
  else if(k==='spin'&&mine&&G.phase==='turn')doSpin(G);
  else if(k==='try'&&mine&&G.phase==='turn')go(G,'solve');
  else if(k==='letter'&&mine&&G.phase==='guess'&&typeof v==='string'&&v.length===1&&LETTERS.includes(v)&&!G.used.includes(v))letter(G,v);
  else if(k==='solve'&&mine&&G.phase==='solve'){if(sameWords(v,wordsOf(G)))won(G,1);else{G.said='wrong';go(G,'miss')}}
  else if(k==='result'&&G.phase==='fate'&&!p.wired&&p.hearts>0&&!G.lost.includes(id)&&!G.saved.includes(id)){(v?G.saved:G.lost).push(id);return true}
  else if(k==='seat'&&G.phase==='seat'&&p.hearts<=0&&!p.wired&&!G.saved.includes(id)){if(v)G.saved.push(id);else p.wired=true;return true}
  else if(k==='gone'){p.hearts=0;p.wired=true;p.gone=true;if(mine&&['turn','guess','solve','spin'].includes(G.phase)){G.said='gone';go(G,'miss')}return true}
  return G.n!==n;
}
/** Everything won with letters, by everybody: what each of them takes home. */
export const pot=G=>G.players.reduce((n,p)=>n+p.tickets,0);
export const wheelAt=(G)=>{const {from,to}=G.spin;if(G.phase!=='spin'&&G.phase!=='fatespin')return to;const u=clamp(G.t/(G.phase==='spin'?LONG.spin-0.7:LONG.fatespin-0.9),0,1);return from+(to-from)*(1-(1-u)**2.6)};
/** The state for the others, and back. Only plain numbers, names and short words get through. */
export const pack=G=>({...G,seen:[]});
const KEYS=['r','phase','t','round','wins','players','robots','k','side','who','puzzle','used','spin','value','hits','letter','said','winner','fate','lost','hurt','asks','fates','n','saved','heart'];
export function unpack(q){
  const num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,str=(v,n)=>typeof v==='string'&&v.length<=n,ids=a=>Array.isArray(a)&&a.length<=8&&a.every(v=>str(v,80)||num(v,0,20));
  if(!q||typeof q!=='object'||!Object.hasOwn(LONG,q.phase)||!num(q.t,0,1e9)||!num(q.round,0,11)||!num(q.puzzle,0,PUZZLES.length-1)||!num(q.fate,-1,19)||!str(q.used,60)||!str(q.letter,1)||!str(q.said,40)||!num(q.side,0,1)||!num(q.who,0,5)||!num(q.value,0,200)||!num(q.hits,0,60)||!num(q.winner,0,1)||!num(q.n,0,1e6)||!num(q.k,-1,1e6)||!num(q.asks,0,99)||
    !Array.isArray(q.wins)||q.wins.length!==2||!q.wins.every(v=>num(v,0,11))||!q.spin||![q.spin.from,q.spin.to].every(v=>num(v,-1e6,1e6))||!num(q.spin.wedge,0,19)||!ids(q.lost)||!ids(q.hurt)||!ids(q.saved)||!Array.isArray(q.fates)||q.fates.length>20||
    !Array.isArray(q.players)||q.players.length<1||q.players.length>MAX_PLAYERS||!q.players.every(p=>p&&str(p.id,80)&&str(p.name,40)&&num(p.hearts,0,3)&&num(p.tickets,0,1e6))||!Array.isArray(q.robots)||q.robots.length!==3||!q.robots.every(r=>r&&str(r.name,20)&&num(r.hearts,0,3)))return null;
  const G={seen:[q.puzzle]};for(const k of KEYS)G[k]=structuredClone(q[k]);G.r|=0;G.heart=!!G.heart;for(const p of G.players)p.wired=!!p.wired;return G;
}
/** A message about the show, cleaned by the host before it goes round: null when it makes no sense. */
export function cleanMessage(d){
  if(!d||typeof d!=='object')return null;
  if(d.a==='in'||d.a==='out'||d.a==='smash')return {a:d.a};
  if(d.a==='state'){const s=unpack(d.s);return s&&{a:'state',s:pack(s)}}
  if(d.a==='act'&&['skip','spin','try','letter','solve','result','seat'].includes(d.k)&&(d.v===undefined||typeof d.v==='boolean'||typeof d.v==='string'&&d.v.length<=70))return {a:'act',k:d.k,v:d.v};
  if(d.a==='emote'&&Number.isInteger(d.v)&&d.v>=0&&d.v<12)return {a:'emote',v:d.v};
  return null;
}
