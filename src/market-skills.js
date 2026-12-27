// Skills and weapon ranks, from the DnD app (src/lib/gameData.ts), for the desert market only.
// A skill's rank comes from its skill XP: rank N needs 25·N·(N+1) XP (50, 150, 300…), up to rank 10.
// Roll skills earn 5 XP for each check they pass, Barter earns 5 XP for each purchase, and every level gained gives
// 100 skill XP to spend on any skill. Knowledge skills grow only from spent XP.
// Weapon ranks use the same curve: 5 XP for each hit with that weapon type, and each rank is +1 to hit with it.
// Pure: no DOM, no Three.js. Only the market's rules (src/bazaar-rules.js) and the market (src/bazaar.js) use it.
import {bumpIn} from './market-stats.js';
import {rankXp} from './lib/math.js';

const checks=what=>'+1 per rank to '+what+' checks.';
// stat: the market's stat names (STR, DEX, CON, INT, CHA). kind: 'roll' | 'knowledge' | 'trade'
export const SKILLS=[
  {id:'acrobatics',name:'Acrobatics',stat:'DEX',kind:'roll',desc:checks('balance, tumble and dodge')},
  {id:'animalHandling',name:'Animal Handling',stat:'CHA',kind:'roll',desc:checks('calm, tame and ride')},
  {id:'athletics',name:'Athletics',stat:'STR',kind:'roll',desc:checks('climb, jump and grapple')+' Every 3 ranks add +5 ft of movement.'},
  {id:'deception',name:'Deception',stat:'CHA',kind:'roll',desc:checks('lie and bluff')},
  {id:'intimidation',name:'Intimidation',stat:'CHA',kind:'roll',desc:checks('threaten')},
  {id:'medicine',name:'Medicine',stat:'INT',kind:'roll',desc:checks('treat and diagnose')+' Also +1 HP per rank on every heal you give.'},
  {id:'performance',name:'Performance',stat:'CHA',kind:'roll',desc:checks('perform and entertain')},
  {id:'persuasion',name:'Persuasion',stat:'CHA',kind:'roll',desc:checks('persuade')+' Also adds to haggle rolls.'},
  {id:'sleightOfHand',name:'Sleight of Hand',stat:'DEX',kind:'roll',desc:checks('pickpocket, palm and pick locks')},
  {id:'stealth',name:'Stealth',stat:'DEX',kind:'roll',desc:checks('sneak and hide')},
  {id:'survival',name:'Survival',stat:'CON',kind:'roll',desc:checks('track, forage and endure')},
  {id:'arcana',name:'Arcana',stat:'INT',kind:'roll',desc:checks('magic lore')},
  {id:'perception',name:'Perception',stat:'INT',kind:'roll',desc:checks('spot, search and sense lies')},
  {id:'religion',name:'Religion',stat:'INT',kind:'knowledge',desc:checks('religion')},
  {id:'nature',name:'Nature',stat:'INT',kind:'knowledge',desc:checks('nature')},
  {id:'investigation',name:'Investigation',stat:'INT',kind:'knowledge',desc:checks('investigation')},
  {id:'history',name:'History',stat:'INT',kind:'knowledge',desc:checks('history')},
  {id:'memory',name:'Memory',stat:'INT',kind:'knowledge',desc:checks('memory')},
  {id:'science',name:'Science & Engineering',stat:'INT',kind:'knowledge',desc:checks('science, engineering and technology')},
  {id:'barter',name:'Barter',stat:'CHA',kind:'trade',desc:'Every 2 ranks lower a merchant\'s Scrooge factor by 1 for you, and each rank adds +1 to haggle rolls. Earns skill XP as you buy and sell.'},
];
export const skillOf=id=>SKILLS.find(s=>s.id===id)||null;
// what each skill does here in the market, for the ledger; the rest are not used in the market yet
export const MARKET_USE={
  persuasion:'Here: adds to your haggles, and a won haggle trains it.',
  barter:'Here: adds to your haggles, and every loot box, spell or tome you buy trains it.',
  acrobatics:'Here: when you Dodge in the pit and Gravel still connects, you roll d20 + Dexterity + Acrobatics to slip the blow.',
  medicine:'Here: adds to Cure Wounds and Mend in the pit.',
};

