const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createFoxHunt(x,z,yaw){
  return {x,z,yaw,mode:'roam',time:1.8,target:null,last:null,jump:0,speed:0,catches:0};
}

// Positions and timers are in world space. The forest supplies the prey and
// handles the terrain and models, so the hunt can run as a small simulation.
export function stepFoxHunt(h,dt,patrol,prey,open){
  h.time-=dt;
  h.jump=0;
  let target=prey.find(p=>p.key===h.target),goal=patrol,speed=h.mode==='rest'?0.6:1.15;
  if(h.mode==='roam'&&h.time<=0){
    target=prey.filter(p=>Math.hypot(h.x-p.x,h.z-p.z)<10)
      .sort((a,b)=>(Number(a.kind===h.last)-Number(b.kind===h.last))*8+
        Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0];
    if(target){
      h.target=target.key;
      h.last=target.kind;
      h.mode='stalk';
      h.time=3.6;
    }else h.time=0.5;
  }
  const hunting=h.mode==='stalk'||h.mode==='chase'||h.mode==='pounce';
  if(hunting){
    const distance=target?Math.hypot(h.x-target.x,h.z-target.z):Infinity;
    if(distance>14||h.time<=0){
      h.mode='rest';h.time=2.6;h.target=null;
    }else{
      goal=target;
      if(h.mode==='stalk'&&(distance<3.15||h.time<0.75)){
        h.mode='chase';h.time=4.3;
      }
      if(h.mode==='chase'&&distance<0.89){
        h.mode='pounce';h.time=0.39;
      }
      if(h.mode==='pounce'){
        h.jump=Math.max(0,0.24*Math.sin(Math.PI*h.time/0.39));
        if(distance<0.48&&h.time<0.29){
          target.caught();
          h.mode='rest';h.time=5.4;h.catches++;h.target=null;
        }
      }
      speed=h.mode==='stalk'?1.05:h.mode==='rest'?0.55:4.4;
      if(h.mode==='chase'&&distance<4.0)target.flee(h.x,h.z);
    }
  }else if(h.mode==='rest'&&h.time<=0){
    h.mode='roam';h.time=1.3;
  }
  const dx=goal.x-h.x,dz=goal.z-h.z,distance=Math.hypot(dx,dz);
  const turn=wrap(Math.atan2(dx,dz)-h.yaw);
  h.yaw+=Math.sign(turn)*Math.min(Math.abs(turn),dt*(speed>2?6.2:4.5));
  const step=Math.min(distance,speed*dt);
  const oldX=h.x,oldZ=h.z;
  if(distance>0.04){
    for(const offset of [0,0.67,-0.67,1.3,-1.3]){
      const a=h.yaw+offset,x=h.x+Math.sin(a)*step,z=h.z+Math.cos(a)*step;
      if(!open(x,z))continue;
      h.x=x;h.z=z;h.yaw=a;break;
    }
  }
  h.speed=dt>0?Math.min(1,Math.hypot(h.x-oldX,h.z-oldZ)/(dt*4.4)):0;
}
