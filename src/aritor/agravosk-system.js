// The Agravosk system: Gado (the sun), the Ari-Kalon pair, Tomah, and the far bodies, as fixed Kepler orbits.
// Numbers come from Andrew's Ari notes (AriClimate, AriCalendar, MoonTomah, AgravoskTryst); everything else is derived below
// with real gravity, and each derived number says where it came from. Same approach as the Kepler room (src/kepler-system.js):
// orbits are fixed ellipses, not an n-body run, so any date gives the same sky for every player in a party.
// Pure: no DOM, no Three.js. Distances in km, time in Ari days (one Ari day = 23.42 hours, sunrise to sunrise), angles in radians.
import {orbitPolar} from '../kepler-system.js';

const G=6.674e-11, M_EARTH=5.972e24, M_SUN=1.989e30, R_SUN_KM=695700, AU_KM=149597871, MOON_KM=1737.4, MOON_DIST_KM=384400, M_MOON=7.342e22;
const TAU=Math.PI*2;

// ---- From the notes
export const ARI_DAY_HOURS=23.42;               // "day length has increased from 22 hours exactly to 23.42 hours"
export const LARGE_YEAR=263.0231;               // "A large year is 263.0231 days, because of Tomah's longer orbit"
export const SMALL_YEAR=LARGE_YEAR/4;           // Kalon's cycle; notes round it to 65.75. Four of them fit the large year exactly.
export const CALENDAR_YEAR=263;                 // 8 months of 32 days, plus the 7 days between summer and winter months (below)
export const RELUCTANCE=LARGE_YEAR-CALENDAR_YEAR; // 0.0231 day = 33 minutes a year: "Kalon's Reluctance"

// ---- Settings (change these, the rest follows)
export const SETTINGS={
  ari:{radiusKm:6371,density:5514},             // Earth-like; Kalon's size in the sky barely depends on these (see kalonAngularDiameter)
  kalon:{radiusKm:6371,density:5514},           // "Tomah ... only 25% the size of Ari or Kalon": Ari and Kalon are twins
  tomah:{radiusKm:1593,density:3340},           // 25% of Ari, Moon-like rock (its wiverrock core ignored)
  gado:{mass:0.87,radius:0.88,luminosity:0.57,tempK:5250}, // in Suns; picked so Ari gets Earth's sunlight (see gadoSunlight)
  ariOrbitE:0.017, kalonInclinationDeg:0.15, tomahInclinationDeg:1.2,
  aritorLatitudeDeg:30, aritorLongitude:0,      // where on Ari the city sits; longitude only shifts the clock
  epochYear:3853                                // I.T. year whose calendar lines up exactly with the sky (Book 1)
};

// ---- Derived orbit sizes (Kepler's third law)
const secs=d=>d*ARI_DAY_HOURS*3600;
const massOf=({radiusKm,density})=>4/3*Math.PI*(radiusKm*1e3)**3*density;
export const MASS={ari:massOf(SETTINGS.ari),kalon:massOf(SETTINGS.kalon),tomah:massOf(SETTINGS.tomah),gado:SETTINGS.gado.mass*M_SUN};
const keplerA=(mass,periodDays)=>Math.cbrt(G*mass*secs(periodDays)**2/(TAU*TAU))/1e3;   // km
// Sidereal periods from the synodic ones the notes give (what people on Ari see)
export const KALON_SIDEREAL=1/(1/SMALL_YEAR+1/LARGE_YEAR);  // 52.6 days: Ari and Kalon circling each other
export const TOMAH_SIDEREAL=1/(1/LARGE_YEAR+1/LARGE_YEAR);   // 131.5 days: Tomah's quarter-by-quarter table needs one lap of Gado's sky per large year
const pairMass=MASS.ari+MASS.kalon;
export const ORBITS={
  pair:{a:keplerA(MASS.gado+pairMass,LARGE_YEAR),e:SETTINGS.ariOrbitE,period:LARGE_YEAR,phase:0},
  ariKalon:{a:keplerA(pairMass,KALON_SIDEREAL),e:0,period:KALON_SIDEREAL,phase:0},
  tomah:{a:keplerA(pairMass+MASS.tomah,TOMAH_SIDEREAL),e:0.01,period:TOMAH_SIDEREAL,phase:0}
};
// Far bodies, for the night sky only (positions are rough on purpose)
export const FAR=[
  {id:'kagasti',name:'Kagasti',a:ORBITS.pair.a,e:SETTINGS.ariOrbitE,period:LARGE_YEAR,phase:Math.PI,hidden:true}, // always behind Gado
  {id:'tega',name:'Tega',a:1.62*AU_KM,e:0.03,period:LARGE_YEAR*Math.pow(1.62*AU_KM/ORBITS.pair.a,1.5),phase:2.1,radiusKm:66000,ringOuterKm:170000},
  {id:'vando',name:'Vando',a:120*AU_KM,e:0.2,period:LARGE_YEAR*Math.pow(120*AU_KM/ORBITS.pair.a,1.5)/Math.sqrt(1+0.6/SETTINGS.gado.mass),phase:4.0,radiusKm:7000,star:true}
];

