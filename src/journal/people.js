// People: everyone met, from the same reading of the market's gossip as the phone's People page (knownPerson in src/market-gossip.js).
import {head,sub,empty,esc} from './blocks.js';
import {webSvg} from '../gossip.js';

const dots=n=>'●'.repeat(n)+'○'.repeat(5-n);
function person(p){
  const out=['<div class="j-person j-keep"><h4 class="j-sub">'+esc(p.name)+'</h4><p><em>'+esc(p.role)+'</em></p>'+
    '<p class="j-mood j-mood'+(p.feel<0?'-low':p.feel>=2?'-high':'')+'">Toward you: '+esc(p.mood)+' <small>· met '+esc(p.met)+' time'+(p.met===1?'':'s')+'</small></p></div>'];
  if(p.learned.length)out.push('<p>'+p.learned.map(esc).join(' ')+'</p>');
  if(p.traits.length)out.push('<p class="j-traits">'+p.traits.map(t=>'<span>'+esc(t.name)+' <b aria-label="'+esc(t.score)+' of 5">'+dots(t.score)+'</b></span>').join('')+'</p>');
  if(p.secret)out.push('<p class="j-secret">Their secret: '+esc(p.secret)+'</p>');
  if(p.ties.length)out.push('<ul class="j-list">'+p.ties.map(t=>'<li>'+esc(t.line)+(t.note?'<small>'+esc(t.note)+'</small>':'')+'</li>').join('')+'</ul>');
  for(const r of p.rumors)out.push('<p class="j-lead">Told you: '+esc(r)+'</p>');
  if(p.more)out.push('<p class="j-more">More to learn as you get to know them.</p>');
  return out;
}

export default {
  id:'people',name:'People',order:30,
  visible:()=>true,
  blocks({people,web}){
    if(!people.length)return [head('People'),empty('People you meet will have a page here: what you learn about them and who they know.')];
    const out=[head('People')];
    if(web.nodes.length>1)out.push('<figure class="j-web">'+webSvg(web,{size:300})+'<figcaption>Who knows whom, as far as you know.</figcaption></figure>');
    for(const p of people)out.push(...person(p));
    return out;
  },
};
