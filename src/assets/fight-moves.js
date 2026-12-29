// The moves of two people fighting with swords or with staves: footwork, guard, strikes, parries, a wound taken, and what comes before and after.
// Pure numbers (no three.js): person-acts.js poses a body from them (person-limbs.js), whoever stages a fight moves the two people by them
// (aritor/events/duel.js), and a test can ask where a blade is.
//
//   STYLES[style] = {moves:{name:{at,dur,pace,hit?,loop?}}, span}      one long clip a style, every move at its own place in it (dur, hit: seconds)
//   momentOf(style,name,t) -> where in that clip somebody is t seconds into the move (what goes in an actor's `at`)
//   poseOf(style,clock)    -> how the body stands then: the P of person-limbs.js, in the person's own frame (x left, y up, z ahead)
//   rootOf(style,name,t)   -> [x,z,yaw]: how far the person has gone since the move began, in the frame they began it in
//   weaponOf(style,clock)  -> {a:[x,y,z], b:[x,y,z]}: the ends of the blade (or of the staff)
//   PAIRS[style] = [{by,to,end?}]                                   an attack and what the other does at the same moment; both have the same `hit`
//   APART: how far from each other two people in guard stand
// To add a move: a row in SWORD or STAFF that begins and ends in one of the stances (guard, low, held), then a PAIRS row if it is an attack.
import {TAU} from '../lib/math.js';

export const APART={sword:2.1,staff:2.2};
export const BLADE=0.80,STAFF={front:1.0,back:0.72},HANDS={r:0.25,l:-0.33};   // from the grip to the point; from the middle of a staff to its ends and to the hands
const ease={s:u=>u*u*(3-2*u),i:u=>u*u,o:u=>1-(1-u)*(1-u),l:u=>u};

/* ---------- the stances ---------- */
// h: hips [x,down,z]; y: they turn; w: the shoulders on top; n: lean; i: to the side; d,t: head down, turned; e: heels up [left, right];
// p: the grip, k: which way the weapon points, g: which way its edge looks; o: the free hand
const FEET={L:[0.15,-0.30,0.75],R:[-0.09,0.24,-0.05]},EASY={L:[0.12,-0.05,0.22],R:[-0.12,0.05,-0.22]};
const GUARD={h:[0.02,0.075,-0.02],y:0.42,w:0.12,n:0.10,i:0,d:0.02,t:0,e:[0.12,0],p:[-0.17,1.12,0.42],k:[0.14,0.42,0.9],g:[0,-1,0.5],o:[0.33,1.12,0.06]};
const LOW={h:[0,0.012,0],y:0,w:0,n:0.02,i:0,d:0.04,t:0,e:[0,0],p:[-0.30,0.80,0.12],k:[-0.10,-0.80,0.58],g:[0,0.35,1],o:[0.24,0.83,0.05]};
const HURT={...LOW,h:[0.02,0.03,-0.02],n:0.13,d:0.24,p:[-0.23,1.0,0.27],k:[0.12,-0.72,0.62],o:[-0.15,1.05,0.24],w:-0.10};
// with a staff p is the middle of the shaft, k where its front end points; the hands are found from them (HANDS)
const SGUARD={h:[0.02,0.08,-0.02],y:0.40,w:0.05,n:0.10,i:0,d:0.02,t:0,e:[0.12,0],p:[0.03,1.08,0.30],k:[-0.10,0.42,0.9],g:[0,-1,0.5]};
const SLOW={...LOW,p:[-0.30,0.735,0.17],k:[0.0,1,0.03],g:[0,0,1]};
const SHURT={...SLOW,h:[0.03,0.05,-0.02],n:0.16,d:0.26,o:[0.13,1.0,0.17]};

