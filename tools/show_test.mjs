// The game show under the carnival (src/show/), rules only: whole games played out by three robots and some made-up players, every misfortune, the seat, and the messages. No page.
import assert from 'node:assert/strict';
import {createShow,tick,act,current,hidden,wordsOf,pack,unpack,cleanMessage,pot,WEDGES,ROUNDS,HEARTS,LONG} from '../src/show/rules.js';
import {TRIALS,begin,step,ARENA} from '../src/show/trials.js';
import {PUZZLES,layOut,sameWords,LETTERS} from '../src/show/puzzles.js';
import {createSeat,stepSeat} from '../src/show/seat.js';
import {line} from '../src/show/lines.js';
import {showHtml,trialHtml,seatHtml} from '../src/show/hud.js';
import {mulberry32} from '../src/lib/rng.js';

// the puzzles fit the board, use only what is on it, and are not twice the same
assert.ok(PUZZLES.length>=90);assert.equal(new Set(PUZZLES.map(p=>p[1])).size,PUZZLES.length);
for(const [,text] of PUZZLES){assert.match(text,/^[A-Z' &?-]+$/);const rows=layOut(text);assert.ok(rows.length<=4&&rows.every(r=>r.row<4&&r.col>=0&&r.col+r.text.length<=14),text);assert.equal(rows.map(r=>r.text).join(' '),text)}
assert.ok(sameWords('macaroni and cheese','MACARONI & CHEESE')&&!sameWords('A','B'));
// the wheel and what is under it
assert.equal(WEDGES.length,20);assert.ok(WEDGES.includes('heart'));assert.equal(TRIALS.length,20);assert.equal(TRIALS.filter(t=>t.kind==='boss').length,10);assert.equal(new Set(TRIALS.map(t=>t.id)).size,20);

const K={use:'E',pick:'',run:'',swing:'',duck:'',dirs:'',type:true},phases=new Set(),order=[];let wins=0,ties=0,wired=0,saves=0,gained=0,pots=0;
for(let s=1;s<=160;s++){
  const names=['a','b','c','d','e','f'].slice(0,1+s%6),G=createShow({seed:s*977,players:names.map(id=>({id,name:id.toUpperCase()}))}),rng=mulberry32(s);let n=0,was='',k0=-1;
  for(;G.phase!=='over'&&n<60000;n++){
    const p=G.phase,h=G.players.map(q=>q.hearts);tick(G,0.1);phases.add(G.phase);
    if(G.phase!==was){was=G.phase;const text=line(G);assert.equal(typeof text,'string');showHtml(G,{me:G.players[0],mine:G.side===1&&G.who===0,sel:0,typed:'AB',line:text,emote:0,K,left:5});const c=unpack(JSON.parse(JSON.stringify(pack(G))));assert.ok(c,'the state survives the trip: '+G.phase);assert.deepEqual({...c,seen:0},{...G,seen:0});
      if(G.phase==='turn'){if(G.k!==k0){order.push([s,G.k,G.side,G.who]);k0=G.k}const c=current(G);assert.ok(c.hearts>0&&!c.wired,'nobody plays without a heart')}
      if(G.phase==='won')assert.equal(hidden(G).length,0)}
    if(G.phase==='spin'&&p==='turn')G.players.forEach((q,i)=>assert.equal(q.hearts,h[i]));if(G.players.some((q,i)=>q.hearts>h[i]))gained++;
    const c=G.side===1&&current(G);
    if(G.phase==='intro')act(G,names[0],'skip');
    else if(c&&G.phase==='turn'&&G.t>1){assert.ok(!act(G,names.find(id=>id!==c.id)||'x','spin'),'only whose turn it is');const l=hidden(G).length;act(G,c.id,l<5&&rng()<0.6?'try':'spin')}
    else if(c&&G.phase==='guess'&&G.t>1){assert.ok(!act(G,c.id,'letter',G.used[0]||'1'));const l=hidden(G);act(G,c.id,'letter',rng()<0.66?l[0]:[...LETTERS].find(q=>!G.used.includes(q)&&!l.includes(q))||l[0])}
    else if(c&&G.phase==='solve'&&G.t>1)act(G,c.id,'solve',rng()<0.9?wordsOf(G).toLowerCase():'NO IDEA');
    else if(G.phase==='fate'&&G.t>4)for(const q of G.players)act(G,q.id,'result',rng()<0.5);
    else if(G.phase==='seat'&&G.t>2)for(const q of G.players)if(q.hearts<=0&&!q.wired){const ok=rng()<0.5;if(act(G,q.id,'seat',ok))ok?saves++:wired++}
  }
  assert.equal(G.phase,'over','it ends');assert.ok(G.round<=ROUNDS+1);assert.ok(G.players.every(q=>q.hearts<=HEARTS&&q.hearts>=0)&&G.robots.every(r=>r.hearts<=HEARTS&&r.hearts>=0));
  if(G.round>ROUNDS)ties++;if(G.winner){wins++;pots+=pot(G)}
}
for(const p of Object.keys(LONG))assert.ok(phases.has(p),'every part of the show was seen: '+p);assert.ok(wins>30&&wins<140&&ties>3&&wired>5&&saves>5&&gained>5,JSON.stringify({wins,ties,wired,saves,gained}));
// robot 1, player 1, robot 2, player 2 ...
{const G=createShow({seed:4,players:['a','b'].map(id=>({id,name:id}))}),seen=[];for(let i=0;i<4000&&seen.length<8;i++){const k=G.k;tick(G,0.1);if(G.phase==='intro')act(G,'a','skip');if(G.k!==k)seen.push((G.side?'P':'R')+(G.who+1));if(G.side===1&&G.phase==='turn')act(G,current(G).id,'spin');if(G.side===1&&G.phase==='guess'){const l=hidden(G);act(G,current(G).id,'letter',[...'ZQXJVKW'].find(c=>!G.used.includes(c)&&!l.includes(c))||l[0])}if(G.round>1)break}
  assert.deepEqual(seen.slice(0,4),['R1','P1','R2','P2'].slice(0,seen.length));assert.ok(seen.length>=4)}
// a player who leaves does not hold the others up
{const G=createShow({seed:9,players:['a','b'].map(id=>({id,name:id}))});act(G,'a','gone');assert.ok(G.players[0].wired);for(let i=0;i<20000&&G.phase!=='over';i++)tick(G,0.1);assert.equal(G.phase,'over')}

// every misfortune: standing still loses it (they are not decoration), nothing leaves the stage or turns into nonsense, and a slow machine plays the same game
TRIALS.forEach((T,i)=>{
  assert.ok(T.name&&T.hint&&T.secs>=28&&T.secs<=70,T.id);assert.ok(trialHtml(T,K).includes(T.name));
  for(let s=0;s<6;s++){const r=mulberry32(s*7+i),G=begin(i,r);let n=0;while(!G.won&&!G.lost&&n++<4000){step(G,s%2?0.05:1/60,{x:0,z:5.4,y:0,vx:0,vz:0,go:0,jump:false,crouch:false,hit:n%25===0,l:0,r:0,u:0,d:0},r);G.ev.length=0;for(const k in G.th){const q=G.th[k];assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.z)&&Math.hypot(q.x,q.z)<ARENA+(q.k==='pie'?22:1.5),T.id+' '+k)}if(G.push)assert.ok(G.push.every(Number.isFinite))}
    assert.ok(G.lost,T.id+' does not win itself')}
});
// the seat: hit the keys and it lets go, do nothing and it does not
for(let asks=1;asks<8;asks++){const play=good=>{const q=createSeat(asks,mulberry32(asks));for(let i=0;i<2000&&!q.done;i++){const w=q.list[q.i];stepSeat(q,1/60,good&&q.t>q.lead&&q.k>0.4?{[w]:true}:{});assert.ok(seatHtml(q,K))}return q};assert.equal(play(true).done,'free');const q=play(false);assert.equal(q.done,'wired');assert.ok(q.t<16)}
// what the host lets through
for(const bad of [null,5,{},{a:'state'},{a:'state',s:{phase:'win'}},{a:'act',k:'hearts',v:3},{a:'act',k:'letter',v:'x'.repeat(200)},{a:'emote',v:99},{a:'emote',v:'1'}])assert.equal(cleanMessage(bad),null);
{const G=createShow({seed:1,players:[{id:'a',name:'<b>'}]}),q=cleanMessage({a:'state',s:pack(G),extra:1});assert.ok(q&&!q.extra);assert.equal(cleanMessage({a:'state',s:{...pack(G),winner:7}}),null);assert.deepEqual(cleanMessage({a:'smash',n:4}),{a:'smash'});assert.ok(!showHtml({...G,phase:'fate'},{me:G.players[0],line:'<i>',K}).includes('<i>'))}
console.log('show_test ok: '+JSON.stringify({wins:wins+' of 160',ties,wired,saves,pot:Math.round(pots/wins)}));
