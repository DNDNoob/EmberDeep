// The animals one can buy and ride in Aritor (docs/aritor.md "Mounts"), as data. Pure.
// The author's books have people riding horses (Aritea races hers along the beaches of Setil), officers "astride a large warhorse", and skizats,
// "exceptionally fast", "used in the Reshavi desert as mounts in place of horses" and steered by the yacaks on their skull. The donkey, the prices
// and how fast each goes in meters a second are ours.
//   KINDS[id]: {name, a, price (setil), draw: 'herd' (herd.js, saddled) | 'fauna' (fauna/), kind (the animal there), scale, tints (looks for sale),
//     go, run (m/s, walking on and with the sprint held), accel, turn [standing, at full speed] (rad/s), leap (m/s straight up, 0: it will not), r (half
//     its width), nose (how far ahead of the rider its head reaches), seat [up, back], tall}
//   cleanMounts(saved) -> {v:1, own:{kind:tint}, out:kind|null, at:[x,y,z,heading]|null}      validMount(m): what a friend's game says of theirs
import {peltTint} from '../../assets/aritor-beasts.js';

export const SAVE_KEY='ariMounts';
// a horse's coats by COATS of aritor-beasts.js: bay, chestnut, black, gray, dun, liver
const coat=i=>(i+0.5)/6;
export const KINDS={
  donkey:{name:'donkey',a:'a donkey',price:40,draw:'fauna',kind:'donkey',scale:1.12,tints:[0.1,0.5,0.9].map(u=>peltTint('donkey',u)),go:8.6,run:12.5,accel:5,turn:[2.8,1.9],leap:0,r:0.40,nose:0.85,seat:[1.02,0.06],tall:1.35},
  horse:{name:'horse',a:'a horse',price:128,draw:'herd',kind:'horse',scale:1,tints:[0,1,3,4].map(coat),go:10.5,run:17.5,accel:6.5,turn:[2.6,1.5],leap:6.4,r:0.44,nose:1.15,seat:[1.475,0.02],tall:1.7},
  warhorse:{name:'warhorse',a:'a warhorse',price:256,draw:'herd',kind:'horse',scale:1.14,tints:[2,5].map(coat),go:11.5,run:20.5,accel:7,turn:[2.4,1.4],leap:6.4,r:0.50,nose:1.3,seat:[1.475,0.02],tall:1.95},
  skizat:{name:'skizat',a:'a skizat',price:384,draw:'fauna',kind:'skizat',scale:1,tints:[0.1,0.35,0.6,0.85].map(u=>peltTint('skizat',u)),go:13,run:26,accel:10,turn:[3.0,1.6],leap:7.4,r:0.42,nose:1.2,seat:[1.80,-0.12],tall:2.3},
};
export const ORDER=['donkey','horse','warhorse','skizat'];
const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k),obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const isMount=k=>typeof k==='string'&&own(KINDS,k);
const tint=v=>typeof v==='number'&&v>=0&&v<1;
export const goodPlace=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&Math.abs(a[0])<24000&&Math.abs(a[2])<24000&&a[1]>-5&&a[1]<700;
// a save is not trusted: what makes no sense is left out
export function cleanMounts(saved){
  const r={v:1,own:{},out:null,at:null};if(!obj(saved)||saved.v!==1||!obj(saved.own))return r;
  for(const k of ORDER)if(own(saved.own,k))r.own[k]=tint(saved.own[k])?saved.own[k]:KINDS[k].tints[0];
  if(isMount(saved.out)&&own(r.own,saved.out)){r.out=saved.out;if(goodPlace(saved.at))r.at=saved.at.slice()}
  else r.out=ORDER.filter(k=>own(r.own,k)).pop()||null;
  return r;
}
// {k,c,r:1} somebody rides it, {k,c,at} it stands there, null they have none about
export const validMount=m=>m===null||obj(m)&&isMount(m.k)&&tint(m.c)&&(m.r===1||goodPlace(m.at))&&JSON.stringify(m).length<160;
