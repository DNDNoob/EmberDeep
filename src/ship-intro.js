import * as THREE from 'three';
import {HP_START,hpText} from './health.js';
import {createBunkRoom} from './bunk-room.js';
import {createRoomWalker,bobY,crouchOffset,lookBy,lookStep} from './movement.js';
import {DOOR,WALL_Z,HANGAR_BACK,SHIP_DOCK,SHIP_AIRLOCK,createFlightShip,hangarRamp,constrainHangarWalk} from './hangar.js';
import {approachTiming,approachLane} from './ship-approach.js';
import {createShipCruise} from './ship-cruise.js';
import {createShipSurface,landingSpeed,oxygenCapacity} from './ship-surface.js';
import {bayPressureCycle} from './hangar-systems.js';
import {createBayLobbyGate,lobbyReleaseSeconds} from './bay-lobby-gate.js';
import {CAMERA_VIEWS,cameraViewRig,nextCameraView,sceneCameraClearance} from './camera-view.js';
import {buildIntroArt,crewDoor,hatch,quartersX,cockpit,galley,seatPosition,oberaVoice,stationReply} from './ship-intro-art.js';
import {clampMM as clamp} from './lib/math.js';
import {sayKnown,sayText} from './npc-voice.js';

const warning='Error. Response not detected. Check Ship Computer for details.';
const dockingRequest='Sending docking sequence…';
const dockingAccepted='Docking sequence accepted, please fasten your seatbelt.';
const eye=1.64,bodyRadius=0.25;
const bunkPose={x:quartersX-1.95,z:4.35,yaw:-Math.PI/2+0.19,pitch:0.12};
const standingPose={x:quartersX-0.96,z:4.52};
const waitForFlightDeck=112;
// health is hit points (src/health.js): every suffocationInterval seconds without air costs SUFFOCATION_HP, three of them are the end
const maxHearts=HP_START,suffocationInterval=10,SUFFOCATION_HP=Math.ceil(HP_START/3);
const surfaceGravity=.45;
// Flight view rides straight behind the ship facing its heading, so steering reads the same way on screen.
const shipViews=['flight','cockpit','chase','flyby'];
const shipViewLabels={flight:'Flight view',cockpit:'Cockpit view',chase:'Chase view',flyby:'Flyby view'};
const computerActions=new Set(['read','log','scope','window','hail','obera','queue','wait','cargo','atmosphere','fuel','launch']);
const portal=(value,center,half)=>Math.abs(value-center)<half-bodyRadius;

