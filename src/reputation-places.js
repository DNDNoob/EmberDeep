// Every place that keeps a reputation, as the plain view (reputationView, src/reputation.js) a journal or profile page can
// show from anywhere. load is (key, default) => saved value. Pure: no THREE and no page.
import {reputationView} from './reputation.js';
import {marketRepBook} from './market-reputation.js';
import {PERSONAS} from './bazaar-rules.js';

const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);

// the desert market's save is 'bazaar': reputation in rep, who the crawler has met in gossip.met, the name in crawler.name
function market(load){
  const D=load('bazaar',null);
  if(!obj(D)||!obj(D.rep)||D.rep.v!==1)return null;
  const people=Object.fromEntries(Object.entries(PERSONAS).filter(([,P])=>!P.episode));
  // the cast of the episode that is running
  const cast=Array.isArray(D.episode?.npcs)?D.episode.npcs:[];
  cast.forEach((P,i)=>{if(obj(P))people[typeof P.id==='string'?P.id:'ep'+(i+1)]={name:String(P.name||'Someone')}});
  const shared=load('crawler',null);
  const name=String((obj(shared)&&shared.name)||D.crawler?.name||'');
  return {id:'market',name:'The desert market',view:reputationView(D.rep,marketRepBook(people),{met:D.gossip?.met,name,place:'The desert market'})};
}

export function reputationPlaces(load){
  const out=[];
  for(const read of [market]){
    try{const p=read(load);if(p)out.push(p)}catch{/* a broken save shows nothing */}
  }
  return out;
}
