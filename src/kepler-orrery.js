import * as THREE from 'three';
import {PLANETS,STARS,PLANET_STYLES,OBERA_MOONS,MIND_VAULT,
  binaryPolar,moonOffset,orbitalPosition,orbitPolar} from './kepler-system.js';
import {orreryModel,DAY,SIM} from './assets/orrery.js';

// Left rock wall sits near x = -20.6; the observation window is the far wall at x ≈ +21, z = 4.
// Table radius is 1.34, so the center is just clear of the stone that knobs into the room.
const X=-18.62,Z=4,REACH=1.58;
const SPEEDS=[1,4,12];
const TELESCOPE_MAG=0.9;
export {TELESCOPE_MAG};

function add3(a,b){return [a[0]+b[0],a[1]+b[1],a[2]+b[2]];}
function sub3(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function dot3(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function cross3(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function scale3(a,s){return [a[0]*s,a[1]*s,a[2]*s];}
function norm3(a){const l=Math.hypot(a[0],a[1],a[2])||1;return scale3(a,1/l);}

// Lobby glass, from the Mind Vault: Obera stays centered and large enough
// to read, and the vault's spin rolls the view around that aim.
const WINDOW_TINTS=[
  [1,0.945,0.824],[1,0.541,0.271],[0.718,0.788,0.839],[0.902,0.827,0.682],
  [0.624,0.816,0.749],[0.957,0.937,0.894],[0.620,0.714,0.788],[0.831,0.537,0.361]
];

export function windowSky(time){
  const t=(time||0)*DAY*SIM,spin=(time||0)*0.35*SIM;
  const station=orbitalPosition(orbitPolar(MIND_VAULT,t),MIND_VAULT.tilt);
  const [mora,osi]=binaryPolar(t).map(polar=>orbitalPosition(polar));
  const [yuron,sollel,obera]=PLANETS.map(planet=>orbitalPosition(orbitPolar(planet,t),planet.tilt));
  const moons=OBERA_MOONS.map(moon=>add3(obera,moonOffset(moon,t)));
  const places=[mora,osi,yuron,sollel,obera,...moons];
  const radii=[...STARS.map(star=>star.displayRadius),...PLANETS.map(planet=>PLANET_STYLES[planet.id].displayRadius),
    ...OBERA_MOONS.map(moon=>moon.size*PLANET_STYLES.c.displayRadius)];
  const kinds=[1,1,0,2,4,3,3,3];
  let forward=norm3(sub3(obera,station));
  let right=cross3([0,1,0],forward);
  if(dot3(right,right)<1e-8)right=cross3([1,0,0],forward);
  right=norm3(right);
  const up=norm3(cross3(forward,right));
  const cs=Math.cos(spin),sn=Math.sin(spin);
  const rolledRight=add3(scale3(right,cs),scale3(up,sn));
  const rolledUp=add3(scale3(up,cs),scale3(right,-sn));
  const mag=TELESCOPE_MAG;
  const bodies=places.map((p,i)=>{
    const rel=sub3(p,station),depth=dot3(rel,forward);
    if(depth<0.02)return {x:0,y:0,r:0,kind:0,depth,tint:WINDOW_TINTS[i]};
    return {
      x:dot3(rel,rolledRight)/depth*mag,
      y:dot3(rel,rolledUp)/depth*mag,
      r:radii[i]/depth*mag,
      kind:kinds[i],
      depth,
      tint:WINDOW_TINTS[i]
    };
  }).sort((a,b)=>b.depth-a.depth);
  return {mag,roll:spin,station,forward,right:rolledRight,up:rolledUp,bodies};
}

// The lobby's orrery: the table and everything on it is the catalog model orreryModel (src/assets/orrery.js); this file places it, owns the clock,
// the speed/pause/reset state, the controls' labels, the picking and the walk-up blocking, and the window sky the lobby glass shows.
export function createKeplerOrrery(){
  const group=orreryModel();
  group.position.set(X,0,Z);
  const {controls:{pause,rate,reset},picks,foci,reaches,names}=group.userData.parts,c=foci.c;
  let time=0,paused=false,speed=0,drawnTime;
  function drawControls(){
    pause.draw(paused?'RESUME':'PAUSE',paused);
    rate.draw('SPEED '+SPEEDS[speed]+'×',speed!==0);
  }
  drawControls();reset.draw('RESET',false);
  const focusV=new THREE.Vector3();
  return {
    group,
    inReach(body){return Math.hypot(body.x-X,body.z-Z)<=3.25},
    controlLabel(id){
      if(id==='pause')return paused?'resume orbits':'pause orbits';
      if(id==='speed')return 'change orbit speed ('+SPEEDS[speed]+'×)';
      if(id==='reset')return 'reset orbits';
      return '';
    },
    press(id){
      if(id==='pause')paused=!paused;
      else if(id==='speed')speed=(speed+1)%SPEEDS.length;
      else if(id==='reset'){time=0;speed=0}
      else return false;
      drawControls();
      return true;
    },
    block(body){
      const dx=body.x-X,dz=body.z-Z;
      if(dx*dx+dz*dz>=REACH*REACH)return;
      const d=Math.hypot(dx,dz)||1;
      body.x=X+(dx/d)*REACH;body.z=Z+(dz/d)*REACH;
    },
    animate(dt=0){
      if(!paused)time+=dt*SPEEDS[speed];
      if(time===drawnTime)return;
      drawnTime=time;
      group.userData.pose(time);
    },
    pick(raycaster){
      const hit=raycaster.intersectObjects(picks,false)[0];
      return hit?.object.userData.orreryId||null;
    },
    focus(id){
      (foci[id]||c).getWorldPosition(focusV);
      return focusV;
    },
    reach(id){return reaches[id]||0.2},
    name(id){return names[id]||'the system'},
    fillWindow(uniforms){
      const sky=windowSky(time);
      uniforms.uMag.value=sky.mag;
      uniforms.uRoll.value=sky.roll;
      if(uniforms.uTime)uniforms.uTime.value=(time||0)*SIM;
      uniforms.uStation.value.set(sky.station[0],sky.station[1],sky.station[2]);
      uniforms.uForward.value.set(sky.forward[0],sky.forward[1],sky.forward[2]);
      uniforms.uRight.value.set(sky.right[0],sky.right[1],sky.right[2]);
      uniforms.uUp.value.set(sky.up[0],sky.up[1],sky.up[2]);
      for(let i=0;i<8;i++){
        const b=sky.bodies[i];
        uniforms.uBody.value[i].set(b.x,b.y,b.r,b.kind);
        uniforms.uTint.value[i].set(b.tint[0],b.tint[1],b.tint[2]);
      }
    }
  };
}
