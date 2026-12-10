// Player Rewind (multiplayer only): a friend in front of you rewinds two seconds and walks it again.
import {corridor,drift28} from './art.js';

export default {
  id:'replay',
  name:'Player Rewind',
  director:{order:6,weight:2,when:c=>c.MP.on&&c.mpAlive().length>0},
  start(c){
    const {GL,P}=c;
    let best=null,bd=13;
    const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);
    for(const p of c.mpAlive()){if(p.unseen)continue;const d=Math.hypot(p.rx-P.x,p.rz-P.z),h=GL.peerH.get(p.id);
      if(d<bd&&h&&h.length>=20&&((p.rx-P.x)*fx+(p.rz-P.z)*fz)/Math.max(d,0.1)>0.5&&c.los(P.x,P.z,p.rx,p.rz)){bd=d;best=p}}
    if(!best)return false;
    best.glRep={h:GL.peerH.get(best.id).slice(-20),i:0};
    c.remember('glitches','replay',{...c.encounterSnapshot(),rewind:best.glRep.h.map(pose=>pose.slice())});
    c.net(`Reconnecting to ${best.name}…`,1.5);
    return true;
  },
  record:false,                       // start() remembers it itself, with the rewound poses
  restore(c,snap){
    if(!snap?.rewind)return;
    c.GL.archiveRewind={h:snap.rewind,i:0};
    c.net('Reconnecting…',1.5);
    return true;
  },
  order:{late:2,draw:2},
  // the friend's replayed steps advance; the Archive's playback rewind too
  late(c,dt){
    const {GL}=c;
    for(const p of c.MP.peers.values())if(p.glRep){p.glRep.i+=dt*10;if(p.glRep.i>=p.glRep.h.length)p.glRep=null}
    if(GL.archiveRewind){
      GL.archiveRewind.i+=dt*10;
      if(GL.archiveRewind.i>=GL.archiveRewind.h.length)GL.archiveRewind=null;
    }
  },
  end(c){c.GL.archiveRewind=null;for(const p of c.MP.peers.values())p.glRep=null},
  draw(c,t){
    const rewind=c.GL.archiveRewind;
    if(rewind){
      const [rx,rz,ryaw,ry]=rewind.h[Math.floor(rewind.i)];
      const p={id:'archive',col:c.MP_COLS[2],rx,rz,ryaw,ry,rpitch:0,spd:1.5,walk:t*8};
      const {torch:q}=c.drawPlayer(p,t);
      c.spr(q[0],q[1],q[2],0.38,0.38,7,1,0.5,0.15,0.45,1);
    }
  },
  archive:{
    clip:'src/art/glitches/replay.webm',
    animation(f){corridor(f,{drift:drift28(f.tick),figure:'walker'})},
  },
};