export const MAX_SKILL_RANK=10;
export const SKILL_XP_PER_SUCCESS=5;   // a passed check with a roll skill
export const SKILL_XP_PER_TRADE=5;     // a purchase (Barter)
export const SKILL_XP_PER_LEVEL=100;   // skill XP to spend, for each level gained
export const SPEND_STEP=10;            // the ledger's small spend, as the app's "+10" button
export const xpForRank=rank=>{const r=Math.max(0,Math.min(MAX_SKILL_RANK,Math.floor(rank)));return rankXp(r)};
export const MAX_SKILL_XP=xpForRank(MAX_SKILL_RANK);
export function rankForXp(xp){let r=0;while(r<MAX_SKILL_RANK&&xp>=xpForRank(r+1))r++;return r}
const clampXp=n=>Math.max(0,Math.min(MAX_SKILL_XP,Math.floor(+n||0)));

export const skillXp=(c,id)=>clampXp(c?.skillXP?.[id]);
export const skillRank=(c,id)=>rankForXp(skillXp(c,id));
// XP left to spend. A crawler made before skills came gets the XP its levels would have given.
export const skillXpToSpend=c=>Math.max(0,Math.floor(+(c?.skillXPToSpend??((c?.level|0||1)-1)*SKILL_XP_PER_LEVEL)||0));
// XP still needed for the next rank (0 at the top)
export const xpToNextRank=(c,id)=>{const r=skillRank(c,id);return r>=MAX_SKILL_RANK?0:xpForRank(r+1)-skillXp(c,id)};

// adds skill XP; returns the new rank when it went up, else 0
export function earnSkillXp(c,id,n){
  if(!skillOf(id)||!(n>0))return 0;
  const before=skillRank(c,id);c.skillXP??={};c.skillXP[id]=clampXp(skillXp(c,id)+n);
  const after=skillRank(c,id);return after>before?after:0;
}
// moves XP from the pool to a skill; returns how much was spent
export function spendSkillXp(c,id,n){
  if(!skillOf(id))return 0;
  const pool=skillXpToSpend(c),spend=Math.min(Math.floor(n),pool,MAX_SKILL_XP-skillXp(c,id));
  if(!(spend>0))return 0;
  c.skillXP??={};c.skillXP[id]=skillXp(c,id)+spend;c.skillXPToSpend=pool-spend;return spend;
}
// the pool after levels were gained. Read the pool before the level changes, so an older crawler is not paid twice.
export const poolAfterLevels=(pool,levels)=>pool+SKILL_XP_PER_LEVEL*Math.max(0,levels|0);

// the skill bonuses the market uses
export const haggleSkillBonus=c=>skillRank(c,'persuasion')+skillRank(c,'barter');
export const healSkillBonus=c=>skillRank(c,'medicine');

/* ---------- weapon ranks ---------- */
export const HAND_TO_HAND='Hand to Hand';
export const WEAPON_TYPES=['Arcane','Body Upgrade','Bows','Crossbows','Firearms','Heavy weapons','Improvised','Light weapons','Mechanical','Polearms','Throwing','Whips'];
export const PROFICIENCY_TYPES=[HAND_TO_HAND,...WEAPON_TYPES];
export const WEAPON_XP_PER_HIT=5;
// the market's trades fight without picked weapons, so each trade's attacks count toward one type
export const JOB_WEAPON={brawler:HAND_TO_HAND,rogue:'Light weapons',mage:'Arcane',bard:'Light weapons',ranger:'Bows',cleric:'Heavy weapons'};
export const weaponTypeOf=c=>JOB_WEAPON[c?.job]||HAND_TO_HAND;
export const weaponXp=(c,type)=>type?clampXp(WEAPON_XP_PER_HIT*(+c?.stats?.weaponTypeHits?.[type]||0)):0;
export const weaponRank=(c,type)=>rankForXp(weaponXp(c,type));
// counts a hit with that weapon type; returns the new rank when it went up, else 0
export function weaponHit(c,type){const before=weaponRank(c,type);bumpIn(c,'weaponTypeHits',type);const after=weaponRank(c,type);return after>before?after:0}
