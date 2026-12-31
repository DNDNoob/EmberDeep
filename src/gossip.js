// Gossip: every person in a place has a character profile that grows as the crawler meets them, a web of ties to the others
// (married to, works with, friends, rivals...), and a head full of news that they pass along those ties.
// News comes from the world (what someone saw: a bout won, a lamp returned) and from crawlers (what they told someone).
// Nobody passes on news about themselves as news: what names them they keep, unless the item has a line of their own for it (`mine`).
// Quests hook in through leads: a piece of news with a quest id, which tells the crawler about a job or how to finish one.
//
// This file is plain rules and data: no THREE, no page, no clock of its own, so any scene can use it and node can test it.
// A scene gives it a book (who lives here and how they are tied) and a saved state, and calls meet, learn, spread and tell.
// The desert market's book is src/market-gossip.js; see docs/gossip.md.
//
// book: {people:{id:{name, short?, role, details:[...], traits?}}, ties:[{a, b, label, note?, strength:1..3}], rumors?:[seed]}
// seed or item: {key?, who?, text, mine?:{person id: what that one says of it to the crawler}, about?, tone?, quest?, lead?, keep?}
// traits, each 1..5 (3 when left out), shape who passes what on:
//   talk   shy (1) .. chatterbox (5): how often they pass news on, and how readily they tell a crawler
//   tight  blabs anything (1) .. tight-lipped (5): how much they hold back, from contacts and from crawlers (a crawler has to coax them)
//   memory forgetful (1) .. never forgets (5): how many rounds news stays in their head
//   wits   slow (1) .. sharp (5): with charm, how well they fish news out of a contact who isn't sharing
//   charm  awkward (1) .. persuasive (5)
//   details are told in order, one more each time the crawler meets them; a simple person may have none.
//   label reads "a is <label> b", e.g. 'married to', 'works the docks with'; note is a line the profile shows once the tie is known.
// state (saved): see newGossip. Ids in it that the book no longer has are dropped by cleanGossip.

export const MAX_HOPS=3;        // news passes on at most three times (saw it, told a friend, who told a friend, who told one more)
export const FRESH_ROUNDS=12;   // and only while it is fresh
export const NEWS_MAX=48;       // the oldest news is forgotten past this (leads for quests are kept)
export const KNOWN_MAX=14;      // what one person keeps in their head
export const NOTES_MAX=10;      // details that came out in talk (the local AI's "fact"), per person
export const ROUND_MS=10*60*1000; // away from the place, one round of gossip for every ten minutes, at most CATCH_UP rounds
export const CATCH_UP=6;
const TEXT_MAX=160,NOTE_MAX=120;
export const TRAITS=[['talk','Talker','Shy','a chatterbox'],['tight','Tight-lipped','Blabs anything','tight-lipped'],['memory','Memory','Forgetful','never forgets a thing'],
  ['wits','Wits','Slow','sharp as a tack'],['charm','Charm','Awkward','good at getting people to talk']];
const clampT=v=>Math.max(1,Math.min(5,Math.round(+v)||3));
export const traitsOf=p=>Object.fromEntries(TRAITS.map(([k])=>[k,clampT(p?.traits?.[k])]));
// rounds a piece of news stays in someone's head: 8 for the forgetful, 24 for those who never forget (leads they saw first hand stay)
export const remembers=t=>4+4*t.memory;
// one round's chance that `from` passes a piece of news to `to` over a tie of this strength, or that `to` fishes it out of them
export function shareChance(from,to,strength){
  const s=Math.max(1,Math.min(3,strength|0)),hold=1-(from.tight-1)*0.17;
  const share=0.06*s*(from.talk/3)*hold;
  const fish=0.035*s*((to.wits+to.charm)/6)*(1-(from.tight-1)*0.12);
  return Math.min(0.85,1-(1-share)*(1-fish));
}
// how hard it is for a crawler to get news out of someone: a d20 roll (with Charisma and how much they like you) against this
export const coaxDc=(t,feel=0)=>4+2*t.tight+(t.talk<=2?2:0)-Math.max(-3,Math.min(3,feel|0));

