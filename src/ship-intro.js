import * as THREE from 'three';
import {createBunkRoom} from './bunk-room.js';
import {createRoomWalker,bobY,crouchOffset,lookBy,lookStep} from './movement.js';
import {DOOR,WALL_Z,HANGAR_BACK,SHIP_DOCK,SHIP_AIRLOCK,hangarRamp} from './hangar.js';
import {approachTiming,approachLane} from './ship-approach.js';
import {createShipCruise} from './ship-cruise.js';
import {buildIntroArt,crewDoor,hatch,quartersX,cockpit,galley,seatPosition,oberaVoice,stationReply,fuelWarning} from './ship-intro-art.js';

const warning='Error. Response not detected. Check Ship Computer for details.';
const dockingRequest='Sending docking sequence…';
const dockingAccepted='Docking sequence accepted, please fasten your seatbelt.';
const eye=1.64,bodyRadius=0.25;
const bunkPose={x:quartersX-1.95,z:4.35,yaw:-Math.PI/2+0.19,pitch:0.12};
const standingPose={x:quartersX-0.96,z:4.52};
const overrideDuration=30;
const waitForFlightDeck=112;
const clamp=THREE.MathUtils.clamp;
const portal=(value,center,half)=>Math.abs(value-center)<half-bodyRadius;

