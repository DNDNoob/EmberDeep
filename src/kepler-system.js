// Kepler-47 orbital elements from Orosz et al. (2019), in AU, days, and solar masses.
// Phase and display tilt are chosen for the scene rather than tied to an observation epoch.
export const BINARY={
  a:0.08145,e:0.0288,period:7.4483648,phase:0.2,
  primaryMass:0.957,secondaryMass:0.342
};
export const PLANETS=[
  {id:'b',name:'Yuron',a:0.2877,e:0.021,period:49.4643,phase:0.4,tilt:0.04,radiusEarth:3.05},
  {id:'d',name:'Sollel',a:0.6992,e:0.024,period:187.366,phase:1.1,tilt:0.12,radiusEarth:7.04},
  {id:'c',name:'Obera',a:0.9638,e:0.044,period:303.227,phase:2.2,tilt:0.05,radiusEarth:4.65}
];
export const STARS=[
  {id:'A',name:'Mora',displayRadius:.055,color:0xfff1d2,flightRadius:.012},
  {id:'B',name:'Osi',displayRadius:.032,color:0xff8a45,flightRadius:.007}
];
export const PLANET_STYLES={
  b:{displayRadius:.022,color:0xb7c9d6,flightRadius:.017},
  d:{displayRadius:.034,color:0xe6d3ae,flightRadius:.027},
  c:{displayRadius:.026,color:0x9fd0bf,flightRadius:.022}
};
export const SOLLEL_RINGS={inner:1.6,outer:5.4,tilt:.5,color:0xd7c4a1};
export const OBERA_MOONS=[
  {id:'m0',name:'Obera I',orbit:4.4,size:.32,period:2.1,inclination:.3,color:0xf4efe4},
  {id:'m1',name:'Obera II',orbit:6.8,size:.24,period:5.4,inclination:.9,color:0x65aa7e},
  {id:'m2',name:'Obera III',orbit:9.6,size:.4,period:11.5,inclination:1.15,color:0xd4895c}
];
export const MIND_VAULT={a:.493,e:.018,period:110.93,phase:.9,tilt:.18};
export const KUIPER_BELT={a:1.18,e:.01,period:420,phase:.4,inner:1.06,outer:1.32};

export function moonOffset({orbit,period,inclination},day){
  const angle=day/period*Math.PI*2+inclination*2;
  return orbitalPosition([orbit*PLANET_STYLES.c.displayRadius,angle],inclination);
}

export function beltRocks(){
  let seed=47;
  const random=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return ((seed>>>0)%10000)/10000};
  return Array.from({length:200},()=>{
    const radius=KUIPER_BELT.inner+(KUIPER_BELT.outer-KUIPER_BELT.inner)*Math.sqrt(.12+.88*random());
    const angle=random()*Math.PI*2,height=(random()-.5)*.05,size=.004+random()*.008,spin=random()*6;
    const color=random()>.7?0xe8eef2:random()>.4?0xb7a898:0x7f8c96;
    return {radius,angle,height,size,spin,color};
  });
}

export function orbitPolar({a,e,period,phase},day){
  const mean=2*Math.PI*(day%period)/period+phase;
  let eccentric=mean;
  for(let i=0;i<6;i++)eccentric=mean+e*Math.sin(eccentric);
  const angle=Math.atan2(Math.sqrt(1-e*e)*Math.sin(eccentric),Math.cos(eccentric)-e);
  return [a*(1-e*Math.cos(eccentric)),angle];
}

export function binaryPolar(day){
  const [radius,angle]=orbitPolar(BINARY,day);
  const mass=BINARY.primaryMass+BINARY.secondaryMass;
  return [[radius*BINARY.secondaryMass/mass,angle+Math.PI],[radius*BINARY.primaryMass/mass,angle]];
}

export function orbitalPosition([radius,angle],tilt=0){
  const z=radius*Math.sin(angle);
  return [radius*Math.cos(angle),-Math.sin(tilt)*z,Math.cos(tilt)*z];
}
