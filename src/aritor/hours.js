// The city's time (docs/aritor.md "Hours and dates"): skyAtTime(t) is everything about the sky at a moment, t in Ari days; nextHour(t) is where
// the dial takes it; skyState(step) is the sky at each step of the dial from the opening evening.
// Pure: no DOM, no Three.js. World frame: x east, y up, z south.
import {skyAt,positions,dayNumber,dateOf,yearLine,quarterLine,SETTINGS} from './agravosk-system.js';
import {OPENING,DAY_MINUTES,CROWD_BY_HOUR} from './config.js';
import {clamp,smoothstep,mix} from '../lib/math.js';

// the city's latitude for the sky. At the notes' first guess of 30 degrees no daytime eclipse is ever total, so it sits nearer the equator.
export const LAT=5;
// the dial goes round the first six; morning only comes by itself
export const HOUR_NAMES=['Sunset','Dusk','Night','Eclipse','Midday','Late afternoon','Morning'];
export const HOUR={sunset:0,dusk:1,night:2,eclipse:3,midday:4,late:5,morning:6};
const FRAC=[0.745,0.8,0.92,0.5,0.5,0.66,0.31];   // share of the day since midnight (dusk and eclipse are searched for)
export const MORNING=FRAC[6],RATE=1/(DAY_MINUTES*60);   // days of the city in a second of ours
// the dial lands this far ahead of the middle of an eclipse, still within the total dark
const BEFORE_DEEPEST=0.008;
const SHORT=['Ada','Gan','Rom','Sufin','Yad','Raska','Raba','Son'],RAD=Math.PI/180;
const sky=t=>skyAt(t,{latDeg:LAT});
const dir=(el,az)=>[Math.sin(az*RAD)*Math.cos(el*RAD),Math.sin(el*RAD),-Math.cos(az*RAD)*Math.cos(el*RAD)];

// the moment of deepest eclipse on one day with the sun well up, or null
function deepest(day){
  let best=null;
  const look=t=>{const s=sky(t);if(s.gado.altDeg<20||s.eclipse<0.98)return;const sep=s.kalon.fromGadoDeg;if(!best||sep<best.sep)best={t,sep}};
  for(let i=0;i<200;i++)look(day+i/200);
  if(best){const c=best.t;for(let i=-20;i<=20;i++)look(c+i/4000)}
  return best?.t??null;
}
const nextMonth=({year,month})=>month<7?{year,month:month+1}:{year:year+1,month:0};
// the evening moment when Tomah stands a little over the eastern water
const dusks=new Map();
function duskTime(day){
  let t=dusks.get(day);if(t!==undefined)return t;
  t=day+FRAC[1];let was=sky(day+0.76).tomah.altDeg;
  for(let f=0.77;f<0.875;f+=0.005){const s=sky(day+f).tomah;if(was<4&&s.altDeg>=4&&s.azDeg<180){t=day+f;break}was=s.altDeg}
  dusks.set(day,t);return t;
}
// the lake stands about 1.2 m (four feet) higher at the top of a day's tide than at the bottom. The measure is taken from one noon to the next,
// so midnight makes no step in the water.
const ranges=new Map();
function range(d){
  let r=ranges.get(d);if(r)return r;
  let lo=Infinity,hi=-Infinity;for(let i=0;i<=24;i++){const h=sky(d+i/24).tide;lo=Math.min(lo,h);hi=Math.max(hi,h)}
  ranges.set(d,r=[lo,hi]);return r;
}
function tideAt(t,now){
  const d=Math.floor(t-0.5),k=t-0.5-d,a=range(d),b=range(d+1),lo=mix(a[0],b[0],k),hi=mix(a[1],b[1],k);
  return clamp((now-(lo+hi)/2)/Math.max(1e-6,hi-lo),-0.5,0.5)*1.2;
}
// the direction from a body to Gado, in the city's own frame
function frame(t){
  const P=positions(t),lat=LAT*RAD,lon=Math.atan2(P.gado[1]-P.ari[1],P.gado[0]-P.ari[0])+Math.PI*2*((((t%1)+1)%1)-0.5);
  const up=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)],east=[-Math.sin(lon),Math.cos(lon),0],north=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  return id=>{const v=[0,1,2].map(i=>P.gado[i]-P[id][i]),l=Math.hypot(...v);return [dot(v,east)/l,dot(v,up)/l,-dot(v,north)/l]};
}
// How wide Gado and Kalon are drawn (half angles, radians). One enlargement for both at every hour, so that Kalon always stands about 1.6 times
// as wide as Gado, as it does in truth. A low sun swells, and Kalon swells with it. SUN_HALF is the sun disk painted into the sky (world.js).
export const SUN_HALF=0.0135;
export function drawnSizes(S){
  const low=S.sun.el>-3?(1-smoothstep(3,12,S.sun.el))*(1-S.eclipse):0,half=S.sun.diamDeg*RAD/2,enlarge=SUN_HALF/half*(1+0.6*(low+S.eclipse));   // and in the dark hour both grow as much (about 4x life)
  return {gado:half*enlarge,kalon:S.bodies.kalon.diamDeg*RAD/2*enlarge,enlarge};
}
const ordinal=n=>n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th');

