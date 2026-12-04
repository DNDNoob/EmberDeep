// Rubber Band: snapped back like a lag spike, and the second time (Fast Forward, rubberfwd.js), snapped forward. Friends see a copy of you
// left standing where you were, torch flame stuck mid-flicker (net 'rb', sent as {k:'gl',w:'rb'}).
import {glOpen,glTrapAt} from './util.js';
import {corridor,drift28} from './art.js';

export function rubberStart(c,fwd){
  const {GL,P,F,MP}=c;
  if(GL.hist.length<25)return false;
  let dest=null;
  if(fwd){
    // somewhere you have not been yet, a fair walk away, with nothing waiting there
    const C=[];
    for(let y=1;y<F.H-1;y++)for(let x=1;x<F.W-1;x++){
      const d=F.dist[y*F.W+x];if(d<10||d>26||!glOpen(c,x,y)||F.seen[y*F.W+x]||glTrapAt(c,x,y))continue;
      if((x===F.exit.tx&&y===F.exit.ty)||F.shades.some(s=>Math.hypot(s.x-x-0.5,s.z-y-0.5)<6))continue;
      C.push([x+0.5,y+0.5]);
    }
    if(!C.length)return false;
    dest=C[(Math.random()*C.length)|0];
  }
  GL.rbN++;
  GL.rb={t:0,fwd,dest,from:[P.x,P.z,P.yaw],a:GL.hist[GL.hist.length-6],b:GL.hist[GL.hist.length-13],stage:0};
  c.net(MP.on?`Reconnecting to ${c.myName()}…`:'Reconnecting…',fwd?1.2:1.7);
  return true;
}
// friends see a copy of you left standing where you were, torch flame stuck mid-flicker
function tellRoom(c,from){if(c.MP.on&&!c.P.unseen)c.mpSend({k:'gl',w:'rb',d:c.R.depth,x:c.r2(from[0]),z:c.r2(from[1]),yaw:c.r2(from[2])})}
// what the Archive stores when it records this glitch: the plan, so the playback replays the same snap
export function rubberRecord(c){
  const rubber=structuredClone(c.GL.rb);
  return {id:rubber?.fwd?'rubberfwd':'rubber',data:{rubber}};
}

export default {
  id:'rubber',
  name:'Rubber Band',
  director:{order:1,weight:3},
  start:c=>rubberStart(c,c.GL.rbN%2===1),
  busy:c=>!!c.GL.rb,
  record:rubberRecord,
  restore(c,snap){
    if(!snap?.rubber)return;
    c.GL.rb=structuredClone(snap.rubber);
    c.net('Reconnecting…',c.GL.rb.fwd?1.2:1.7);
    return true;
  },
  tick(c,dt){
    const {GL,P}=c,B=GL.rb;if(!B)return;
    B.t+=dt;
    const snap=(x,z,yaw)=>{if(c.blocked(x,z))return;P.x=x;P.z=z;if(yaw!==undefined)P.yaw=yaw;P.vx=P.vz=0;c.onTileChange()};
    if(!B.fwd){
      if(B.stage===0&&B.t>0.22){B.stage=1;snap(B.a[0],B.a[1])}
      else if(B.stage===1&&B.t>0.5){B.stage=2;snap(B.b[0],B.b[1])}
      else if(B.stage===2&&B.t>0.62){B.stage=3;snap(B.a[0],B.a[1])}
      else if(B.stage===3&&B.t>0.75){B.stage=4;snap(B.b[0],B.b[1]);tellRoom(c,B.from);GL.rb=null}
      return;
    }
    if(B.stage===0&&B.t>0.35){
      B.stage=1;snap(B.dest[0],B.dest[1]);tellRoom(c,B.from);
      // your own footsteps carry on from where you were
      for(let i=0;i<6;i++)setTimeout(()=>{if(c.state!=='play'||!c.ac)return;c.noise(0.12,0.06*(1-i/7),c.F.back?120:240+Math.random()*80,1)},420+i*480);
      GL.rb=null;
    }
  },
  // the copies left behind age out, or vanish when you come close
  late(c,dt){
    const {GL,P}=c;
    for(const g of GL.ghosts){g.t-=dt;if(Math.hypot(g.x-P.x,g.z-P.z)<1.8)g.t=Math.min(g.t,0.05)}
    GL.ghosts=GL.ghosts.filter(g=>g.t>0);
  },
  end(c){const {GL}=c;GL.rb=null;GL.ghosts=[]},
  order:{tick:1,late:1,draw:3},   // hook order: see hooked() in index.js
  draw(c,t,ex,ez,fwx,fwz){
    // the copy of a friend left behind by a rubber band, flame frozen mid-flicker
    for(const g of c.GL.ghosts){
      if((g.x-ex)**2+(g.z-ez)**2>18*18||(g.x-ex)*fwx+(g.z-ez)*fwz<-1.5)continue;
      const q=c.drawPlayer({id:g.id,col:g.col,rx:g.x,rz:g.z,ry:0,ryaw:g.yaw,rpitch:0,spd:0,walk:0},1.234).torch;
      c.spr(q[0],q[1]+0.02,q[2],0.07,0.12,11,1.0,0.6,0.2,1,1);c.spr(q[0],q[1],q[2],0.5,0.5,7,1.0,0.5,0.15,0.25,1);
    }
  },
  net:{
    rb(c,m,p){
      if(m.d===c.R.depth&&c.state!=='title'&&c.state!=='dead'&&isFinite(+m.x)&&isFinite(+m.z))
        c.GL.ghosts.push({x:+m.x,z:+m.z,yaw:+m.yaw||0,col:p.col,id:p.id,t:7+Math.random()*3});
    },
  },
  archive:{
    clip:'src/art/glitches/rubber.webm',
    animation(f){corridor(f,{drift:drift28(f.tick),figure:'walker'})},
  },
};
