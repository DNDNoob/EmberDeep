// The dial: turns a count of dial steps into a date on Ari and everything about the sky at that moment (docs/aritor.md "Hours and dates").
// Pure: no DOM, no Three.js. World frame: x east, y up, z south.
import {skyAt,positions,dayNumber,yearLine,quarterLine,SETTINGS} from './agravosk-system.js';
import {OPENING} from './config.js';
import {clamp,smoothstep} from '../lib/math.js';

// the city's latitude for the sky. At the notes' first guess of 30 degrees no daytime eclipse is ever total, so it sits nearer the equator.
export const LAT=5;
export const HOUR_NAMES=['Sunset','Dusk','Night','Eclipse','Midday','Late afternoon'];
const FRAC=[0.745,0.8,0.92,0.5,0.5,0.66];   // share of the day since midnight (dusk and eclipse are searched for)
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
// one turn of the dial: the evening's day, the winter day whose eclipse is seen next, and the summer day after it
const cycles=[];
function cycle(n){
  while(cycles.length<=n){
    const eve=cycles.length?cycles[cycles.length-1].summer:{...OPENING},now=dayNumber(eve);
    let m={year:eve.year,month:eve.month},ecl=null,when=null;
    for(let i=0;i<64&&when===null;i++,m=nextMonth(m)){
      if(!(m.month&1))continue;
      for(const day of [15,16,17]){const d=dayNumber({...m,day});if(d<=now)continue;const t=deepest(d);if(t!==null){when=t;ecl={...m,day};break}}
    }
    if(when===null)throw new Error('no eclipse found');
    const s=nextMonth(ecl);cycles.push({eve,ecl,when,summer:{...s,day:16}});
  }
  return cycles[n];
}
// the evening moment when Tomah stands a little over the eastern water
function duskTime(day){
  let was=sky(day+0.76).tomah.altDeg;
  for(let f=0.77;f<0.97;f+=0.005){const s=sky(day+f).tomah;if(was<4&&s.altDeg>=4&&s.azDeg<180)return day+f;was=s.altDeg}
  return day+FRAC[1];
}
// the lake stands about 1.2 m (four feet) higher at the top of a day's tide than at the bottom
function tideAt(t,now){
  let lo=Infinity,hi=-Infinity;const d=Math.floor(t);
  for(let i=0;i<=24;i++){const h=sky(d+i/24).tide;lo=Math.min(lo,h);hi=Math.max(hi,h)}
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

const known=new Map();
export function skyState(step){
  step=Math.max(0,Math.floor(step)||0);
  let S=known.get(step);if(S)return S;
  const hour=step%6,c=cycle(Math.floor(step/6)),date=hour<3?c.eve:hour===3?c.ecl:c.summer,day=dayNumber(date);
  const t=hour===3?c.when:hour===1?duskTime(day):day+FRAC[hour],s=sky(t),of=frame(t),winter=!!(date.month&1),eclipse=s.eclipse;
  const bodies={};
  for(const id of ['kalon','tomah','tega','vando']){const b=s[id];bodies[id]={dir:dir(b.altDeg,b.azDeg),diamDeg:b.diamDeg,lit:b.lit??1,litDir:of(id)}}
  const glow=s.kalonGlow;
  // the eclipse of the middle of Son, the last winter month, has a name of its own
  const wedan=hour===3&&date.month===7?'The Wedan Eclipse\n':'';
  S={step,hour,name:HOUR_NAMES[hour],t,date:{...date},
    title:ordinal(date.day)+' day of '+SHORT[date.month]+', the '+(winter?'winter':'summer')+' month',small:wedan+quarterLine(t),year:yearLine(date.year),
    // dusk keeps the light of a sun only just down, while the moons are those of a little later
    sun:{el:hour===1?-7:s.gado.altDeg,az:s.gado.azDeg,diamDeg:s.gado.diamDeg},bodies,eclipse,kalonGlow:glow,winter,
    clouds:winter?0.3:0.58,
    mist:winter?[0,0.7,1,0.3,0,0][hour]:0,
    gush:hour===2?1:0,
    shade:Math.max(smoothstep(0,0.9,glow),eclipse),   // lantern shades: faddras burns too bright as Kalon ignites
    tide:tideAt(t,s.tide),
    night:[0,0.55,1,0.6*eclipse,0,0][hour],
    lamp:[0.5,0.85,1,0.9,0.08,0.12][hour],
  };
  known.set(step,S);return S;
}
export const epochYear=SETTINGS.epochYear;