// ---- the looks of a day: what each thing about the light is worth at each moment, easing from one to the next
// [share of day, night, lamp, streak, clouds' cover, dusk, mist (winter), gush]; td stands for the evening's dusk
const KEYS=td=>[[0,1,1,0,1,0,1,1],[0.2,1,1,0,1,0,1,1],[0.25,0.35,0.55,0.35,0.7,0,0.8,0.4],[0.31,0,0.15,0,1,0,0.5,0],[0.42,0,0.08,0,1,0,0,0],
  [0.5,0,0.08,0,1,0,0,0],[0.66,0,0.12,0.12,1,0,0,0],[0.745,0,0.5,1,0.4,0,0,0],[td,0.55,0.85,0.5,0.45,1,0.7,0],[0.92,1,1,0,1,0,1,1],[1,1,1,0,1,0,1,1]];
function looksAt(frac,td){
  const K=KEYS(td);let i=1;while(i<K.length-1&&K[i][0]<frac)i++;
  const a=K[i-1],b=K[i],k=smoothstep(a[0],b[0],frac),v=n=>mix(a[n],b[n],k);
  return {night:v(1),lamp:v(2),streak:v(3),coverK:v(4),dusk:v(5),mist:v(6),gush:v(7)};
}
function crowdAt(frac,td){
  const C=CROWD_BY_HOUR,K=[[0,C[2]],[0.22,C[2]],[0.31,C[6]],[0.5,C[4]],[0.66,C[5]],[0.745,C[0]],[td,C[1]],[0.9,C[2]],[1,C[2]]];
  let i=1;while(i<K.length-1&&K[i][0]<frac)i++;
  return mix(K[i-1][1],K[i][1],smoothstep(K[i-1][0],K[i][0],frac));
}
// the named hour nearest a moment: the dark hour while Kalon covers most of a risen Gado, and night until the sun is up
function hourAt(frac,td,eclipse,up){
  if(eclipse>0.5&&up)return HOUR.eclipse;
  if(frac<0.245||frac>=Math.max(0.845,td+0.04))return HOUR.night;
  if(frac<0.42)return HOUR.morning;
  if(frac<0.59)return HOUR.midday;
  if(frac<0.7)return HOUR.late;
  return frac<(FRAC[0]+td)/2?HOUR.sunset:HOUR.dusk;
}
const winterOn=d=>{const q=dateOf(d);return q.month!==undefined&&q.month&1?1:0};
// everything about the sky, and what the city does under it, at a moment
export function skyAtTime(t){
  const day=Math.floor(t),frac=t-day,s=sky(t),of=frame(t),d=dateOf(t),td=duskTime(day)-day,L=looksAt(frac,td),eclipse=s.eclipse;
  const winter=d.month!==undefined&&!!(d.month&1),winterK=mix(winterOn(day-1),winter?1:0,smoothstep(0,0.1,frac));
  const hour=hourAt(frac,td,eclipse,s.gado.altDeg>0),dark=smoothstep(0,1,eclipse),glow=s.kalonGlow;
  const bodies={};
  for(const id of ['kalon','tomah','tega','vando']){const b=s[id];bodies[id]={dir:dir(b.altDeg,b.azDeg),diamDeg:b.diamDeg,lit:b.lit??1,litDir:of(id)}}
  // the eclipse of the middle of Son, the last winter month, has a name of its own
  const wedan=hour===HOUR.eclipse&&d.month===7?'The Wedan Eclipse\n':'';
  return {hour,name:HOUR_NAMES[hour],t,day,frac,date:d.month!==undefined?{year:d.year,month:d.month,day:d.day}:{year:d.year},
    title:d.month!==undefined?ordinal(d.day)+' day of '+SHORT[d.month]+', the '+(winter?'winter':'summer')+' month':d.name,small:wedan+quarterLine(t),year:yearLine(d.year),wedan:!!wedan,
    // dusk keeps the light of a sun only just down, while the moons are those of a little later
    sun:{el:mix(s.gado.altDeg,-7,L.dusk),az:s.gado.azDeg,diamDeg:s.gado.diamDeg},bodies,eclipse,kalonGlow:glow,winter,winterK,
    total:eclipse>=0.999&&s.gado.altDeg>0,
    clouds:mix(0.58,0.3,winterK),streak:L.streak,coverK:L.coverK,dusk:L.dusk,
    mist:winterK*mix(L.mist,0.3,dark),
    gush:L.gush,
    shade:Math.max(smoothstep(0,0.9,glow),eclipse),   // lantern shades: faddras burns too bright as Kalon ignites
    tide:tideAt(t,s.tide),
    night:Math.max(L.night,0.6*eclipse),
    lamp:mix(L.lamp,0.9,dark*dark),
    crowd:mix(crowdAt(frac,td),CROWD_BY_HOUR[HOUR.eclipse],dark),
  };
}

