// The map board beside the lobby's west hall: that side of the lobby seen from above, drawn from the real floor plan (src/lobby-plan.js), so it
// follows any change to the rooms. The board hangs on the west wall, so up on the map is straight ahead of the reader (west) and right is north.
// A small pixel-art parchment and rooms, scaled up without smoothing, with crisp lettering on top (docs/procedural-art.md, section 8).
import {ALCOVE,HALLWAY,MAP_BOARD,ORRERY_AT,ROOMS,SYSTEM_AI_AT,WEST_WALL} from '../lobby-plan.js';
import {mulberry32} from '../lib/rng.js';

const X0=-43.4,X1=-9.2,Z0=-13.2,Z1=15.3;                    // the part of the lobby on the map
export const LOBBY_MAP={w:Z1-Z0,h:X1-X0};                   // its shape: width runs north, height runs west
const BUNK={x0:-26.9,x1:WEST_WALL,z0:5.85,z1:11.45},HALL={x0:WEST_WALL,x1:X1+0.9,z0:-7,z1:14.9},ARCHIVE={x0:-17.65,x1:-13.05,z0:-12.4,z1:-7};
const PAPER=['#d9c595','#d0ba88','#e0cfa3','#c8b17d'],INK='#3b2a1d';
const TINT={workshop:['#8fb3a8','#83a79c'],trophies:['#d8a866','#cc9c5b'],pen:['#a9b36f','#9da764'],spare:['#b9ab90','#aea085']};

