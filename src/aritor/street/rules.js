// The numbers of crime and hunting in Ari (docs/aritor.md "Crime and hunting"): who may be touched, the odds of a hand in a pocket being felt, what
// how hard a blow is and whether it kills, and what the save keeps: the day's tally and the dead. Pure. (What is in a pocket is ./purses.js.)
import {ARMS,armFor} from '../arena/script.js';
import {HOURS} from '../events/kit.js';
import {hashStr} from '../../lib/rng.js';
import {STEALTH} from './perks.js';
import {clamp} from '../../lib/math.js';

export const SAVE_KEY='ariStreet';
// reach and keep in meters; secs a hand is in a pocket
export const POCKET={reach:1.6,keep:1.9,secs:1.2};
export const SLEIGHT_XP={took:8,caught:2};
export const FISTS={reach:1.7,dmg:0.45,wait:0.6};
// an arrow: how far it goes and how fast it is seen to fly (m/s)
export const BOW={reach:40,dmg:1.1,wait:1.5,speed:90};
export const LAND=0.44;   // how far through its swing a blow lands
export const DOWN_SECS=40;
// whoever is struck down may die of it: there is always a chance, and far more with a sharp edge. Struck again as they lie, `again` more
export const DEATH={fists:0.05,blunt:0.25,bow:0.5,sharp:0.6,again:0.25};
const BLUNT=/hammer|mace|maul|club|mallet|staff|stave|pole/;
export const deathOdds=arm=>arm==='fists'?DEATH.fists:arm==='bow'?DEATH.bow:BLUNT.test(arm)?DEATH.blunt:DEATH.sharp;
// somebody fighting back: how close they come, how often they strike, when in the act it lands, and how far off they give up
export const FIGHT={close:1.3,reach:1.7,every:1.4,land:0.3,act:0.8,lo:6,hi:10,giveUp:14,speed:3};
export const HEAL={after:6,rate:12,fee:6};

// nobody staged is ever touched
const STAGED=/^(ev|job:|tide|bard)/,CHILD=new Set(['boy','girl','urchin']);
export const untouchable=o=>STAGED.test(o.id);
export const isChild=(o,bookKind='')=>CHILD.has(o.kind)||bookKind==='child';

// is o turned enough toward `me` to see them
export const turnedTo=(o,me)=>{const d=Math.hypot(me.x-o.x,me.z-o.z)||1;return o.yaw===undefined||(-Math.sin(o.yaw)*(me.x-o.x)-Math.cos(o.yaw)*(me.z-o.z))/d>-0.35};
// where `me` stands as o sees it: 'front', 'side' or 'behind'
export function facingOf(o,me){
  if(o.yaw===undefined)return 'front';
  const d=Math.hypot(me.x-o.x,me.z-o.z)||1,c=(-Math.sin(o.yaw)*(me.x-o.x)-Math.cos(o.yaw)*(me.z-o.z))/d;
  return c>0.5?'front':c<-0.5?'behind':'side';
}
// the dark helps a thief
export const dimOf=hour=>hour===HOURS.dusk||hour===HOURS.eclipse?0.6:hour===HOURS.night?0.45:1;

// the chance a hand in a pocket is felt. dark: dimOf(hour); crowd: a tight one; rank: of sleight; stealth: its rank; dex: the modifier; wary:
// somebody close by has shouted thief lately
const GUARDS=new Set(['guard','lampguard','royal']),SHARP_EYED=new Set(['noble','merchant','keeper','stall','vendor']);
export const WARY={add:0.2,range:60,secs:180};
export function noticeOdds({facing='front',dark=1,crowd=false,rank=0,stealth=0,dex=0,kind='',asleep=false,wary=false}){
  let p=facing==='behind'?0.42:facing==='side'?0.68:0.95;
  p*=dark*(crowd?0.75:1)*(GUARDS.has(kind)?1.4:1)*(asleep?0.45:1);
  p+=(SHARP_EYED.has(kind)?0.08:0)-STEALTH.felt*stealth-0.03*rank-0.02*dex+(wary?WARY.add:0);
  return clamp(p,0.06,0.97);
}
// how a pocket looks to a practiced eye
export const riskOf=p=>p<0.35?'easy':p<0.65?'risky':'very risky';

