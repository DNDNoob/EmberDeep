// What a kart and its driver look like: colors picked from one palette, and a 16 by 16 emblem painted by hand. Pure data: saved in the purse, sent to friends.
import {normalizeOn} from './shop.js';
export const SIZE=16;
/** 0 is no paint at all: the kart shows through. */
export const INKS=[null,0x1c1a22,0xffffff,0x9aa2ae,0xd8262c,0xff7a1c,0xffd028,0x9ad83a,0x1f9a52,0x35c8c8,0x2f7ae0,0x263a9a,0x8a45d0,0xf06ab0,0x8a5230,0xf0c69a];
export const PAINTS=[0xd8262c,0xff7a1c,0xffc820,0x8ccc34,0x1f9a52,0x28b8b8,0x2f7ae0,0x263a9a,0x7a3cc8,0xf06ab0,0xf4efe4,0x9aa2ae,0x2a2830,0x7a4a2c];
export const KART_PARTS=[['body','Body'],['trim','Trim']],SUIT_PARTS=[['suit','Suit'],['suit2','Stripe']];
/** How the second color of a tracksuit is laid out (drawn by src/avatars/player.js). */
export const SUITS=['Plain','Stripes','Chest band','Sleeves','Harlequin'];
const art=(...rows)=>rows.join('').replace(/\./g,'0');
/** Something to start from. */
export const PRESETS=[
  {name:'Star',art:art('................','.......66.......','.......66.......','......6666......','......6666......','.....666666.....','6666666666666666','.66666666666666.','..666666666666..','...6666666666...','...6666666666...','..666666666666..','..66666..66666..','.66666....66666.','.666........666.','................')},
  {name:'Bolt',art:art('................','.........666....','........6666....','.......6666.....','......6666......','.....6666.......','....66666666....','...666666666....','.......6666.....','......6666......','.....6666.......','....6666........','....666.........','...66...........','...6............','................')},
  {name:'Smile',art:art('................','.....666666.....','...6666666666...','..666666666666..','..666116611666..','.66661166116666.','.66661166116666.','.66666666666666.','.66166666666166.','.66116666661166.','..661111111166..','..666111111666..','...6666666666...','.....666666.....','................','................')},
  {name:'Heart',art:art('................','................','..4444....4444..','.44444444444444.','.44224444444444.','.42244444444444.','.42444444444444.','.44444444444444.','..444444444444..','...4444444444...','....44444444....','.....444444.....','......4444......','.......44.......','................','................')},
  {name:'Flame',art:art('................','.......4........','.......44.......','......444.......','......4444..4...','..4..45544.44...','..44.455544444..','..44445565544...','.444455666554...','.4455566665544..','.4455666666554..','.4456662266554..','..456622226544..','..445662266544..','...4456666544...','.....444444.....')},
  {name:'Checks',art:art('1122112211221122','1122112211221122','2211221122112211','2211221122112211','1122112211221122','1122112211221122','2211221122112211','2211221122112211','1122112211221122','1122112211221122','2211221122112211','2211221122112211','1122112211221122','1122112211221122','2211221122112211','2211221122112211')},
];
/** What a license plate can say: five of these, a blank among them. */
export const PLATE=5,PLATE_KEYS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
const PLATED=/^[A-Z0-9 ]{5}$/,BARE=' '.repeat(PLATE);
const HEX=/^[0-9a-f]{256}$/,pick=(v,d)=>Number.isInteger(v)&&v>=0&&v<PAINTS.length?v:d;
/** A clean look from whatever was saved or sent: colors of the kart and the tracksuit, a helmet (0: none, else a paint and one), what is worn, the emblem, the plate. */
export function normalizeLook(q){const p=q&&typeof q==='object'?q:{};return {body:pick(p.body,0),trim:pick(p.trim,2),suit:pick(p.suit,6),suit2:pick(p.suit2,10),cut:Number.isInteger(p.cut)&&p.cut>=0&&p.cut<SUITS.length?p.cut:1,lid:Number.isInteger(p.lid)&&p.lid>=0&&p.lid<=PAINTS.length?p.lid:0,on:normalizeOn(p.on),plate:typeof p.plate==='string'&&PLATED.test(p.plate)?p.plate:BARE,emblem:typeof p.emblem==='string'&&HEX.test(p.emblem)?p.emblem:PRESETS[0].art}}
export const validLook=q=>!!q&&typeof q==='object'&&['body','trim','suit','suit2'].every(k=>pick(q[k],-1)>=0)&&typeof q.emblem==='string'&&HEX.test(q.emblem);

// ---- the painter, as operations on the 256 letters
export const inkAt=(art,x,y)=>parseInt(art[y*SIZE+x],16);
export function dab(art,x,y,ink,mirror=false){const a=[...art],put=(x,y)=>{if(x>=0&&y>=0&&x<SIZE&&y<SIZE)a[y*SIZE+x]=ink.toString(16)};put(x,y);if(mirror)put(SIZE-1-x,y);return a.join('')}
/** Every cell from one to the other, so a quick stroke leaves no gaps. */
export function stroke(art,x0,y0,x1,y1,ink,mirror=false){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let i=0;i<=n;i++)art=dab(art,Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),ink,mirror);return art}
export function pour(art,x,y,ink){const from=inkAt(art,x,y);if(from===ink)return art;const a=[...art],to=ink.toString(16),was=from.toString(16),q=[[x,y]];while(q.length){const [i,j]=q.pop();if(i<0||j<0||i>=SIZE||j>=SIZE||a[j*SIZE+i]!==was)continue;a[j*SIZE+i]=to;q.push([i+1,j],[i-1,j],[i,j+1],[i,j-1])}return a.join('')}
export const BLANK='0'.repeat(SIZE*SIZE);

/** The computer's drivers: a name, a face and their colors (indexes into PAINTS), and what is on the side of their karts. */
const mark=(ink,back)=>PRESETS[0].art.replace(/6/g,ink).replace(/0/g,back);
export const RIVALS=[
  {name:'Pork Chop',face:'pig',body:9,trim:10,plate:'OINK ',suit:0,helmet:9,emblem:PRESETS[3].art},
  {name:'Bobo',face:'clown',body:2,trim:0,plate:'HONK ',suit:8,helmet:1,emblem:PRESETS[2].art},
  {name:'The Mighty Ivan',face:'strong',body:12,trim:0,plate:'LIFT1',suit:0,helmet:12,emblem:mark('4','0')},
  {name:'Sir Quacks',face:'duck',body:6,trim:2,plate:'QUACK',suit:4,helmet:12,emblem:mark('6','a')},
  {name:'Madame Cassia',face:'seer',body:8,trim:2,plate:'I SEE',suit:7,helmet:8,emblem:mark('6','c')},
  {name:'Digger',face:'mole',body:13,trim:1,plate:' DIG ',suit:1,helmet:2,emblem:PRESETS[1].art},
  {name:'Whistling Pete',face:'barker',body:5,trim:10,plate:'STEP1',suit:0,helmet:2,emblem:PRESETS[5].art},
].map(r=>Object.freeze({...normalizeLook(r),name:r.name,face:r.face,helmet:r.helmet}));
