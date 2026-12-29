// Aritor's numbers, in one place. World frame: meters, x east, z south, y 0 = the lake at mean level (docs/aritor.md).
export const SEED=7;   // every visit is to the same city
export const CELL=4,CHUNK=128,CHUNKS=60,N=1920;
export const WORLD={x0:-4352,z0:-3584,size:7680};
// a pixel of the traced map to meters
export const mapX=px=>(px-1070)*4,mapZ=py=>(py-760)*4;
// Chunks. The city's own are 0..CHUNKS*CHUNKS-1; the country beyond its square (country/) carries on the same 128 m lattice, west and south
// of it, with the numbers after them. chunkIJ takes steps of the lattice from the city's corner (they may be negative) and answers -1 where
// there is nothing; chunkI and chunkJ are the way back.
export const LAND={i0:-118,j0:-13,w:136,h:150,cell:16,nx:1088,nz:1200};LAND.x0=WORLD.x0+LAND.i0*CHUNK;LAND.z0=WORLD.z0+LAND.j0*CHUNK;LAND.x1=LAND.x0+LAND.nx*LAND.cell;LAND.z1=LAND.z0+LAND.nz*LAND.cell;
export const CITY_CHUNKS=CHUNKS*CHUNKS,ALL_CHUNKS=CITY_CHUNKS+LAND.w*LAND.h;
export const chunkIJ=(i,j)=>i>=0&&j>=0&&i<CHUNKS&&j<CHUNKS?j*CHUNKS+i:(i-=LAND.i0,j-=LAND.j0,i<0||j<0||i>=LAND.w||j>=LAND.h?-1:CITY_CHUNKS+j*LAND.w+i);
export const chunkI=c=>c<CITY_CHUNKS?c%CHUNKS:(c-CITY_CHUNKS)%LAND.w+LAND.i0,chunkJ=c=>c<CITY_CHUNKS?c/CHUNKS|0:((c-CITY_CHUNKS)/LAND.w|0)+LAND.j0;
export const chunkX=c=>WORLD.x0+chunkI(c)*CHUNK,chunkZ=c=>WORLD.z0+chunkJ(c)*CHUNK;
export const chunkAt=(x,z)=>chunkIJ(Math.floor((x-WORLD.x0)/CHUNK),Math.floor((z-WORLD.z0)/CHUNK));
export const inCity=(x,z)=>x>=WORLD.x0&&z>=WORLD.z0&&x<WORLD.x0+WORLD.size&&z<WORLD.z0+WORLD.size;

// the visit opens on this day (Andrew, Dec 24: arrive at sunset on the 17th of Sufin, the day after that month's eclipse; Oboras's tide walk
// is at sunset on the 18th, so it is the second evening)
export const OPENING={year:3853,month:3,day:17};
export const FOREWORD='Where reality melds with the void and the future commands the past.';

// near/mid: how far each level of the city reaches in meters; build: milliseconds a frame for streaming; keep: chunks held in memory; crowd: walkers near the player, full: how many people at once are drawn in full detail
export const QUALITY={
  low:{pano:[2048,512],steps:40,noise:64,tex:512,shadow:1024,fft:128,ssr:0,ao:false,shaft:8,scale:0.75,taps:5,plants:0.35,near:150,mid:500,build:1.5,keep:40,crowd:14,full:2,levels:9},
  medium:{pano:[4096,1024],steps:60,noise:96,tex:1024,shadow:2048,fft:128,ssr:14,ao:true,shaft:12,scale:0.85,taps:8,plants:0.65,near:190,mid:900,build:2.5,keep:70,crowd:32,full:2,levels:10},
  high:{pano:[8192,1536],steps:90,noise:128,tex:1024,shadow:2048,fft:256,ssr:24,ao:true,shaft:16,scale:1,taps:11,plants:1,near:220,mid:1200,build:2.8,keep:70,crowd:55,full:3,levels:10},
};

// the city's clock: one Ari day (23.42 hours) goes by in this many real minutes spent there (docs/aritor.md "The running clock")
export const DAY_MINUTES=30;

// how much of the crowd is out at each named hour: Sunset, Dusk, Night (only the watch), Eclipse, Midday, Late afternoon, Morning
export const CROWD_BY_HOUR=[1,0.65,0.04,0.55,0.85,1,0.7];

// style defaults the book leaves open (linear albedo)
export const PALETTE={
  marble:[[0.74,0.71,0.65],[0.70,0.64,0.55],[0.78,0.76,0.73]],
  plaster:[[0.62,0.50,0.35],[0.56,0.42,0.28],[0.66,0.57,0.44],[0.50,0.36,0.25],[0.60,0.53,0.43]],
  stone:[[0.42,0.36,0.28],[0.36,0.32,0.27],[0.47,0.39,0.28]],
  slum:[[0.30,0.22,0.15],[0.36,0.27,0.18],[0.25,0.20,0.15]],
  roof:[[0.42,0.13,0.055],[0.36,0.115,0.055],[0.47,0.17,0.075],[0.30,0.12,0.075]],
  lead:[[0.21,0.24,0.31],[0.25,0.27,0.33]],
  timber:[[0.16,0.10,0.055],[0.22,0.14,0.08]],
  gadinium:[0.86,0.68,0.33],wiver:[0.28,0.40,0.55],faddras:[1.0,0.16,0.07],lamplight:[1.0,0.36,0.14],   // the light it throws: a faint warm red, not the metal's own
  kosh:[[0.45,0.03,0.035],[0.05,0.10,0.36],[0.62,0.42,0.06]],
};

// the market's coins (docs/aritor-trade.md): setil for a gem, setil to get one back, and how many gems may be got back in one visit
export const GEM_SETIL=8,GEM_BACK=10,GEMS_A_VISIT=8;
