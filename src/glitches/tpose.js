// Rigid Figure: a stiff figure, arms out, sliding and always turned to you. Look away and it is gone. The pale variant (the Frozen Frame's
// aftermath and the Repeating Hall's last pass) is the same figure, still, in the colors of a bad texture.
import {corridor,drift28} from './art.js';

// kind: 'tpose' (slides toward you, colored like a friend) or 'pale' (stands still)
export function spawnFigure(c,kind){
  const {P,MP,GL}=c;
  const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);let spot=null;
  for(let d=2.6;d<6.5;d+=0.25){const x=P.x+fx*d,z=P.z+fz*d;if(c.solidAt(x,z)||c.blocked(x,z))break;if(d>=3.2)spot=[x,z]}
  if(!spot)return false;
  let col;
  const L=MP.on?c.mpAlive():[];
  if(kind==='pale')col=[0.92,0.9,0.84];
  else if(L.length)col=L[(Math.random()*L.length)|0].col;
  else col=c.MP_COLS[c.hashStr(c.myName())%c.MP_COLS.length];
  GL.figs.push({kind,x:spot[0],z:spot[1],sx:spot[0],sz:spot[1],yaw:0,col,t:0,seen:0,away:0,tick:0});
  if(kind==='tpose')c.noise(0.3,0.05,4200,3);
  return true;
}

export default {
  id:'tpose',
  name:'Rigid Figure',
  director:{order:3,weight:2},
  start:c=>spawnFigure(c,'tpose'),
  busy:c=>c.GL.figs.some(f=>f.kind!=='song'),
  order:{tick:3,draw:1},
  tick(c,dt){
    const {GL,P}=c;
    for(const f of GL.figs){
      if(f.kind==='song')continue;   // the Child's Song singer is song.js's
      f.t+=dt;
      const dx=P.x-f.x,dz=P.z-f.z,d=Math.hypot(dx,dz),fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);
      const inView=d<12&&(-dx*fx-dz*fz)/Math.max(d,0.01)>0.6&&c.los(P.x,P.z,f.x,f.z);
      if(inView){f.seen+=dt;f.away=0}else f.away+=dt;
      // moves and turns in jerky steps, as if its updates arrive late
      f.tick-=dt;
      if(f.tick<=0){f.tick=0.16;f.yaw=Math.atan2(dz,dx);
        if(f.kind==='tpose'&&d>1.4){const k=0.5*0.16/d,nx=f.x+dx*k,nz=f.z+dz*k;if(!c.blocked(nx,nz)){f.sx=nx;f.sz=nz}}}
      f.x=f.sx;f.z=f.sz;
      if((f.seen>0.2&&f.away>0.3)||f.away>4||f.t>14){f.dead=true}
      else if(d<1.35){f.dead=true;c.noise(0.25,0.06,1700,0.7)}
    }
    GL.figs=GL.figs.filter(f=>!f.dead);
  },
  end(c){c.GL.figs=[]},
  draw(c,t){for(const f of c.GL.figs)if(f.kind!=='song')c.drawTpose(f,t)},
  archive:{
    clip:'src/art/glitches/tpose.webm',
    animation(f){corridor(f,{drift:drift28(f.tick),figure:'stiff'})},
  },
};
