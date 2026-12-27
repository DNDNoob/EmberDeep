// People: everyone met, from the same reading of the market's gossip as the phone's People page (knownPerson in src/market-gossip.js).
import {head,empty,esc,sketchSlot} from './blocks.js';

// Who knows whom, in drawings of at most WEB_HEADS: one for everybody while they fit, else place by place (the market, Aritor), with
// friends of friends kept together. -> [{nodes,edges,label}]
const WEB_HEADS=10;
export function webParts({nodes,edges}){
  if(nodes.length<=WEB_HEADS)return [{nodes,edges,label:''}];
  const out=[],city=n=>String(n.id).startsWith('aritor:'),id=end=>end?.id??end;
  for(const [place,group] of [['in the market',nodes.filter(n=>!city(n))],['in Aritor',nodes.filter(city)]]){
    if(!group.length)continue;
    const by=new Map(group.map(n=>[n.id,n])),ties=new Map(group.map(n=>[n.id,[]]));
    for(const e of edges){const a=id(e.a),b=id(e.b);if(by.has(a)&&by.has(b)){ties.get(a).push(b);ties.get(b).push(a)}}
    const order=[],seen=new Set();
    for(const first of [...group].sort((a,b)=>ties.get(b.id).length-ties.get(a.id).length)){
      const next=[first.id];
      while(next.length){const k=next.shift();if(seen.has(k))continue;seen.add(k);order.push(by.get(k));next.push(...ties.get(k))}
    }
    const parts=Math.ceil(order.length/WEB_HEADS),size=Math.ceil(order.length/parts);
    for(let i=0;i<parts;i++){
      const some=order.slice(i*size,(i+1)*size),in_=new Set(some.map(n=>n.id));
      out.push({nodes:some,edges:edges.filter(e=>in_.has(id(e.a))&&in_.has(id(e.b))),label:place+(parts>1?', '+(i+1)+' of '+parts:'')});
    }
  }
  return out;
}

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
  visible:({scope,visited})=>scope.market||visited,
  blocks({people,web}){
    if(!people.length)return [head('People'),empty('People you meet will have a page here: what you learn about them and who they know.')];
    const out=[head('People')];
    if(web.nodes.length>1)webParts(web).forEach((part,i)=>{
      const name=id=>part.nodes.find(n=>n.id===id)?.name||'';
      const said=part.edges.map(e=>name(e.a?.id??e.a)+' and '+name(e.b?.id??e.b)).join('; ');
      out.push('<figure class="j-web"><div class="j-webart" data-web="'+i+'" role="img" aria-label="'+esc('Who knows whom'+(part.label?' '+part.label:'')+': '+(said||part.nodes.map(n=>n.name).join(', ')))+'"></div><figcaption>'+
        (part.label?'Who knows whom '+esc(part.label)+'.':'Who knows whom, as far as you know.')+'</figcaption></figure>');
    });
    for(const p of people)out.push(...person(p));
    return out;
  },
};