/* ---------- the moves ---------- */
// from, to: the stances it goes between. steps: [foot,from,till,[x,z,turn]] in shares of the move, in the frame it began in; root: [[share,x,z,turn]].
// keys: [share, what is different from the last key, easing]. hit: when it meets the other's weapon (seconds)
const arc=(d,r)=>[Math.sin(d)*r,r-Math.cos(d)*r,-d];   // round somebody r ahead, still facing them
const put=(m,f)=>{const c=Math.cos(m[2]),s=Math.sin(m[2]);return [m[0]+f[0]*c+f[1]*s,m[1]-f[0]*s+f[1]*c,m[2]+f[2]]};
const round=(d,r)=>{const m=arc(d,r),first=d>0?'L':'R',then=d>0?'R':'L';   // the foot on that side goes first, the other closes
  return {dur:0.72,from:'guard',to:'guard',root:[[0.02,0,0,0],[0.96,...m]],steps:[[first,0.04,0.48,put(m,FEET[first])],[then,0.5,0.94,put(m,FEET[then])]],keys:[[0.3,{h:[d>0?0.05:-0.03,0.10,-0.02]}],[0.7,{h:[0.02,0.10,-0.02]}],[1,{h:GUARD.h}]]}};
const LUNGE=[-0.09,0.70,-0.05];
const walkIn=(z,dur)=>({dur,from:'guard',to:'guard',root:[[0.05,0,0,0],[0.95,0,z,0]],steps:z>0?[['R',0.02,0.46,put([0,z,0],FEET.R)],['L',0.46,0.92,put([0,z,0],FEET.L)]]:[['L',0.02,0.46,put([0,z,0],FEET.L)],['R',0.46,0.92,put([0,z,0],FEET.R)]],
  keys:[[0.25,{h:[0.02,0.095,z>0?0.04:-0.06]}],[0.7,{h:[0.02,0.095,0]}],[1,{h:GUARD.h}]]});
// a strike with a lunge: drawn back, struck at `hit`, a moment there, and back to guard. a: the weapon drawn back; c: where it meets; f: gone through
const strike=(a,c,f={},o={})=>({dur:1.25,hit:0.52,from:'guard',to:'guard',root:[[0,0,0,0]],steps:[['R',0.20,0.42,LUNGE],['R',0.60,0.86,FEET.R]],
  keys:[[0.24,{h:[0.03,0.09,-0.09],y:0.62,w:0.35,n:0.02,...a},'s'],[0.416,{h:[-0.02,0.17,0.40],y:0.30,w:-0.10,n:0.26,e:[0.55,0],...c},'i'],[0.50,{h:[-0.02,0.175,0.41],w:-0.18,...f},'o'],[0.58,{},'l'],[0.86,{...GUARD,...(o.back||{})},'s'],[1,GUARD]]});
// what meets it: r the weapon a little before, c where it meets, f how it gives
const parry=(r,c,f,o={})=>({dur:1.25,hit:0.52,from:'guard',to:'guard',root:[[0,0,0,0]],steps:o.steps||[],keys:[[0.24,{h:[0.02,0.085,-0.04],...r},'s'],[0.416,{h:[0.03,0.10,-0.10],n:0.0,w:0.0,...c},'s'],[0.50,{h:[0.03,0.11,-0.13],...f},'o'],[0.60,{},'l'],[0.88,GUARD,'s'],[1,GUARD]]});
const bob=(P,n=1)=>({dur:2.4,loop:true,root:[[0,0,0,0]],steps:[],keys:Array.from({length:9},(_,j)=>{const u=j/8,a=u*TAU*n;return [u,{h:[P.h[0]+Math.sin(a)*0.012,P.h[1]+(1-Math.cos(a*2))*0.008,P.h[2]+Math.sin(a+1)*0.012-Math.sin(1)*0.012],
  p:[P.p[0]+Math.sin(a)*0.012,P.p[1]+Math.sin(a*2)*0.012,P.p[2]],k:[P.k[0]+Math.sin(a)*0.05,P.k[1]+Math.sin(a*2)*0.03,P.k[2]]},'l']})});
const quiet=P=>({dur:3,loop:true,root:[[0,0,0,0]],steps:[],keys:Array.from({length:7},(_,j)=>{const a=j/6*TAU;return [j/6,{h:[P.h[0]+Math.sin(a)*0.006,P.h[1],P.h[2]],n:P.n+(1-Math.cos(a))*0.007,t:Math.sin(a)*0.05},'l']})});
const change=(from,to,feet,o={})=>({dur:o.dur||1,from,to,root:[[0,0,0,0]],steps:[['L',0.15,0.5,feet.L],['R',0.5,0.85,feet.R]],keys:o.keys||[]});

