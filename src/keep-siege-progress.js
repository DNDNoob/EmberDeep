// Keep Siege, what is kept between visits: Siege Rank from match XP, the kit each rank unlocks, and a star per map and side for the
// hardest computer beaten. Pure: the caller stores the object normalizeProgress() returns and passes it back in.
import {UNIT,TOWER,TRAP,MAP_IDS,SIDES,DIFF_IDS,MAX_RANK} from './keep-siege-rules.js';

// XP needed for rank 1, 2, ... 10. An ordinary solo match earns about 110, so rank 10 takes 10-12 of them.
export const RANK_XP=[0,40,130,240,370,510,670,840,1030,1240];
export const XP={base:40,perSecond:0.25,timeMax:60,win:50,diff:[0.8,1,1.3],minSeconds:45};
export const WEAPON_XP={perDamage:1/25,max:60};
export const BANNER={rank:10,name:'Gold Banner',blurb:'Gold banner and name on the board'};

const num=(v,a,b,d=0)=>Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
const counts=r=>!!r&&typeof r==='object'&&!r.quit&&Number.isFinite(r.seconds)&&r.seconds>=XP.minSeconds;

// result: what matchResult(G,id) returns
export function matchXp(r){
  if(!counts(r))return 0;
  const k=r.vsBot===false?1:XP.diff[r.diff]??1;
  return Math.round((XP.base+Math.min(XP.timeMax,r.seconds*XP.perSecond)+(r.won?XP.win:0))*k);
}
export const weaponXp=r=>counts(r)?Math.min(WEAPON_XP.max,Math.floor(num(r.damage,0,1e6)*WEAPON_XP.perDamage)):0;
export function rankOf(xp){
  let r=1;
  while(r<MAX_RANK&&xp>=RANK_XP[r])r++;
  return r;
}
// how far into the current rank: {rank, into, need} (need 0 at the top)
export function rankProgress(xp){
  const rank=rankOf(xp),from=RANK_XP[rank-1];
  return {rank,into:Math.max(0,num(xp,0,1e7)-from),need:rank<MAX_RANK?RANK_XP[rank]-from:0};
}
const ids=(table,fn)=>Object.keys(table).filter(k=>fn(table[k]));
const unit=side=>d=>d.side===side&&d.sendable!==false;
// every id a rank may use
export const unlocked=rank=>({
  towers:ids(TOWER,d=>d.rank<=rank),traps:ids(TRAP,d=>d.rank<=rank),
  send:ids(UNIT,d=>unit('atk')(d)&&d.rank<=rank),guards:ids(UNIT,d=>unit('def')(d)&&d.rank<=rank),
  banner:rank>=BANNER.rank,
});
const addedAt=rank=>[
  ...[['unit',UNIT],['tower',TOWER],['trap',TRAP]].flatMap(([kind,t])=>ids(t,d=>d.rank===rank&&d.sendable!==false).map(id=>({kind,id,name:t[id].name,blurb:t[id].blurb}))),
  ...(rank===BANNER.rank?[{kind:'banner',id:'banner',name:BANNER.name,blurb:BANNER.blurb}]:[]),
];
// what the next rank brings: {rank, xp, items:[{kind,id,name,blurb}]}, or null at the top
export function nextUnlock(rank){
  const next=Math.round(num(rank,1,MAX_RANK,1))+1;
  return next>MAX_RANK?null:{rank:next,xp:RANK_XP[next-1],items:addedAt(next)};
}

export function normalizeProgress(p){
  const o=p&&typeof p==='object'?p:{},int=(v,b)=>Math.floor(num(v,0,b));
  const stars={};
  for(const map of MAP_IDS){
    const s=o.stars&&typeof o.stars==='object'&&Object.hasOwn(o.stars,map)?o.stars[map]:null;
    stars[map]={def:int(s?.def,DIFF_IDS.length),atk:int(s?.atk,DIFF_IDS.length)};
  }
  const matches=int(o.matches,1e6);
  return {v:1,xp:int(o.xp,1e7),matches,wins:int(o.wins,matches),stars};
}
// Add a finished match. Returns a new object; `progress` is what to store.
export function applyResult(progress,result){
  const next=normalizeProgress(progress),was=rankOf(next.xp),gained=matchXp(result);
  let star=false;
  if(counts(result)){
    next.xp=Math.min(1e7,next.xp+gained);next.matches++;
    if(result.won){
      next.wins++;
      const s=Object.hasOwn(next.stars,result.map)?next.stars[result.map]:null,level=Math.floor(num(result.diff,-1,DIFF_IDS.length-1,-1))+1;
      // only a computer gives stars
      if(s&&result.vsBot&&SIDES.includes(result.side)&&level>s[result.side]){s[result.side]=level;star=true}
    }
  }
  const rank=rankOf(next.xp),news=[];
  for(let r=was+1;r<=rank;r++)news.push(...addedAt(r));
  return {progress:next,gained,weaponXp:weaponXp(result),rank,rankUp:rank>was,unlocked:news,star};
}