// ---- the dial
const cycles=[];
function nextEclipse(t){
  const d=dateOf(t);let m={year:d.year,month:d.month??(d.quarter!==undefined?2*d.quarter:7)};
  for(let i=0;i<64;i++,m=nextMonth(m)){
    if(!(m.month&1))continue;
    for(const day of [15,16,17]){const n=dayNumber({...m,day});if(n<Math.floor(t))continue;const at=deepest(n);if(at!==null&&at-BEFORE_DEEPEST>t)return {t:at,date:{...m,day}}}
  }
  throw new Error('no eclipse found');
}
// the dark of an eclipse on one day {from,at,to} in Ari days, or null; and the day the next one falls on (arena/games.js holds a game under it)
const darks=new Map(),nexts=new Map();
export function eclipseOn(day){
  let q=darks.get(day);if(q!==undefined)return q;q=null;const d=dateOf(day);
  if(d.month&1&&d.day>=15&&d.day<=17){const at=deepest(day);if(at!==null){let a=at,b=at;const dark=t=>sky(t).eclipse>0.998;while(dark(a-0.001))a-=0.001;while(dark(b+0.001))b+=0.001;q={from:a,at,to:b}}}
  darks.set(day,q);return q;
}
export function eclipseDay(t){const k=Math.floor(t);let q=nexts.get(k);if(q===undefined){q=Math.floor(nextEclipse(k).t);nexts.set(k,q)}return q}
// when a named hour comes on one day (not the eclipse, which keeps its own calendar)
const anchor=(hour,day)=>hour===HOUR.dusk?duskTime(day):day+FRAC[hour];
// where the dial takes the clock from a moment: on to the next named hour, the dark hour being the next winter month's eclipse, and the noon
// after it that of the next summer month. Always later.
// wanted: a quarter (0-3) somebody is waiting for (jobs/): the step to the dark hour goes to midday on that quarter's first day instead
export function nextHour(t,wanted){
  const h=skyAtTime(t).hour,n=h===HOUR.morning?HOUR.midday:(h+1)%6;
  if(n===HOUR.eclipse){
    const d=dateOf(t);
    if(wanted!==undefined&&d.quarter!==wanted)for(let year=d.year;;year++){const at=dayNumber({year,month:2*wanted,day:1})+FRAC[HOUR.midday];if(at>t)return at}
    return nextEclipse(t).t-BEFORE_DEEPEST;
  }
  if(h===HOUR.eclipse){const d=dateOf(t);if(d.month!==undefined){const at=dayNumber({...nextMonth(d),day:16})+FRAC[n];if(at>t)return at}}
  let day=Math.floor(t),at=anchor(n,day);while(at<=t+0.002)at=anchor(n,++day);
  return at;
}
// one turn of the dial from the opening: the evening's day, the winter day whose eclipse is seen next, and the summer day after it
function cycle(n){
  while(cycles.length<=n){
    const eve=cycles.length?cycles[cycles.length-1].summer:{...OPENING},e=nextEclipse(dayNumber(eve)+1),s=nextMonth(e.date);
    cycles.push({eve,ecl:e.date,when:e.t,summer:{...s,day:16}});
  }
  return cycles[n];
}
const known=new Map();
export function skyState(step){
  step=Math.max(0,Math.floor(step)||0);
  let S=known.get(step);if(S)return S;
  const hour=step%6,c=cycle(Math.floor(step/6)),day=dayNumber(hour<3?c.eve:hour===3?c.ecl:c.summer);
  S={...skyAtTime(hour===3?c.when:anchor(hour,day)),step,hour,name:HOUR_NAMES[hour]};
  known.set(step,S);return S;
}
export const epochYear=SETTINGS.epochYear;