const SWORD={
  low:{...quiet(LOW),from:'low',to:'low'},
  guard:{...bob(GUARD),from:'guard',to:'guard'},
  held:{...quiet(HURT),from:'held',to:'held'},
  // the blade up before the face to each other and to the lord of law, and down again
  salute:{dur:2.6,from:'low',to:'low',root:[[0,0,0,0]],steps:[],keys:[[0.28,{p:[-0.05,1.22,0.24],k:[0.02,1,0.02],g:[0,0,1],n:0,d:0.0}],[0.55,{},'l'],[0.72,{d:0.16,n:0.08}],[0.8,{p:[-0.26,1.0,0.3],k:[-0.2,0.1,0.95],d:0.05,n:0.02}],[1,LOW]]},
  engarde:change('low','guard',FEET,{dur:1.0}),
  lower:change('guard','low',EASY,{dur:1.1}),
  advance:walkIn(0.42,0.62),retreat:walkIn(-0.42,0.62),left:round(0.40,1.05),right:round(-0.40,1.05),
  // down from the right at the head; met above the brow
  cutHigh:strike({p:[-0.32,1.50,0.02],k:[-0.10,0.75,-0.66],o:[0.30,1.15,0.24]},{p:[-0.20,1.37,1.03],k:[0.18,0.30,0.93],g:[0.25,-1,0.2],o:[0.36,0.98,-0.20]},{p:[-0.21,1.33,1.03],k:[0.12,0.34,0.93]}),
  parryHigh:parry({p:[-0.24,1.24,0.44],k:[0.5,0.72,0.5]},{p:[-0.22,1.37,0.45],k:[0.93,0.36,0.10],g:[0,0.55,1]},{p:[-0.21,1.33,0.41],k:[0.93,0.34,0.05]}),
  // across from the right at the flank; met with the point down
  cutLow:strike({p:[-0.44,1.10,0.10],k:[-0.62,0.30,-0.55],g:[0.4,-0.6,0.7]},{p:[-0.38,1.05,1.00],k:[0.30,-0.10,0.95],g:[1,-0.15,-0.2],i:-0.05},{p:[-0.40,1.04,0.99],k:[0.22,-0.10,0.95]}),
  parryLow:parry({p:[-0.08,1.22,0.46],k:[0.45,-0.2,0.8],g:[0.4,0.2,0.8]},{p:[0.10,1.24,0.44],k:[0.36,-0.86,0.36],g:[0.6,0.2,0.8]},{p:[0.11,1.22,0.40],k:[0.38,-0.86,0.30]}),
  // back across from the left; met upright on the right
  cutBack:strike({p:[0.16,1.38,0.24],k:[0.72,0.45,-0.40],g:[-0.7,-0.5,0.5],w:-0.45,y:0.5},{p:[0.20,1.25,0.98],k:[-0.12,0.24,0.96],g:[-1,-0.2,0.1],w:0.10},{p:[0.22,1.23,0.98],k:[-0.05,0.25,0.96]}),
  parryRight:parry({p:[-0.18,1.10,0.46],k:[0.05,0.86,0.5]},{p:[-0.12,1.09,0.47],k:[-0.10,0.97,0.22],g:[-0.7,0,0.7]},{p:[-0.10,1.09,0.43],k:[-0.05,0.97,0.18]}),
  // straight in, and beaten aside
  thrust:strike({p:[-0.30,1.14,0.16],k:[0.08,0.10,0.99],o:[0.32,1.18,0.20]},{p:[-0.16,1.22,1.04],k:[0.06,0.02,1],g:[0,-1,0],o:[0.38,1.0,-0.24],n:0.22},{p:[-0.17,1.23,1.03],k:[-0.24,0.10,0.96]}),
  parryIn:parry({p:[-0.28,1.06,0.42],k:[-0.12,0.86,0.5]},{p:[0.10,1.03,0.45],k:[0.05,0.96,0.28],g:[0.7,0,0.7]},{p:[0.19,1.04,0.42],k:[0.12,0.96,0.22]}),
  // both step in, blades crossed at the hilts, a shove, and apart again
  bind:{dur:2.3,hit:0.62,from:'guard',to:'guard',root:[[0.10,0,0,0],[0.27,0,0.27,0],[0.66,0,0.27,0],[0.84,0,0,0]],steps:[['R',0.08,0.24,[-0.09,0.66,-0.05]],['L',0.14,0.30,[0.15,-0.08,0.75]],['L',0.64,0.78,FEET.L],['R',0.70,0.86,FEET.R]],keys:[[0.14,{p:[-0.26,1.36,0.20],k:[-0.05,0.86,0.2],h:[0.02,0.09,-0.06]}],
    [0.27,{h:[-0.01,0.13,0.26],n:0.20,y:0.3,w:-0.05,e:[0.5,0],p:[-0.12,1.26,0.76],k:[0.52,0.84,0.13],g:[0,0,1],o:[0.10,1.22,0.62]},'i'],[0.40,{h:[-0.02,0.14,0.30],p:[-0.10,1.27,0.75],n:0.24}],[0.50,{h:[-0.01,0.135,0.25],p:[-0.13,1.25,0.77],n:0.19}],[0.60,{h:[-0.02,0.15,0.31],p:[-0.11,1.27,0.75],n:0.25}],[0.68,{h:[0.02,0.10,0.02],p:[-0.18,1.28,0.52],k:[0.2,0.8,0.5],n:0.06,e:[0.2,0],o:[0.33,1.12,0.1]},'o'],[0.86,GUARD],[1,GUARD]]},
  // the point goes along the other's sword arm; they are late
  touch:strike({p:[0.12,1.28,0.26],k:[0.66,0.35,-0.10],g:[-0.7,-0.5,0.5],w:-0.40},{p:[0.13,1.18,1.00],k:[0.115,-0.05,0.99],g:[-1,-0.1,0],w:0.12},{p:[0.04,1.12,0.95],k:[-0.24,-0.02,0.97]}),
  hurt:{dur:1.7,hit:0.52,from:'guard',to:'held',root:[[0,0,0,0]],steps:[['L',0.36,0.55,[EASY.L[0],EASY.L[1]-0.2,0.3]],['R',0.55,0.75,[EASY.R[0],EASY.R[1]-0.2,-0.22]],['L',0.8,0.93,EASY.L],['R',0.84,0.98,EASY.R]],
    keys:[[0.18,{p:[-0.02,1.14,0.44],k:[0.4,0.7,0.55],h:[0.02,0.09,-0.03]}],[0.306,{p:[-0.16,1.10,0.40],k:[0.1,0.8,0.6],h:[0.03,0.10,-0.10],n:0.02},'l'],[0.40,{p:[-0.27,1.12,0.20],k:[-0.3,0.35,0.8],h:[0.03,0.08,-0.20],n:-0.05,d:0.12,i:-0.06,o:[0.22,1.12,0.2]},'o'],[0.62,{p:[-0.25,1.02,0.24],k:[-0.05,-0.6,0.75],o:[-0.10,1.08,0.24],h:[0.03,0.06,-0.16],n:0.12,d:0.3,g:[0,0.35,1]}],[1,HURT]]},
  // the other gives best: the point goes down and the open hand comes up
  yield:{dur:2.4,from:'guard',to:'low',root:[[0,0,0,0]],steps:[['R',0.05,0.25,[EASY.R[0],-0.12,-0.22]],['L',0.7,0.9,EASY.L],['R',0.84,0.98,EASY.R]],
    keys:[[0.25,{h:[0.02,0.05,-0.14],n:0.02,p:[-0.30,0.95,0.2],k:[-0.3,-0.5,0.8],g:[0,0.35,1],o:[0.20,1.36,0.36],y:0.1,w:0}],[0.65,{h:[0.02,0.04,-0.12],n:0.10,d:0.14}],[1,LOW]]},
};
const sStrike=(a,c,f={})=>({...strike(a,c,f),keys:strike(a,c,f).keys.map(([u,k,e])=>[u,k.p===GUARD.p?SGUARD:Object.fromEntries(Object.entries(k).filter(([n])=>n!=='o')),e])});
const sParry=(r,c,f)=>({...parry(r,c,f),keys:parry(r,c,f).keys.map(([u,k,e])=>[u,k.p===GUARD.p?SGUARD:k,e])});
const STAVES={
  low:{...quiet(SLOW),from:'low',to:'low'},
  guard:{...bob(SGUARD),from:'guard',to:'guard'},
  held:{...quiet(SHURT),from:'held',to:'held'},
  salute:{dur:2.6,from:'low',to:'low',root:[[0,0,0,0]],steps:[],keys:[[0.25,{p:[-0.22,0.80,0.28]}],[0.5,{d:0.24,n:0.16}],[0.7,{}],[1,SLOW]]},
  engarde:change('low','guard',FEET,{dur:1.0}),lower:change('guard','low',EASY,{dur:1.1}),
  advance:walkIn(0.42,0.62),retreat:walkIn(-0.42,0.62),left:round(0.40,1.1),right:round(-0.40,1.1),
  // straight down, caught on the shaft held across overhead
  over:sStrike({p:[-0.10,1.52,0.10],k:[-0.05,0.80,-0.35],w:0.15},{p:[-0.02,1.40,1.00],k:[0.0,0.30,0.95],w:-0.05,n:0.28},{p:[-0.02,1.36,0.99],k:[0,0.33,0.94]}),
  block:sParry({p:[0.0,1.36,0.40],k:[-0.75,0.45,0.35]},{p:[0.02,1.615,0.40],k:[-1,0.05,0.06],w:-0.35,y:0.2},{p:[0.02,1.57,0.37],k:[-1,0.05,0.04]}),
  // the front end round at the ribs, met by the upright shaft
  side:sStrike({p:[-0.16,1.16,0.12],k:[-0.88,0.15,0.35],w:0.45},{p:[-0.12,1.10,0.88],k:[0.14,-0.02,0.99],w:-0.12},{p:[-0.13,1.10,0.87],k:[0.08,-0.02,0.99]}),
  wall:sParry({p:[0.10,1.14,0.36],k:[-0.10,0.8,0.5]},{p:[0.04,1.12,0.46],k:[-0.02,0.99,0.10]},{p:[0.02,1.12,0.42],k:[0.02,0.99,0.06]}),
  // the back end comes up from below, and is struck down
  rise:sStrike({p:[0.06,1.16,0.12],k:[-0.05,0.55,0.75],w:-0.2},{p:[-0.05,1.06,0.92],k:[-0.05,-0.30,0.95],w:0.12},{p:[-0.05,1.04,0.92],k:[-0.05,-0.35,0.94]}),
  down:sParry({p:[0.0,1.30,0.36],k:[-0.5,0.5,0.6]},{p:[0.02,0.82,0.40],k:[-0.95,-0.14,0.20],n:0.16},{p:[0.02,0.77,0.40],k:[-0.95,-0.14,0.18]}),
  bind:{dur:2.3,hit:0.62,from:'guard',to:'guard',root:[[0.10,0,0,0],[0.27,0,0.28,0],[0.66,0,0.28,0],[0.84,0,0,0]],steps:[['R',0.08,0.24,[-0.09,0.68,-0.05]],['L',0.14,0.30,[0.15,-0.08,0.75]],['L',0.64,0.78,FEET.L],['R',0.70,0.86,FEET.R]],keys:[[0.14,{p:[0,1.2,0.26],k:[-0.6,0.6,0.4],h:[0.02,0.09,-0.06]}],
    [0.27,{h:[-0.01,0.13,0.30],n:0.20,y:0.15,w:-0.1,e:[0.5,0],p:[0.0,1.22,0.80],k:[-0.80,0.60,0.02]},'i'],[0.40,{h:[-0.02,0.14,0.33],n:0.25}],[0.50,{h:[-0.01,0.135,0.29],n:0.2}],[0.60,{h:[-0.02,0.15,0.34],n:0.26}],[0.68,{h:[0.02,0.10,0.02],p:[0,1.2,0.44],n:0.06,e:[0.2,0]},'o'],[0.86,SGUARD],[1,SGUARD]]},
  // past the guard and across the knuckles
  touch:sStrike({p:[0.08,1.22,0.12],k:[-0.72,0.45,0.30],w:0.3},{p:[-0.10,1.12,0.98],k:[0.12,-0.02,0.99],w:-0.1},{p:[-0.05,1.10,0.95],k:[0.30,-0.03,0.95]}),
  hurt:{dur:1.7,hit:0.52,from:'guard',to:'held',root:[[0,0,0,0]],steps:[['L',0.36,0.55,[EASY.L[0],EASY.L[1]-0.2,0.3]],['R',0.55,0.75,[EASY.R[0],EASY.R[1]-0.2,-0.22]],['L',0.8,0.93,EASY.L],['R',0.84,0.98,EASY.R]],
    keys:[[0.18,{p:[0.10,1.22,0.32],k:[-0.5,0.7,0.4]}],[0.306,{p:[0.04,1.12,0.36],k:[-0.05,0.75,0.6],h:[0.03,0.10,-0.10]},'l'],[0.40,{p:[-0.05,1.12,0.26],k:[-0.3,0.85,0.35],h:[0.03,0.08,-0.20],n:-0.04,d:0.14},'o'],[0.62,{p:[-0.28,0.78,0.2],k:[-0.05,1,0.08],g:[0,0,1],h:[0.03,0.07,-0.16],n:0.15,d:0.3}],[1,SHURT]]},
  yield:{dur:2.4,from:'guard',to:'low',root:[[0,0,0,0]],steps:[['R',0.05,0.25,[EASY.R[0],-0.12,-0.22]],['L',0.7,0.9,EASY.L],['R',0.84,0.98,EASY.R]],keys:[[0.3,{h:[0.02,0.05,-0.14],n:0.02,p:[-0.28,0.76,0.18],k:[0,1,0.05],g:[0,0,1],y:0.1,w:0}],[0.65,{n:0.16,d:0.2}],[1,SLOW]]},
};
// moves in which the left hand is off the shaft: how much of the way it is on it at each share of the move
const LOOSE={low:()=>0,held:()=>0,salute:()=>0,engarde:u=>ease.s(clamp01((u-0.2)/0.4)),lower:u=>1-ease.s(clamp01((u-0.3)/0.4)),hurt:u=>1-ease.s(clamp01((u-0.30)/0.14)),yield:u=>1-ease.s(clamp01((u-0.08)/0.2))};
function clamp01(v){return v<0?0:v>1?1:v}

