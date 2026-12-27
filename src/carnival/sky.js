// The carnival's day and its weather, as numbers. A whole day goes by in ten minutes, starting at dusk; the weather changes every minute or two. Both
// are worked out from the visit's clock and seed alone, so friends on the same clock stand under the same sky. Pure (no THREE, no page):
//   skyAt(T)            where the sun is and every color of that moment      weatherAt(seed,T)   what it is doing out, eased from one to the next
//   groundAt(seed,T)    how wet and how white the ground is by now           boltAt(seed,T)      the lightning of this moment
// src/carnival/grounds.js lights the place with it and src/carnival/weather.js draws what falls.
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

export const DAY=600;   // seconds
// colors are linear r,g,b. horizon..zenith is the sky from the ground up; hemi and floor light everything; key is the sun (or, at night, the moon)
const LOOKS={
  dusk:  {horizon:[1.0,.42,.16],low:[.62,.24,.30],mid:[.16,.13,.34],zenith:[.03,.045,.15],glow:[1,.5,.2],cloud:[1.2,.72,.42],shade:[.95,.45,.32],haze:[.485,.216,.246],hemi:[1,.624,.423],floor:[.102,.061,.08],hemiI:1.35,key:[1,.515,.246],keyI:2.4,fill:1.15,stars:1,lamp:1,bulb:1,tint:[1,1,1]},
  night: {horizon:[.075,.085,.19],low:[.04,.052,.135],mid:[.018,.027,.085],zenith:[.006,.01,.04],glow:[.2,.25,.5],cloud:[.09,.1,.19],shade:[.03,.035,.08],haze:[.028,.032,.078],hemi:[.30,.38,.80],floor:[.05,.04,.075],hemiI:.95,key:[.42,.55,1],keyI:.75,fill:.16,stars:1.7,lamp:2.3,bulb:1.15,tint:[.2,.24,.44]},
  dawn:  {horizon:[1.0,.52,.40],low:[.74,.40,.50],mid:[.36,.34,.60],zenith:[.11,.15,.38],glow:[1,.6,.45],cloud:[1.15,.72,.66],shade:[.62,.40,.52],haze:[.50,.30,.33],hemi:[1,.72,.66],floor:[.11,.08,.10],hemiI:1.3,key:[1,.60,.42],keyI:1.9,fill:.9,stars:.35,lamp:.8,bulb:.9,tint:[.95,.86,1.0]},
  day:   {horizon:[.56,.74,.90],low:[.36,.60,.88],mid:[.17,.41,.79],zenith:[.07,.22,.60],glow:[1,.93,.75],cloud:[1.05,1.06,1.08],shade:[.60,.68,.80],haze:[.42,.57,.72],hemi:[.76,.88,1],floor:[.20,.19,.10],hemiI:1.75,key:[1,.89,.71],keyI:3.0,fill:.5,stars:0,lamp:.12,bulb:.62,tint:[.86,1.25,1.5]},
  golden:{horizon:[1.12,.66,.28],low:[.90,.55,.38],mid:[.38,.38,.54],zenith:[.11,.18,.42],glow:[1,.65,.3],cloud:[1.25,.86,.55],shade:[.80,.50,.42],haze:[.56,.36,.28],hemi:[1,.76,.54],floor:[.13,.09,.07],hemiI:1.55,key:[1,.64,.30],keyI:2.9,fill:.9,stars:.1,lamp:.5,bulb:.8,tint:[1.05,1.0,.95]},
};
const HOURS=[[0,'dusk'],[42,'dusk'],[112,'night'],[282,'night'],[330,'dawn'],[396,'day'],[512,'day'],[566,'golden'],[600,'dusk']];
// the sun's turn round the sky, in degrees: up from the western horizon, so it sinks from 10, passes under, and comes up in the east at -180
const TURN=[[0,9.7],[60,-3],[110,-13],[284,-168],[322,-181],[396,-214],[454,-270],[520,-322],[600,-350.3]];
const WEST=[-.944,0,.33],HIGH=[.12,.9,.42];
const along=(rows,t)=>{let i=0;while(i<rows.length-2&&t>=rows[i+1][0])i++;const [a,x]=rows[i],[b,y]=rows[i+1];return [x,y,clamp((t-a)/(b-a),0,1)]};
const mix=(a,b,k)=>typeof a==='number'?lerp(a,b,k):a.map((v,i)=>lerp(v,b[i],k));
const wrap=T=>((T%DAY)+DAY)%DAY;
/** What time it is: 'dusk', 'night', 'dawn' or 'day'. */
export const hourAt=T=>{const t=wrap(T);return t<76?'dusk':t<306?'night':t<360?'dawn':t<540?'day':'dusk'};
/** The sky with nothing in the way: the LOOKS fields eased, and sun, a unit vector toward the sun (under the ground at night). */
export function skyAt(T){
  const t=wrap(T),[a,b,k]=along(HOURS,t),e=smoothstep(0,1,k),out={};for(const f in LOOKS[a])out[f]=mix(LOOKS[a][f],LOOKS[b][f],e);
  const [p,q,u]=along(TURN,t),r=lerp(p,q,u)*Math.PI/180,c=Math.cos(r),s=Math.sin(r),v=WEST.map((w,i)=>w*c+HIGH[i]*s),n=Math.hypot(...v);
  out.sun=v.map(x=>x/n);out.night=smoothstep(.02,-.16,out.sun[1]);return out;
}

