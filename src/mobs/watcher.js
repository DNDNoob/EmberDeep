// The Watcher (creature type 3): a tall, thin, black figure with a long neck that stands far down a corridor and looks at you, and is gone
// when you look back. Its look lives here. Its behavior (the watcher() and banish() functions in src/game.js: it is private to each player and
// reacts to the camera) stays in game.js because it reads the view, so this descriptor has no tick. WALL_H arrives through ctx.
//   model(s,t,ex,ez,ctx)  the bare body; returns the two eye points [[x,y,z],[x,y,z]]. The hall trial and the Mob Archive use it.
//   draw(s,t,ex,ez,ctx)   the body, plus a pair of pale eye lights when the floor's blackout is at its darkest (F.blk===2), as the maze draws it.
import {sway} from '../lib/anim.js';

function model(s,t,ex,ez,ctx){
  const {facingMoose,rYaw,limb,subF,rZ,rX,seg,ball,fpt,WALL_H}=ctx;
  const tp=facingMoose(s)?s.face||0:Math.atan2(ez-s.z,ex-s.x),c=[0.022,0.022,0.027,9],k=WALL_H*0.95/1.2;
  const B={p:[s.x,s.y||0,s.z],R:rYaw(tp),lo:[0.3,0,0.7]};
  for(const z of[-1,1])limb(B,[0,0.62*k,z*0.04],[0.025,0.31*k,z*0.045],[0,0.01,z*0.045],0.028,0.021,0.016,c,c,c,0.02);
  const U=subF(B,[0,0.61*k,0],rZ(-0.05+sway(t,0.025,0.6,s.ph)));
  seg(U,[0,0,0],[0,0.37*k,0],0.045,0.058,c);
  seg(U,[0,0.36*k,0],[0.01,0.45*k,0],0.02,0.017,c);
  const H=subF(U,[0.012,0.5*k,0],rX(sway(t,0.18,0.23,s.ph)+0.2));
  ball(H,[0,0,0],[0.046,0.068*k,0.046],c);
  for(const z of[-1,1])limb(U,[0,0.35*k,z*0.072],[0.012,0.03*k,z*0.088],[0.035,-0.3*k,z*0.082],0.021,0.016,0.012,c,c,c,0.017);
  return [fpt(H,[0.043,0.012,-0.018]),fpt(H,[0.043,0.012,0.018])];
}

function draw(s,t,ex,ez,ctx){
  const e=model(s,t,ex,ez,ctx);
  if(ctx.F.blk===2)for(const q of e)ctx.spr(q[0],q[1],q[2],0.045,0.045,7,0.95,0.92,0.8,1,1);
  return e;
}

export default {type:3,id:'watcher',hp:6,gems:2,model,draw,eyes:out=>out};
