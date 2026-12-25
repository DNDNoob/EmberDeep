// News: what the player has heard of the city's doings (the save 'ariNews', src/aritor/news-book.js; docs/aritor-trade.md "Word of mouth"):
// stories still about, older ones, and the talk of the town. Draws data.news. Only what was heard is here.
import {head,sub,empty,para,esc} from './blocks.js';
import {BOARD} from '../aritor/news-book.js';

const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
const and=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list.at(-1);
const teller=t=>t.role?t.name+', '+t.role:t.name;
function story(e){
  // a rumor says where it started; news needs no more than who told it
  const kind=e.kind==='rumor'?'Rumor'+(e.source?', from '+e.source:'')+(e.trust?' ('+e.trust+')':''):'News';
  return '<div class="j-entry">'+sub(e.head)+'<p>'+esc(e.text)+'</p>'+(e.status?'<p><em>'+esc(cap(e.status)+(e.latest!==e.n?', you heard on market day '+e.latest:'')+'.')+'</em></p>':'')+
    e.lines.map(l=>'<p>'+esc(l)+'</p>').join('')+
    '<small>'+esc(kind+'. '+(e.by.role||e.by.name!==BOARD.name?'Told by '+teller(e.by)+(e.by.from?', who heard it from '+e.by.from:''):'Read on the news board')+', market day '+e.latest+'.'+(e.also.length?' Also from '+and(e.also.map(t=>t.name))+'.':''))+'</small></div>';
}

export default {
  id:'news',name:'News',order:44,
  visible:({news,visited})=>visited||!!(news?.stories.length||news?.town.length),
  blocks({news}){
    if(!news?.stories.length&&!news?.town.length)return [head('News'),empty('Word travels by mouth. What you hear, and who told you, will be kept here.')];
    // the newest first
    const all=news.stories.slice().reverse(),now=all.filter(e=>e.now),old=all.filter(e=>!e.now),out=[];
    const part=(title,list)=>{
      if(!list.length)return;
      out.push(head(title));
      // the chances in brackets, explained once
      if(list.some(e=>e.lines.some(l=>/\(\d+%\)$/.test(l))))out.push('<p class="j-keep"><small>In brackets: how likely it is.</small></p>');
      out.push(...list.map(story));
    };
    part('News and rumors',now);part('Older news',old);
    if(news.town.length){out.push(head('Talk of the town'));
      for(const t of news.town.slice().reverse())out.push('<div class="j-entry">'+para('\u201c'+t.text+'\u201d')+'<small>'+esc(teller(t)+', market day '+t.n+'.')+'</small></div>')}
    return out;
  },
};
