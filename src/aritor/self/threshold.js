// The threshold: where a crawler stands on their first visit to Aritor and says who they are, before the beach (docs/aritor.md "The
// threshold"). A quiet dark place with the door behind, a mirror and a marble slab (place.js, slab.js). The player walks and looks as
// anywhere in the room; aiming at the slab and pressing use (or tapping it) works it, and typed answers use one box in the HUD. The draft is
// saved as it goes, so walking back out through the door loses nothing. room.js builds the city behind it meanwhile.
//   createThreshold({S,renderer,cam,o,A,onStep(self),onBack()}) -> {walker,scene,ready(),update(dt,input),render(),aimed(),tap(nx,ny),
//     waking(progress|null),self,slab,test,dispose()}
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../../movement.js';
import {clamp,smoothstep as ss} from '../../lib/math.js';
import {createFaceTab} from '../../face-tab.js';
import {readFace,faceCode} from '../../player-face.js';
import {createPlace,DOOR_AT,MIRROR_AT,SLAB_AT} from './place.js';
import {MIRROR} from '../../assets/aritor-props.js';
import {createSlab,SLAB_SIZE} from './slab.js';
import {DYES,defaultLook,cleanLook,offers} from './look.js';
import {SELF_KEY,newSelf,cleanSelf} from './self.js';

const EYE=1.6,FOV=62,REACH=3.4;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');

