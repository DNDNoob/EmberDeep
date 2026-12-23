// Shared melee math: who a swing reaches, when it lands, how the held weapon moves, and the host's check on a guest's swing.
// Pure numbers, no game state, no Three.js. Yaw is the room walker's convention: forward = (sin yaw, -cos yaw) on the x/z plane.
//
//   inArc(ax,az,yaw,tx,tz,range,minDot=.25)        true when (tx,tz) is closer than `range` and in front (cosine of the angle > minDot)
//   arcTargets(ax,az,yaw,targets,range,minDot)     the targets ({x,z,...}) in that arc, nearest first
//   createSwing({cooldown=.48,active=[.08,.22]})   one weapon's swing clock. try(t) starts a swing if it is off cooldown (returns bool);
//                                                  phase(t) 0..1 (1 = at rest); hitWindow(t) true while the blade connects;
//                                                  pose(t) the pitch of a held weapon in radians (0 at rest, negative wound up, positive struck)
//   validateRemoteSwing(last,now,pose,{minGap})    host side: true when a guest's swing may count. pose = [x,y,z,yaw,...]; last = the time of
//                                                  that guest's previous accepted swing (undefined or null for none); times in seconds.
export function inArc(ax,az,yaw,tx,tz,range,minDot=0.25){
  const dx=tx-ax,dz=tz-az,d=Math.hypot(dx,dz);
  if(!(d<range))return false;
  if(d<1e-6)return true;
  return (Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d>minDot;
}

export function arcTargets(ax,az,yaw,targets,range,minDot){
  const out=[];
  for(const t of targets)if(inArc(ax,az,yaw,t.x,t.z,range,minDot))out.push(t);
  return out.sort((p,q)=>Math.hypot(p.x-ax,p.z-az)-Math.hypot(q.x-ax,q.z-az));
}

export function createSwing({cooldown=0.48,active=[0.08,0.22]}={}){
  let start=-Infinity;
  const phase=t=>Math.max(0,Math.min(1,(t-start)/cooldown));
  return {
    try(t){if(t-start<cooldown&&t>=start)return false;start=t;return true},
    phase,
    hitWindow(t){const d=t-start;return d>=active[0]&&d<=active[1]},
    pose(t){
      const p=phase(t);
      if(p>=1)return 0;
      if(p<0.15)return -0.6*(p/0.15);
      if(p<0.45)return -0.6+2.3*((p-0.15)/0.3);
      return 1.7*(1-(p-0.45)/0.55);
    },
  };
}

export function validateRemoteSwing(last,now,pose,{minGap=0.35}={}){
  if(!pose||![pose[0],pose[2],pose[3],now].every(Number.isFinite))return false;
  return !(Number.isFinite(last)&&now-last<minGap);
}