// ---- Phases: line the sky up with the calendar in the epoch year
// Kalon is opposite Gado in the middle of each summer month and in front of Gado in the middle of each winter month.
// Tomah: 90 deg from Gado mid first quarter (moving away), 180 mid second, 270 mid third, 0 mid fourth.
const QUARTER_GAPS=[2,2,1,2];                    // days between the summer and winter month of each quarter (66+66+65+66 = 263)
const QUARTER_LEN=QUARTER_GAPS.map(g=>64+g);

// ---- Calendar
export const MONTHS=['Ada Aria','Gan Kalona','Rom Tegan','Sufin Frayan','Yad Jadan','Raska Kagastia','Raba Gadon','Son Vandon'];
export const QUARTERS=['Luvagad','Dowan','Betroc','Wedan'];
// A Reluctance Day is added at the end of a year whenever Kalon has slipped half a day: about every 43 years.
const leapsBefore=y=>Math.floor((y-SETTINGS.epochYear)*RELUCTANCE+0.5);
export const yearLength=y=>CALENDAR_YEAR+leapsBefore(y+1)-leapsBefore(y);
const yearStart=y=>(y-SETTINGS.epochYear)*CALENDAR_YEAR+leapsBefore(y);   // Ari day number of 1 Ada Aria, year y; epoch year starts at 0

// date: {year, month (0-7), day (1-32)} or {year, quarter, between: 1|2} for the days between months, or {year, reluctance:true}
export function dayNumber({year,month,day,between}){
  let t=yearStart(year);
  const q=month>>1;
  for(let i=0;i<q;i++)t+=QUARTER_LEN[i];
  if(between)return t+32+between-1;
  return t+(month&1?32+QUARTER_GAPS[q]:0)+day-1;
}
export function dateOf(t){
  const d=Math.floor(t);
  let year=SETTINGS.epochYear+Math.floor(d/CALENDAR_YEAR)+1;
  while(yearStart(year)>d)year--;
  let k=d-yearStart(year);
  for(let q=0;q<4;q++){
    if(k<QUARTER_LEN[q]){
      if(k<32)return {year,quarter:q,month:2*q,day:k+1,name:MONTHS[2*q],winter:false};
      if(k<32+QUARTER_GAPS[q])return {year,quarter:q,between:k-31,name:'Kalon\u2019s Day '+(k-31)};
      return {year,quarter:q,month:2*q+1,day:k-31-QUARTER_GAPS[q],name:MONTHS[2*q+1],winter:true};
    }
    k-=QUARTER_LEN[q];
  }
  return {year,reluctance:true,name:'Reluctance Day'};
}
// "In the Third Millennium, Eighth Century, and Fifty-Third Year from the Immortalis Treaty (I.T.)"
const ORD=['','First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth'];
const ORD_TEENS=['Tenth','Eleventh','Twelfth','Thirteenth','Fourteenth','Fifteenth','Sixteenth','Seventeenth','Eighteenth','Nineteenth'];
const TENS=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
const TENS_ORD=['','','Twentieth','Thirtieth','Fortieth','Fiftieth','Sixtieth','Seventieth','Eightieth','Ninetieth'];
function ordinal(n){
  if(n<10)return ORD[n]||'Zeroth';
  if(n<20)return ORD_TEENS[n-10];
  return n%10?TENS[Math.floor(n/10)]+'-'+ORD[n%10]:TENS_ORD[Math.floor(n/10)];
}
export function yearLine(year){
  const m=Math.floor(year/1000),c=Math.floor(year%1000/100),y=year%100;   // 3854 = Third Millennium, Eighth Century, 54th Year
  return 'In the '+ordinal(m)+' Millennium, '+ordinal(c)+' Century, and '+ordinal(y)+' Year from the Immortalis Treaty (I.T.)';
}
// what each quarter is called in love's order, and the line under the floating date
export const QUARTER_MEANINGS=['Love at first Sight','The Dowry','Betrothal','Wedding'];
export function quarterLine(t){const d=dateOf(t);if(d.quarter===undefined)return '';const q=QUARTERS[d.quarter];if(d.month===undefined)return 'in '+q;if(d.day===1&&!d.winter)return q+' begins';return 'the '+(d.winter?'winter':'summer')+' month of '+q;}
export function dateLine(t){
  const d=dateOf(t);
  const ord=n=>n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th');
  if(d.month!==undefined)return 'The '+ord(d.day)+' of '+d.name;
  return d.name;
}