const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
// the lines in the first person of those a piece of news is about: {person id: line}, or null
const cleanMine=(v,live)=>{const out={};if(obj(v))for(const [id,t] of Object.entries(v)){const s=str(t,TEXT_MAX);if(s&&live(id))out[id]=s}return Object.keys(out).length?out:null};
// does the text name them (by name or short name, as whole words)?
const names=(text,p)=>[p?.name,p?.short].some(n=>n&&new RegExp('(?<![\\p{L}\\p{N}])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','u').test(text));
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function newGossip(){
  // round: rounds of gossip so far; last: when the place was last open (ms); next: the next news id
  // news: id -> {k (key), t (text), a (about: 'crawler' or a person id), r (round made), tone (-1|0|1), q (quest id), lead, keep}
  // knows: person -> [{n (news id), f (who told them, or '' when they saw it), h (hops)}]
  // met: person -> times met; ties: 'a|b' -> 1 once the crawler knows of the tie; notes: person -> [facts]
  // heard: news id -> person who told the crawler; leads: quest id -> [news ids heard]
  return {v:1,round:0,last:0,next:1,news:{},knows:{},met:{},ties:{},notes:{},heard:{},leads:{}};
}
const tieKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;

// tidy a saved state against the book; anything broken starts over rather than throwing
export function cleanGossip(g,book){
  const G=newGossip();if(!obj(g)||g.v!==1)return G;
  const P=book.people,live=id=>Object.prototype.hasOwnProperty.call(P,id);
  G.round=Math.max(0,Math.floor(+g.round||0));G.last=Math.max(0,+g.last||0);G.next=Math.max(1,Math.floor(+g.next||1));
  for(const [id,n] of Object.entries(obj(g.news)?g.news:{})){
    if(!obj(n))continue;const t=str(n.t,TEXT_MAX);if(!t)continue;
    const mine=cleanMine(n.mine,live);
    G.news[id]={...(mine?{mine}:{}),k:str(n.k,60)||id,t,a:str(n.a,40),r:Math.max(0,Math.floor(+n.r||0)),tone:[-1,0,1].includes(n.tone)?n.tone:0,
      ...(n.q?{q:str(n.q,40)}:{}),...(n.lead?{lead:true}:{}),...(n.keep?{keep:true}:{})};
  }
  for(const [id,list] of Object.entries(obj(g.knows)?g.knows:{})){
    if(!live(id)||!Array.isArray(list))continue;
    G.knows[id]=list.filter(x=>obj(x)&&G.news[x.n]).map(x=>({n:String(x.n),f:live(x.f)||x.f==='crawler'?x.f:'',h:Math.max(0,Math.min(MAX_HOPS,x.h|0)),r:Math.max(0,Math.floor(+x.r||0))})).slice(-KNOWN_MAX);
  }
  for(const [id,n] of Object.entries(obj(g.met)?g.met:{}))if(live(id))G.met[id]=Math.max(0,Math.min(999,n|0));
  const ties=new Set(book.ties.map(t=>tieKey(t.a,t.b)));
  for(const k of Object.keys(obj(g.ties)?g.ties:{}))if(ties.has(k))G.ties[k]=1;
  for(const [id,list] of Object.entries(obj(g.notes)?g.notes:{}))if(live(id)&&Array.isArray(list))G.notes[id]=list.map(x=>str(x,NOTE_MAX)).filter(Boolean).slice(-NOTES_MAX);
  for(const [n,who] of Object.entries(obj(g.heard)?g.heard:{}))if(G.news[n])G.heard[n]=live(who)?who:'';
  for(const [q,list] of Object.entries(obj(g.leads)?g.leads:{}))if(Array.isArray(list))G.leads[str(q,40)]=list.filter(n=>G.news[n]).slice(-8);
  return G;
}

