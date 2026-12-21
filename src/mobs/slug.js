// The Slug (creature type 8): a long, glistening olive-brown body that ripples as it crawls, with two eye stalks waving on top. Floors 4,
// 24, 44... (the Backrooms) keep a pool of them (SLUG.pool), most waiting off the map; a kill wakes three. The host runs it: 0 wander,
// 1 crawl at whoever is nearest. When it reaches a face it climbs on and is "riding" (slugOn, slugRideCheck, slugDrop, slugPeel, slugSplit
// stay in src/game.js: they are about the player's view and the pool, not the creature). Its hit points are a flat 2, so wMaxHp keeps its branch.
//   draw(s,t,ex,ez,ctx,{scale})   the body; scale is 3.8 in the hall trial and 2.5 in the Mob Archive.
//   tick(s,dt,ctx)                the host's turn (ctx.TG and ctx.MD are set by the loop).
import {walkPhase,sway} from '../lib/anim.js';

export const SLUG={pool:20,start:3,hunt:10,speed:depth=>Math.min(0.55+0.012*depth,0.95)};

// the host: a slug crawls at whoever is nearest, and climbs up their face when it reaches them
function tick(s,dt,ctx){
  const {F,R,TG,MD,mpNearest,potSk,mazeStep,crawlWander,mpSend,slugOn}=ctx;
  const sp=SLUG.speed(R.depth)*(s.pmul||1);s.fs=(s.fs||0)-dt;if(s.calm>0)s.calm-=dt;
  const T=mpNearest(TG.filter(t=>!t.inSafe),s.x,s.z),cx=Math.floor(s.x),cz=Math.floor(s.z),d=MD?MD[cz*F.W+cx]:-1;
  const eu=T?Math.hypot(T.x-s.x,T.z-s.z):99;
  if(T&&d>=0&&d<=SLUG.hunt*Math.max(potSk(T),0.15)&&(s.calm||0)<=0){
    s.state=1;if(eu>0.25)mazeStep(s,T.x,T.z,dt,sp);s.face=s.yaw;
    if(eu<0.45&&T.inv<=0){   // no limit on how many can pile onto one face
      const i=F.shades.indexOf(s);s.ride=1;s.rideBy=T.loc?'me':T.p.id;s.x=s.z=-99;s.state=0;
      if(T.loc)slugOn(i);else mpSend({k:'slc',d:R.depth,i},T.p.id);
      return;
    }
  }else{s.state=0;crawlWander(s,dt,sp*0.5)}
  s.gx=Math.floor(s.x);s.gy=Math.floor(s.z);s.px=-1;
}

// the slug: a long, glistening olive-brown body that ripples as it crawls, with two eye stalks waving on top
function draw(s,t,ex,ez,ctx,{scale=1}={}){
  const {rYaw,ball,seg}=ctx;
  const w=walkPhase(s,s.state===1?0.06:0.02,s.stun>0),B={p:[s.x,0,s.z],R:rYaw(s.face||0).map(v=>v*scale),lo:[s.ph,0,0]};
  const body=[0.2,0.17,0.07,8],belly=[0.3,0.27,0.14,2],eye=[0.03,0.03,0.03,8];
  for(let i=0;i<6;i++){const x=0.09-i*0.04,r=0.035-Math.abs(i-1.5)*0.004,y=0.03+sway(w,0.006,6,-i*0.9);ball(B,[x,y,sway(w,0.006,3,-i*0.6)],[0.03,r*0.9,r],body)}
  ball(B,[0.0,0.012,0],[0.13,0.012,0.04],belly,true);
  for(const z of[-1,1]){const tip=[0.15+sway(t,0.01,2,z),0.1+sway(t,0.01,3,z*2),z*0.025];seg(B,[0.11,0.05,z*0.012],tip,0.006,0.004,body);ball(B,tip,0.009,eye,true)}
}

export default {type:8,id:'slug',hit:[1,6,3],gems:2,mapColor:'#a89a50',draw,tick};
