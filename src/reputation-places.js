// Every place that keeps a reputation, as the plain view (reputationView, src/reputation.js) a journal or profile page can
// show from anywhere. load is (key, default) => saved value. Pure: no THREE and no page.
import {reputationView} from './reputation.js';
import {marketRepBook} from './market-reputation.js';
import {PERSONAS} from './bazaar-rules.js';
import {savedBook} from './aritor/people/book.js';
import {cleanSelf,SELF_KEY} from './aritor/self/self.js';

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

// Aritor's save is 'aritor': {v:1, gossip, rep, book}; book is the copy of the people met and those tied to them (saveBook in
// src/aritor/people/book.js), so the city's plan isn't needed here. Nothing until somebody is met or something has been done.
function city(load){
  const D=load('aritor',null);
  if(!obj(D)||D.v!==1||!obj(D.rep)||D.rep.v!==1)return null;
  const met=obj(D.gossip)&&obj(D.gossip.met)?D.gossip.met:{};
  // who they are in Ari once made, else the player's own name (the market's crawler is somebody else)
  const name=cleanSelf(load(SELF_KEY,null))?.name||String(load('name','')||'The Delver');
  const view=reputationView(D.rep,savedBook(D.book),{met,name,place:'Aritor'});
  return view.people.length||view.deeds.length?{id:'aritor',name:'Aritor',view}:null;
}

export function reputationPlaces(load){
  const out=[];
  for(const read of [market,city]){
    try{const p=read(load);if(p)out.push(p)}catch{/* a broken save shows nothing */}
  }
  return out;
}