// the engine for one place: book + state. opts.rng is a 0..1 function (seeded in tests); opts.crawler() is the crawler's name.
export function gossipWeb(book,G,opts={}){
  const P=book.people;
  const has=id=>Object.prototype.hasOwnProperty.call(P,id);
  const nameOf=id=>P[id]?.name||'someone',shortOf=id=>P[id]?.short||P[id]?.name||'someone';
  const tiesOf=id=>book.ties.filter(t=>t.a===id||t.b===id);
  const other=(t,id)=>t.a===id?t.b:t.a;
  const knowsList=id=>G.knows[id]??=[];
  const knowsNews=(id,n)=>(G.knows[id]||[]).some(x=>x.n===n);

  // the crawler meets someone (once a visit is enough: the scene decides). Returns what came out this time:
  // {first, detail (a new line of their profile, or ''), tie (a newly known tie, or null)}
  function meet(id){
    if(!has(id))return null;
    const n=G.met[id]=(G.met[id]|0)+1,d=P[id].details||[];
    const detail=n-1<d.length?d[n-1]:'';
    // one more of their ties each meeting, strongest first, to someone the crawler has met or will meet
    const next=tiesOf(id).filter(t=>!G.ties[tieKey(t.a,t.b)]).sort((x,y)=>(y.strength|0)-(x.strength|0))[0]||null;
    if(next&&n>1)G.ties[tieKey(next.a,next.b)]=1;
    return {first:n===1,detail,tie:next&&n>1?next:null};
  }
  // asked about the others: the next tie they have that the crawler doesn't know yet
  function revealTie(id,to=null){
    const t=tiesOf(id).find(t=>(to==null||other(t,id)===to)&&!G.ties[tieKey(t.a,t.b)]);
    if(t)G.ties[tieKey(t.a,t.b)]=1;
    return t||null;
  }
  const tieBetween=(a,b)=>book.ties.find(t=>(t.a===a&&t.b===b)||(t.a===b&&t.b===a))||null;
  // the profile as the crawler knows it so far
  function profile(id){
    if(!has(id))return null;
    const p=P[id],n=G.met[id]|0,d=p.details||[],t=traitsOf(p);
    const ties=tiesOf(id),known=ties.filter(t=>G.ties[tieKey(t.a,t.b)]);
    return {id,name:p.name,role:p.role,met:n,details:d.slice(0,Math.min(n,d.length)),notes:(G.notes[id]||[]).slice(),
      ties:known.map(t=>({to:other(t,id),name:nameOf(other(t,id)),line:tieLine(t,id),note:t.note||''})),
      // their nature shows from the second meeting on
      traits:n>=2?TRAITS.map(([k,name,low])=>({key:k,name,low,score:t[k]})):[],
      more:Math.max(0,d.length-n)+(ties.length-known.length)+(n>=2?0:1)};
  }
  // "Bram is married to Yori", read from either end
  function tieLine(t,from=t.a){
    const a=from,b=other(t,from);
    return shortOf(a)+' '+(t.a===a?t.label:(t.back||t.label))+' '+shortOf(b);
  }
  // a detail that came out in talk (the local AI said it); kept so the next talk stays consistent
  function addNote(id,text){
    const t=str(text,NOTE_MAX);if(!has(id)||!t)return false;
    const list=G.notes[id]??=[];if(list.some(x=>x.toLowerCase()===t.toLowerCase()))return false;
    list.push(t);if(list.length>NOTES_MAX)list.shift();return true;
  }

  // someone learns a piece of news, first hand (from '') or from a contact. item: {key?, text, mine?, about?, tone?, quest?, lead?, keep?}.
  // The same key is the same news: it isn't made twice. Returns the news id, or null.
  function learn(id,item,from='',hops=0){
    if(!has(id))return null;
    const text=str(item?.text,TEXT_MAX);if(!text)return null;
    const key=str(item.key,60)||text.toLowerCase();
    let n=Object.keys(G.news).find(k=>G.news[k].k===key);
    if(!n){
      n=String(G.next++);
      G.news[n]={k:key,t:text,a:str(item.about,40),r:G.round,tone:[-1,0,1].includes(item.tone)?item.tone:0,
        ...(item.quest?{q:str(item.quest,40)}:{}),...(item.lead?{lead:true}:{}),...(item.keep||item.lead?{keep:true}:{})};
      forgetOld(n);
    }
    const mine=cleanMine(item.mine,has);
    if(mine)G.news[n].mine={...G.news[n].mine,...mine};
    return know(id,n,from,hops);
  }
  function know(id,n,from='',hops=0){
    if(!has(id)||!G.news[n])return null;
    if(knowsNews(id,n))return n;
    const list=knowsList(id),f=has(from)||from==='crawler'?from:'';list.push({n,f,h:Math.min(MAX_HOPS,hops),r:G.round});
    if(f==='crawler')G.heard[n]??='crawler';   // the crawler told them: nothing to pass back
    // a head holds only so much: the oldest non-lead goes first
    while(list.length>KNOWN_MAX){const i=list.findIndex(x=>!G.news[x.n]?.keep);list.splice(i<0?0:i,1)}
    return n;
  }
  function forgetOld(fresh){
    const ids=Object.keys(G.news);if(ids.length<=NEWS_MAX)return;
    const drop=ids.filter(k=>!G.news[k].keep&&k!==fresh).sort((a,b)=>G.news[a].r-G.news[b].r).slice(0,ids.length-NEWS_MAX);
    for(const k of drop){delete G.news[k];delete G.heard[k];for(const id of Object.keys(G.knows))G.knows[id]=G.knows[id].filter(x=>x.n!==k)}
  }
  // one round of gossip: everyone with fresh news may pass it to each of their contacts; a stronger tie talks more.
  // Returns what passed: [{to, from, n}] (the scene may let a kind or unkind piece of news nudge how `to` feels about the crawler).
  function spread(rounds=1){
    const rng=opts.rng||Math.random,out=[];
    for(let r=0;r<rounds;r++){
      G.round++;
      const now=[];
      for(const id of Object.keys(G.knows)){
        const me=traitsOf(P[id]);
        // what has slipped their mind is gone (a lead they saw for themselves stays)
        G.knows[id]=G.knows[id].filter(x=>(G.news[x.n]?.keep&&x.h===0)||G.round-(x.r|0)<=remembers(me));
        for(const x of G.knows[id]){
          const it=G.news[x.n];if(!it||x.h>=MAX_HOPS||(G.round-it.r>FRESH_ROUNDS&&!it.lead))continue;
          for(const t of tiesOf(id)){
            const to=other(t,id);if(to===it.a||knowsNews(to,x.n))continue;
            if(rng()<shareChance(me,traitsOf(P[to]),t.strength))now.push({to,from:id,n:x.n,h:x.h+1});
          }
        }
      }
      // passed on after the round, so news moves one step per round
      for(const p of now)if(!knowsNews(p.to,p.n)&&know(p.to,p.n,p.from,p.h)){out.push({to:p.to,from:p.from,n:p.n})}
    }
    return out;
  }
  // rounds to catch up for the time the crawler was away (now in ms); the first visit catches none
  function catchUp(now){
    const away=G.last?Math.max(0,now-G.last):0;G.last=now;
    return spread(Math.min(CATCH_UP,Math.floor(away/ROUND_MS)));
  }
  // what someone has heard, for the local AI (lines, newest first) and for the crawler (tell)
  const told=(id,x)=>x.f==='crawler'?(opts.crawler?.()||'A crawler')+' told you':x.f?nameOf(x.f)+' told you':'You know this first hand';
  function heardLines(id,max=4){
    return (G.knows[id]||[]).slice().reverse().slice(0,max).map(x=>told(id,x)+': '+G.news[x.n].t);
  }
  // their own words for a piece of news that is about them, or ''
  const mineOf=(id,it)=>own(it.mine,id)?it.mine[id]:'';
  // news about themselves is not theirs to tell as news (unless they have words of their own for it)
  const aboutSelf=(id,it)=>!mineOf(id,it)&&(it.a===id||names(it.t,P[id]));
  // the next thing they would pass on to the crawler: news the crawler hasn't heard yet, leads first, then the newest
  function nextFor(id){
    const list=(G.knows[id]||[]).filter(x=>!(x.n in G.heard)&&G.news[x.n]&&!aboutSelf(id,G.news[x.n])&&!opts.skip?.(G.news[x.n]));
    if(!list.length)return null;
    return list.find(x=>G.news[x.n].lead)||list[list.length-1];
  }
  // they tell the crawler one piece of news. Returns {n, item, from, line, tie} or null when they have nothing new.
  // The tie between them and whoever told them becomes known: that is how the crawler maps the web.
  // roll: the crawler's d20 roll with their bonuses, checked against coaxDc for this person (no roll: they tell freely)
  function tell(id,{roll=null,feel=0}={}){
    const x=nextFor(id);if(!x)return null;
    const dc=coaxDc(traitsOf(P[id]),feel);
    if(roll!=null&&roll<dc)return {n:x.n,item:G.news[x.n],held:true,dc,line:''};
    G.heard[x.n]=id;
    const it=G.news[x.n];
    if(it.q&&it.lead)(G.leads[it.q]??=[]).includes(x.n)||G.leads[it.q].push(x.n);
    const tie=x.f&&x.f!=='crawler'?revealTie(id,x.f):null;
    return {n:x.n,item:it,from:x.f,tie,dc,line:sayNews(id,x)};
  }
  // a told line that never reached the crawler after all (the voice failed in a tongue that has no fallback): unhear it
  function unhear(n){
    if(G.heard[n]==='crawler')return;delete G.heard[n];
    for(const q of Object.keys(G.leads))G.leads[q]=G.leads[q].filter(x=>x!==n);
  }
  // a line for someone passing it on without the local AI
  function sayNews(id,x){
    const it=G.news[x.n],t=it.t.replace(/[.!?]+$/,''),first=mineOf(id,it);
    if(first)return first;
    const you=it.a==='crawler'&&opts.crawler?.()&&t.includes(opts.crawler())?' That was you, wasn\'t it?':'';
    return (x.f?shortOf(x.f)+' told me: '+t+'.':'Have you heard? '+t+'.')+you;
  }
  // has the crawler heard this news (by key)? used by quests that wait for a lead
  const heardKey=key=>Object.keys(G.heard).some(n=>G.news[n]?.k===key);
  const leadsFor=q=>(G.leads[q]||[]).map(n=>G.news[n]?.t).filter(Boolean);
  // who knows a piece of news (by key), for tests and hints
  const whoKnows=key=>{const n=Object.keys(G.news).find(k=>G.news[k].k===key);return n?Object.keys(G.knows).filter(id=>knowsNews(id,n)):[]};

  // the web as the crawler knows it: everyone met, and every known tie between two of them
  function web(){
    const nodes=Object.keys(P).filter(id=>G.met[id]);
    const edges=book.ties.filter(t=>G.ties[tieKey(t.a,t.b)]&&G.met[t.a]&&G.met[t.b]).map(t=>({a:t.a,b:t.b,label:t.label,strength:t.strength|0}));
    return {nodes:nodes.map(id=>({id,name:shortOf(id)})),edges};
  }
  // seed the book's own rumors (and a scene's) once: each person in who knows it first hand
  function seed(list){
    for(const s of list||[])for(const id of s.who||[])learn(id,s);
  }
  // forget news everywhere (by key): a rumor that no longer holds, such as where something was last seen
  function forget(keep){
    for(const k of Object.keys(G.news))if(!keep(G.news[k].k)){delete G.news[k];delete G.heard[k];
      for(const id of Object.keys(G.knows))G.knows[id]=G.knows[id].filter(x=>x.n!==k);
      for(const q of Object.keys(G.leads))G.leads[q]=G.leads[q].filter(x=>x!==k)}
  }
  // people who leave (an episode's cast) take their news and profile with them
  function drop(ids){
    for(const id of ids){delete G.knows[id];delete G.met[id];delete G.notes[id];
      for(const k of Object.keys(G.ties))if(k.split('|').includes(id))delete G.ties[k]}
  }
  // their nature in words, for the local AI
  function natureLine(id){
    const t=traitsOf(P[id]),w=[];
    w.push(t.talk>=4?'You love to talk and pass on news':t.talk<=2?'You are shy and rarely pass on news':'You pass on news now and then');
    if(t.tight>=4)w.push('you keep what you know close and only share with people you trust');else if(t.tight<=2)w.push('you cannot keep anything to yourself');
    if(t.memory<=2)w.push('you forget things easily');else if(t.memory>=4)w.push('you never forget a thing');
    if(t.charm+t.wits>=8)w.push('and you are good at getting people to tell you what they have seen');
    return w.join(', ')+'.';
  }
  return {G,book,unhear,forget,natureLine,traits:id=>traitsOf(P[id]),meet,revealTie,tieBetween,profile,tieLine,addNote,learn,spread,catchUp,heardLines,nextFor,tell,hasTie:id=>tiesOf(id).some(t=>!G.ties[tieKey(t.a,t.b)]),heardKey,leadsFor,whoKnows,web,seed,drop,nameOf,shortOf};
}

