// What the show puts on the screen, as HTML: the caption, the letters, the answer you are typing, dances, the state of a misfortune, the seat in the audience. No page here,
// so node can read it. Buttons are data-room-choice numbers; show.js knows what they mean: 0-25 letters, 26 rub out, 27 say it, 30 spin, 31 solve, 32 skip, 40+ dances.
import {EMOTES} from '../emotes.js';
import {LETTERS} from './puzzles.js';
import {TRIALS} from './trials.js';
import {wordsOf,categoryOf,current,LIMIT} from './rules.js';

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),btn=(i,label,sel,off,cls='')=>'<button type="button" data-room-choice="'+i+'" aria-pressed="'+!!sel+'" class="'+cls+(off?' off':'')+'">'+label+'</button>';
const hearts=(n,of=3)=>'<i class="sh-hearts">'+Array.from({length:of},(_,i)=>'<b class="'+(i<n?'':'gone')+'">&#9829;</b>').join('')+'</i>';
export const ARROW={l:'&#9664;',r:'&#9654;',u:'&#9650;',d:'&#9660;',hit:'!'};
const caption=text=>text?'<p class="sh-say">'+esc(text)+'</p>':'';
/** The answer as it stands: what is on the board, then what has been typed into the gaps, in order. */
export function answer(G,typed){let i=0;return [...wordsOf(G)].map(c=>!LETTERS.includes(c)||G.used.includes(c)?{c,set:true}:{c:typed[i++]||'',set:false})}
const blanks=(G,typed)=>{let html='<div class="sh-words"><span>',at=typed.length,i=0;for(const q of answer(G,typed)){if(q.c===' '){html+='</span><span>';continue}const here=!q.set&&i===at;if(!q.set)i++;html+='<b class="'+(q.set?'set':here?'at':'')+'">'+(q.c?esc(q.c):'&nbsp;')+'</b>'}return html+'</span></div>'};
const board=(sel,off,extra='')=>'<div class="sh-keys">'+[...LETTERS].map((c,i)=>btn(i,c,sel===i,off(c))).join('')+extra+'</div>';
/** V: {me (a player of G or null), mine (it is my turn), sel, typed, line, emote, K (names of the keys), left (seconds)} */
export function showHtml(G,V){
  const {me,mine,sel,K}=V,top=G.phase==='intro'||G.phase==='end'?'':'<div class="sh-top"><span class="bots">Robots <b>'+G.wins[0]+'</b></span><span class="round">'+(G.round>10?'Tiebreaker':'Round '+G.round+' of 10')+'</span><span class="us">'+(G.players.length>1?'Your team':'You')+' <b>'+G.wins[1]+'</b></span></div>'+(me?'<div class="sh-me">'+hearts(me.hearts)+'<span>'+me.tickets+' tickets</span></div>':'');
  let h='';const secs=V.left>0&&V.left<=10?' <b class="sh-left">'+Math.ceil(V.left)+'</b>':'';
  if(mine&&G.phase==='turn')h='<div class="sh-row">'+btn(30,'Spin the wheel',sel===30)+btn(31,'Solve the puzzle',sel===31)+'</div><small>'+K.pick+secs+'</small>';
  else if(mine&&G.phase==='guess')h='<b class="sh-head">'+categoryOf(G)+' · '+G.value+' tickets a letter'+secs+'</b>'+board(sel,c=>G.used.includes(c))+'<small>'+(K.type?'Type a letter, or pick one':'Pick a letter')+'</small>';
  else if(mine&&G.phase==='solve')h='<b class="sh-head">'+categoryOf(G)+secs+'</b>'+blanks(G,V.typed)+board(sel,()=>false,btn(26,'Rub out',sel===26,false,'wide')+btn(27,'Say it',sel===27,false,'wide go'))+'<small>'+(K.type?'Type the missing letters, then Enter':'Fill in the missing letters, then say it')+'</small>';
  else if(G.phase==='won'&&G.winner&&me&&!me.wired&&G.t>1.5)h='<b class="sh-head">Show them how it feels!</b><div class="sh-row small">'+EMOTES.map((e,i)=>btn(40+i,(K.type?'<i>'+(i+1)+'</i> ':'')+e.name,V.emote===i)).join('')+'</div>';
  else if(G.phase==='intro'&&G.t>2&&me)h='<div class="sh-row small">'+btn(32,'Skip the introductions',true)+'</div>';
  else if(G.phase==='ready'&&G.t>2.2){const T=TRIALS[G.fate];h='<div class="sh-card '+T.kind+'"><em>'+(T.kind==='boss'?'Boss':'Disaster')+'</em><b>'+T.name+'</b><span>'+T.hint+'</span><small>'+(T.live?'Last '+T.secs+' seconds.':'You have '+T.secs+' seconds.')+' Three hits and it takes a heart.'+(T.id==='boogie'?'':' '+K.run+(T.kind==='boss'||T.id==='onair'?' · '+K.swing:'')+(T.id==='beams'||T.id==='pies'?' · '+K.duck:'')+'.')+'</small></div>'}
  return top+(h?'<div class="sh-panel">'+h+'</div>':'')+caption(V.line);
}
/** While a misfortune is on. G: the trial's own state; T: which. The parts that change every frame are filled in by trialLive. */
export function trialHtml(T,K){return '<div class="sh-trial"><b>'+T.name+'</b><div class="sh-pips" data-pips></div>'+(T.kind==='boss'?'<div class="sh-bar"><i data-bar></i></div>':'')+'<span data-clock></span></div><div class="sh-q" data-q></div>'+(T.id==='boogie'?'<div class="sh-lanes" data-lanes>'+['l','d','u','r'].map((k,i)=>'<div><u>'+ARROW[k]+'</u></div>').join('')+'</div>':'')+'<p class="sh-tip">'+T.hint+'</p>'}
export function trialLive(root,G,T,said){
  const $=s=>root.querySelector(s),set=(e,h)=>{if(e&&e.dataset.was!==h){e.dataset.was=h;e.innerHTML=h}};set($('[data-pips]'),hearts(G.hp));const bar=$('[data-bar]');if(bar)bar.style.width=(G.bar*100).toFixed(1)+'%';
  set($('[data-clock]'),String(Math.max(0,Math.ceil(T.secs-G.t))));set($('[data-q]'),G.won?'<b class="won">SURVIVED!</b>':G.lost?'<b class="lost">'+esc(G.why)+'</b>':G.q?'<b>'+esc(G.q)+'</b>':G.safe>0.6&&G.why?'<b class="ouch">'+esc(G.why)+'</b>':said||'');
  const L=$('[data-lanes]');if(L){const key=['l','d','u','r'],html=[0,1,2,3].map(l=>G.notes.filter(n=>n.l===l&&n.t-G.t<1.9&&n.t-G.t>-0.3&&n.hit!==1).map(n=>'<s class="'+(n.hit===2?'missed':'')+'" style="top:'+(100-52*(n.t-G.t)).toFixed(1)+'%">'+ARROW[key[l]]+'</s>').join(''));[...L.children].forEach((d,i)=>{const k='<u>'+ARROW[key[i]]+'</u>'+html[i];if(d.dataset.was!==k){d.dataset.was=k;d.innerHTML=k}})}
}
/** In the audience. G: seat.js. */
export function seatHtml(G,K){const next=G.t>=G.lead&&!G.done?G.list[G.i]:'';return '<div class="sh-seat"><b>'+(G.done==='free'?'It lets go!':G.done==='wired'?'Click.':'DO NOT LET IT CONNECT YOU')+'</b>'+(next?'<div class="sh-key k'+G.i+'"><span>'+(next==='hit'?K.use:ARROW[next])+'</span><i data-fuse></i></div>':'')+'<div class="sh-dots">'+G.list.map((k,i)=>'<i class="'+(i<G.i?'ok':'')+'"></i>').join('')+'</div>'+(next||G.done?'':'<small>'+K.dirs+'. In time.</small>')+'</div>'}
export {LIMIT,current};
