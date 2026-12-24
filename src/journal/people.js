// People: everyone met, from the same reading of the market's gossip as the phone's People page (knownPerson in src/market-gossip.js).
import {head,empty,esc,sketchSlot} from './blocks.js';

const dots=n=>'●'.repeat(n)+'○'.repeat(5-n);
function person(p){
  // the portrait sits beside the person, their story wrapping round it, so these are one block
  const out=['<div class="j-person'+(p.learned.length?'':' j-keep')+'">'+(p.look?sketchSlot('person:'+p.id,'j-bust'):'')+
    '<h4 class="j-sub">'+esc(p.name)+'</h4><p><em>'+esc(p.role)+'</em></p>'+
    '<p class="j-mood j-mood'+(p.feel<0?'-low':p.feel>=2?'-high':'')+'">Toward you: '+esc(p.mood)+' <small>· met '+esc(p.met)+' time'+(p.met===1?'':'s')+'</small></p>'+
    (p.learned.length?'<p class="j-story">'+p.learned.map(esc).join(' ')+'</p>':'')+'</div>'];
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
    if(web.nodes.length>1){
      const name=id=>web.nodes.find(n=>n.id===id)?.name||'';
      const said=web.edges.map(e=>name(e.a?.id??e.a)+' and '+name(e.b?.id??e.b)).join('; ');
      out.push('<figure class="j-web"><div class="j-webart" data-web role="img" aria-label="'+esc('Who knows whom: '+(said||web.nodes.map(n=>n.name).join(', ')))+'"></div><figcaption>Who knows whom, as far as you know.</figcaption></figure>');
    }
    for(const p of people)out.push(...person(p));
    return out;
  },
};