// ---- Positions (km, Gado at the origin, Ari's equator = the orbital plane, since Ari has no axial tilt)
function inPlane([r,ang],incl=0,node=0){
  const x=r*Math.cos(ang),y=r*Math.sin(ang);
  return [x*Math.cos(node)-y*Math.sin(node)*Math.cos(incl),x*Math.sin(node)+y*Math.cos(node)*Math.cos(incl),y*Math.sin(incl)];
}
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(a[0],a[1],a[2]);

// mid-winter of the first quarter, epoch year: Kalon dead ahead of Gado there
const T_CONJ=32+QUARTER_GAPS[0]+15.5;
// mid first quarter: Tomah 90 deg ahead of Gado's direction
const T_TOMAH90=QUARTER_LEN[0]/2;

export function positions(t){
  const pairPolar=orbitPolar(ORBITS.pair,t);
  const bary=inPlane(pairPolar);
  const sunAngle=pairPolar[1]+Math.PI;                     // direction from the pair to Gado
  // Kalon's angle around the pair: in front of Gado (toward it) at each mid-winter
  const kAng=sunAngle+TAU*(t-T_CONJ)/SMALL_YEAR;            // synodic: tracks Gado's direction
  const node=TAU*t/(LARGE_YEAR*18.6);                       // Kalon's tilted orbit turns slowly (18.6 years), so the eclipse path moves
  const kDir=inPlane([1,kAng-node],SETTINGS.kalonInclinationDeg*Math.PI/180,node);
  const kalon=add(bary,mul(kDir,ORBITS.ariKalon.a*MASS.ari/pairMass));
  const ari=add(bary,mul(kDir,-ORBITS.ariKalon.a*MASS.kalon/pairMass));
  const tAng=sunAngle+Math.PI/2+TAU*(t-T_TOMAH90)/LARGE_YEAR;
  const tomah=add(bary,inPlane([ORBITS.tomah.a,tAng-1.0],SETTINGS.tomahInclinationDeg*Math.PI/180,1.0));
  const far={};
  for(const b of FAR)far[b.id]=inPlane(orbitPolar(b,t));
  return {gado:[0,0,0],bary,ari,kalon,tomah,...far};
}

// ---- What someone standing in Aritor sees
// localHours: 0..ARI_DAY_HOURS, noon = Gado highest. Returns altitude/azimuth (deg), angular diameter (deg) and more per body.
function overlapFraction(rSun,rOcc,d){                       // share of the sun's disc covered by a disc of radius rOcc at distance d
  if(d>=rSun+rOcc)return 0;
  if(d<=Math.abs(rOcc-rSun))return rOcc>=rSun?1:(rOcc*rOcc)/(rSun*rSun);
  const a=rSun*rSun*Math.acos((d*d+rSun*rSun-rOcc*rOcc)/(2*d*rSun))+rOcc*rOcc*Math.acos((d*d+rOcc*rOcc-rSun*rSun)/(2*d*rOcc))
    -0.5*Math.sqrt((-d+rSun+rOcc)*(d+rSun-rOcc)*(d-rSun+rOcc)*(d+rSun+rOcc));
  return a/(Math.PI*rSun*rSun);
}
export function skyAt(t,{latDeg=SETTINGS.aritorLatitudeDeg}={}){
  const P=positions(t), lat=latDeg*Math.PI/180;
  const toSun=sub(P.gado,P.ari), sunAng=Math.atan2(toSun[1],toSun[0]);
  const frac=((t%1)+1)%1;                                    // fraction of the Ari day since midnight
  const lon=sunAng+TAU*(frac-0.5);                           // the city faces Gado at noon
  const up=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
  const east=[-Math.sin(lon),Math.cos(lon),0];
  const north=[-Math.sin(lat)*Math.cos(lon),-Math.sin(lat)*Math.sin(lon),Math.cos(lat)];
  const here=add(P.ari,mul(up,SETTINGS.ari.radiusKm));
  const radius={gado:SETTINGS.gado.radius*R_SUN_KM,kalon:SETTINGS.kalon.radiusKm,tomah:SETTINGS.tomah.radiusKm,
    tega:FAR[1].radiusKm,vando:FAR[2].radiusKm,kagasti:SETTINGS.ari.radiusKm};
  const out={};
  for(const id of ['gado','kalon','tomah','tega','vando','kagasti']){
    const v=sub(P[id],here),dist=len(v),dir=mul(v,1/dist);
    const alt=Math.asin(dot(dir,up)),az=Math.atan2(dot(dir,east),dot(dir,north));
    const body={dir,dist,altDeg:alt*180/Math.PI,azDeg:((az*180/Math.PI)+360)%360,diamDeg:2*Math.atan(radius[id]/dist)*180/Math.PI};
    if(id!=='gado'&&id!=='vando'){                           // how much of the face we see lit
      const toG=sub(P.gado,P[id]),toU=mul(v,-1);
      body.lit=(1+dot(toG,toU)/(len(toG)*len(toU)))/2;
    }
    out[id]=body;
  }
  const sep=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a.dir,b.dir))))*180/Math.PI;
  out.kalon.fromGadoDeg=sep(out.kalon,out.gado);
  out.tomah.fromGadoDeg=sep(out.tomah,out.gado);
  const eclipse=Math.max(overlapFraction(out.gado.diamDeg/2,out.kalon.diamDeg/2,out.kalon.fromGadoDeg),
    overlapFraction(out.gado.diamDeg/2,out.tomah.diamDeg/2,out.tomah.fromGadoDeg));
  out.eclipse=eclipse;                                       // 0..1 of Gado's disc covered
  out.daylight=Math.max(0,Math.sin(out.gado.altDeg*Math.PI/180))*(1-eclipse);
  out.kalonGlow=kalonIgnition(t);
  out.tide=tideIndex(P,here);
  out.date=dateOf(t);
  return out;
}