// cover: cloud. fog, rain, snow, leaves, wind, bolt: how much of each
const CALM={cover:.28,fog:0,rain:0,snow:0,leaves:0,wind:.15,bolt:0};
export const WEATHER={
  clear: {...CALM,cover:.14,wind:.1},
  clouds:{...CALM,cover:.62,wind:.3},
  windy: {...CALM,cover:.42,leaves:1,wind:1},
  fog:   {...CALM,cover:.5,fog:1,wind:.04},
  rain:  {...CALM,cover:.86,rain:.55,wind:.3,fog:.16},
  storm: {...CALM,cover:1,rain:1,wind:.85,bolt:1,fog:.22},
  snow:  {...CALM,cover:.8,snow:1,wind:.2,fog:.2},
};
const ODDS=[['clear',3],['clouds',2],['rain',3],['storm',2],['snow',2.4],['fog',2],['windy',2.2]],EASE=11;
const plans=new Map();
/** The weather one after another: [{at, kind}], as far as T. The evening always starts fair. */
export function forecast(seed,T){
  let p=plans.get(seed);if(!p){if(plans.size>6)plans.clear();plans.set(seed,p={r:mulberry32((seed^0x7ea1)>>>0),list:[{at:0,kind:'clear'}],end:0});p.end=48+p.r()*30}
  while(p.end<=T+1){
    const last=p.list.at(-1).kind,seen=new Set(p.list.slice(-3).map(q=>q.kind)),o=ODDS.filter(([k])=>k!==last&&!(seen.has(k)&&k!=='clear')),sum=o.reduce((n,q)=>n+q[1],0);
    let x=p.r()*sum,kind=o[0][0];for(const [k,w] of o){kind=k;if((x-=w)<0)break}
    p.list.push({at:p.end,kind});p.end+=(kind==='clear'?52:68)+p.r()*44;
  }
  return p.list;
}
/** {kind, last, k, and the WEATHER numbers}: k goes 0 to 1 as `kind` takes over from `last`. force: a kind to hold instead (tests). */
export function weatherAt(seed,T,force=''){
  if(force)return {kind:force,last:force,k:1,...WEATHER[force]};
  const L=forecast(seed,Math.max(0,T));let i=L.length-1;while(i>0&&L[i].at>T)i--;
  const now=L[i],was=L[Math.max(0,i-1)],k=smoothstep(0,EASE,T-now.at),out={kind:now.kind,last:was.kind,k};for(const f in CALM)out[f]=lerp(WEATHER[was.kind][f],WEATHER[now.kind][f],k);
  return out;
}
/** One second or less of weather on the ground: g is {wet, white}. */
export function soak(g,w,dt,sun=0){
  g.wet=clamp(g.wet+(w.rain*.075-(.008+.012*sun)*(w.rain>.05?0:1)+(g.white>0&&w.snow<.1?.012:0))*dt,0,1);
  g.white=clamp(g.white+(w.snow*.034-(w.snow>.1?0:.016+.02*sun)-w.rain*.06)*dt,0,1);return g;
}
export function groundAt(seed,T,force=''){const g={wet:0,white:0};for(let t=Math.max(0,T-240);t<T;t++)soak(g,weatherAt(seed,t,force),1,Math.max(0,skyAt(t).sun[1]));return g}
/** After rain, with the sun out: how much of a rainbow. */
export const bowAt=(seed,T,force='')=>{const s=skyAt(T).sun[1],w=weatherAt(seed,T,force),old=weatherAt(seed,Math.max(0,T-24),force);return smoothstep(.06,.2,s)*(1-smoothstep(.62,.9,s))*smoothstep(.15,.45,old.rain)*(1-smoothstep(.1,.4,w.rain))*(1-smoothstep(.7,.95,w.cover))};