export const PAIRS={
  sword:[{by:'cutHigh',to:'parryHigh'},{by:'cutLow',to:'parryLow'},{by:'cutBack',to:'parryRight'},{by:'thrust',to:'parryIn'},{by:'bind',to:'bind'},{by:'touch',to:'hurt',end:true}],
  staff:[{by:'over',to:'block'},{by:'side',to:'wall'},{by:'rise',to:'down'},{by:'bind',to:'bind'},{by:'touch',to:'hurt',end:true}],
};

/* ---------- laid out as one clip ---------- */
const STANCE={sword:{guard:GUARD,low:LOW,held:HURT},staff:{guard:SGUARD,low:SLOW,held:SHURT}},GAP=0.1;   // (a breath between moves, so that no picture of one shows the next)
// what goes slowly needs fewer pictures: a second of a move takes `pace` seconds of the clip
const PACE={low:0.2,held:0.2,guard:0.34,salute:0.4,yield:0.5,engarde:0.6,lower:0.6,bind:0.7};
const lay=table=>{const moves={};let at=0;for(const [name,m] of Object.entries(table)){const pace=PACE[name]||1;moves[name]={...m,at,pace};at+=m.dur*pace+GAP}return {moves,span:Math.ceil(at*30)/30}};
export const STYLES={sword:lay(SWORD),staff:lay(STAVES)};
export const momentOf=(style,name,t)=>{const m=STYLES[style].moves[name];return m.at+m.pace*(m.loop?((t%m.dur)+m.dur)%m.dur:Math.max(0,Math.min(m.dur-1e-4,t)))};
const moveAt=(style,clock)=>{const S=STYLES[style],c=((clock%S.span)+S.span)%S.span;let name='low';for(const n in S.moves)if(S.moves[n].at<=c+1e-6)name=n;const m=S.moves[name];return [name,m,Math.max(0,Math.min(1,(c-m.at)/(m.dur*m.pace)))]};
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>v+((b[i]??v)-v)*k):a+(b-a)*k;
function rootAt(m,u){const R=m.root;let a=R[0];for(const b of R){if(u<=b[0]){const k=b===a||b[0]===a[0]?0:ease.s((u-a[0])/(b[0]-a[0]));return [1,2,3].map(i=>a[i]+(b[i]-a[i])*k)}a=b}return a.slice(1)}
export const rootOf=(style,name,t)=>{const m=STYLES[style].moves[name];return m.loop?[0,0,0]:rootAt(m,Math.max(0,Math.min(1,t/m.dur)))};
const PARTS=Object.keys(GUARD);
function keyed(style,m,u){
  const from=STANCE[style][m.from],to=STANCE[style][m.to];let a={...from},at=0;
  const keys=m.keys.length&&m.keys.at(-1)[0]>=1?m.keys:[...m.keys,[1,to]];
  for(const [v,change,how] of keys){const b={...a,...change};
    if(u<=v){const k=v===at?1:ease[how||'s']((u-at)/(v-at)),P={};for(const n of PARTS)if(a[n]!==undefined||b[n]!==undefined)P[n]=mix(a[n]??b[n],b[n]??a[n],k);return P}
    a=b;at=v}
  return a;
}
const REST={guard:FEET,low:EASY,held:EASY};
// where a foot is: standing, or on its way over the ground
function footAt(m,which,u){
  let at=REST[m.from][which];
  for(const [f,a,b,to] of m.steps){if(f!==which)continue;if(u>=b){at=to;continue}if(u<=a)break;
    const k=(u-a)/(b-a),s=ease.s(k),far=Math.hypot(to[0]-at[0],to[1]-at[1]);
    return {x:mix(at[0],to[0],s),z:mix(at[1],to[1],s),yaw:mix(at[2],to[2],s),y:Math.sin(Math.PI*k)*Math.min(0.055,0.02+far*0.09),pitch:Math.sin(Math.PI*Math.min(1,k*1.35))*0.35*(1-k)}}
  return {x:at[0],z:at[1],yaw:at[2],y:0,pitch:0};
}
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l)};
export function poseOf(style,clock){
  const [name,m,u]=moveAt(style,clock),K=keyed(style,m,u),R=rootAt(m,u),c=Math.cos(R[2]),s=Math.sin(R[2]);
  const foot=(which,i)=>{const F=footAt(m,which,u),x=F.x-R[0],z=F.z-R[1];return {x:x*c-z*s,z:x*s+z*c,yaw:F.yaw-R[2],y:F.y,pitch:Math.max(F.pitch,F.y>0?0:K.e[i])}};
  const P={hip:K.h,yaw:K.y,twist:K.w,lean:K.n,side:K.i,down:K.d,turn:K.t,l:foot('L',0),r:foot('R',1)},k=unit(K.k);
  if(style==='sword'){P.hold={p:K.p,dir:k,edge:K.g};P.off={p:K.o}}
  else{
    const at=q=>K.p.map((v,i)=>v+k[i]*q),on=LOOSE[name]?LOOSE[name](u):1,open=[0.24,0.83,0.05];   // (the right hand never slides: the shaft hangs on it)
    P.hold={p:at(HANDS.r),dir:k,edge:K.g};const hand=at(HANDS.l),free=K.o||open;P.off=on>0.5?{p:mix(free,hand,on),dir:k,edge:K.g}:{p:mix(free,hand,on)};
  }
  return P;
}
export function weaponOf(style,clock){
  const {hold:{p,dir}}=poseOf(style,clock),f=style==='sword'?[0.06,BLADE]:[-STAFF.back-HANDS.r,STAFF.front-HANDS.r];
  return {a:p.map((v,i)=>v+dir[i]*f[0]),b:p.map((v,i)=>v+dir[i]*f[1])};
}