export function createShipIntro({sfx,voice,appearance,finish,ready,tower,door,aimServiceDoor,arrive,controls,flightControls,cameraControl,
  characterCamera,cycleCharacterCamera,hangarClearance,createAvatar,editName,releaseInput,crew,tabletStatus,hostFromTablet,sendCrewAction,createCrewAvatar}){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x030910);
  const cabinFill=new THREE.HemisphereLight(0xe4f3ff,0x707378,1.73);
  cabinFill.layers.enable(2);scene.add(cabinFill);
  const camera=new THREE.PerspectiveCamera(63,1,0.045,6000000);
  camera.layers.enable(1);scene.add(camera);
  const dockCamera=new THREE.PerspectiveCamera();
  const exteriorCamera=new THREE.PerspectiveCamera(58,1,.6,6000000);
  const walkingCamera=new THREE.PerspectiveCamera(),walkingRig=cameraViewRig();
  let evaModel,crewAvatar;
  exteriorCamera.layers.set(1);exteriorCamera.layers.enable(3);
  const shipOrbits={chase:{yaw:.56,pitch:.29},flyby:{yaw:2.48,pitch:.38}},orbitLimits=[.14,1.02];
  let flightShip,shipView='cockpit',flightPower=0,inputPaused=false;
  const exteriorShip=()=>shipView!=='cockpit';
  const orbitingShip=()=>!!shipOrbits[shipView];
  const lean={pitch:0,roll:0,x:0,y:0,lastPitch:0,lastYaw:0};
  const dockOffset=new THREE.Vector3(SHIP_DOCK.x,SHIP_DOCK.y,SHIP_DOCK.z);
  const bunk=createBunkRoom(sfx,appearance,{ship:true});
  bunk.group.position.set(quartersX,0,0);bunk.group.rotation.y=0;scene.add(bunk.group);
  const cruise=createShipCruise();
  const art=buildIntroArt(scene,cruise.orbits);
  const cabinClearance=sceneCameraClearance(art.cabin,{includeInstances:true});
  const quartersClearance=sceneCameraClearance(bunk.group);
  const targetList=art.targets.concat(art.terminal,art.tablet.mesh);
  const view={yaw:bunkPose.yaw,pitch:bunkPose.pitch};
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),rampPoint=new THREE.Vector3(),surfaceOrigin=new THREE.Vector3();
  const eyeFromCamera=new THREE.Vector3();
  const hud=document.getElementById('shipIntroHud'),goal=document.getElementById('shipGoal'),
    interaction=document.getElementById('shipInteraction'),caption=document.getElementById('shipCaption'),
    oxygenHud=document.getElementById('shipOxygen'),solarHud=document.getElementById('shipSolar'),cameraPanel=document.getElementById('shipCamera'),
    cameraButton=document.getElementById('shipCameraToggle'),cameraReadout=document.getElementById('shipCameraReadout'),
    heartsHud=document.getElementById('shipHearts'),lostHud=document.getElementById('shipEVALost'),retry=document.getElementById('shipEVARetry');
  const terminal={mode:'log',calls:3,scope:false,projected:false,queued:false,docked:false,bayPressure:0};
  let active=true,shown=true,stage='bunk',clock=0,rise=0,elapsed=0,startedApproach=false;
  let warned=false,captionUntil=0,objective='',hint='',subtitle='';
  let wearing=false,approved=false,key=false,crewOpen=0,crewUnlocked=false,inQuarters=true,tabletUser='';
  let inGalley=false,badge=false,towerUnlocked=false,robotRecruited=false,robotPowered=false;
  const gate=createBayLobbyGate(),passed=new Set(),crewModels=new Map();
  let guestWorld=null,orbitClock=0,landingSite=null,flightRevision=0;
  let pressurizing=false;
  let airlock=0,airlockOpen=false,grounded=false,seat=false,impact=0,down=false,recover=0;
  let editing=false,focused=null,selected=null,contactRead=false,arrived=false;
  let callSent=false,accepted=false;
  let manual=false,cruising=false,assistedApproach=false,lateral=0,strafe=0,thrust=0,cycleHeld=false;
  let surface=null,surfaceLanded=false,suited=false,oxygen=0,hearts=maxHearts,noAirTime=0,solar=1,jetBurn=false,jetTold=false,jetSnd=0;
  let mounted=false,bikeSpeed=0,rideHeld=false;
  const exposed=()=>stage==='surface'&&!surface.breathable||stage==='hangar'&&terminal.bayPressure<1;
  const walker=createRoomWalker({eye,x:bunkPose.x,z:bunkPose.z,speedMul:()=>0.68,o:{sfx},
    gravityMul:()=>stage==='surface'?surfaceGravity:1,
    ceilingAt:x=>stage==='ship'?.77:stage==='hangar'?tower().ceilingAt(x)-eye-.16:
      stage==='surface'?surface.ceilingAt(body.x,body.z,body.y)-eye-.16:Infinity,groundAt,collide});
  const body=walker.b;

  const atDoor=p=>Math.abs(p.x-DOOR.x)<DOOR.w/2+.7&&p.z>=WALL_Z-.76&&p.z<WALL_Z+1.65;
  const waitingCrew=id=>crew().members.some(({id:member,ship})=>member!==id&&!passed.has(member)&&(!ship||ship.hearts>0));
  function canPassDoor(){
    const {open,sealed}=gate.state;
    // Open state is synced from the host; any player may pass while the door is open.
    return !sealed&&open>=.99;
  }
  function applyCrewAction(action,actor){
    const {id,ship}=actor;
    if(action==='oberaLift'){
      if(ship.stage==='surface'&&ship.hearts>0&&surfaceLanded&&surface.use(actor.selection,ship,orbitClock))sfx('ding');
      return;
    }
    if(action==='tablet'){
      if(!nearTablet(ship))return;
      const {kind,index}=actor.selection??{};
      if(!['tablet','close','article','back','crewPage','crewBack'].includes(kind))return;
      if(kind==='article'||kind==='back')art.tablet.select(kind==='article'&&Number.isInteger(index)&&index>=0&&index<6?index:-1);
      else if(kind==='crewPage')art.tablet.showCrew(tabletStatus());
      else if(kind==='crewBack')art.tablet.back();
      else art.tablet.setOpen(kind==='tablet');
      tabletUser=kind==='close'?'':id;return;
    }
    if(action==='computer'){
      const {x,z,halfWidth}=cockpit.computer;
      const distance=Math.hypot(Math.max(0,Math.abs(ship.x-x)-halfWidth),ship.z-z);
      if(ship.stage==='ship'&&computerActions.has(actor.selection)&&!(actor.selection==='launch'&&surfaceLanded&&id!==crew().id)&&
        distance<3)useComputer(actor.selection);
      return;
    }
    if(action==='hatch'){
      if(ship.stage!=='ship'||!terminal.docked&&!surfaceLanded||!ship.geared&&vacuumAtHatch()||
        Math.hypot(ship.x,ship.z-hatch.z)>3.2)return;
      airlockOpen=true;return;
    }
    if(ship.stage!=='hangar'||ship.hearts<=0)return;
    if(action==='exit'){
      if(!atDoor(ship)||ship.z>=WALL_Z-.32)return;
      const {holder}=gate.state;
      if(!holder||holder===id&&waitingCrew(id))return;
      passed.add(id);
      if(holder===id||holder==='robot')gate.finish(holder);
      return;
    }
    if(!tower()?.inReach(action,ship))return;
    switch(action){
      case 'badge': if(!badge){badge=true;tower().collect()} break;
      case 'towerDoor': if(badge&&!towerUnlocked){towerUnlocked=true;tower().unlock()} break;
      case 'pressurize': if(towerUnlocked&&terminal.bayPressure<1)pressurizing=true;break;
      case 'override': if(towerUnlocked&&terminal.bayPressure===1)gate.release();break;
      case 'holdDoor': if(atDoor(ship))gate.hold(id);break;
      case 'powerBots': if(towerUnlocked)setRobotPower();break;
      case 'recruitRobot': if(robotPowered&&crew().members.length===1)robotRecruited=true;break;
    }
  }
  function nearTablet(ship){return ship?.stage==='ship'&&ship.x<quartersX+2.08&&Math.hypot(ship.x-quartersX-2,ship.z-1.57)<3}
  function sharedAction(action,selection){
    const ship=crewPresence();
    if(crew().guest)sendCrewAction(action,ship,selection);
    else applyCrewAction(action,{id:crew().id,ship,selection});
  }
  function crewPresence(){return {x:body.x,y:body.y,z:body.z,yaw:view.yaw,pitch:view.pitch,stage,hearts,suited,geared:suited&&oxygen>0,jet:jetBurn}}

  function setRobotPower(playSound=true){
    if(robotPowered)return;
    robotPowered=true;tower()?.powerBot();
    if(playSound)sfx('ding');
  }
  function updateGate(dt,lobbyPlayer){
    const session=crew(),solo=session.members.length===1;
    if(badge)tower()?.collect();
    if(towerUnlocked)tower()?.unlock();
    if(robotPowered)tower()?.powerBot();
    const leader=session.guest?session.members.find(member=>member.host)?.hub:lobbyPlayer;
    const robotReady=tower()?.updateGate(gate.state,robotRecruited,solo,dt,leader);
    if(!session.guest){
      const {holder}=gate.state;
      if(holder==='robot'&&!solo)gate.drop(holder);
      else if(holder&&holder!=='robot'){
        const presence=holder===session.id?(active?crewPresence():null):session.members.find(member=>member.id===holder)?.ship;
        if(!presence||presence.hearts<=0||!atDoor(presence))gate.drop(holder);
      }
      gate.step(dt);
      if(robotReady&&solo)gate.hold('robot');
    }
    door(gate.state.open);
    tower()?.update(gate.state,terminal.bayPressure,suited);
  }

  function groundAt(x,z){
    if(stage==='surface')return surface.groundAt(x,z,body.y);
    if(stage!=='hangar')return 0;
    const local=hangarRamp.toLocal(x,z,rampPoint);
    return grounded?tower().groundAt(x,z):hangarRamp.height(local.z);
  }
  function collide(b){
    if(stage==='surface'){surface.collide(b,surfaceOrigin);surfaceOrigin.set(b.x,0,b.z);return}
    if(stage==='hangar'){
      const local=hangarRamp.toLocal(b.x,b.z,rampPoint);
      if(grounded&&portal(local.x,hangarRamp.x,hangarRamp.width/2)&&local.z>hangarRamp.bottom&&local.z<hangarRamp.bottom+0.53)grounded=false;
      if(!grounded){
        local.x=clamp(local.x,hangarRamp.x-hangarRamp.width/2+bodyRadius,hangarRamp.x+hangarRamp.width/2-bodyRadius);
        grounded=local.z<=hangarRamp.bottom;
        const pos=hangarRamp.toWorld(local.x,0,local.z);
        b.x=pos.x;b.z=pos.z;
      }else tower().collide(b);
      constrainHangarWalk(b,bodyRadius);
      const through=canPassDoor()&&portal(b.x,DOOR.x,DOOR.w/2);
      b.z=Math.max(through?WALL_Z-0.76:WALL_Z+0.53,b.z);
      // Follow slopes on foot while leaving the vertical jump arc to the walker.
      const floor=groundAt(b.x,b.z);
      if(b.y<floor||b.vy===0&&b.y-floor<=.22){b.y=floor;b.vy=0}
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
      if(Math.abs(b.z-3.10)<.88)b.x=clamp(b.x,-1.39,1.36);
      if(airlock<1||vacuumAtHatch()&&(!suited||oxygen<=0))b.z=Math.min(b.z,hatch.z-bodyRadius);
    }else{
      if(Math.abs(b.x)>1.94)b.z=Math.min(b.z,cockpit.entry-0.26);
      b.z=Math.max(b.z,cockpit.front+0.41);
      b.x=clamp(b.x,-4.08,4.08);
      if(b.x>-3.28&&b.x<3.5)b.z=Math.max(b.z,-12.52);
    }
  }
  function say(text,seconds=3,id){
    subtitle=text;captionUntil=clock+seconds;
    if(id)voice(id);
    else if(/^(Descending to|Touchdown )/.test(text))sayText(text,{speaker:'ship_computer'});   // built from the destination: live voice only
    else sayKnown(text);
  }
  function wakeAlarm(){
    if(!active||!shown||warned)return;
    warned=true;sfx('shipWarning');say(warning,7.6,'warning');
  }
  function refreshJacket(){
    art.syncJacket(appearance.getName(),appearance.getJacketColor(),appearance.getLook(),wearing);
    bunk.vanity.setJacket(wearing,approved,wearing&&!key);
    art.familyPhoto.update(appearance.getLook(),appearance.getColor(),appearance.getJacketColor(),wearing);
  }
  function vacuumAtHatch(){return surfaceLanded&&!surface.breathable||terminal.docked&&terminal.bayPressure<1}
  function changeSuit(on){
    suited=on;art.setSuit(on);sfx('pick');jetBurn=false;
    if(on&&!jetTold){jetTold=true;say('The pack on your back is solar. Hold jump where the sky is open.',4)}
  }
  function openSky(){
    if(stage==='surface'&&surface)return !(surface.ceilingAt(body.x,body.z,body.y)<body.y+12);
    return false;
  }
  function launchRoom(){
    if(stage==='ship')return 0.95-body.y;
    if(stage==='hangar')return tower().ceilingAt(body.x)-eye-.16-body.y;
    if(stage==='surface'&&surface)return surface.ceilingAt(body.x,body.z,body.y)-eye-.16-body.y;
    return 0;
  }
  function stepJetpack(dt,input){
    jetBurn=false;
    if(!suited||seat||down)return;
    if(openSky())solar=Math.min(1,solar+dt*0.2);
    const room=launchRoom();
    const sc=walker.scale;
    const roof=stage==='hangar'?26:stage==='surface'?42:0.95;
    if(input.jump&&solar>0.05&&room>1.15){
      if(walker.ev?.jumped&&solar>=0.16){body.vy=Math.max(body.vy,6.4*sc);solar-=0.16;jetBurn=true}
      else if(walker.ev&&!walker.ev.ground){body.vy=Math.min(7.2*sc,body.vy+16*sc*dt);solar=Math.max(0,solar-dt*0.62);jetBurn=true}
    }
    if(body.y>roof){body.y=roof;if(body.vy>0)body.vy=0;jetBurn=jetBurn&&body.y<roof}
    if(!jetBurn){jetSnd=0;return}
    jetSnd-=dt;
    if(jetSnd<=0){sfx('jet');jetSnd=0.22}
  }
  function updateObjective(){
    const lobby=gate.state,id=crew().id;
    if(exposed()&&oxygen===0)objective=stage==='surface'?'No oxygen. Get back inside the ship.':'No oxygen. Get to the ship or pressurize the hangar.';
    else if(stage==='surface'){
      if(surface.bike&&!mounted&&Math.hypot(body.x-surface.bike.position.x,body.z-surface.bike.position.z)<2.5){
        objective='Press R to mount the hoverbike.';
      }else if(mounted){
        objective='Ride the hoverbike. Press R to dismount.';
      }else{
        objective=surface.atmospheric?'Explore Aurelia. The enclosed bridges lead to the conservatory and observatory.':
          surface.name==='OBERA II'?'Explore the jungle. Follow the clearing back to the ship.':
          surface.breathable?(surface.pad&&Math.abs(body.y+SHIP_DOCK.y)<2?'Follow the rooftop path to the elevator. Select Street lobby to reach the avenue.':
          body.y+(surface.pad?.y??0)>8?'Follow tower signs to the crossings or take an elevator back to the street.':
          'Explore Obera I. The tower entrances are along the avenue.'):
          oxygen<45?'Return up the ramp for oxygen.':surface.name==='OBERA III'?
            'Follow the canyon to the caves. Leave enough oxygen for the walk back.':'Explore the surface. Return up the ramp to board.';
      }
    }else if(stage==='hangar'){
      objective=lobby.holder===id?(waitingCrew(id)?'Keep holding the door while the crew passes.':'The crew is through. Step into the lobby.'):
        lobby.holder?'The door is held open. Cross into the lobby.':
        lobby.seconds>0?'The lobby door is released for '+Math.ceil(lobby.seconds)+'s.':
        pressurizing?'Wait for Hangar 3 to finish pressurizing.':
        towerUnlocked?terminal.bayPressure<1?'Use the Bay Control console to pressurize Hangar 3.':
        crew().members.length===1&&!robotPowered?'Restore power to the service bot at Bay Control.':
        crew().members.length===1&&!robotRecruited?'Ask the service bot to help hold the lobby door.':
        crew().members.length>1?'Send a crewmate to the lobby door before using Bay Control.':'Use the lobby release at Bay Control.':
        badge?'Use the access badge to unlock Bay Control.':'Find a way into the Bay Control tower.';
    }else if(stage==='bunk'||stage==='rising')objective='Get out of bed.';
    else if(!wearing)objective='Put on your jacket.';
    else if(!approved)objective='Edit or approve your nametag at the mirror.';
    else if(!key)objective='Select the access card in the mirror.';
    else if(!crewUnlocked)objective='Unlock the crew quarters.';
    else if(down)objective='Get back on your feet.';
    else if(terminal.docked)objective=vacuumAtHatch()&&(!suited||oxygen<=0)?
      'Hangar 3 is in vacuum. Equip the EVA suit and oxygen by the aft airlock.':'Leave through the airlock.';
    else if(surface?.motion)objective=surface.motion==='landing'?'Stay seated for surface touchdown.':'Stay seated until liftoff is complete.';
    else if(surfaceLanded)objective=surface.breathable?'Open the aft airlock to explore '+(surface.atmospheric?'Aurelia':surface.name==='OBERA II'?'Obera II':'Obera I')+', or select Liftoff.':
      !suited?'Put on the EVA suit beside the aft airlock.':
      oxygen<=0?'Connect an oxygen tank across from the EVA locker.':'Open the aft airlock for a surface walk, or select Liftoff.';
    else if(cruise.returning)objective=assistedApproach?'Follow the approach assist to Emberdeep.':'Autopilot is rejoining the Emberdeep route.';
    else if(cruise.approaching)objective='Matching orbit with '+cruise.approaching+'.';
    else if(surfaceApproach())objective='Use Surface Landing to touch down at '+landingName(surfaceApproach())+'.';
    else if(cruising&&cruise.orbitalTarget)objective='Fly toward the selected destination or use Approach Assist.';
    else if(cruising)objective='Fly freely or resume autopilot to Emberdeep.';
    else if(manual&&accepted)objective=elapsed<approachTiming.entry?'Guide the ship through the hangar doors.':'Line up with the landing pad.';
    else if(accepted)objective=seat?'Stay seated or take manual control.':'Fasten the seatbelt at the pilot seat.';
    else if(!startedApproach&&elapsed>=waitForFlightDeck)objective='Sit in the pilot seat and begin the asteroid approach.';
    else if(!contactRead)objective='Check the Ship Computer on the flight deck.';
    else if(!startedApproach)objective='Check the station, then begin the asteroid approach from the pilot seat.';
    else objective='Stay seated while autopilot flies the approach.';
  }
  function updateHud(){
    hud.hidden=!active||!shown||editing;
    hud.classList.toggle('ship-exterior',exteriorShip());
    lostHud.hidden=hearts>0;
    if(goal.textContent!==objective)goal.textContent=objective;
    if(interaction.textContent!==hint)interaction.textContent=hint;
    const line=clock<captionUntil?subtitle:'';
    if(caption.textContent!==line)caption.textContent=line;
    const walking=canUseWalkingView();
    cameraPanel.hidden=!canUseShipView()&&!walking;
    if(!cameraPanel.hidden){
      const shortcut=cameraControl(),label=walking?CAMERA_VIEWS[nextCameraView(characterCamera())]:shipViewLabels[nextShipView()];
      const button=shortcut?shortcut+' · '+label:label;
      if(cameraButton.textContent!==button)cameraButton.textContent=button;
      cameraReadout.hidden=!exteriorShip();
      if(exteriorShip()){
        const target=cruise.target;
        const readout=surface?.motion==='landing'?'SURFACE DESCENT':surface?.motion==='launching'?'LIFTOFF':
          cruising&&!cruise.returning?target.name+'  '+target.range+'  /  '+Math.round(cruise.speed/1000)+' KM/S':
          accepted?'EMBERDEEP DOCKING APPROACH':'AUTOPILOT TO EMBERDEEP';
        if(cameraReadout.textContent!==readout)cameraReadout.textContent=readout;
      }
    }
    const showOxygen=suited&&vacuumAtHatch();
    oxygenHud.hidden=!showOxygen;
    if(showOxygen){
      const seconds=Math.ceil(oxygen);
      const text=exposed()&&seconds===0?'NO OXYGEN  ·  NEXT HEART IN '+Math.ceil(suffocationInterval-noAirTime)+'s':
        'OXYGEN  '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      if(oxygenHud.textContent!==text)oxygenHud.textContent=text;
      oxygenHud.classList.toggle('reserve',oxygen<45);
    }
    const showSolar=suited&&(stage==='ship'||stage==='hangar'||stage==='surface');
    solarHud.hidden=!showSolar;
    if(showSolar){
      const text='SOLAR  '+Math.round(solar*100)+'%';
      if(solarHud.textContent!==text)solarHud.textContent=text;
      solarHud.classList.toggle('dim',solar<0.2);
    }
    heartsHud.hidden=!showOxygen&&hearts===maxHearts;
    const health=hpText(hearts,maxHearts);
    if(heartsHud.textContent!==health){heartsHud.textContent=health;heartsHud.setAttribute('aria-label',`${hearts} of ${maxHearts} hit points`)}
  }
  function position(){
    const riseAmount=THREE.MathUtils.smoothstep(rise,0,0.53);
    let height=eye+body.y+bobY(body,walker.scale)-crouchOffset(body,eye),roll=0,pitch=view.pitch;
    if(stage==='bunk'||stage==='rising'){
      height=THREE.MathUtils.lerp(1.16,eye,riseAmount);
      roll=-0.16*(1-riseAmount);
      pitch+=0.055*(1-riseAmount);
    }
    if(seat)height=1.82;
    if(impact>0){
      const amplitude=seat?0.051:0.16;
      height+=Math.sin(impact*40)*impact*amplitude;
      roll+=Math.sin(impact*32)*impact*amplitude;
    }
    if(hearts===0||down||recover>0){
      const low=hearts===0?1:down?THREE.MathUtils.smoothstep(1-impact,0,0.5):recover/0.56;
      height=THREE.MathUtils.lerp(height,0.39,low);
      roll-=low*0.38;pitch+=low*0.15;
    }
    camera.position.set(body.x,height,body.z);
    camera.rotation.set(pitch,-view.yaw,roll,'YXZ');camera.updateMatrixWorld();
  }
  function aim(x,y){
    if(hearts===0||exteriorShip())return null;
    if(stage==='bunk')return 'rise';
    if(stage!=='ship'&&stage!=='hangar'&&stage!=='surface'||surface?.motion||down)return down&&impact===0?'recover':null;
    position();
    const cursor=x!==undefined&&y!==undefined;
    const pickCamera=cursor&&placeWalkingCamera()?walkingCamera:camera;
    ray.layers.set(stage==='surface'?1:0);
    ray.setFromCamera(pointer.set(x??0,y??0),pickCamera);
    // A shoulder camera can sit behind another prop in the narrow passage. Start picking near the player's eye.
    ray.near=pickCamera!==camera&&characterCamera()==='third'?
      Math.max(0,eyeFromCamera.subVectors(camera.position,ray.ray.origin).dot(ray.ray.direction)-bodyRadius):0;
    if(stage==='surface')return surface.aim(ray,body);
    if(stage==='hangar')return aimServiceDoor(ray,camera.position)||tower().aim(ray,camera.position);
    if(inQuarters){
      const vanity=bunk.vanity.aim(ray,body.x-quartersX,body.z,camera.position);
      if(vanity)return vanity;
    }
    const hit=ray.intersectObjects(targetList.filter(o=>o.visible))[0];
    const action=hit?.object.userData.action;
    const flightControl=action==='pilot'||action==='previousTarget'||action==='nextTarget'||action==='surfaceFlight';
    if(hit&&hit.point.distanceTo(camera.position)<(flightControl?3.15:2.85)){
      if(hit.object===art.terminal)return terminalAction(hit.uv);
      if(hit.object===art.tablet.mesh)return art.tablet.action(hit.uv);
      return action;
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
    atmosphere:'Read atmosphere sensors',fuel:'Check hangar fuel report',pressurize:'Pressurize Hangar 3',
    towerSuit:'Stow spacesuit',badge:'Pick up bay access badge',towerDoor:'Use Bay Control door',override:'Release lobby door for '+lobbyReleaseSeconds+' seconds',
    holdDoor:'Hold lobby door',powerBots:'Power on service bots',recruitRobot:'Ask the maintenance robot for help',
    serviceDoor:'Try emergency access door'
  };
  function label(id){
    if(typeof id==='object')return id.label;
    if(id==='seat')return seat?'Unfasten seatbelt':terminal.docked||surfaceLanded?'Sit down':'Sit and fasten seatbelt';
    if(id==='pilot')return manual?'Resume autopilot':seat?'Take manual control':'Sit and take manual control';
    if(id==='suit')return suited?'Stow spacesuit':'Put on spacesuit';
    if(id==='oxygen')return oxygen>0?'Swap oxygen tank':'Connect oxygen tank';
    if(id==='surfaceFlight')return canBeginApproach()?(seat?'Begin asteroid approach':'Sit and begin asteroid approach'):surfaceLanded?'Lift off':cruise.approaching?'Cancel approach assist':
      surfaceApproach()?'Land at '+landingName(surfaceApproach()):'Approach '+cruise.destinationName;
    if(id==='window'&&terminal.projected)return 'Restore cockpit window view';
    if(id==='quarters'&&key)return 'Unlock crew quarters';
    if(id==='towerDoor'&&badge)return 'Unlock Bay Control';
    return labels[id]||'';
  }
  function use(id){
    if(!id||editing||!shown||!active)return false;
    if(id.kind==='oberaLift'){sharedAction(id.kind,id.id);return true}
    if(id.kind){
      if(id.kind==='crewHost'){
        hostFromTablet(message=>say(message,5));art.tablet.showCrew(tabletStatus(),false);
        if(tabletUser==='local')tabletUser=crew().id;
      }else sharedAction('tablet',id);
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
        wearing=true;refreshJacket();sfx('pick');say('An access card peeks out of your jacket pocket.');break;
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
        else{key=true;refreshJacket();sfx('pick');say('You found the crew quarters access card.')}
        break;
      case 'quarters':
        if(!key)say('The crew quarters are locked.');
        else if(!crewUnlocked){crewUnlocked=true;sfx('door');bunk.unlock()}
        break;
      case 'hatch':
        if(!terminal.docked&&!surfaceLanded)say('Airlock sealed during flight.');
        else if(vacuumAtHatch()&&(!suited||oxygen<=0))say('Put on the EVA suit and connect an oxygen tank before opening the airlock.');
        else if(!airlockOpen){sharedAction('hatch');sfx('door')}
        break;
      case 'surfaceFlight':
        if(crew().guest){say('The host controls the ship.');break}
        if(canBeginApproach())beginApproach();
        else if(surfaceLanded)liftOff();
        else if(cruise.approaching)cruise.startApproach();
        else if(surfaceApproach())landOnSurface(surfaceApproach());
        else if(cruise.orbitalTarget)cruise.startApproach();
        break;
      case 'suit':
        if(suited&&vacuumAtHatch()&&(airlockOpen||airlock>0)){
          sealAirlock();say('Airlock sealed. Suit stowed.');
        }
        changeSuit(!suited);break;
      case 'oxygen':
        if(!suited)say('Put on the EVA suit first.');
        else{oxygen=oxygenCapacity;sfx('pick');say('Oxygen tank connected.')}
        break;
      case 'seat':
        setSeat(!seat);
        break;
      case 'pilot':
        if(crew().guest){say('The host controls the ship.');break}
        if(!seat)setSeat(true);
        setManual(!manual);
        sfx('pick');break;
      case 'previousTarget':
      case 'nextTarget':
        cruise.chooseTarget(id==='nextTarget'?1:-1);
        sfx('pick');break;
      case 'badge':
        sharedAction('badge');sfx('pick');say('Bay Operations access badge.');break;
      case 'serviceDoor':
        sfx('door');say('The emergency access door is locked.');break;
      case 'powerBots':
        sharedAction('powerBots');break;
      case 'towerDoor':
        if(!badge)say('Bay Control requires an operations badge.');
        else{sharedAction('towerDoor');sfx('door')}
        break;
      case 'pressurize':
        if(!pressurizing&&terminal.bayPressure<1){
          sharedAction('pressurize');sfx('door');say('Hangar pressurization started. Keep your suit on until the air is breathable.',5);
        }
        break;
      case 'towerSuit':
        if(terminal.bayPressure<1)say('Keep your spacesuit on until the hangar is pressurized.');
        else if(suited){changeSuit(false);say('Spacesuit stowed. Hangar atmosphere is breathable.')}
        break;
      case 'override':
        if(terminal.bayPressure<1)say('Pressurize Hangar 3 before opening the lobby door.');
        else{sharedAction('override');sfx('door');say('Lobby door released for four seconds.')}
        break;
      case 'holdDoor':{
        if(!atDoor(body))say('Stand in the doorway and use the hold lever during the release.');
        else if(gate.state.seconds<=0)say('Have a crewmate trigger the release from Bay Control.');
        else sharedAction('holdDoor');
        break;
      }
      case 'recruitRobot':
        if(!robotPowered){say('The service bot is offline.');break}
        sharedAction('recruitRobot');sfx('pick');say('Milo will hold the lobby door. Use the release at Bay Control.',5);break;
      default:
        if(id==='launch'&&surfaceLanded&&crew().guest)say('The host controls the ship.');
        else if(crew().guest)sharedAction('computer',id);
        else useComputer(id);
    }
    updateObjective();updateHud();
    return true;
  }
  function setSeat(on){
    seat=on;
    if(!on)shipView='cockpit';
    if(!on&&manual)setManual(false);
    if(on){
      Object.assign(body,{x:seatPosition.x,z:seatPosition.z-0.36,y:0,vx:0,vz:0,vy:0});
      view.yaw=0;view.pitch=0;
    }
    art.setSeat(seat,terminal.docked||surfaceLanded);sfx('pick');
  }
  function setManual(on){
    manual=on;
    if(!on){
      if(cruising&&!cruise.returning&&!surfaceLanded&&!surface?.motion)rejoinCourse(false);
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
    flyFromFlightView();
  }
  function canBeginApproach(){
    return !startedApproach&&!accepted&&!cruising&&!terminal.docked&&!surfaceLanded&&!surface?.motion;
  }
  function beginApproach(){
    if(!seat)setSeat(true);
    startedApproach=true;contactRead=true;
    sfx('shipWarning');say('Asteroid approach sequence initiated. Autopilot is taking the ship in to Emberdeep.',4);
  }
  function rejoinCourse(assist){
    assistedApproach=assist;
    if(assist)startedApproach=true;
    elapsed=cruise.returnToCourse();lateral=0;
    if(elapsed<approachTiming.hail)callSent=false;
    say(assist?'Emberdeep approach assist engaged. Manual docking follows bay clearance.':'Autopilot is rejoining the Emberdeep route.',4);
  }
  function surfaceApproach(){
    if(!cruising||cruise.returning||cruise.approaching||surface?.motion||surfaceLanded)return null;
    const nearby=cruise.landingBody();
    return !cruise.orbitalTarget||nearby===cruise.orbitalTarget?nearby:null;
  }
  const landingName=destination=>cruise.landingPad?.name??destination.name;
  function landOnSurface(destination){
    if(cruise.speed>landingSpeed){say('Brake before starting the landing sequence.');return}
    surface??=createShipSurface(scene,cruise);
    const offset=cruise.position.clone().sub(destination.center).toArray();
    landingSite={id:++flightRevision,body:destination.id,pad:cruise.landingPad?.id,offset,time:orbitClock,
      position:cruise.position.toArray(),yaw:cruise.yaw,pitch:cruise.pitch};
    surface.land(destination,offset,landingSite.pad,landingSite.time??orbitClock);
    say('Descending to '+landingName(destination)+'.',4);
  }
  function sealAirlock(){
    airlockOpen=false;airlock=0;art.setHatch('SEALED',0);
  }
  function liftOff(){
    if(!seat)setSeat(true);
    sealAirlock();
    surfaceLanded=false;manual=true;
    terminal.mode='liftoff';art.drawComputer(terminal,focused);
    surface.launch();
    say('Airlock sealed. Lifting off.',3);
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
    if(id==='cargo'||id==='atmosphere'||id==='fuel')terminal.mode=id;
    if(id==='launch'){
      terminal.mode='launch';
      if(terminal.docked){sfx('shipWarning');say('Launch aborted. Hangar 3 fuel depot is empty. See the hangar fuel report.',6.2,'launch')}
      else if(surfaceLanded)liftOff();
      else say('Launch is unavailable during approach.');
    }
    art.drawComputer(terminal,focused);sfx('pick');
  }
  function canUseShipView(){
    return active&&shown&&!inputPaused&&!editing&&stage==='ship'&&seat&&!terminal.docked&&!surfaceLanded&&elapsed<approachTiming.entry;
  }
  function canUseWalkingView(){
    return hearts>0&&active&&shown&&!inputPaused&&!editing&&!down&&!seat&&!surface?.motion&&
      (stage==='ship'||stage==='surface'||stage==='hangar');
  }
  function nextShipView(){return shipViews[(shipViews.indexOf(shipView)+1)%shipViews.length]}
  function toggleCamera(){
    if(canUseWalkingView()){cycleCharacterCamera();updateHud();return true}
    if(!canUseShipView())return false;
    setShipView(nextShipView());
    updateHud();
    return true;
  }
  function setShipView(id){
    shipView=id;
    if(exteriorShip())flightShip??=createFlightShip(scene);
    selected=null;hint='';
  }
  // Flying the ship yourself starts in the flight view; the camera button still cycles back to the cockpit.
  function flyFromFlightView(){
    if(canUseShipView()&&shipView==='cockpit')setShipView('flight');
  }
  cameraButton.addEventListener('click',()=>{if(toggleCamera())cameraButton.blur()});
  // The hull leads pitch and turns: nose up and a little higher when climbing, banked and drifting into a turn.
  function leanShip(dt){
    if(dt<=0)return;
    const pitchRate=(cruise.pitch-lean.lastPitch)/dt;
    const yawRate=Math.atan2(Math.sin(cruise.yaw-lean.lastYaw),Math.cos(cruise.yaw-lean.lastYaw))/dt;
    lean.lastPitch=cruise.pitch;lean.lastYaw=cruise.yaw;
    const flying=cruising&&!surface?.motion&&!surfaceLanded;
    const pitch=flying?clamp(pitchRate*.42,-.36,.36):0;
    const roll=flying?clamp(-yawRate*.5,-.5,.5):clamp(-strafe*.14,-.3,.3);
    lean.pitch=THREE.MathUtils.damp(lean.pitch,pitch,4,dt);
    lean.roll=THREE.MathUtils.damp(lean.roll,roll,4,dt);
    lean.y=lean.pitch*3.2;lean.x=-lean.roll*2.4;
  }
  function look(dx,dy){
    if(hearts===0||editing||down)return;
    if(orbitingShip())lookBy(shipOrbits[shipView],dx,dy,orbitLimits);
    else if(!exteriorShip())lookBy(view,dx,dy);
  }
  function tickApproach(dt,input){
    if(crew().guest)return;
    if(terminal.docked)return;
    if(surface?.motion){
      const result=surface.tick(dt);
      if(result==='landing'){
        surfaceLanded=true;impact=.62;
        art.setSeat(seat,true);art.setHatch(surface.breathable?'BREATHABLE / SEALED':'SURFACE / SEALED',0);
        say(surface.pad?'Touchdown at '+surface.pad.name+'. The elevator is beyond the garden.':
          surface.atmospheric?'Touchdown in Aurelia. Cabin pressure matches the arrivals dome.':
          surface.name==='OBERA II'?'Touchdown on Obera II. The air is breathable.':
          surface.name==='OBERA III'?'Touchdown on Obera III. Equip your EVA suit and oxygen for the canyon.':
          surface.breathable?'Touchdown on Obera I. Open the aft airlock to explore the city.':
          'Touchdown. Put on the EVA suit and connect oxygen before opening the ramp.',5);
        sfx('shipLand');
      }else if(result==='launching'){
        art.setSeat(seat,false);
        if(terminal.mode==='liftoff'){terminal.mode='log';art.drawComputer(terminal,focused)}
        say('Liftoff complete. Manual flight control engaged.');
        flyFromFlightView();
      }
      return;
    }
    if(surfaceLanded)return;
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
      // The ship coasts in and holds short of the station until the pilot starts the approach from the seat.
      if(startedApproach)elapsed=Math.min(handoff,elapsed+dt*(assistedApproach?4:1));
      else if(elapsed<waitForFlightDeck)elapsed=Math.min(waitForFlightDeck,elapsed+dt);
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
      art.setSeat(seat,true);art.setHatch('VACUUM / EVA REQUIRED',airlock);
      terminal.projected=false;art.drawComputer(terminal,focused);
      sfx(seat?'shipLand':'shipFall');
      say(seat?'Docking complete. Hangar atmosphere is vacuum. EVA gear required.':'You hit the deck. Hangar atmosphere is vacuum. EVA gear required.',5);
    }
  }
  function updatePilot(){
    const outside=elapsed<approachTiming.entry;
    const aligned=Math.abs(lateral)<=(outside?approachLane.gate:approachLane.pad);
    const parked=terminal.docked||surfaceLanded||!!surface?.motion;
    const siteName=surface?.pad?.name.toUpperCase()??surface?.name;
    const status=surfaceLanded?'LANDED · '+siteName:surface?.motion==='landing'?'DESCENDING TO '+siteName:
      surface?.motion==='launching'?'CLIMBING TO ORBIT':terminal.docked?'DOCKING COMPLETE':cruise.returning?'REJOINING EMBERDEEP ROUTE':
      cruise.approaching?'MATCHING ORBIT':
      cruising?(cruise.limited?'NAVIGATION LIMIT':'FREE FLIGHT'):assistedApproach&&!accepted?'EMBERDEEP APPROACH ASSIST':
      !accepted?(startedApproach?'APPROACHING  EMBERDEEP':elapsed>=waitForFlightDeck?'HOLDING  ·  EMBERDEEP':'DESTINATION  EMBERDEEP'):
      !manual?'AUTOPILOT ENGAGED':outside&&!ready()?'WAITING FOR HANGAR':
      !aligned?(outside?'CENTER FOR BAY ENTRY':'CENTER OVER LANDING PAD'):(outside?'BAY ENTRY ALIGNED':'LANDING PAD ALIGNED');
    const navigation=cruising&&!cruise.returning&&!parked?cruise.target:null;
    art.drawPilot({time:clock,manual:manual&&!parked,docked:parked,parkedLabel:terminal.docked?'DOCKED':surfaceLanded?'LANDED':'ASSIST',
      status,navigation,rejoining:cruise.returning||assistedApproach&&!accepted,holding:!startedApproach&&!cruising&&!parked,
      surfaceCoordinates:surfaceLanded?surface.coordinates:'',
      speed:Math.round(cruise.speed/1000),
      offset:lateral/approachLane.offset,tolerance:(outside?approachLane.gate:approachLane.pad)/approachLane.offset,
      thrust,controls:manual?flightControls(!!navigation):[]});
    const approaching=surfaceApproach(),altitude=cruising&&!parked?Math.max(0,cruise.altitude/1000):0;
    const assist=cruising&&!parked&&!cruise.returning&&(cruise.approaching||cruise.orbitalTarget&&!approaching);
    const begin=canBeginApproach();
    art.setSurface(begin?'asteroid':surfaceLanded?'launch':approaching?'land':assist?'approach':'',
      begin?'BEGIN SEQUENCE':surfaceLanded?siteName:approaching?cruise.speed>landingSpeed?'BRAKE TO LAND':landingName(approaching).toUpperCase():
      assist?cruise.approaching?'CANCEL ASSIST':cruise.destinationName:
      altitude>0?Math.round(altitude)+' KM ALTITUDE':'STANDBY',clock);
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
  function enterSurface(){
    stage='surface';art.cabin.visible=bunk.group.visible=false;
    body.z=Math.max(body.z,SHIP_AIRLOCK.z+.14);
  }
  function boardFromVacuum(retrying=false){
    stage='ship';art.cabin.visible=bunk.group.visible=true;
    camera.far=6000000;camera.updateProjectionMatrix();
    Object.assign(body,{x:retrying?0:body.x,z:retrying?5.85:SHIP_AIRLOCK.z-.26,y:0,vx:0,vz:0,vy:0,bob:0});
    if(retrying){
      sealAirlock();tower()?.resetWalker();
      hearts=maxHearts;noAirTime=0;
      say('Connect a fresh tank before heading outside.',5);
    }
  }
  retry.addEventListener('click',()=>{
    if(hearts!==0||!active||!shown)return;
    boardFromVacuum(true);retry.blur();updateObjective();updateHud();
  });
  function updateBay(dt){
    if(!crew().guest&&pressurizing){
      const before=terminal.bayPressure;
      terminal.bayPressure=Math.min(1,before+dt/bayPressureCycle);
      if(Math.floor(before*100)!==Math.floor(terminal.bayPressure*100)&&terminal.mode==='atmosphere')
        art.drawComputer(terminal,focused);
      if(terminal.bayPressure===1){
        pressurizing=false;
        art.setHatch(airlock===1?'OPEN':'HANGAR BREATHABLE',airlock);
        say('Hangar pressure stable. You can remove your spacesuit.',5);
      }
    }
    updateGate(dt);
  }
  function drainOxygen(dt){
    const before=oxygen;
    oxygen=Math.max(0,oxygen-dt);
    if(before>=45&&oxygen<45){sfx('shipWarning');say('Oxygen reserve. Return to the ship.',4)}
    if(oxygen>0)return;
    if(before>0){sfx('shipWarning');say('Oxygen depleted.',4)}
    noAirTime+=Math.max(0,dt-before);
    if(noAirTime+1e-9<suffocationInterval)return;
    noAirTime=Math.max(0,noAirTime-suffocationInterval);
    hearts=Math.max(0,hearts-SUFFOCATION_HP);
    if(hearts>0){sfx('hurt');return}
    sfx('die');releaseInput();hint='';selected=null;
    updateHud();retry.focus();
  }
  function update(dt,input,paused){
    if(!active||!shown||hearts===0)return;
    inputPaused=paused;
    if(paused||editing){hint='';updateHud();return}
    clock+=dt;
    orbitClock+=dt;
    cruise.orbits.update(orbitClock);
    if(surfaceLanded||surface?.motion){cruise.updateBodies();surface.follow(orbitClock)}
    if(surfaceLanded||(surface?.atmospheric&&surface.motion))surface.advance(orbitClock,stage==='surface'?body:null);
    if(guestWorld?.late&&ready()){
      arrived=true;cancel(false);arrive(DOOR.x,WALL_Z-.8,0,0);finish();return;
    }
    if(guestWorld?.cruising&&!surface?.motion&&!surfaceLanded)cruise.position.lerp(guestWorld.position,1-Math.exp(-14*dt));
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
        airlock=Math.min(surfaceLanded||ready()?1:0.86,airlock+dt*1.35);
        art.setHatch(airlock===1?'OPEN':'CYCLING',airlock);
      }
      bunk.vanity.update(dt);
      art.familyPhoto.update(appearance.getLook(),appearance.getColor(),appearance.getJacketColor(),wearing);
      if(tabletUser)art.tablet.showCrew(tabletStatus(),false);
    }
    if(stage!=='hangar'&&stage!=='surface')tickApproach(dt,input);
    if(exteriorShip()&&!canUseShipView())shipView='cockpit';
    leanShip(dt);
    if(exteriorShip()){
      flightPower=THREE.MathUtils.damp(flightPower,manual?Math.max(0,-(input.my||0)):.52,4.2,dt);
      flightShip.update(clock,flightPower);
      flightShip.lean(lean.pitch,lean.roll,lean.x,lean.y);
    }
    if(stage==='ship')updatePilot();
    impact=Math.max(0,impact-dt);recover=Math.max(0,recover-dt);
    if(stage==='ship'||stage==='hangar'||stage==='surface'){
      if(!down){
        if(orbitingShip())lookStep(shipOrbits[shipView],dt,input.lx||0,input.ly||0,orbitLimits);
        else if(!exteriorShip())lookStep(view,dt,input.lx||0,input.ly||0);
        if(seat&&(terminal.docked||surfaceLanded)&&impact===0&&Math.hypot(input.mx||0,input.my||0)>0.2)setSeat(false);
        if(stage==='surface'){
          surfaceOrigin.set(body.x,0,body.z);
          const ridePressed=!!input.ride&&!rideHeld;
          rideHeld=!!input.ride;
          if(surface.bike&&!mounted&&Math.hypot(body.x-surface.bike.position.x,body.z-surface.bike.position.z)<2.2){
            if(ridePressed){mounted=true;say('You mount the hoverbike.',2);sfx('pick')}
          }
          if(mounted&&ridePressed){mounted=false;say('You dismount.',1.5);sfx('pick')}
        }
        if(stage==='surface'&&mounted&&surface.bike){
          const bike=surface.bike;
          const turn=(input.lx||0)*1.8*dt;
          view.yaw+=turn;
          const thrust=Math.max(0,-(input.my||0));
          bikeSpeed=THREE.MathUtils.damp(bikeSpeed,thrust*8.5,4,dt);
          const dx=Math.sin(view.yaw)*bikeSpeed*dt;
          const dz=-Math.cos(view.yaw)*bikeSpeed*dt;
          body.x+=dx;body.z+=dz;
          body.y=surface.groundAt(body.x,body.z)+0.35;
          bike.position.set(body.x,body.y-0.25,body.z);
          bike.rotation.y=view.yaw;
          bike.userData.pose(clock,{speed:bikeSpeed/8,hover:1});
          if(input.jump)body.y+=0.8;
        }else if(!seat)walker.step(dt,input,view.yaw);
        stepJetpack(dt,input);
      }else jetBurn=false;
      if(terminal.docked)updateBay(dt);
      if(stage==='ship'&&airlock===1&&body.z>=SHIP_AIRLOCK.z){
        if(surfaceLanded)enterSurface();
        else enterHangar();
      }else if(stage==='surface'){
        if(body.z<=SHIP_AIRLOCK.z+.02&&body.z>7.8&&Math.abs(body.x)<1.86&&Math.abs(body.y)<.5)boardFromVacuum();
      }
      else if(stage==='hangar'&&!grounded){
        const local=hangarRamp.toLocal(body.x,body.z,rampPoint);
        if(local.z>hangarRamp.top+0.05)enterShip(local);
      }
      if(stage==='hangar'&&body.z<WALL_Z-0.4){
        sharedAction('exit');
        arrived=true;cancel(false);sfx('door');
        arrive(body.x,body.z-0.2,view.yaw,view.pitch);finish();return;
      }
      if(exposed())drainOxygen(dt);
      else noAirTime=0;
    }else lookStep(view,dt,input.lx||0,input.ly||0);
    const session=crew();
    if(tabletUser&&!session.guest){
      const reader=tabletUser===session.id?crewPresence():session.members.find(member=>member.id===tabletUser)?.ship;
      if(!nearTablet(reader)){tabletUser='';art.tablet.setOpen(false)}
    }
    position();scene.updateMatrixWorld(true);
    selected=aim();
    bunk.highlight(selected?.kind?null:typeof selected==='object'?selected:null);
    const computerFocus=typeof selected==='string'?selected:null;
    if(computerFocus!==focused){
      focused=computerFocus;art.drawComputer(terminal,focused);
    }
    hint=selected?controls()+' · '+label(selected):'';
    updateObjective();updateHud();
    updateCrewModels(dt);
    if(surfaceLanded||surface?.motion)surface.updateSky();
    art.update(clock,elapsed,lateral,cruising?cruise:null,orbitClock);
    surface?.update(clock,stage==='surface',airlock);
  }
  function render(renderer,exposure,renderHangar){
    const aspect=innerWidth/innerHeight;
    if(camera.aspect!==aspect){
      camera.aspect=aspect;camera.fov=Math.max(63,Math.min(105,THREE.MathUtils.radToDeg(2*Math.atan(0.78/aspect))));
      camera.updateProjectionMatrix();
    }
    position();
    const walking=placeWalkingCamera();
    const viewCamera=walking?walkingCamera:camera;
    const avatar=walking?poseWalkingAvatar():null;
    if(stage==='hangar'){
      renderHangar(viewCamera,false,false,[...crewAvatars(),avatar].filter(Boolean));
      return;
    }
    renderer.toneMappingExposure=exposure;
    if(exteriorShip()){
      exteriorCamera.aspect=aspect;exteriorCamera.updateProjectionMatrix();
      if(orbitingShip()){
        const orbit=shipOrbits[shipView],distance=Math.max(48,46/aspect),horizontal=distance*Math.cos(orbit.pitch);
        exteriorCamera.position.set(Math.sin(orbit.yaw)*horizontal,2+Math.sin(orbit.pitch)*distance,Math.cos(orbit.yaw)*horizontal);
        exteriorCamera.lookAt(0,1.5,-2);
      }else{
        // Straight behind and above the ship, looking down its heading.
        const distance=Math.max(40,38/aspect);
        exteriorCamera.position.set(0,2+distance*.27,distance);
        exteriorCamera.lookAt(0,2+distance*.1,-distance*1.6);
      }
      renderer.setRenderTarget(null);art.renderSky(renderer,exteriorCamera);renderForeground(renderer,exteriorCamera);
      return;
    }
    if(terminal.scope&&(terminal.mode==='scope'||terminal.projected)&&body.z<cockpit.entry)art.renderScope(renderer,clock);
    if(elapsed>=approachTiming.entry&&ready()){
      const approach=1-THREE.MathUtils.smoothstep(elapsed,approachTiming.entry,approachTiming.land);
      dockCamera.copy(viewCamera,false);
      dockCamera.position.add(dockOffset);
      dockCamera.position.x+=lateral;
      dockCamera.position.z+=approach*(HANGAR_BACK-SHIP_DOCK.z+8);
      dockCamera.position.y+=approach*1.45;
      dockCamera.far=135;dockCamera.updateProjectionMatrix();
      dockCamera.layers.set(0);dockCamera.updateMatrixWorld();
      renderHangar(dockCamera,true,airlockOpen);
      viewCamera.layers.disable(1);
      try{renderInterior(renderer,viewCamera,avatar)}finally{viewCamera.layers.enable(1)}
      return;
    }
    renderer.setRenderTarget(null);art.renderSky(renderer,viewCamera);
    renderInterior(renderer,viewCamera,avatar);
  }
  function renderInterior(renderer,viewCamera,avatar){
    const models=crewAvatars();if(avatar)models.push(avatar);
    for(const model of models)scene.add(model);
    try{renderForeground(renderer,viewCamera)}finally{for(const model of models)model.removeFromParent()}
  }
  function crewAvatars(area=stage==='rising'||stage==='bunk'?'ship':stage){
    return [...crewModels.values()].filter(p=>p.area===area).map(p=>p.suit?p.eva.model:p.model);
  }
  function updateCrewModels(dt){
    if(dt<=0)return;
    const visible=new Set();
    for(const peer of crew().members){
      const p=peer.ship;
      if(peer.id===crew().id||!p||p.hearts<=0)continue;
      visible.add(peer.id);
      let remote=crewModels.get(peer.id);
      if(!remote){remote={body:{...p,bob:0},model:createCrewAvatar(peer)};crewModels.set(peer.id,remote)}
      const b=remote.body,area=p.stage==='rising'||p.stage==='bunk'?'ship':p.stage;
      const weight=remote.area===area?1-Math.exp(-12*dt):1;
      b.vx=(p.x-b.x)*weight/dt;b.vz=(p.z-b.z)*weight/dt;
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=(p.y-b.y)*weight;
      b.bob+=Math.hypot(b.vx,b.vz)*dt*.9;
      remote.area=area;remote.suit=p.suited;
      if(p.suited){remote.eva??=art.createEvaModel();remote.eva.pose(b,p.yaw,!!p.jet)}
      else remote.model.userData.pose(clock,b,p.yaw,p.pitch,eye);
    }
    for(const [id,{model,eva}] of crewModels)if(!visible.has(id)){
      model.geometry.dispose();model.material.dispose();eva?.dispose();crewModels.delete(id);
    }
  }
  function crewWorld(){
    return {elapsed,lateral,orbitClock,startedApproach,callSent,accepted,docked:terminal.docked,manual,cruising,
      airlockOpen,badge,towerUnlocked,robotPowered,pressurizing,bayPressure:terminal.bayPressure,crewUnlocked,gate:gate.state,passed:[...passed],
      position:cruise.position.toArray(),yaw:cruise.yaw,pitch:cruise.pitch,returning:cruise.returning,
      site:landingSite,surface:surface?.snapshot(),surfaceLanded,tablet:art.tablet.snapshot(),tabletUser,
      computer:{mode:terminal.mode,calls:terminal.calls,scope:terminal.scope,projected:terminal.projected,queued:terminal.queued}};
  }
  function syncCrewWorld(world){
    const first=!guestWorld;
    guestWorld={cruising:world.cruising,position:new THREE.Vector3().fromArray(world.position),late:guestWorld?.late||first&&world.gate.sealed};
    orbitClock=first||Math.abs(orbitClock-world.orbitClock)>2?world.orbitClock:THREE.MathUtils.lerp(orbitClock,world.orbitClock,.25);
    elapsed=world.elapsed;lateral=world.lateral;startedApproach=world.startedApproach;
    if(world.callSent&&!callSent&&!first)say(dockingRequest,2.85,'send');
    if(world.accepted&&!accepted&&!first)say(dockingAccepted,6,'accept');
    callSent=world.callSent;accepted=world.accepted;
    if(world.docked&&!terminal.docked){
      impact=first?0:1;down=!first&&!seat;
      art.setSeat(seat,true);terminal.projected=false;
      art.setHatch('VACUUM / EVA REQUIRED',airlock);
    }
    const redraw=world.docked!==terminal.docked||Math.floor(world.bayPressure*100)!==Math.floor(terminal.bayPressure*100)||
      Object.keys(world.computer).some(key=>world.computer[key]!==terminal[key]);
    Object.assign(terminal,world.computer);
    terminal.docked=world.docked;terminal.bayPressure=world.bayPressure;pressurizing=world.pressurizing;
    if(redraw)art.drawComputer(terminal,focused);
    if(world.airlockOpen)airlockOpen=true;
    else if(airlockOpen)sealAirlock();
    if(world.crewUnlocked&&!crewUnlocked){crewUnlocked=true;bunk.unlock()}
    if(world.badge&&!badge){badge=true;tower()?.collect()}
    if(world.towerUnlocked&&!towerUnlocked){towerUnlocked=true;tower()?.unlock()}
    if(world.robotPowered)setRobotPower(!first);
    art.tablet.sync(world.tablet);tabletUser=world.tabletUser;
    gate.apply(world.gate);passed.clear();for(const id of world.passed)passed.add(id);
    manual=world.manual;cruising=world.cruising;
    cruise.orbits.update(orbitClock);
    cruise.engage(elapsed,lateral);
    cruise.yaw=world.yaw;cruise.pitch=world.pitch;cruise.returning=world.returning;
    if(first||!cruising)cruise.position.copy(guestWorld.position);
    if(world.site&&world.surface&&(world.surface.motion||world.surfaceLanded)){
      if(landingSite?.id!==world.site.id){
        landingSite=world.site;
        cruise.position.fromArray(landingSite.position);cruise.yaw=landingSite.yaw;cruise.pitch=landingSite.pitch;
        const destination=cruise.surfaceBody(landingSite.body);
        const offset=landingSite.offset??cruise.position.clone().sub(destination.center).toArray();
        surface??=createShipSurface(scene,cruise);surface.land(destination,offset,landingSite.pad,landingSite.time??orbitClock);
      }
      surface.sync(world.surface,orbitClock);
      surface.updateSky();
    }else if(surface?.motion||surfaceLanded)surface?.sync({motion:'',progress:1,landed:false},orbitClock);
    surfaceLanded=world.surfaceLanded;
    if(!active)door(gate.state.open);
  }
  function shipClearance(origin,direction,distance){
    const room=cabinClearance(origin,direction,distance);
    return quartersClearance(origin,direction,room);
  }
  function surfaceClearance(origin,direction,distance){
    for(let d=.16;d<distance;d+=.16){
      const x=origin.x+direction.x*d,z=origin.z+direction.z*d;
      const y=origin.y+direction.y*d;
      if(y<surface.groundAt(x,z,body.y)+.22||surface.cameraBlocked(x,y,z))return Math.max(0,d-.16);
    }
    return distance;
  }
  function placeWalkingCamera(){
    if(!canUseWalkingView()||characterCamera()==='first')return false;
    walkingCamera.copy(camera,false);
    const clearance=stage==='ship'?shipClearance:stage==='hangar'?hangarClearance:surfaceClearance;
    return walkingRig.place(walkingCamera,characterCamera(),eye-crouchOffset(body,eye),clearance);
  }
  function poseWalkingAvatar(){
    if(!suited){
      crewAvatar??=createAvatar();
      crewAvatar.userData.pose(clock,body,view.yaw,view.pitch,eye);
      return crewAvatar;
    }
    evaModel??=art.createEvaModel();
    evaModel.pose(body,view.yaw,jetBurn);
    return evaModel.model;
  }
  function renderForeground(renderer,viewCamera){
    const clear=renderer.autoClear,background=scene.background,fog=scene.fog;
    scene.fog=surface?.fog??null;
    renderer.autoClear=false;scene.background=null;renderer.clearDepth();
    try{renderer.render(scene,viewCamera)}
    finally{renderer.autoClear=clear;scene.background=background;scene.fog=fog}
  }
  function show(on){shown=on;updateHud()}
  function cancel(closeDoor=true){
    active=false;
    if(closeDoor)door(0);
    art.disposeScope();updateHud();
  }
  refreshJacket();art.drawComputer(terminal,null);updatePilot();position();updateObjective();updateHud();
  return {update,render,look,show,cancel,wakeAlarm,toggleCamera,crewPresence,crewWorld,syncCrewWorld,applyCrewAction,
    releaseCrewSync(){guestWorld=null},
    updateAfterArrival(dt,player){if(arrived){updateGate(dt,player);if(dt>0)updateCrewModels(dt)}},
    hangarCrewAvatars:()=>arrived?crewAvatars('hangar'):[],
    use(x,y){return use(aim(x,y))},
    get active(){return active},get editing(){return editing},get aimed(){return !!selected&&shown},
    get pitchEnabled(){return seat&&cruising&&manual&&!cruise.returning&&!cruise.approaching&&!surface?.motion&&!surfaceLanded},
    get position(){return {x:body.x,y:body.y,z:body.z,yaw:view.yaw,pitch:view.pitch}},
    get camera(){return camera},
    get state(){return {stage,clock,elapsed,wearing,approved,key,crewOpen,seat,down,airlock,arrived,badge,towerUnlocked,overrideTime:gate.state.seconds,lobbyGate:gate.state,robotRecruited,robotPowered,manual,lateral,thrust,
      cruising,returning:cruise.returning,speed:cruise.speed,heading:cruise.yaw,flightPosition:cruise.position.toArray(),
      destination:cruise.targetIndex,surfaceLanded,surfaceMotion:surface?.motion,surfaceName:surfaceLanded?surface.name:null,
      surfaceCoordinates:surfaceLanded?surface.coordinates:null,surfacePad:surfaceLanded?surface.pad?.id??null:null,
      suited,oxygen,hearts,chase:shipView==='chase',shipView,flightPitch:cruise.pitch,characterView:characterCamera(),altitude:cruise.altitude,...terminal}}
  };
}
