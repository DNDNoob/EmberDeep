// The whole of Aritor as one thing: plan, sky and land, houses, trees, landmarks and props, people and beasts, prepared in slices and drawn
// each frame. createCity() -> {P,W,materials,houses,trees,stream,places,life,ready,update(dt,cam,look),render(cam,dt,w,h),warm(cam),
// setHour(at),goHour(at),setTime(state),dispose()}. The room (room.js) owns walking and everything a player does. `at` is a step of the dial or
// a state from hours.js skyAtTime.
import {Vector3} from 'three';
import {createAritor} from './world.js';
import {createMaterials} from './material.js';
import {createHouses} from './houses.js';
import {createTrees} from './trees.js';
import {createCountryTrees} from './country/trees.js';
import {createCrops} from './country/crops.js';
import {createStream,frameBudget} from './stream.js';
import {createPlaces} from './places.js';
import {createLife} from './life.js';
import {prepareIsle,layoutIsles} from './isles.js';
import {createIsles} from './isle-view.js';
import {createFerries} from './ferry-view.js';
import {questPlaces} from './quest-places.js';
import {createQuestView} from './quest-view.js';
import {createCarriageView} from './carriage-view.js';
import {createInteriors} from './interiors.js';
import {createHomes} from './home-stream.js';
import {createRoomLight} from './roomlight.js';
import {castInto} from './shade.js';
import {createIndoors} from './indoors.js';
import {storeQueries} from './stores.js';
import {layoutCivic} from './civic/layout.js';
import {createCivic} from './civic/stream.js';
import {loadPlan} from './plan-load.js';
import {createPost} from './post/post.js';
import {skyState} from './hours.js';
import {QUALITY} from './config.js';
import {clamp} from '../lib/math.js';

// the city's plan is the slow arithmetic, worked out ahead while the door stands on a floor
export const warmCity=()=>loadPlan();

