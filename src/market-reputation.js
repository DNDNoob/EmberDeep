// The desert market's Reputation book (src/reputation.js): the factions, where each person starts, and the things people do on
// their own. The stories they come from are in src/bazaar-rules.js (PERSONAS). Pure data, no THREE and no page. See
// docs/reputation.md.

// the Watch is the law; its friends are the stallholders
export const MARKET_FACTIONS={
  stalls:{name:'The Stallholders'},
  library:{name:'Vernon\'s Library'},
  caravan:{name:'The Caravans'},
  pit:{name:'The Pit'},
  watch:{name:'The Market Watch',law:true,friends:['stalls']}};
const IN={stalls:['ossi','teb','ketch','pib','grukka','purrline','tally'],library:['vernon','quillon','ammet','pellam'],
  caravan:['rosa','barley'],pit:['gravel'],watch:['sabra','dorrin']};
export const factionOf=id=>Object.keys(IN).find(f=>IN[f].includes(id))||'';
// what the market already thinks of them, from their back stories (0 when left out: hush, and an episode's cast)
export const MARKET_BASE={ossi:15,teb:20,ketch:30,pib:10,grukka:-5,purrline:2,tally:5,vernon:30,quillon:5,ammet:20,pellam:-5,
  rosa:12,barley:8,gravel:25,palm:25,sabra:35,dorrin:10};

const H=(by,kind,to,text)=>({by,kind,to,text});
// now and then one of these happens (only kind things and small sins: nobody here ends up wanted)
export const MARKET_HABITS=[
  H('ossi','kind','teb','Ossi brought Teb tea and called it an accident'),
  H('ossi','rude','vernon','Ossi told Vernon how a book ends before Vernon had read it'),
  H('teb','kind','ammet','Teb wished Sister Ammet good morning with his hands'),
  H('ketch','help','teb','Mother Ketch counted Teb\'s coins so nobody could shortchange him'),
  H('gravel','help','ketch','Gravel stacked Mother Ketch\'s boxes without being asked'),
  H('gravel','charity','teb','Gravel mended Teb\'s awning and would not take a coin'),
  H('grukka','help','pib','Grukka swept Pib\'s doorstep'),
  H('purrline','lie','grukka','Miss Purrline told Grukka his new pot was lovely'),
  H('vernon','charity','quillon','Vernon lent Quillon a tome and would not hear of payment'),
  H('quillon','lie','vernon','Quillon told Vernon the curtains were always that color'),
  H('rosa','kind','barley','Rosa scratched Old Barley behind the ear'),
  H('sabra','help','ketch','Captain Sabra walked Mother Ketch home after dark'),
  H('dorrin','help','rosa','Dorrin helped Rosa tie down her caravan'),
];

// a new name in the registry: what was thought of the old crawler, and the price on their head, do not follow it (state: D.rep)
export function forgetCrawler(state){
  if(!state||typeof state!=='object')return;
  for(const k of ['score','fac','bounty'])delete state[k]?.crawler;
  if(Array.isArray(state.deeds))state.deeds.splice(0,state.deeds.length,...state.deeds.filter(d=>d?.by!=='crawler'));
}

// the book for the people in the market now (the persona map, so an episode's cast is in it, without a faction)
export function marketRepBook(personas){
  const people={};
  for(const [id,P] of Object.entries(personas||{})){
    const f=factionOf(id);
    people[id]={name:P?.name||id,...(f?{faction:f}:{}),base:MARKET_BASE[id]||0};
  }
  return {people,factions:MARKET_FACTIONS,habits:MARKET_HABITS.filter(h=>people[h.by]&&people[h.to])};
}