// Kalon "ignites once per small year, when it is closer to the sun": strongest at the mid-winter eclipse, over about five days
export function kalonIgnition(t){
  const x=((t-T_CONJ)%SMALL_YEAR+SMALL_YEAR*1.5)%SMALL_YEAR-SMALL_YEAR/2;
  return Math.exp(-((x/2.2)**2));
}

// Tide-raising pull at the observer, in units of the Moon's pull on Earth's oceans (1 = Earth's Moon)
function tideIndex(P,here){
  const unit=M_MOON/MOON_DIST_KM**3;
  let h=0;
  for(const [id,m] of [['kalon',MASS.kalon],['tomah',MASS.tomah],['gado',MASS.gado]]){
    const v=sub(P[id],here),d=len(v);
    const c=dot(mul(v,1/d),mul(sub(here,P.ari),1/SETTINGS.ari.radiusKm));
    h+=m/d**3*(3*c*c-1)/2;
  }
  return h/unit;
}

// ---- Handy numbers for the write-up and the tests
export function summary(){
  const aAK=ORBITS.ariKalon.a, aB=ORBITS.pair.a;
  const kalonDiam=2*Math.atan(SETTINGS.kalon.radiusKm/aAK)*180/Math.PI;
  const gadoDiam=2*Math.atan(SETTINGS.gado.radius*R_SUN_KM/aB)*180/Math.PI;
  const moonDiam=2*Math.atan(MOON_KM/MOON_DIST_KM)*180/Math.PI;
  const tomahNear=ORBITS.tomah.a-aAK/2, tomahFar=ORBITS.tomah.a+aAK/2;
  const hill=aB*Math.cbrt(pairMass/(3*MASS.gado));
  return {
    kalonSiderealDays:KALON_SIDEREAL, tomahSiderealDays:TOMAH_SIDEREAL,
    ariKalonGapKm:aAK, gadoDistanceKm:aB, gadoDistanceAU:aB/AU_KM, tomahOrbitKm:ORBITS.tomah.a,
    kalonDiamDeg:kalonDiam, gadoDiamDeg:gadoDiam, moonDiamDeg:moonDiam,
    kalonVsMoon:kalonDiam/moonDiam, kalonVsGado:kalonDiam/gadoDiam,
    tomahDiamDeg:[2*Math.atan(SETTINGS.tomah.radiusKm/tomahFar)*180/Math.PI,2*Math.atan(SETTINGS.tomah.radiusKm/tomahNear)*180/Math.PI],
    sunlightVsEarth:SETTINGS.gado.luminosity/(aB/AU_KM)**2,
    reluctanceMinutesPerYear:RELUCTANCE*ARI_DAY_HOURS*60,
    kalonTideVsMoon:(MASS.kalon/aAK**3)/(M_MOON/MOON_DIST_KM**3),
    gadoTideVsMoon:(MASS.gado/aB**3)/(M_MOON/MOON_DIST_KM**3),
    hillRadiusKm:hill, kalonGapOverHill:aAK/hill, tomahOverHill:ORBITS.tomah.a/hill,
    kalonDriftDegPerHour:360/SMALL_YEAR/ARI_DAY_HOURS
  };
}
