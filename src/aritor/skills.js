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
    'the news you hear and what things cost',
    'which way prices have been going',
    'what a story will move, and what is dear or cheap',
    'the chance of a move, and how many days off it is',
    'closer odds, the likely day and how much',
    'how far to trust a source, and where to sell',
  ]},
  // what jobs ask of a crawler (jobs/): the rank is added to the d20 of a check
  ...Object.fromEntries([['persuasion','Persuasion','talking people round'],['athletics','Athletics','carrying and climbing'],['perception','Perception','noticing things'],
    ['medicine','Medicine','seeing to hurts'],['nature','Nature','what grows and swims'],['history','History','old accounts'],['survival','Survival','making do outdoors'],
    ['science','Science','the sky and its workings'],['religion','Religion','the temples and their hymns'],['sleight','Sleight of hand','light fingers']].map(([id,name,what])=>[id,{name,plain:true,
    ranks:['Untried','Learner','Able','Practiced','Expert','Master'],shows:[0,1,2,3,4,5].map(r=>'that you add '+r+' to checks of '+what)}])),
  // learned in the street and the field (street/): the numbers behind each line are STEALTH and HUNTING in street/perks.js. shows[n]: what rank n teaches
  stealth:{name:'Stealth',plain:true,street:true,ranks:['Heavy-footed','Light-footed','Quiet','Shadow','Ghost','Unseen'],shows:[
    'nothing yet: creep past people and pick pockets to learn',
    'to feel when somebody can see you creeping',
    'to judge a pocket before you reach for it',
    'a quicker hand in a pocket',
    'to strike twice as hard from behind',
    'to pass off the first slip of the day as an accident',
  ]},
  hunting:{name:'Hunting',plain:true,street:true,ranks:['Untried','Trapper','Tracker','Hunter','Stalker','Master of the hunt'],shows:[
    'nothing yet: hunt wild game to learn',
    'to follow the trail of a wounded animal',
    'to skin cleanly, for a second hide now and then',
    'to hit twice as hard when the animal has not noticed you',
    'to draw a bow faster',
    'to know a trophy when you see one',
  ]},
  // making things at a bench (craft/): the rank is added to the d20, and finer things and harder materials wait for it (craft/recipes.js)
  ...Object.fromEntries([['smithing','Smithing',['Never held a hammer','Striker','Journeyman smith','Smith','Fine smith','Master Smith'],'trostium','tomatite','firesteel'],
    ['leatherwork','Leatherwork',['Never held an awl','Cutter','Stitcher','Leatherworker','Fine leatherworker','Master leatherworker'],'codov scales'],
    ['tailoring','Tailoring',['Never threaded a needle','Hemmer','Seamster','Tailor','Fine tailor','Master tailor'],'Nandooran silk'],
    ['woodwork','Woodwork',['Never held a drawknife','Whittler','Carver','Woodworker','Fine woodworker','Master woodworker']],
    ['finework','Fine work',['Never held a file','Polisher','Setter','Goldsmith','Fine goldsmith','Master goldsmith'],'silver, faddras and frolt','wiver']]
    .map(([id,name,ranks,...stuff])=>[id,{name,plain:true,craft:true,ranks,shows:['how to make plain things','how to make Uncommon things','how to make Rare things','how to keep a steadier hand','how to make Epic things','how to make Legendary things']
      .map((t,r)=>t+(stuff[r-1]?', and how to work '+stuff[r-1]:''))}])),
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
    // a job's skill is kept only once something has been learned of it
    if(SKILLS[id].plain&&!xp[id])delete xp[id];
  }
  return {v:1,xp};
}

export function createSkills({saved=null,save=()=>{},head={}}={}){
  const a=cleanSkills(saved),known=id=>own(SKILLS,id);
  for(const id in SKILLS)if(own(head,id))a.xp[id]=Math.max(a.xp[id]||0,xpAt(head[id]));
  const data=()=>({v:1,xp:{...a.xp}});
  const xp=id=>known(id)?a.xp[id]||0:0,rank=id=>rankForXp(xp(id));
  return {
    xp,rank,data,
    toNext(id){const r=rank(id);return !known(id)||r>=MAX_RANK?0:xpAt(r+1)-xp(id)},
    earn(id,n){
      if(!known(id)||!(n>0)||!Number.isFinite(n))return 0;
      const was=rank(id);a.xp[id]=Math.min(MOST_XP,xp(id)+Math.floor(n));save(data());
      const now=rank(id);return now>was?now:0;
    },
  };
}
