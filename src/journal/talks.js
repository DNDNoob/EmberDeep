// Conversations: the last talks with the people of Aritor and the ways they told (the save 'ariTalks', src/aritor/people/talk-book.js).
// Draws data.talks. The ways come first: they are what somebody opens the book for, halfway there.
import {head,sub,empty,esc} from './blocks.js';

const quoted=t=>'\u201c'+t.replace(/^["\u201c]|["\u201d]$/g,'')+'\u201d';
const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
const foot=(...parts)=>{const t=parts.map(p=>p.filter(Boolean).join(', ')).filter(Boolean).map(p=>cap(p)+'.').join(' ');return t?'<small>'+esc(t)+'</small>':''};
const plain=(role,where)=>where&&role.endsWith(' in '+where)?role.slice(0,-(4+where.length)):role;   // their trade, without the quarter where that is told already
const who=e=>e.role?e.name+', '+plain(e.role,e.where):e.name;

export default {
  id:'talks',name:'Conversations',mark:'Talks',order:32,   // mark: a bookmark has room for ten letters or so
  visible:({talks,visited})=>visited||!!(talks?.talks.length||talks?.ways.length),
  blocks({talks}){
    if(!talks?.talks.length&&!talks?.ways.length)return [head('Conversations'),empty('Stop and talk with somebody. What was said will be kept here, and the way to anywhere they tell you of.')];
    const out=[];
    if(talks.ways.length){
      out.push(head('The way there'));
      for(const w of talks.ways.slice().reverse()){
        // the words and the small print are two blocks: on a low screen the words still fit under the heading
        out.push('<div class="j-way">'+sub(cap(w.to))+'<p>'+esc(quoted(w.text))+'</p></div>',
          '<div class="j-entry j-told">'+foot([w.from?'asked by '+w.from:'',w.where?(w.from?'in ':'asked in ')+w.where:''],['told by '+who(w),w.when])+'</div>');
      }
    }
    if(talks.talks.length){
      out.push(head('What was said'));
      for(const t of talks.talks.slice().reverse()){
        // each thing said is a block of its own, so that a long talk runs on over the page
        out.push('<div class="j-talk j-keep"><h4 class="j-sub">'+esc(t.name)+'</h4>'+foot([plain(t.role,t.where),t.where?'in '+t.where:'',t.when])+'</div>');
        t.lines.forEach((l,i)=>out.push('<p class="j-said j-'+(l.w==='me'?'mine':l.w==='of'?'of':'theirs')+(i===t.lines.length-1?' j-last':'')+(l.w==='me'&&i<t.lines.length-1?' j-keep':'')+'">'+
          (l.w==='me'?'<b>You:</b> ':'')+esc(l.w==='of'?l.t:l.w==='me'?l.t:quoted(l.t))+'</p>'));
      }
    }
    return out;
  },
};
