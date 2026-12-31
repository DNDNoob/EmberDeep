// The numbers of crime and hunting in Ari (docs/aritor.md "Crime and hunting"): who may be touched, the odds of a hand in a pocket being felt, what
// is in it, how hard a blow is, what a hunted animal gives, and the day's tally in the save. Pure.
import {ARMS,armFor} from '../arena/script.js';
import {HOURS} from '../events/kit.js';
import {hashStr} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

export const SAVE_KEY='ariStreet';
// reach and keep in meters; secs a hand is in a pocket; cap: the most setil pockets give in a city day
export const POCKET={reach:1.6,keep:1.9,secs:1.2,cap:24};
export const SLEIGHT_XP={took:8,caught:2};
export const FISTS={reach:1.7,dmg:0.45,wait:0.6};
// an arrow: how far it goes and how fast it is seen to fly (m/s)
export const BOW={reach:40,dmg:1.1,wait:1.5,speed:90};
export const LAND=0.44;   // how far through its swing a blow lands
export const DOWN_SECS=40;
// somebody fighting back: how close they come, how often they strike, when in the act it lands, and how far off they give up
export const FIGHT={close:1.3,reach:1.7,every:1.4,land:0.3,act:0.8,lo:6,hi:10,giveUp:14,speed:3};
export const HEAL={after:6,rate:12,fee:6};
// wild game, and livestock (whose killing is theft). No other animal is hurt
export const ANIMALS={deer:{hp:45,wild:true,goods:['venison','deerskin'],xp:8},rabbit:{hp:12,wild:true,goods:['rabbits'],xp:4},
  goat:{hp:40,goods:['goatmeat']},pig:{hp:45,goods:['pork']}};

// nobody staged, and no child, is ever touched
const STAGED=/^(ev|job:|tide|bard)/,CHILD=new Set(['boy','girl','urchin']);
export const untouchable=(o,bookKind='')=>STAGED.test(o.id)||CHILD.has(o.kind)||bookKind==='child';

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

// the chance a hand in a pocket is felt. dark: dimOf(hour); crowd: a tight one; rank: of sleight; dex: the modifier; today: pockets already tried
export function noticeOdds({facing='front',dark=1,crowd=false,rank=0,dex=0,kind='',asleep=false,today=0}){
  let p=facing==='behind'?0.15:facing==='side'?0.35:0.75;
  p*=dark*(crowd?0.65:1)*(kind==='guard'||kind==='lampguard'||kind==='royal'?1.5:1)*(asleep?0.4:1);
  return clamp(p-0.03*rank-0.02*dex+0.03*today,0.03,0.95);
}
const PURSES=[[['noble'],5,9],[['merchant','keeper','stall','vendor','scholar','priest'],3,6],[['guard','lampguard','royal'],2,4],[['pauper','beggar','slave'],0,1]];
export function takings(kind,rng){
  const [,lo,hi]=PURSES.find(q=>q[0].includes(kind))||[0,1,3];
  return lo+Math.floor(rng()*(hi-lo+1));
}
// the kind their purse goes by: the book's where it says more than the clothes
export const purseKind=(o,bookKind)=>PURSES.some(q=>q[0].includes(bookKind))?bookKind:o.kind;

const HP={smith:75,sailor:75,porter:75,carter:75,guard:110,lampguard:110,royal:140,elder:35,pauper:35,beggar:35,slave:35};
export const hpOf=kind=>HP[kind]||50;
// whoever does not run: the tough trades, and one in four of the other grown ones
export const fightsBack=(kind,key)=>['smith','sailor','porter','carter','farmhand'].includes(kind)||!['elder','pauper','beggar','slave'].includes(kind)&&hashStr(key)%4===0;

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

/* ---------- the day's tally ---------- */
const LIST=200,KEY=/^[^<>]{1,80}$/;
const keys=v=>Array.isArray(v)?v.filter(k=>typeof k==='string'&&KEY.test(k)).slice(-LIST):[];
export function cleanStreet(saved){
  const s=saved&&typeof saved==='object'&&saved.v===1?saved:{};
  return {day:Number.isInteger(s.day)&&s.day>=0?s.day:-1,took:Number.isFinite(s.took)?clamp(Math.floor(s.took),0,POCKET.cap):0,picked:new Set(keys(s.picked)),gone:new Set(keys(s.gone))};
}
// now() -> {day,took,picked,gone}, emptied on a new city day; keep() saves it
export function createTally({saved=null,save=()=>{},today=()=>0,watching=()=>false}={}){
  const s=cleanStreet(saved);
  const now=()=>{const d=Math.floor(today());if(d!==s.day){s.day=d;s.took=0;s.picked.clear();s.gone.clear()}return s};
  const keep=()=>{if(!watching())save({v:1,day:s.day,took:s.took,picked:[...s.picked].slice(-LIST),gone:[...s.gone].slice(-LIST)})};
  return {now,keep};
}
