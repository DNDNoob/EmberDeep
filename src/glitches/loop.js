// Repeating Hall: the humming rooms. A long hall that quietly puts you back at its start. Only the Back Rooms start it by themselves
// (the scheduler never picks it); the console hook forces it anywhere.
import {glOpen} from './util.js';
import {corridor,drift28} from './art.js';

function end(c){const {GL,F}=c;if(!GL.loop)return;for(const q of F.panels)q.dead=false;GL.loop=null}

export default {
  id:'loop',
  name:'Repeating Hall',
  start(c,{forced}={}){
    const {GL,P,F}=c;
    if(!F.back&&!forced)return false;
    const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw),ax=Math.abs(fx)>Math.abs(fz)?0:1,dir=Math.sign(ax?fz:fx)||1;
    if(!forced&&Math.abs(ax?fz:fx)<0.85)return false;
    const at=(s)=>ax?glOpen(c,P.tx,P.ty+s*dir):glOpen(c,P.tx+s*dir,P.ty);
    let n=0;while(n<14&&at(n+1))n++;
    if(n<9)return false;
    const p0=ax?P.ty:P.tx;
    GL.loop={ax,dir,a:p0+1*dir,b:p0+6*dir,pass:0,fig:null};
    return true;
  },
  busy:c=>!!c.GL.loop,
  order:{tick:6},
  tick(c,dt,chasing){
    const {GL,P,F}=c;
    if(!GL.loop){
      if(!c.archiveRun&&F.back&&!GL.used.loop&&GL.cd<25&&c.calm(chasing)&&(Math.abs(P.vx)+Math.abs(P.vz))>1&&c.start('loop')){GL.used.loop=1}
      return;
    }
    const Lp=GL.loop,pos=Lp.ax?P.z:P.x,cross=Lp.ax?P.x:P.z,rel=(pos-(Lp.b+0.5))*Lp.dir;
    // turned back past the start, wandered off sideways, or something is coming: let go
    const side=Math.abs(cross-((Lp.ax?P.tx:P.ty)+0.5));
    if(chasing||(pos-(Lp.a+0.5))*Lp.dir<-2.5||side>0.9||c.state!=='play'){end(c);return}
    if(rel>0&&Lp.pass<4){
      const j=5*Lp.dir,nx=Lp.ax?P.x:P.x-j,nz=Lp.ax?P.z-j:P.z;
      if(c.blocked(nx,nz)){end(c);return}
      P.x=nx;P.z=nz;c.onTileChange();Lp.pass++;GL.dip=0.09;
      for(let i=0;i<GL.hist.length;i++){if(Lp.ax)GL.hist[i][1]-=j;else GL.hist[i][0]-=j}
      if(Lp.pass===2){
        // the third time through, one light in the hall is dead
        for(const q of F.panels){const u=Lp.ax?q.z:q.x,w=Lp.ax?q.x:q.z;if(Math.abs(w-cross)<1.2&&u>=Math.min(Lp.a,Lp.b)-1&&u<=Math.max(Lp.a,Lp.b)+2){q.dead=true}}
        c.sfx('powerdown');
      }
      if(Lp.pass===3){
        // the fourth time, something is standing at the far end
        const fx=Lp.ax?P.tx+0.5:Lp.b+3*Lp.dir+0.5,fz=Lp.ax?Lp.b+3*Lp.dir+0.5:P.ty+0.5;
        if(!c.blocked(fx,fz)){GL.figs.push({kind:'pale',x:fx,z:fz,sx:fx,sz:fz,yaw:0,col:[0.92,0.9,0.84],t:-6,seen:0,away:-8,tick:0});Lp.fig=true}
      }
    }else if(rel>0&&Lp.pass>=4&&rel>1.5)end(c);
  },
  // floor change: the hall is gone with the floor (the dead lights go with it)
  end(c){c.GL.loop=null},
  archive:{
    clip:'src/art/glitches/loop.webm',
    animation(f){corridor(f,{drift:drift28(f.tick),label:'PASSAGE 01 ↻'})},
  },
};
