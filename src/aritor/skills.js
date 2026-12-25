// Ari's skills (docs/aritor-trade.md "Merchant skill", "How to add a skill"): what a visitor has learned to see. Skill XP by skill, a rank from
// it on the curve the desert market's skills use too, and the save. Pure.
//   createSkills({saved,save,head}) -> {rank(id), xp(id), toNext(id), earn(id,n) -> the new rank when it went up, else 0, data()}
//   head: ranks of a head start ({merchant:1}): a floor under the xp, never added twice
//   headStart(self) -> the head start of a crawler (self/self.js): 'persuasion' starts at merchant 1, anyone else (or nobody) at nothing
import {rankXp} from '../lib/math.js';

export const MAX_RANK=5,SAVE_KEY='ariSkills';
// ranks[n]: the title at rank n. shows[n]: what that rank lets you see, after "You can now see" and "Next you will see"
export const SKILLS={
  merchant:{name:'Merchant',ranks:['Newcomer','Peddler','Trader','Merchant','Master merchant','Guild master'],shows:[
    'the news of the day and what things cost',
    'which way prices have been going',
    'what a story will move, and what is dear or cheap',
    'the chance of a move, and how many days off it is',
    'closer odds, the likely day and how much',
    'how far to trust a source, and where to sell',
  ]},
};
const MOST_XP=1e7;
const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
export const rankForXp=xp=>{let r=0;while(r<MAX_RANK&&xp>=rankXp(r+1))r++;return r};
export const xpAt=rank=>rankXp(Math.max(0,Math.min(MAX_RANK,Math.floor(rank)||0)));
export const headStart=self=>self?.skill==='persuasion'?{merchant:1}:{};

// a saved set is untrusted: whatever is not a skill with a sensible number is dropped
export function cleanSkills(saved){
  const xp={},from=saved&&typeof saved==='object'&&saved.v===1&&saved.xp&&typeof saved.xp==='object'?saved.xp:null;
  for(const id in SKILLS){
    const n=own(from,id)?from[id]:0;
    xp[id]=typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(MOST_XP,Math.floor(n))):0;
  }
  return {v:1,xp};
}

export function createSkills({saved=null,save=()=>{},head={}}={}){
  const a=cleanSkills(saved),known=id=>own(SKILLS,id);
  for(const id in SKILLS)if(own(head,id))a.xp[id]=Math.max(a.xp[id],xpAt(head[id]));
  const data=()=>({v:1,xp:{...a.xp}});
  const xp=id=>known(id)?a.xp[id]:0,rank=id=>rankForXp(xp(id));
  return {
    xp,rank,data,
    toNext(id){const r=rank(id);return !known(id)||r>=MAX_RANK?0:xpAt(r+1)-xp(id)},
    earn(id,n){
      if(!known(id)||!(n>0)||!Number.isFinite(n))return 0;
      const was=rank(id);a.xp[id]=Math.min(MOST_XP,a.xp[id]+Math.floor(n));save(data());
      const now=rank(id);return now>was?now:0;
    },
  };
}