export function createCity({renderer,quality='high',progress=()=>{},pause=()=>new Promise(r=>setTimeout(r)),slice=()=>24,plan,overrides}){
  const Q={...QUALITY[quality],...overrides};
  let W=null,M=null,H=null,T=null,S=null,PL=null,L=null,IN=null,HM=null,RL=null,ID=null,CV=null,IS=null,FE=null,CA=null,QV=null,PO=null,CT=null,CR=null,gone=false,mark=performance.now();
  const C={ready:false,Q};
  // hand the page back whenever a slice has run long
  const breathe=async(p,label)=>{if(p!==undefined)progress(p,label);if(performance.now()-mark>slice()){await pause();mark=performance.now();if(gone)throw Object.assign(new Error('city dropped'),{dropped:true})}};
  const free=()=>{S?.dispose();CT?.dispose();CR?.dispose();L?.dispose();IN?.dispose();HM?.dispose();CV?.dispose();IS?.dispose();FE?.dispose();CA?.dispose();QV?.dispose();PO?.dispose();PL?.dispose();T?.dispose();H?.dispose();M?.dispose();W?.dispose();S=CT=CR=C.country=QV=PO=C.post=L=IN=HM=CV=IS=FE=CA=PL=T=H=M=W=C.W=null;C.ready=false};

  // spawn: {x,z} where the player will stand; eye: a Vector3 at that spot; step: the dial's count; state: the moment, if the clock has its own
  const at=v=>typeof v==='number'?skyState(v):v;
  C.build=async({eye,step=0,state})=>{
    try{
      const P=C.P=plan||await loadPlan({onProgress:p=>progress(p*0.3,'Laying out the city')});if(gone)return;
      if(!P.storeAt)storeQueries(P);
      layoutCivic(P);
      // the farm islands, worked out one after another, and their people
      for(const I of P.isles||[]){for(const _ of prepareIsle(I)){void _;await breathe()}}layoutIsles(P);
      W=C.W=await createAritor({renderer,quality,plan:P,overrides,slice,pause,progress:(p,l)=>progress(0.3+p*0.3,l==='sky'?'The sky':'Raising the land')});if(gone)return free();
      M=C.materials=createMaterials({light:W.light,glow:W.maps.glow,height:W.maps.height,quality});
      // the city's shaders are the slowest thing here: they start now and compile while the rest is built (W.warm waits for them)
      W.ahead(M.ahead());await breathe(0.6,'Raising the skyline');
      for(const q of M.paintSacred(renderer)){void q;await breathe()}
      H=C.houses=createHouses({P,materials:M,quality});await breathe(0.66);
      T=C.trees=createTrees({P,materials:M,quality});await breathe(0.7);
      // the woods, orchards, vines and hedges of the country (country/)
      if(P.growth){CT=C.country=createCountryTrees({P,trees:T,growth:P.growth,quality});CR=C.crops=createCrops({trees:T,growth:P.growth,quality});await breathe(0.71)}
      S=C.stream=createStream({...H.hooks,near:Q.near,cache:Q.keep,budgetMs:Q.build});
      PL=C.places=createPlaces({P,materials:M,light:W.light,quality,ownStream:true});
      IS=C.isles=createIsles({P,materials:M,quality});PL.isleUp=IS.up;IS.addTo(W.scene,W.shadowScene);FE=C.ferries=createFerries({P,materials:M,quality});PL.ferries=FE;FE?.addTo(W);for(const _ of IS.warm()){void _;await breathe()}
      L=C.life=createLife({P,materials:M,light:W.light,quality,full:Q.full,compile:m=>W?.compile(m)});
      PO=C.post=createPost({P,fauna:L.fauna});for(const _ of PO.warm()){void _;await breathe()}
      CA=C.carriages=createCarriageView({P,materials:M});CA?.addTo(W);
      QV=C.questView=createQuestView({P,materials:M,quest:C.quest=questPlaces(P)});QV.addTo(W);for(const _ of QV.warm()){void _;await breathe()}
      IN=C.interiors=createInteriors({P,materials:M,quality});IN.addTo(W.scene);
      HM=C.homes=createHomes({P,materials:M,quality});HM.addTo(W.scene);
      CV=C.civic=createCivic({P,materials:M});CV.addTo(W.scene);
      RL=createRoomLight({P,materials:M,life:L,homes:HM});ID=createIndoors({P,homes:HM});
      H.addTo(W.scene,W.shadowScene);T.addTo(W.scene,W.shadowScene);PL.addTo(W.scene,W.shadowScene);L.addTo(W.scene,W.shadowScene);
      W.beforeShadow.push((i,cam)=>{for(const q of [T,PL,L])castInto(q.casters,cam)});
      W.setSky&&await W.setSky(state||skyState(step));if(gone)return free();
      copyLight();await L.warm(()=>breathe(0.72,'The people'));
      // the landmarks and everything standing near the door
      for(let still=0,was=-1;still<12;){PL.update(0,0,eye,W);const n=PL.stats.built+PL.stats.chunks*1000;still=PL.ready&&n===was?still+1:0;was=n;await breathe(0.75,'The great houses')}
      while(!S.ready(Q.near,eye.x,eye.z)){S.update(eye.x,eye.z,0,0);await breathe(0.86,'The streets')}
      CT?.flush(eye);IN.flush(eye,W);CA?.flush();HM.flush(eye);CV.flush(eye);IS.night=W.state?.hour===2;IS.flush(eye);QV.flush(eye,W);RL.update(0,eye);
      C.ready=true;progress(0.92,'The beach');
    }catch(e){if(gone||e.dropped)return free();throw e}
  };
  const copyLight=()=>{M.U.uGlowK.value=W.light.U.uGlowK.value;M.U.uLit.value=Math.min(1,W.lampK??0)};
  // the cosine of the angle from the middle of the picture to its corner
  const edgeOf=cam=>{const h=Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1);return 1/Math.hypot(1,h,h*cam.aspect)};
  let lx=NaN,lz=NaN;const view=new Vector3();   // where the camera looks, and .edge
  const frame=frameBudget(Q.build);
  // everything that moves or streams, once a frame, round the camera
  C.update=(dt,cam,look)=>{
    if(!C.ready)return;const e=cam.position;
    let vx=0,vz=0;if(dt>0&&Math.hypot(e.x-lx,e.z-lz)<40){vx=(e.x-lx)/dt;vz=(e.z-lz)/dt}lx=e.x;lz=e.z;
    copyLight();H.update(e);T.update(e,cam);CT?.update(e,cam);CR?.update(e);frame.begin();S.update(e.x,e.z,clamp(vx,-36,36),clamp(vz,-36,36),frame);IN.update(dt,W.time,e,W,frame);HM.update(dt,e,frame);CV.update(dt,e,frame);IS.night=W.state?.hour===2;IS.update(dt,e,frame);RL.update(dt,e);W.indoor=ID.update(e);cam.getWorldDirection(view);view.edge=edgeOf(cam);PL.update(dt,W.time,e,W,frame,view);FE?.update(dt,e,W,frame,L);CA?.update(dt,e,W,L);QV.update(dt,e,W);L.update(dt,W.time,e,W,look??view,view.edge);
  };
  C.render=(cam,dt,w,h)=>W&&W.render(cam,dt,w,h,null);
  // (the full people of the crowd are only there to be warmed)
  C.warm=async cam=>{await W.warm(cam);L?.crowd.primed()};
  // at once (behind a loading screen or for tests); during play the sky takes a few seconds to change
  C.setHour=v=>W?.setSky(at(v));
  C.goHour=v=>W?.goSky(at(v));
  C.setTime=state=>W?.setTime(state);   // the clock running
  C.dispose=()=>{gone=true;free()};
  return C;
}