export function createThreshold({S,renderer,cam,o,A,onStep,onBack}){
  const saved=o.load?.(SELF_KEY,null),self=(saved&&cleanSelf(saved,{made:false}))||newSelf(Math.random);
  self.made=false;self.look=cleanLook(self.look,self.people,self.sex);
  const place=createPlace(renderer),scene=place.scene;
  const save=()=>{if(!A.watching)o.save?.(SELF_KEY,self)};
  let dirty=true,writing=null,stepped=false,left=false,hot=null,lastHud=null,was=true,paint=0,aimedDoor=false;

  // the face page is the mirror's own Lifelike tab, head and shoulders filling the tall glass
  const faceTab=createFaceTab(place.stand,{x:0,y:MIRROR.y,z:place.glass.position.z-0.004,width:MIRROR.w,height:MIRROR.h},{renderer,picture:[512,1024],view:{fov:17,at:0.237},
    getFace:()=>readFace(self.look.face),saveFace:f=>{self.look={...self.look,face:faceCode(f)};changed()},
    clothes:()=>DYES[self.look.cloth].color,jacket:{field:{key:'jacket',label:'',choices:[]},get:()=>0,set(){},worn:()=>false},
    title:'YOUR FACE',note:'This is the face you take into the city',offers:key=>offers(self.sex,key),
    random:()=>readFace(defaultLook(self.people,Math.floor(Math.random()*1e6),self.sex).face),fresh:()=>readFace(defaultLook(self.people,1,self.sex).face)},n=>o.snd(n));
  const slab=createSlab({self,faceTab,
    ask:q=>Promise.resolve(o.brain?.('/forge',q,25000)??null).catch(()=>null),
    changed:()=>changed(),write:w=>{writing={...w};o.snd('pick')},
    step:()=>{stepped=true;writing=null;save();o.snd('aritorDoor');onStep(self)}});
  function changed(){dirty=true;save();if(!stepped)place.show(self)}
  faceTab.onChange(()=>{dirty=true});
  place.show(self);

  const walker=createRoomWalker({o,eye:EYE,x:0,z:0,snap:0.35,
    collide:b=>{
      // the water goes on for ever; you do not: the mirror, the slab and the door's jambs are solid
      const dx=b.x,dz=b.z+0.6,r=Math.hypot(dx,dz);if(r>5){b.x=dx/r*5;b.z=dz/r*5-0.6}
      for(const [x,z] of [MIRROR_AT,SLAB_AT]){const ex=b.x-x,ez=b.z-z,d=Math.hypot(ex,ez);if(d<0.75){b.x=x+ex/(d||1)*0.75;b.z=z+ez/(d||1)*0.75}}
      const ax=Math.abs(b.x);if(Math.abs(b.z-DOOR_AT)<0.3&&ax>0.5&&ax<1.0)b.z=DOOR_AT+(b.z<DOOR_AT?-0.3:0.3);
      if(b.y<0)b.y=0;
    },
    groundAt:()=>0,sound:e=>{if(e.step||e.landed>0.8)o.snd('islandWade',{vol:0.3})}});
  S.yaw=0;S.pitch=-0.1;

  const pose=()=>{const b=walker.b;cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
    if(cam.fov!==FOV||cam.near!==0.05){cam.fov=FOV;cam.near=0.05;cam.far=200;cam.updateProjectionMatrix()}cam.updateMatrixWorld()};
  const ray=new THREE.Raycaster(),centre=new THREE.Vector2(),door=new THREE.Vector3();
  // what the eye (or a finger) is on: a place on the slab, or the face page's glass
  function under(ndc,camera=cam){
    camera.updateMatrixWorld();scene.updateMatrixWorld();ray.setFromCamera(ndc,camera);
    const q=ray.intersectObject(place.slab.face,false)[0];
    if(!q||q.distance>REACH+(camera===cam?0:4))return null;
    return slab.hit(q.uv.x*SLAB_SIZE[0],(1-q.uv.y)*SLAB_SIZE[1]);
  }
  const doorAhead=()=>{const b=walker.b;door.set(-b.x,0,DOOR_AT-b.z);const d=door.length();return d<1.7&&(door.x*Math.sin(S.yaw)-door.z*Math.cos(S.yaw))/(d||1)>0.6};
  const same=(a,b)=>a?.id===b?.id&&a?.field===b?.field&&a?.direction===b?.direction&&a?.page===b?.page;
  function press(h){
    if(!h)return false;
    if(!h.face)o.snd('pick');
    slab.use(h);dirty=true;return true;
  }

  /* ---------- typed answers ---------- */
  const doc=typeof document!=='undefined'?document:null;
  const box=()=>doc?.getElementById?.('bzSay');
  function send(keepIt){
    if(!writing)return '';const w=writing,el=box();writing=null;let no='';
    if(keepIt){no=slab.written(w.key,el?.value??'');o.snd(no?'key':'pick')}
    el?.blur?.();dirty=true;return no;
  }
  // a press or a tap while the box is open keeps what was typed, then does what it was aimed at (not the button that opened the box again)
  function pressPast(h){
    if(!writing)return press(h);
    const key=writing.key;
    if(!send(true)&&h&&h.id!=='a:'+key&&!(key==='name'&&h.id==='name'))press(h);
    return true;
  }
  function hud(){
    let h='';
    if(writing)h='<div class="bazaar-panel"><i>'+esc(writing.label)+'</i><p>'+esc(writing.question)+'</p><input id="bzSay" class="bz-say" type="text" maxlength="'+writing.max+
      '" autocomplete="off" spellcheck="false" placeholder="Write it, then press Enter"><p><button type="button" data-say="ok">Keep it</button> <button type="button" data-say="no">Never mind</button></p></div>';
    else if(!stepped){
      const how=o.inputDevice?.()==='touch'?'Tap the marble':'Look at the marble and press '+esc(o.control?.('press')||'E');
      h='<small>'+(slab.note?esc(slab.note):hot?'':aimedDoor?'The way you came':how)+'</small>';
    }
    if(h===lastHud)return;lastHud=h;o.hud(h);
    const el=writing&&box();if(!el)return;
    el.value=writing.value||'';
    el.addEventListener?.('keydown',e=>{if(e.key==='Enter'){e.preventDefault();send(true)}else if(e.key==='Escape'){e.preventDefault();send(false)}else if(e.key==='Tab')e.preventDefault();e.stopPropagation()});   // Tab would leave the box, and the next key would walk
    // pressing a button must not take the focus first: a phone would fold its keyboard away and move the button from under the finger
    for(const b of doc.querySelectorAll?.('#roomHud [data-say]')||[]){b.addEventListener('pointerdown',e=>e.preventDefault());b.addEventListener('click',()=>send(b.dataset.say==='ok'))}
    el.focus?.();
  }

  function update(dt,input){
    S.ambience='aritor-shore-night';
    const b=walker.b,pressed=!!input.press&&!was;was=!!input.press;
    const z0=b.z;
    if(!left){lookStep(S,dt,input.lx||0,input.ly||0,MOVE.roomPitch);walker.step(dt,input,S.yaw)}
    pose();
    // back out the way you came
    if(!left&&z0<DOOR_AT&&b.z>=DOOR_AT&&Math.abs(b.x)<0.55&&!stepped)leave();
    aimedDoor=!stepped&&doorAhead();
    const next=stepped?null:under(centre);
    if(!same(next,hot))dirty=true;hot=next;
    if(pressed&&!stepped&&!left){if(!pressPast(hot)&&aimedDoor)leave()}
    if(writing&&Math.hypot(b.x-SLAB_AT[0],b.z-SLAB_AT[1])>REACH+0.6)send(true);
    if((paint-=dt)<0&&(slab.busy||slab.waking!==null)){paint=0.35;dirty=true}
    const onFace=slab.page===2&&faceTab.ready&&slab.waking===null;
    faceTab.look(hot?.face?hot:null,(b.x-MIRROR_AT[0])*0.6,true);faceTab.update(dt,onFace);
    place.turn(dt,!onFace);
    if(dirty){dirty=false;const ctx=place.slab.canvas.getContext('2d');slab.draw(ctx,hot);place.slab.texture.needsUpdate=true}
    hud();
  }
  function leave(){send(true);left=true;slab.cancel();save();onBack()}

  return {walker,scene,slab,self,
    get writing(){return writing},get stepped(){return stepped},
    ready(){pose();return place.compile(cam).then(()=>{faceTab.load()})},
    update,
    render(){pose();renderer.render(scene,cam)},
    aimed:()=>!stepped&&!!(hot||aimedDoor),
    tap(nx,ny,viewCamera){
      if(stepped||left)return false;
      const h=under(new THREE.Vector2(nx,ny),viewCamera||cam);return !!h&&pressPast(h);
    },
    /** progress 0..1 while the city is still being built after "Step through"; null to clear */
    waking(p){slab.waking=p;dirty=true},
    test:{place,faceTab,send,pressPast,
      // for the tests: a press on the slab's region of that id (or on the face page's control at that point)
      press(id){slab.draw(place.slab.canvas.getContext('2d'),null);const r=slab.regions.find(q=>q.id===id);if(!r)return false;press({id,act:r.act,px:r.x+r.w/2,py:r.y+r.h/2});return true},
      pressAt(x,y){return press(slab.hit(x,y))},
      get hot(){return hot},
      paint(){dirty=true}},
    dispose(opts){slab.dispose();writing=null;faceTab.dispose();const release=place.dispose(opts);if(lastHud)o.hud('');return release}
  };
}