export function createShipIntro({sfx,voice,appearance,finish,ready,tower,door,arrive,controls,flightControls,editName}){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x030910);
  const cabinFill=new THREE.HemisphereLight(0xe4f3ff,0x707378,1.73);
  cabinFill.layers.enable(2);scene.add(cabinFill);
  const camera=new THREE.PerspectiveCamera(63,1,0.045,6000000);
  camera.layers.enable(1);scene.add(camera);
  const dockCamera=new THREE.PerspectiveCamera();
  const dockOffset=new THREE.Vector3(SHIP_DOCK.x,SHIP_DOCK.y,SHIP_DOCK.z);
  const bunk=createBunkRoom(sfx,appearance,{ship:true});
  bunk.group.position.set(quartersX,0,0);bunk.group.rotation.y=0;scene.add(bunk.group);
  const art=buildIntroArt(scene);
  const targetList=art.targets.concat(art.terminal,art.tablet.mesh);
  const view={yaw:bunkPose.yaw,pitch:bunkPose.pitch};
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),rampPoint=new THREE.Vector3();
  const hud=document.getElementById('shipIntroHud'),goal=document.getElementById('shipGoal'),
    interaction=document.getElementById('shipInteraction'),caption=document.getElementById('shipCaption');
  const terminal={mode:'log',calls:3,scope:false,projected:false,queued:false,docked:false};
  let active=true,shown=true,stage='bunk',clock=0,rise=0,elapsed=0,startedApproach=false;
  let warned=false,captionUntil=0,objective='',hint='',subtitle='';
  let wearing=false,approved=false,key=false,crewOpen=0,crewUnlocked=false,inQuarters=true,news=false;
  let inGalley=false,badge=false,towerUnlocked=false,overrideTime=0;
  let airlock=0,airlockOpen=false,grounded=false,seat=false,impact=0,down=false,recover=0;
  let editing=false,focused=null,selected=null,contactRead=false,doorOpen=0,arrived=false;
  let callSent=false,accepted=false;
  let manual=false,cruising=false,assistedApproach=false,lateral=0,strafe=0,thrust=0,cycleHeld=false;
  const cruise=createShipCruise();
  const walker=createRoomWalker({eye,x:bunkPose.x,z:bunkPose.z,speedMul:()=>0.68,o:{sfx},
    ceilingAt:()=>stage==='hangar'?9:0.77,groundAt,collide});
  const body=walker.b;

  function groundAt(x,z){
    if(stage!=='hangar')return 0;
    const local=hangarRamp.toLocal(x,z,rampPoint);
    return grounded?tower().groundAt(x,z):hangarRamp.height(local.z);
  }
  function collide(b){
    if(stage==='hangar'){
      const local=hangarRamp.toLocal(b.x,b.z,rampPoint);
      if(grounded&&portal(local.x,hangarRamp.x,hangarRamp.width/2)&&local.z>hangarRamp.bottom&&local.z<hangarRamp.bottom+0.53)grounded=false;
      if(!grounded){
        local.x=clamp(local.x,hangarRamp.x-hangarRamp.width/2+bodyRadius,hangarRamp.x+hangarRamp.width/2-bodyRadius);
        grounded=local.z<=hangarRamp.bottom;
        const pos=hangarRamp.toWorld(local.x,0,local.z);
        b.x=pos.x;b.z=pos.z;
        // Follow the ramp floor while walking down it.
        b.y=hangarRamp.height(local.z);b.vy=0;
      }else tower().collide(b);
      b.x=clamp(b.x,-20.2,20.2);b.z=Math.min(HANGAR_BACK-1,b.z);
      const through=overrideTime>0&&doorOpen===1&&portal(b.x,DOOR.x,DOOR.w/2);
      b.z=Math.max(through?WALL_Z-0.76:WALL_Z+0.53,b.z);
      return;
    }
    const threshold=crewOpen===1&&portal(b.x,quartersX,crewDoor.half);
    if(inQuarters&&threshold&&b.z< -bodyRadius)inQuarters=false;
    if(!inQuarters&&threshold&&b.z>bodyRadius)inQuarters=true;
    if(inQuarters){
      b.z=clamp(b.z,threshold?-0.45:bodyRadius,6.06);
      let x=clamp(b.x-quartersX,-2.62,2.62);
      if(b.z>2.26&&b.z<5.56)x=Math.max(-1.08,x);
      if(b.z>2.49)x=Math.min(1.82,x);
      if(b.z>0.69&&b.z<2.5)x=Math.min(1.47,x);
      if(x>bunk.vanity.sinkMin-bodyRadius&&x<bunk.vanity.sinkMax+bodyRadius)b.z=Math.min(bunk.vanity.sinkFront-bodyRadius,b.z);
      b.x=x+quartersX;
      return;
    }
    if(b.x< -2.21&&b.z> -2.9){
      b.x=Math.max(quartersX-2.62,b.x);
      b.z=clamp(b.z,-2.49,threshold?0.34:-bodyRadius);
      return;
    }
    const galleyDoor=portal(b.z,galley.z,galley.half);
    if(inGalley&&galleyDoor&&b.x>galley.entry+bodyRadius)inGalley=false;
    if(!inGalley&&galleyDoor&&b.x<galley.entry)inGalley=true;
    if(inGalley){
      b.x=clamp(b.x,-4.37,galleyDoor?galley.entry+bodyRadius:galley.entry-bodyRadius);
      b.z=clamp(b.z,galley.minZ+bodyRadius,galley.maxZ-bodyRadius);
      if(b.x>-4.38&&b.x<-2.74)b.z=Math.max(-7.04,b.z);
      return;
    }
    if(b.z>cockpit.entry){
      const crossPassage=b.z> -2.44&&b.z< -0.24;
      b.x=clamp(b.x,crossPassage?quartersX-2.62:galleyDoor?-2.4:-1.94,1.94);
      if(airlock<1)b.z=Math.min(b.z,hatch.z-bodyRadius);
    }else{
      if(Math.abs(b.x)>1.94)b.z=Math.min(b.z,cockpit.entry-0.26);
      b.z=Math.max(b.z,cockpit.front+0.41);
      b.x=clamp(b.x,-4.08,4.08);
      if(b.x>-2.96&&b.x<1.04)b.z=Math.max(b.z,-12.0);
      if(b.x>=1.04&&b.x<3.99)b.z=Math.max(b.z,-12.38);
    }
  }
  function say(text,seconds=3,id){
    subtitle=text;captionUntil=clock+seconds;
    if(id)voice(id);
  }
  function wakeAlarm(){
    if(!active||!shown||warned)return;
    warned=true;sfx('shipWarning');say(warning,7.6,'warning');
  }
  function refreshJacket(){
    art.syncJacket(appearance.getName(),appearance.getJacketColor(),appearance.getLook(),wearing);
    bunk.vanity.setJacket(wearing,approved,wearing&&!key);
  }
  function updateObjective(){
    if(stage==='hangar'){
      objective=overrideTime>0?'Reach the lobby. Override expires in '+Math.ceil(overrideTime)+'s.':
        towerUnlocked?'Use the Bay Control console to unlock the lobby door.':
        badge?'Use the access badge to unlock Bay Control.':'Find a way into the Bay Control tower.';
    }else if(stage==='bunk'||stage==='rising')objective='Get out of bed.';
    else if(!wearing)objective='Put on your jacket.';
    else if(!approved)objective='Edit or approve your nametag at the mirror.';
    else if(!key)objective='Select the bulge in the mirror to take the key.';
    else if(!crewUnlocked)objective='Unlock the crew quarters.';
    else if(down)objective='Get back on your feet.';
    else if(terminal.docked)objective='Leave through the airlock.';
    else if(cruise.returning)objective=assistedApproach?'Follow the approach assist to Emberdeep.':'Autopilot is rejoining the Emberdeep route.';
    else if(cruising)objective='Fly freely or resume autopilot to Emberdeep.';
    else if(manual&&accepted)objective=elapsed<approachTiming.entry?'Guide the ship through the hangar doors.':'Line up with the landing pad.';
    else if(accepted)objective=seat?'Stay seated or take manual control.':'Fasten the seatbelt at the pilot seat.';
    else if(!contactRead)objective='Check the Ship Computer on the flight deck.';
    else objective='Check the station or prepare for docking.';
  }
  function updateHud(){
    hud.hidden=!active||!shown||editing;
    if(goal.textContent!==objective)goal.textContent=objective;
    if(interaction.textContent!==hint)interaction.textContent=hint;
    const line=clock<captionUntil?subtitle:'';
    if(caption.textContent!==line)caption.textContent=line;
  }
  function position(){
    const riseAmount=THREE.MathUtils.smoothstep(rise,0,0.53);
    let height=eye+body.y+bobY(body,walker.scale)-crouchOffset(body,eye),roll=0,pitch=view.pitch;
    if(stage==='bunk'||stage==='rising'){
      height=THREE.MathUtils.lerp(1.16,eye,riseAmount);
      roll=-0.16*(1-riseAmount);
      pitch+=0.055*(1-riseAmount);
    }
    if(seat)height=1.31;
    if(impact>0){
      const amplitude=seat?0.051:0.16;
      height+=Math.sin(impact*40)*impact*amplitude;
      roll+=Math.sin(impact*32)*impact*amplitude;
    }
    if(down||recover>0){
      const low=down?THREE.MathUtils.smoothstep(1-impact,0,0.5):recover/0.56;
      height=THREE.MathUtils.lerp(height,0.39,low);
      roll-=low*0.38;pitch+=low*0.15;
    }
    camera.position.set(body.x,height,body.z);
    camera.rotation.set(pitch,-view.yaw,roll,'YXZ');camera.updateMatrixWorld();
  }
  function aim(x=0,y=0){
    if(stage==='bunk')return 'rise';
    if(stage==='hangar'){
      position();ray.setFromCamera(pointer.set(x,y),camera);return tower().aim(ray);
    }
    if(stage!=='ship'||down)return down&&impact===0?'recover':null;
    position();ray.setFromCamera(pointer.set(x,y),camera);
    if(inQuarters){
      const vanity=bunk.vanity.aim(ray,body.x-quartersX,body.z);
      if(vanity)return vanity;
    }
    const hit=ray.intersectObjects(targetList.filter(o=>o.visible))[0];
    if(hit&&hit.distance<2.85){
      if(hit.object===art.terminal)return terminalAction(hit.uv);
      if(hit.object===art.tablet.mesh)return art.tablet.action(hit.uv);
      return hit.object.userData.action;
    }
    return seat&&view.pitch< -0.44?'seat':null;
  }
  function terminalAction(uv){
    if(body.z>cockpit.entry)return null;
    return art.computerAction(uv,terminal.mode)||'read';
  }
  const labels={
    rise:'Get out of bed',recover:'Get up',jacket:'Put on jacket',quarters:'Open crew quarters',
    hatch:'Open airlock',previousTarget:'Previous destination',nextTarget:'Next destination',
    log:'Read contact history',read:'Check Ship Computer',scope:'Aim telescope',window:'Transfer telescope feed to windows',
    hail:'Hail station',obera:'Hail Obera',queue:'Queue message for relay',wait:'Await clearance',launch:'Launch ship',cargo:'Check Quantum Freezer cargo',
    badge:'Pick up bay access badge',towerDoor:'Use Bay Control door',override:'Unlock lobby door for 30 seconds'
  };
  function label(id){
    if(typeof id==='object')return id.label;
    if(id==='seat')return seat?'Unfasten seatbelt':terminal.docked?'Sit down':'Sit and fasten seatbelt';
    if(id==='pilot')return manual?'Resume autopilot':seat?'Take manual control':'Sit and take manual control';
    if(id==='window'&&terminal.projected)return 'Restore cockpit window view';
    if(id==='quarters'&&key)return 'Unlock crew quarters';
    if(id==='towerDoor'&&badge)return 'Unlock Bay Control';
    return labels[id]||'';
  }
  function use(id){
    if(!id||editing||!shown||!active)return false;
    if(id.kind){
      if(id.kind==='article'||id.kind==='back')art.tablet.select(id.index??-1);
      else{news=id.kind==='tablet';art.tablet.setOpen(news)}
      sfx('pick');return true;
    }
    if(typeof id==='object'&&!id.action){
      bunk.use(id);return true;
    }
    switch(id.action||id){
      case 'rise':
        wakeAlarm();stage='rising';sfx('step');return true;
      case 'recover':
        down=false;recover=0.56;sfx('step');return true;
      case 'jacket':
        wearing=true;refreshJacket();sfx('pick');say('Something hard presses against your jacket pocket.');break;
      case 'mirror':
        if(!wearing)say('Your jacket is still on the hanger.');
        else if(!approved)say('Check the nametag on the panel beside the mirror.');
        break;
      case 'edit':
        editing=true;
        editName(saved=>{
          editing=false;
          if(saved){approved=true;refreshJacket();sfx('pick')}
          updateHud();
        });
        updateHud();break;
      case 'approve':
        approved=true;refreshJacket();sfx('pick');break;
      case 'key':
        if(!approved)say('Edit or approve your nametag first.');
        else{key=true;refreshJacket();sfx('pick');say('You found the crew quarters key.')}
        break;
      case 'quarters':
        if(!key)say('The crew quarters are locked.');
        else if(!crewUnlocked){crewUnlocked=true;sfx('door');bunk.unlock()}
        break;
      case 'hatch':
        if(!terminal.docked)say('Airlock sealed during flight.');
        else if(!airlockOpen){airlockOpen=true;sfx('door')}
        break;
      case 'seat':
        setSeat(!seat);
        break;
      case 'pilot':
        if(!seat)setSeat(true);
        setManual(!manual);
        sfx('pick');break;
      case 'previousTarget':
      case 'nextTarget':
        cruise.chooseTarget(id==='nextTarget'?1:-1);
        sfx('pick');break;
      case 'badge':
        badge=true;tower().collect();sfx('pick');say('Bay Operations access badge.');break;
      case 'towerDoor':
        if(!badge)say('Bay Control requires an operations badge.');
        else{towerUnlocked=true;tower().unlock();sfx('door')}
        break;
      case 'override':
        overrideTime=overrideDuration;tower().update(overrideTime);sfx('door');say('Lobby access granted for 30 seconds.');break;
      default:useComputer(id);
    }
    updateObjective();updateHud();
    return true;
  }
  function setSeat(on){
    seat=on;
    if(!on&&manual)setManual(false);
    if(on){
      Object.assign(body,{x:seatPosition.x,z:seatPosition.z-0.36,y:0,vx:0,vz:0,vy:0});
      view.yaw=0;view.pitch=0;
    }
    art.setSeat(seat,terminal.docked);sfx('pick');
  }
  function setManual(on){
    manual=on;
    if(!on){
      if(cruising&&!cruise.returning)rejoinCourse(false);
      assistedApproach=false;
      return;
    }
    contactRead=true;
    terminal.projected=false;
    art.drawComputer(terminal,focused);
    if(!accepted){
      assistedApproach=false;
      cruising=true;cruise.engage(elapsed,lateral);
    }
    say(accepted?'Manual docking control engaged.':'Manual flight control engaged.');
  }
  function rejoinCourse(assist){
    assistedApproach=assist;
    elapsed=cruise.returnToCourse();lateral=0;
    if(elapsed<approachTiming.hail)callSent=false;
    say(assist?'Emberdeep approach assist engaged. Manual docking follows bay clearance.':'Autopilot is rejoining the Emberdeep route.',4);
  }
  function useComputer(id){
    contactRead=true;
    if(id==='read'||id==='log')terminal.mode='log';
    if(id==='scope'){
      terminal.scope=true;terminal.mode='scope';
    }
    if(id==='window'){
      if(manual)say('Telescope feed stays on the Ship Computer during manual flight.');
      terminal.scope=true;terminal.projected=!manual&&!terminal.projected;terminal.mode='scope';
    }
    if(id==='hail'){
      terminal.mode='hail';terminal.calls++;
      say(stationReply,3,'offline');
    }
    if(id==='obera'){
      terminal.mode='obera';
      say(oberaVoice,10.2,'obera');
    }
    if(id==='queue'){
      terminal.queued=true;say('Message queued for relay.');
    }
    if(id==='wait')say('Uplink standing by for line-of-sight clearance.');
    if(id==='cargo')terminal.mode='cargo';
    if(id==='launch'){
      terminal.mode='launch';
      if(terminal.docked){sfx('shipWarning');say(fuelWarning,6.2,'launch')}
      else say('Launch is unavailable during approach.');
    }
    art.drawComputer(terminal,focused);sfx('pick');
  }
  function look(dx,dy){if(!editing&&!down)lookBy(view,dx,dy)}
  function tickApproach(dt,input){
    if(!startedApproach&&body.z<cockpit.entry-0.2)startedApproach=true;
    if(terminal.docked)return;
    if(cruising){
      if(input.alternate&&!cycleHeld&&!cruise.returning)cruise.chooseTarget(1);
      cycleHeld=!!input.alternate;
      const result=cruise.tick(dt,input);
      if(result==='rendezvous')rejoinCourse(true);
      if(result==='joined')cruising=false;
      return;
    }
    const {accepted:handoff,entry,land}=approachTiming;
    if(!accepted){
      elapsed=Math.min(startedApproach?handoff:waitForFlightDeck,elapsed+dt*(assistedApproach?4:1));
      lateral=approachLane.offset*THREE.MathUtils.smoothstep(elapsed,handoff-7,handoff);
    }else if(manual){
      const outside=elapsed<entry;
      const limit=outside?approachLane.offset:approachLane.gate;
      strafe=THREE.MathUtils.damp(strafe,(input.mx||0)*(outside?2:.85),8,dt);
      lateral=clamp(lateral+strafe*dt,-limit,limit);
      const throttle=clamp(-(input.my||0),0,1);
      thrust=THREE.MathUtils.damp(thrust,throttle,throttle>0?5:input.my>0?15:8,dt);
      elapsed+=thrust*dt*(outside?1.45:1.65);
    }else{
      elapsed+=dt;
      lateral=THREE.MathUtils.damp(lateral,0,1.5,dt);
      strafe=thrust=0;
    }
    // The interlocks hold at the pressure doors and pad while the ship is out of line.
    if(elapsed>=entry&&(!ready()||Math.abs(lateral)>approachLane.gate)){
      elapsed=entry-.001;thrust=0;
    }
    if(elapsed>=land&&Math.abs(lateral)>approachLane.pad){
      elapsed=land-.001;thrust=0;
    }
    if(elapsed>=approachTiming.hail&&!callSent){
      callSent=true;sfx('shipWarning');say(dockingRequest,2.85,'send');
    }
    if(elapsed>=approachTiming.accepted&&!accepted){
      accepted=true;say(dockingAccepted,6,'accept');
    }
    if(elapsed>=approachTiming.entry&&terminal.projected){
      terminal.projected=false;art.drawComputer(terminal,focused);
    }
    if(elapsed>=approachTiming.land){
      elapsed=approachTiming.land;terminal.docked=true;
      lateral=strafe=thrust=0;manual=assistedApproach=false;
      impact=1;down=!seat;
      art.setSeat(seat,true);art.setHatch('DOCKED',airlock);
      terminal.projected=false;art.drawComputer(terminal,focused);
      sfx(seat?'shipLand':'shipFall');
      say(seat?'Docking complete. Airlock released.':'You hit the deck. Docking complete.',4);
    }
  }
  function updatePilot(){
    const outside=elapsed<approachTiming.entry;
    const aligned=Math.abs(lateral)<=(outside?approachLane.gate:approachLane.pad);
    const status=terminal.docked?'DOCKING COMPLETE':cruise.returning?'REJOINING EMBERDEEP ROUTE':
      cruising?(cruise.limited?'NAVIGATION LIMIT':'FREE FLIGHT'):assistedApproach&&!accepted?'EMBERDEEP APPROACH ASSIST':
      !accepted?'DESTINATION  EMBERDEEP':
      !manual?'AUTOPILOT ENGAGED':outside&&!ready()?'WAITING FOR HANGAR':
      !aligned?(outside?'CENTER FOR BAY ENTRY':'CENTER OVER LANDING PAD'):(outside?'BAY ENTRY ALIGNED':'LANDING PAD ALIGNED');
    const navigation=cruising&&!cruise.returning?cruise.target:null;
    art.drawPilot({manual,docked:terminal.docked,status,navigation,rejoining:cruise.returning||assistedApproach&&!accepted,
      speed:Math.round(cruise.speed/1000),
      offset:lateral/approachLane.offset,tolerance:(outside?approachLane.gate:approachLane.pad)/approachLane.offset,
      thrust,controls:manual?flightControls(!!navigation):[]});
  }
  function enterHangar(){
    stage='hangar';
    camera.far=135;camera.updateProjectionMatrix();
    const distance=-body.z;
    const p=hangarRamp.toWorld(body.x,0,distance);
    Object.assign(body,{x:p.x,z:p.z,y:hangarRamp.height(distance),vy:0});
    grounded=false;
  }
  function enterShip(local){
    stage='ship';camera.far=6000000;camera.updateProjectionMatrix();
    Object.assign(body,{x:local.x,z:-local.z,y:0,vy:0});
  }
  function update(dt,input,paused){
    if(!active||!shown)return;
    if(paused||editing){hint='';updateHud();return}
    clock+=dt;
    if(stage==='bunk'&&!warned&&clock>=0.45&&!subtitle)say(warning,5);
    if(stage==='rising'){
      rise+=dt;
      const t=THREE.MathUtils.smoothstep(rise,0,0.53);
      body.x=THREE.MathUtils.lerp(bunkPose.x,standingPose.x,t);
      body.z=THREE.MathUtils.lerp(bunkPose.z,standingPose.z,t);
      if(rise>=0.53)stage='ship';
    }
    if(stage==='ship'){
      if(crewUnlocked&&crewOpen<1){
        crewOpen=Math.min(1,crewOpen+dt*1.8);bunk.slide(crewOpen);
      }
      if(airlockOpen&&airlock<1){
        airlock=Math.min(ready()?1:0.86,airlock+dt*1.35);
        art.setHatch(airlock===1?'OPEN':'CYCLING',airlock);
      }
      bunk.vanity.update(dt);
    }
    if(stage!=='hangar')tickApproach(dt,input);
    if(stage==='ship')updatePilot();
    impact=Math.max(0,impact-dt);recover=Math.max(0,recover-dt);
    if(stage==='ship'||stage==='hangar'){
      if(!down){
        lookStep(view,dt,input.lx||0,input.ly||0);
        if(seat&&terminal.docked&&impact===0&&Math.hypot(input.mx||0,input.my||0)>0.2)setSeat(false);
        if(!seat)walker.step(dt,stage==='hangar'?{...input,jump:false}:input,view.yaw);
      }
      if(terminal.docked){
        overrideTime=Math.max(0,overrideTime-dt);
        const next=clamp(doorOpen+(overrideTime>0?1:-1)*dt/0.6,0,1);
        if(next!==doorOpen){doorOpen=next;door(doorOpen)}
        tower()?.update(overrideTime);
      }
      if(stage==='ship'&&airlock===1&&body.z>=SHIP_AIRLOCK.z)enterHangar();
      else if(stage==='hangar'&&!grounded){
        const local=hangarRamp.toLocal(body.x,body.z,rampPoint);
        if(local.z>hangarRamp.top+0.05)enterShip(local);
      }
      if(stage==='hangar'&&body.z<WALL_Z-0.4){
        arrived=true;cancel(false);sfx('door');
        arrive(body.x,body.z-0.2,view.yaw,view.pitch);finish();return;
      }
      if(news&&Math.hypot(body.x-quartersX-2,body.z-1.57)>3){news=false;art.tablet.setOpen(false)}
    }else lookStep(view,dt,input.lx||0,input.ly||0);
    position();scene.updateMatrixWorld(true);
    selected=aim();
    bunk.highlight(selected?.kind?null:typeof selected==='object'?selected:null);
    const computerFocus=typeof selected==='string'?selected:null;
    if(computerFocus!==focused){
      focused=computerFocus;art.drawComputer(terminal,focused);
    }
    hint=selected?controls()+' · '+label(selected):'';
    updateObjective();updateHud();
    art.update(clock,elapsed,lateral,cruising?cruise:null);
  }
  function render(renderer,exposure,renderHangar){
    const aspect=innerWidth/innerHeight;
    if(camera.aspect!==aspect){
      camera.aspect=aspect;camera.fov=Math.max(63,Math.min(105,THREE.MathUtils.radToDeg(2*Math.atan(0.78/aspect))));
      camera.updateProjectionMatrix();
    }
    position();
    if(stage==='hangar'){renderHangar(camera);return}
    renderer.toneMappingExposure=exposure;
    if(terminal.scope&&(terminal.mode==='scope'||terminal.projected)&&body.z<cockpit.entry)art.renderScope(renderer);
    if(elapsed>=approachTiming.entry&&ready()){
      const approach=1-THREE.MathUtils.smoothstep(elapsed,approachTiming.entry,approachTiming.land);
      dockCamera.copy(camera,false);
      dockCamera.position.add(dockOffset);
      dockCamera.position.x+=lateral;
      dockCamera.position.z+=approach*(HANGAR_BACK-SHIP_DOCK.z+8);
      dockCamera.position.y+=approach*1.45;
      dockCamera.far=135;dockCamera.updateProjectionMatrix();
      dockCamera.layers.set(0);dockCamera.updateMatrixWorld();
      renderHangar(dockCamera,true,airlockOpen);
      camera.layers.disable(1);
      try{renderCabin(renderer)}finally{camera.layers.enable(1)}
      return;
    }
    renderer.setRenderTarget(null);art.renderSky(renderer,camera);renderCabin(renderer);
  }
  function renderCabin(renderer){
    const clear=renderer.autoClear,background=scene.background;
    renderer.autoClear=false;scene.background=null;renderer.clearDepth();
    try{renderer.render(scene,camera)}
    finally{renderer.autoClear=clear;scene.background=background}
  }
  function show(on){shown=on;updateHud()}
  function cancel(closeDoor=true){
    active=false;
    if(closeDoor)door(0);
    art.disposeScope();updateHud();
  }
  refreshJacket();art.drawComputer(terminal,null);updatePilot();position();updateObjective();updateHud();
  return {update,render,look,show,cancel,wakeAlarm,
    use(x,y){return use(aim(x,y))},
    get active(){return active},get editing(){return editing},get aimed(){return !!selected&&shown},
    get position(){return {x:body.x,y:body.y,z:body.z,yaw:view.yaw,pitch:view.pitch}},
    get camera(){return camera},
    get state(){return {stage,clock,elapsed,wearing,approved,key,crewOpen,seat,down,airlock,arrived,badge,towerUnlocked,overrideTime,manual,lateral,thrust,
      cruising,returning:cruise.returning,speed:cruise.speed,heading:cruise.yaw,flightPosition:cruise.position.toArray(),
      destination:cruise.targetIndex,...terminal}}
  };
}