const BEAT=3.1,hash=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
/** Lightning: {n, age, side, far} of the last strike (age in seconds since), or null. One at most every BEAT seconds, and one soft flash each. */
export function boltAt(seed,T,force=''){
  const s=(seed%997)/7;for(let n=Math.floor(T/BEAT);n>=Math.floor(T/BEAT)-2;n--){
    const at=(n+.15+.5*hash(n,s+3))*BEAT,age=T-at;if(age<0||hash(n,s)>.42*weatherAt(seed,at,force).bolt)continue;
    return {n,age,side:hash(n,s+1)*Math.PI*2,far:hash(n,s+2)};
  }
  return null;
}
/** Fireworks: from the middle of the night, when the sky is open enough to see them. */
export const SHOW=[168,214];
export const showAt=(seed,T,force='')=>{const t=wrap(T);return t>SHOW[0]&&t<SHOW[1]&&weatherAt(seed,T,force).cover<.7?t-SHOW[0]:-1};

/** skyAt with the weather over it: overcast grays and flattens the light and brings the lamps up. */
export function lookAt(T,w){
  const s=skyAt(T),o=smoothstep(.5,.95,w.cover),deep=o*(.55+.45*w.bolt),day=1-s.night,gray=(c,k,m=1)=>{const l=c[0]*.3+c[1]*.5+c[2]*.2;return c.map(v=>lerp(v,l*m,k))};
  for(const f of ['horizon','low','mid','zenith'])s[f]=gray(s[f],.9*o,1-.25*deep);
  s.cloud=gray(s.cloud,.88*o,.8-.3*deep);s.shade=gray(s.shade,.88*o,.92-.42*deep);s.haze=gray(s.haze,.72*Math.max(o,w.fog),1-.2*deep);s.hemi=gray(s.hemi,.7*o,1.05);const veil={horizon:.97,low:.95,mid:.86,zenith:.7,cloud:.85,shade:.9};for(const f in veil)s[f]=s[f].map((v,i)=>lerp(v,s.haze[i]*1.05,veil[f]*w.fog));s.glow=s.glow.map(v=>v*(1-.8*o));
  s.keyI*=1-.86*o;s.fill*=1-.5*o;s.hemiI*=1-.24*deep*day;s.lamp=Math.max(s.lamp,.9*o);s.bulb=Math.max(s.bulb,.95*o);s.stars*=1-o;s.cover=w.cover;s.over=o;return s;
}
