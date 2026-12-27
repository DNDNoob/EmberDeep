// How each of the market's named people is built: the options of their model (ASSETS[model||'market-person']). src/bazaar.js stands
// them in the street from these, and the journal draws their portraits from the same ones. No page, no THREE.
import {mulberry32} from './lib/rng.js';

export const MARKET_LOOKS={
  pib:{seed:21,scale:0.8},
  ossi:{model:'shared-person',body:'woman',seed:5,robe:0xb5442e,wrap:0xe2b23c,apron:0xefe6d2,sash:0x23555a,skin:0xa86f48,scale:1.05,beard:false},
  teb:{model:'shared-person',body:'man',seed:8,robe:0x5f6b48,wrap:0xf5f1e6,sash:0x7a4a2c,skin:0xa86f48,beard:true,beardColor:0xefeae0,scale:1.08},
  ketch:{seed:13,robe:0x7b3f8c,wrap:0x1e1e22,beard:false},
  grukka:{seed:34,robe:0x4f6a3a,scale:1.1},
  purrline:{seed:41},
  ammet:{seed:55,robe:0xe8e0cc,wrap:0x6a4a8a},
  rosa:{seed:62,robe:0x2a6fa8,wrap:0xf0e2c4},
  tally:{seed:63,robe:0x8a6a2a,wrap:0xc8a040},
  hush:{seed:71,robe:0xdcd8e8,wrap:0xdcd8e8,beard:false},
  quillon:{seed:73,robe:0x3a2a6a,wrap:0xefe6d2,scale:0.92},
  vernon:{seed:61,robe:0x2a3a5a,wrap:0xe8e0cc,beard:true,beardColor:0xcfc8b8,scale:0.97},
  gravel:{seed:77,robe:0x2f3a4a,wrap:0xd6452b,sash:0xd6452b,beard:true,scale:1.08},
  barley:{model:'camel',seed:11,blanket:false},
};

// the cast of a Dungeon AI episode, dressed from the episode's seed
export function episodeLooks(seed,count){
  const r=mulberry32(seed^0x5eed);
  return Array.from({length:count},(_,i)=>({seed:200+(seed+i*7919)%500,robe:Math.floor(r()*0xffffff)&0x7f7f7f|0x202020,wrap:Math.floor(r()*0xffffff)|0x404040,beard:r()<0.4,scale:0.92+r()*0.14}));
}
