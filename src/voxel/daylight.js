// Day and night in a voxel world (docs/voxel.md, "Day and night"): what the time is, where the sun and moon are, how strong the sun is for drying,
// and the colors of the sky at any hour. The clock is just seconds since arrival; whoever leads a shared visit owns it (share.js). Pure data: runs
// in Node, the sky itself is the `voxel-sky` model.
import {clamp,smoothstep} from '../lib/math.js';

export const DAY=600;            // seconds in a whole day and night
export const START_HOUR=8;       // you arrive in the morning
export const RISE=5.5,SET=19.5;
export const hourAt=clock=>((START_HOUR+clock*24/DAY)%24+24)%24;
export const clockAt=(hour,day=0)=>(day+((hour-START_HOUR+24)%24)/24)*DAY;   // the first time it is `hour` (plus `day` days)

const isDay=h=>h>=RISE&&h<SET;
// height of the sun above the horizon, -1..1 (1: straight up, which it never quite gets to)
export const elevation=h=>isDay(h)?Math.sin(Math.PI*(h-RISE)/(SET-RISE)):-Math.sin(Math.PI*((h-SET+24)%24)/(24-SET+RISE));
// how hard the sun dries things: nothing at night, most at noon
export const sunStrength=clock=>Math.max(0,elevation(hourAt(clock)));
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l)};
// toward the sun: rises in the east (+x), passes through the south (+z), sets in the west; the moon crosses the north, where the far door is
export function sunDir(h){
  const a=Math.PI*((h-RISE+24)%24)/(SET-RISE);
  return isDay(h)?unit([Math.cos(a),Math.sin(a)*0.85,Math.sin(a)*0.5]):unit([Math.cos(a),elevation(h),Math.sin(Math.PI*(h-SET+24)%24/10)*0.3]);
}
export function moonDir(h){
  const a=Math.PI*((h-SET+24)%24)/(24-SET+RISE);
  return unit([Math.cos(a)*0.55,Math.sin(a)*0.5,-0.75]);
}

// hour, sky overhead, sky at the horizon (and the fog), the light from above and its strength, the sky fill, the ground fill and theirs, the fill
// from behind, the stars
const KEYS=[
  [0,0x060a1c,0x18223f,0x93a8e8,0.62,0x45588c,0x242430,0.95,0.2,1],
  [4.3,0x060a1c,0x18223f,0x93a8e8,0.62,0x45588c,0x242430,0.95,0.2,1],
  [5.6,0x333e6c,0xd98a70,0xff9c5c,0.5,0x8a86aa,0x4a3a34,0.95,0.3,0.3],
  [7,0x5a94d6,0xe8ceaa,0xffd9a0,1.6,0xcfdef8,0x8a7258,1.25,0.6,0],
  [8.5,0x6eaeea,0xacd2f0,0xfff0cc,1.9,0xd4e9ff,0x9a8260,1.45,0.85,0],
  [12.5,0x4592e4,0xa8d4f6,0xfffaf0,2.15,0xdcedff,0xa08a68,1.55,0.9,0],
  [16.5,0x659fdc,0xc8d8e8,0xffe4b0,1.85,0xd4e2f8,0x9a7e5c,1.35,0.75,0],
  [18.6,0x45538e,0xf59a56,0xff8a3a,1.45,0xb49ab4,0x5e4238,1.1,0.4,0],
  [19.6,0x262a5a,0xb05872,0xff6a40,0.35,0x6c5c8c,0x32262c,0.95,0.25,0.25],
  [21,0x060a1c,0x18223f,0x93a8e8,0.62,0x45588c,0x242430,0.95,0.2,1],
  [24,0x060a1c,0x18223f,0x93a8e8,0.62,0x45588c,0x242430,0.95,0.2,1],
];
const mixHex=(a,b,t)=>{let out=0;for(const s of [16,8,0])out|=Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s;return out};
// everything about the sky at `hour`. `light` is the sun by day and the moon by night, faded out as it crosses the horizon.
export function skyAt(hour){
  let k=1;
  while(k<KEYS.length-1&&KEYS[k][0]<hour)k++;
  const a=KEYS[k-1],b=KEYS[k],t=clamp((hour-a[0])/(b[0]-a[0]),0,1),c=i=>mixHex(a[i],b[i],t),n=i=>a[i]+(b[i]-a[i])*t;
  const e=elevation(hour),sun=sunDir(hour),moon=moonDir(hour);
  return{hour,top:c(1),horizon:c(2),lightColor:c(3),lightInt:n(4)*(0.25+0.75*smoothstep(0,0.12,Math.abs(e))),lightDir:e>0?sun:moon,
    hemiSky:c(5),hemiGround:c(6),hemiInt:n(7),fillInt:n(8),stars:n(9),sun:e>-0.06?sun:null,moon:e<0.06?moon:null,night:1-smoothstep(-0.05,0.3,e)};
}