// the web map as an SVG string: everyone in a circle (or the one person in the middle and their ties round them),
// a line for each tie, thicker for a closer one. Labels are escaped here.
export function webSvg(w,{center=null,size=300}={}){
  const R=size/2,ring=R-34;
  let nodes=w.nodes,edges=w.edges;
  if(center){const near=new Set([center,...edges.filter(e=>e.a===center||e.b===center).map(e=>e.a===center?e.b:e.a)]);
    nodes=nodes.filter(n=>near.has(n.id));edges=edges.filter(e=>e.a===center||e.b===center)}
  if(!nodes.length)return '';
  const pos={},outer=nodes.filter(n=>n.id!==center);
  if(center&&nodes.some(n=>n.id===center))pos[center]=[R,R];
  outer.forEach((n,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(1,outer.length);pos[n.id]=[R+Math.cos(a)*ring,R+Math.sin(a)*ring]});
  if(!center&&nodes.length===1)pos[nodes[0].id]=[R,R];
  const f=v=>v.toFixed(1);
  const lines=edges.filter(e=>pos[e.a]&&pos[e.b]).map(e=>{const [x1,y1]=pos[e.a],[x2,y2]=pos[e.b];
    return '<line x1="'+f(x1)+'" y1="'+f(y1)+'" x2="'+f(x2)+'" y2="'+f(y2)+'" stroke="#c89a50" stroke-opacity="0.8" stroke-width="'+(0.8+e.strength*0.8).toFixed(1)+'"><title>'+esc(e.label)+'</title></line>'}).join('');
  const dots=nodes.filter(n=>pos[n.id]).map(n=>{const [x,y]=pos[n.id],me=n.id===center;
    return '<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+(me?7:5)+'" fill="'+(me?'#ffd27a':'#e8d2ae')+'"/>'+
      '<text x="'+f(x)+'" y="'+f(y+(y<R?-10:17))+'" font-size="11" text-anchor="middle" fill="#fff2d6">'+esc(n.name)+'</text>'}).join('');
  return '<svg class="gossip-web" viewBox="0 0 '+size+' '+size+'" width="'+size+'" height="'+size+'" role="img" aria-label="Who knows whom">'+lines+dots+'</svg>';
}
