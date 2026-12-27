// Reputation: how each place sees you. Draws data.reputation, [{id,name,view}] (docs/journal.md), one place after another; the tab
// is hidden while no place has anything to show.
import {head,sub,empty,esc} from './blocks.js';

const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const clampScore=v=>Math.max(-100,Math.min(100,Math.round(+v)||0));
const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n);
function bar(name,entry,note=''){
  const n=clampScore(entry.score),w=Math.abs(n)/2;
  return '<div class="j-score"><div class="j-scorehead"><b>'+esc(name)+'</b><span>'+esc(entry.label||'')+' <i>'+signed(n)+'</i></span></div>'+
    '<div class="j-bar" role="meter" aria-label="'+esc(name)+'" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="'+n+'">'+
    '<span class="'+(n<0?'j-neg':'j-pos')+'" style="left:'+(n<0?50-w:50)+'%;width:'+w+'%"></span></div>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>';
}
const gems=n=>{const g=Math.floor(+n)||0;return g>0?g.toLocaleString('en-US')+(g===1?' gem':' gems'):''};
const poster=(w,i)=>'<div class="j-poster j-tilt'+(i%3)+'"><i class="j-pin" aria-hidden="true"></i><strong>WANTED</strong>'+
  (w.place?'<span class="j-where">'+esc(w.place)+'</span>':'')+'<p>'+esc(w.text||'')+'</p>'+
  (gems(w.reward)?'<b class="j-reward">Reward: '+gems(w.reward)+'</b>':'')+(w.by?'<small>By order of '+esc(w.by)+'</small>':'')+'</div>';
// d.at is a gossip round, only good for order (the list comes newest first), so no date is shown
function deed(d,here){
  const tone=d.tone>0?'good':d.tone<0?'bad':'plain';
  return '<p class="j-deed j-'+tone+'"><span aria-label="'+(tone==='good'?'Kind':tone==='bad'?'Unkind':'Neither')+'">'+(d.tone>0?'▲':d.tone<0?'▼':'◆')+'</span> '+
    esc(d.text||'')+(d.place&&d.place!==here?' <small>'+esc(d.place)+'</small>':'')+'</p>';
}

// one place's blocks; none when its view has nothing to show
function place(p){
  const r=p.view;
  if(!r||typeof r!=='object')return [];
  const out=[],here=p.name;
  if(r.standing&&typeof r.standing==='object')out.push(sub('Your name'),bar('Standing',r.standing));
  if(list(r.wanted).length)out.push(sub('Posted about you'),...list(r.wanted).map(poster));
  if(list(r.factions).length)out.push(sub('Factions'),...list(r.factions).map(f=>bar(f.name,f,f.note)));
  if(list(r.people).length)out.push(sub('What they think'),...list(r.people).map(x=>bar(x.name,x,x.place!==here?x.place:'')));
  if(list(r.deeds).length)out.push(sub('Recent deeds'),...list(r.deeds).map(d=>deed(d,here)));
  return out.length?[head(here||'Somewhere'),...out]:[];
}
const all=places=>list(places).flatMap(place);

export default {
  id:'reputation',name:'Reputation',order:40,
  visible:({reputation})=>all(reputation).length>0,
  blocks({reputation}){
    const out=all(reputation);
    return out.length?out:[head('Reputation'),empty('What people think of your deeds will be kept here.')];
  },
};
