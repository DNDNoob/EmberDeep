// Nature: the plants and animals found in the city, each sketched like a plate in a naturalist's book. Draws data.nature; how one is
// found is src/aritor/nature.js. Nothing is named, or counted out of a total, until it has been found.
import {head,sub,empty,esc,sketchSlot} from './blocks.js';

const plate=(s,i)=>'<figure class="j-specimen'+(i%2?' j-flip':'')+'">'+sketchSlot('nature:'+s.id,'j-plant')+
  '<figcaption><h4 class="j-name">'+esc(s.name)+'</h4><p>'+esc(s.note)+'</p>'+(s.where?'<small>Seen '+esc(s.where)+'</small>':'')+'</figcaption></figure>';

export default {
  id:'nature',name:'Nature',order:35,
  visible:({visited})=>visited,
  blocks({nature}){
    if(!nature.length)return [head('Nature'),empty('Stop and look at what grows and lives around you, and it will be sketched here.')];
    const out=[head('Nature')];
    for(const [kind,title] of [['plant','Plants'],['animal','Animals']]){
      const some=nature.filter(s=>s.kind===kind);
      if(some.length)out.push(sub(title),...some.map(plate));
    }
    return out;
  },
};
