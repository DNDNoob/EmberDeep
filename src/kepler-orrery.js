import * as THREE from 'three';
import {PLANETS,STARS,PLANET_STYLES,OBERA_MOONS,MIND_VAULT,
  binaryPolar,moonOffset,orbitalPosition,orbitPolar} from './kepler-system.js';
import {orreryModel,DAY,SIM} from './assets/orrery.js';
import {agravoskOrreryModel} from './assets/agravosk-orrery.js';
import {QUARTERS,dateLine,dateOf,dayNumber} from './aritor/agravosk-system.js';
import {worldSign} from './archive-hall.js';
import * as mats from './lib/materials.js';
import {OPENING} from './aritor/config.js';
import {ALCOVE,ORRERY_AT} from './lobby-plan.js';

// The table (radius 1.34) stands in the lobby's northwest corner; the observation window is the far wall at x ≈ +21, z = 4.
const {x:X,z:Z}=ORRERY_AT,REACH=1.58;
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

// The lobby's orrery: the table with Kepler-47 on it is the catalog model orreryModel (src/assets/orrery.js), and the Agravosk system that its first
// button brings up is agravoskOrreryModel (src/assets/agravosk-orrery.js). This file places them, owns each system's clock, the speed/pause/reset state,
// the controls' labels, the picking and the walk-up blocking, and the window sky the lobby glass shows (always Kepler-47: that is what is outside).
const AGRAVOSK_DAYS=0.12;                                      // Ari days a second at 1x: Kalon and Ari circle each other in about 7 minutes
const AGRAVOSK_START=dayNumber(OPENING);                       // the evening Aritor opens on
const KEPLER_START=Date.UTC(2356,2,3),MONTH=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
// what the date panel reads after so many days on the table: the date, the year, and how far the table has run
function keplerCalendar(days){
  const d=new Date(KEPLER_START+Math.floor(days)*864e5);
  return {date:d.getUTCDate()+' '+MONTH[d.getUTCMonth()]+' '+d.getUTCFullYear(),year:'EARTH CALENDAR  ·  '+String(Math.floor(days%1*24)).padStart(2,'0')+':00'};
}
function agravoskCalendar(days){
  const t=AGRAVOSK_START+days,d=dateOf(t);
  return {date:dateLine(t).toUpperCase(),year:d.year+' I.T.'+(d.quarter===undefined?'':'  ·  '+QUARTERS[d.quarter].toUpperCase())};
}
export function createKeplerOrrery(){
  const group=orreryModel(),parts=group.userData.parts,agravosk=agravoskOrreryModel();
  group.position.set(X,0,Z);
  parts.stage.add(agravosk);
  // turned so the twins start on the near left of the table, not behind Gado
  agravosk.userData.pose(AGRAVOSK_START);
  {const {ari,kalon}=agravosk.userData.parts.foci,a=ari.position,k=kalon.position;agravosk.rotation.y=Math.atan2(a.z+k.z,a.x+k.x)-0.7}
  const {controls:{system,pause,rate,reset},plate}=parts,buttons=parts.picks.filter(p=>['system','pause','speed','reset'].includes(p.userData.orreryId));
  const systems={
    kepler:{model:parts.system,...parts,name:'Kepler-47',days:DAY*SIM,calendar:keplerCalendar,time:0,speed:0,paused:false,home:'c',draw(time){group.userData.pose(time)}},
    agravosk:{model:agravosk,...agravosk.userData.parts,name:'Agravosk',days:AGRAVOSK_DAYS,calendar:agravoskCalendar,time:0,speed:0,paused:false,home:'gado',
      draw(time){agravosk.userData.pose(AGRAVOSK_START+time*AGRAVOSK_DAYS)}}
  };
  systems.agravosk.picks=[...buttons,...systems.agravosk.picks];
  // the date panel, high on the wall behind the table, where it can be read over the turning worlds
  const panel=new THREE.Group();panel.position.set(ALCOVE.x0+0.12-X,2.62,0);panel.rotation.y=Math.PI/2;group.add(panel);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(3.02,0.98,0.08),mats.metal({color:0x3a332c,metalness:0.5,roughness:0.6}));frame.position.z=-0.05;panel.add(frame);
  const panelFace=worldSign(panel,'',0,0,0.0,2.9,0.86,{background:'#12100d',border:'#c6a15a',color:'#ffe2ad',font:'600 62px Georgia',subFont:'500 34px Georgia',linePositions:[104,41,170,214]});
  panelFace.name='Orrery date panel';
  for(const part of ['cord','shade'])group.getObjectByName('Orrery lamp '+part).visible=false;   // the ceiling lamps light the table here, and nothing hangs in front of the panel
  let shown=systems.kepler,plateLine='',panelLine='';
  function label(){
    const days=shown.time*shown.days,{date,year}=shown.calendar(days),line='ORRERY  ·  '+date,gone=Math.floor(days);
    if(line!==plateLine){plateLine=line;plate.draw(shown.name.toUpperCase(),line)}
    const status=(gone===1?'1 DAY':gone.toLocaleString('en-US')+' DAYS')+' SINCE THE START  ·  '+(shown.paused?'PAUSED':'RUNNING AT '+SPEEDS[shown.speed]+'×');
    if(line+year+status===panelLine)return;
    panelLine=line+year+status;panelFace.setLabel(panelFace.userData.lines=[date,'THE '+shown.name.toUpperCase()+' SYSTEM',year,status]);
  }
  function drawControls(){
    const other=shown===systems.kepler?systems.agravosk:systems.kepler;
    system.draw(other.name.toUpperCase(),false);
    pause.draw(shown.paused?'RESUME':'PAUSE',shown.paused);
    rate.draw('SPEED '+SPEEDS[shown.speed]+'×',shown.speed!==0);
    for(const s of Object.values(systems))s.model.visible=s===shown;
    label();
  }
  drawControls();reset.draw('RESET',false);
  const focusV=new THREE.Vector3();
  return {
    group,
    get system(){return shown===systems.kepler?'kepler':'agravosk'},
    inReach(body){return Math.hypot(body.x-X,body.z-Z)<=3.25},
    controlLabel(id){
      if(id==='system')return 'show the '+(shown===systems.kepler?systems.agravosk:systems.kepler).name+' system';
      if(id==='pause')return shown.paused?'resume orbits':'pause orbits';
      if(id==='speed')return 'change orbit speed ('+SPEEDS[shown.speed]+'×)';
      if(id==='reset')return 'reset orbits';
      return '';
    },
    press(id){
      if(id==='system'){shown=shown===systems.kepler?systems.agravosk:systems.kepler;shown.drawn=undefined}
      else if(id==='pause')shown.paused=!shown.paused;
      else if(id==='speed')shown.speed=(shown.speed+1)%SPEEDS.length;
      else if(id==='reset'){shown.time=0;shown.speed=0}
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
    // both clocks run (the window follows Kepler-47's); only the system on the table is drawn
    animate(dt=0){
      for(const s of Object.values(systems))if(!s.paused)s.time+=dt*SPEEDS[s.speed];
      if(shown.time===shown.drawn)return;
      shown.drawn=shown.time;
      shown.draw(shown.time);label();
    },
    pick(raycaster){
      const hit=raycaster.intersectObjects(shown.picks,false)[0];
      return hit?.object.userData.orreryId||null;
    },
    focus(id){
      (shown.foci[id]||shown.foci[shown.home]).getWorldPosition(focusV);
      return focusV;
    },
    reach(id){return shown.reaches[id]||0.2},
    name(id){return shown.names[id]||'the system'},
    fillWindow(uniforms){
      const time=systems.kepler.time,sky=windowSky(time);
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
