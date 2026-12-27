// The carnival's money: what the ticket booth sells, what a visit remembers, and the prize shelf. Pure (no THREE, no page), so node can test it.
//
// Gems buy coins; one coin plays one game; games pay tickets; tickets buy pig snacks and prizes. The shelf itself is src/prizes/index.js.
import {clamp} from '../lib/math.js';
import {normalizeLook} from '../kart/look.js';
import {normalizeKit} from '../kart/shop.js';
export {PRIZES} from '../prizes/index.js';

export const COIN_GEMS=20;                       // gems for one coin
export const TICKET_PACK={tickets:10,gems:50};   // tickets can be bought too: dearer than winning them
export const PIES=3,MAX_PIES=12;                 // pies for a coin, and as many as two arms can carry
export const MAX_BET=100,BET_STEP=5;

// one-race snacks for your pig: each adds to its chance of winning
export const SNACKS=[
  {id:'corn',name:'Corn on the cob',cost:5,odds:0.06,line:'A little pep. +6% to win one race.'},
  {id:'goggles',name:'Racing goggles',cost:12,odds:0.12,line:'He looks fast. +12% to win one race.'},
  {id:'slop',name:'Rocket slop',cost:25,odds:0.18,line:'Do not ask what is in it. +18% to win one race.'},
];
export const PIG_ODDS=0.3;                       // your pig's chance with no snacks

const whole=(v,max)=>Number.isFinite(v)?clamp(Math.floor(v),0,max):0;
/** A clean purse from whatever was saved. */
export function normalizePurse(q){
  const p=q&&typeof q==='object'?q:{};
  return {coins:whole(p.coins,9999),pies:whole(p.pies,MAX_PIES),tickets:whole(p.tickets,999999),pity:whole(p.pity,8),hammer:whole(p.hammer,1),   // hammer: won at the show under everything (src/show/)
    
    snacks:Object.fromEntries(SNACKS.map(s=>[s.id,whole(p.snacks?.[s.id],99)])),
    best:Object.fromEntries(Object.entries(p.best&&typeof p.best==='object'?p.best:{}).filter(([k,v])=>/^[a-z]{3,10}$/.test(k)&&Number.isFinite(v)).map(([k,v])=>[k,whole(v,999)])),
    kart:normalizeLook(p.kart),kit:normalizeKit(p.kit),lap:Number.isFinite(p.lap)&&p.lap>20&&p.lap<999?p.lap:0,   // how your go-kart is painted, what you bought for it (src/kart/shop.js), and your best lap in seconds
    rode:Array.isArray(p.rode)?p.rode.filter(id=>/^[a-z]{3,8}$/.test(id)).slice(0,20):[],   // rides taken
    won:Array.isArray(p.won)?p.won.filter(id=>typeof id==='string').slice(0,200):[]};
}
export const pigChance=use=>PIG_ODDS+SNACKS.reduce((n,s)=>n+(use?.[s.id]?s.odds:0),0);
/** The biggest bet a purse allows, in steps. */
export const betLimit=tickets=>Math.min(MAX_BET,Math.floor(tickets/BET_STEP)*BET_STEP);