export function drawLobbyMap(px=26){                        // px: canvas pixels to a meter
  const W=Math.round(LOBBY_MAP.w*px),H=Math.round(LOBBY_MAP.h*px),art=document.createElement('canvas'),k=6;   // k: map pixels to a meter in the pixel layer
  art.width=Math.round(LOBBY_MAP.w*k);art.height=Math.round(LOBBY_MAP.h*k);
  const g=art.getContext('2d'),random=mulberry32(2356);
  for(let y=0;y<art.height;y++)for(let x=0;x<art.width;x++){
    const edge=Math.min(x,y,art.width-1-x,art.height-1-y),worn=edge<3+3*random();
    g.fillStyle=worn?'#ad9262':PAPER[random()<0.62?0:1+Math.floor(random()*3)];g.fillRect(x,y,1,1);
  }
  const u=(Z)=>(Z1-Z)*k,v=X=>(X-X0)*k;                      // north (-z) to the right, west (-x) up
  const room=({x0,x1,z0,z1},[a,b])=>{
    const l=Math.round(u(z1)),r=Math.round(u(z0)),t=Math.round(v(x0)),d=Math.round(v(x1));
    g.fillStyle=INK;g.fillRect(l-2,t-2,r-l+4,d-t+4);
    for(let y=t;y<d;y++)for(let x=l;x<r;x++){g.fillStyle=((x>>2)+(y>>2))%2?a:b;g.fillRect(x,y,1,1)}
  };
  const gap=(x0,x1,z0,z1,color)=>{g.fillStyle=color;g.fillRect(Math.round(u(z1)),Math.round(v(x0)),Math.round(u(z0))-Math.round(u(z1)),Math.round(v(x1))-Math.round(v(x0)))};
  room(ARCHIVE,['#a9a6c4','#9f9cba']);room(HALL,['#b3a8b4','#a99eab']);room(BUNK,['#c4a689','#b99b7f']);
  room(ALCOVE,['#b3a8b4','#a99eab']);room(HALLWAY,['#a8554a','#9f4d43']);
  for(const [id,r] of Object.entries(ROOMS))room(r,TINT[id]);
  // the ways through
  gap(WEST_WALL-0.7,WEST_WALL+0.7,HALLWAY.z0,HALLWAY.z1,'#a8554a');gap(WEST_WALL-0.7,WEST_WALL+0.7,ALCOVE.z0+0.3,ALCOVE.z1-0.3,'#aea3b0');
  gap(WEST_WALL-0.7,WEST_WALL+0.7,7.7,9.6,'#bfa184');gap(ARCHIVE.x0+0.4,ARCHIVE.x1-0.4,-7.7,-6.4,'#aea3b0');
  for(const [id,r] of Object.entries(ROOMS))gap(r.door.x0,r.door.x1,...(r.z1<0?[r.z1-0.2,HALLWAY.z0+0.2]:[HALLWAY.z1-0.2,r.z0+0.2]),TINT[id][0]);
  // the pen's ring and the orrery, as pixel circles
  const ring=(x,z,r,color)=>{g.fillStyle=color;for(let a=0;a<120;a++)g.fillRect(Math.round(u(z)+Math.cos(a/60*Math.PI)*r*k),Math.round(v(x)+Math.sin(a/60*Math.PI)*r*k),1,1)};
  const pen=ROOMS.pen;ring((pen.x0+pen.x1)/2,7.5,3.35,'#6b5a34');
  ring(ORRERY_AT.x,ORRERY_AT.z,1.34,'#6b4a2a');ring(ORRERY_AT.x,ORRERY_AT.z,0.7,'#a87a34');ring(ORRERY_AT.x,ORRERY_AT.z,0.15,'#e2b13c');

  g.fillStyle=INK;g.fillRect(Math.round(u(SYSTEM_AI_AT.z+1.9)),Math.round(v(WEST_WALL)),Math.round(3.8*k),4);
  g.fillStyle='#7f6bd0';g.fillRect(Math.round(u(SYSTEM_AI_AT.z+1.9))+1,Math.round(v(WEST_WALL))+1,Math.round(3.8*k)-2,2);

  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(art,0,0,W,H);
  const U=z=>(Z1-z)*px,V=x=>(x-X0)*px;
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  const write=(text,x,z,size,color=INK,turn=0,halo='#efe2bf')=>{
    c.save();c.translate(U(z),V(x));c.rotate(turn);c.font=`700 ${size*px}px Georgia, serif`;
    c.lineWidth=0.34*px;c.strokeStyle=halo;c.strokeText(text,0,0);c.fillStyle=color;c.fillText(text,0,0);c.restore();
  };
  const middle=r=>[(r.x0+r.x1)/2,(r.z0+r.z1)/2];
  {const [x,z]=middle(ROOMS.workshop);write('WORKSHOP',x-1.3,z,1.3);write('3D Fabricator',x+0.7,z,1.0);write('Room Builder',x+2.2,z,1.0)}
  {const [x,z]=middle(ROOMS.pen);write('CREATURE',x-0.8,z,1.35);write('PEN',x+0.8,z,1.35)}
  {const [x,z]=middle(ROOMS.trophies);write('TROPHIES',x,z-0.05,1.0,INK,-Math.PI/2)}
  {const [x,z]=middle(ROOMS.spare);write('Spare room',x,z,1.05)}
  {const [x,z]=middle(BUNK);write('Bunk',x-0.65,z,1.05);write('room',x+0.65,z,1.05)}
  write('WEST HALL',-31.5,0.5,1.35,'#fff0cf',-Math.PI/2,'#5e251f');
  write('Orrery',ORRERY_AT.x+2.6,ORRERY_AT.z,1.05);write('Door',-16,-9.9,1.05);write('Archive',-14.7,-9.9,1.05);
  write('System',WEST_WALL+1.75,SYSTEM_AI_AT.z,1.0);write('AI',WEST_WALL+2.9,SYSTEM_AI_AT.z,1.0);
  write('MAIN HALL',-12.4,3.6,1.5);
  // you are here: a red pin at the board's own place, and the way in
  {const x=U(MAP_BOARD.z),y=V(WEST_WALL+1.5),s=0.62*px;
    c.fillStyle='#b3261e';c.strokeStyle='#efe2bf';c.lineWidth=0.18*px;c.beginPath();c.arc(x,y,s,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#efe2bf';c.beginPath();c.arc(x,y,s*0.38,0,Math.PI*2);c.fill();
    write('You are here',WEST_WALL+3.2,MAP_BOARD.z,1.1,'#b3261e')}
  return canvas;
}