const HP={smith:75,sailor:75,porter:75,carter:75,guard:110,lampguard:110,royal:140,elder:35,pauper:35,beggar:35,slave:35,child:25};
export const hpOf=kind=>HP[kind]||50;
// whoever does not run: the tough trades, and one in four of the other grown ones
export const fightsBack=(kind,key)=>kind!=='child'&&(['smith','sailor','porter','carter','farmhand'].includes(kind)||!['elder','pauper','beggar','slave'].includes(kind)&&hashStr(key)%4===0);

// what a worn weapon (bag.weapon) is in the street: an arena weapon's name, 'bow' or 'fists'
export function armOf(weapon){
  if(!weapon)return 'fists';
  if(weapon.look==='bow'||weapon.ranged)return 'bow';
  return armFor({...weapon.item,look:weapon.look})||(weapon.look==='hammer'?'warhammer':'sword');
}
export const strikeOf=arm=>arm==='fists'?FISTS:arm==='bow'?BOW:ARMS[arm]||ARMS.sword;

// how far along a ray (dir of length 1) an upright cylinder is met, or null
export function rayHit(eye,dir,x,z,base,r,h){
  const flat=dir[0]*dir[0]+dir[2]*dir[2];if(flat<1e-4)return null;
  const t=((x-eye[0])*dir[0]+(z-eye[2])*dir[2])/flat;if(t<0||Math.hypot(eye[0]+dir[0]*t-x,eye[2]+dir[2]*t-z)>r)return null;
  const y=eye[1]+dir[1]*t;return y<base||y>base+h?null:t;
}

/* ---------- the day's tally, and the dead ---------- */
const LIST=200,KEY=/^[^<>]{1,80}$/;
const keys=v=>Array.isArray(v)?v.filter(k=>typeof k==='string'&&KEY.test(k)).slice(-LIST):[];
const count=(v,most)=>Number.isInteger(v)&&v>=0?Math.min(v,most):0;
// dead: the place (a book id or a life id) -> {d: the city day of the death, n: how many have died there, c: how many successors have been settled}
// slip: the day's first felt hand has been passed off; crept: who has been crept past today
export function cleanStreet(saved){
  const s=saved&&typeof saved==='object'&&(saved.v===1||saved.v===2)?saved:{},dead=new Map();
  if(s.dead&&typeof s.dead==='object')for(const [k,e] of Object.entries(s.dead).slice(-LIST)){
    if(!KEY.test(k)||!e||!Number.isInteger(e.d)||e.d<0)continue;
    const n=count(e.n,999);if(n)dead.set(k,{d:e.d,n,c:count(e.c,n)});
  }
  return {day:Number.isInteger(s.day)&&s.day>=0?s.day:-1,picked:new Set(keys(s.picked)),gone:new Set(keys(s.gone)),crept:new Set(keys(s.crept)),slip:s.slip===true,dead};
}
// now() -> the tally, its day's parts emptied on a new city day; die(key) sets a death down; keep() saves it
export function createTally({saved=null,save=()=>{},today=()=>0,watching=()=>false}={}){
  const s=cleanStreet(saved);
  const now=()=>{const d=Math.floor(today());if(d!==s.day){s.day=d;s.picked.clear();s.gone.clear();s.crept.clear();s.slip=false}return s};
  const keep=()=>{if(!watching())save({v:2,day:s.day,picked:[...s.picked].slice(-LIST),gone:[...s.gone].slice(-LIST),crept:[...s.crept].slice(-LIST),slip:s.slip,dead:Object.fromEntries(s.dead)})};
  const die=key=>{const t=now(),e=t.dead.get(key);t.dead.delete(key);t.dead.set(key,{d:t.day,n:(e?.n||0)+1,c:e?.c||0});if(t.dead.size>LIST)t.dead.delete(t.dead.keys().next().value);keep()};
  return {now,keep,die};
}
