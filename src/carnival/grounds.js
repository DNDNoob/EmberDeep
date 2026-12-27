// The carnival grounds: sky, light, midway, fence, lights on strings, rides beyond the fence and the stands themselves. Placement only; the
// models are in src/assets/carnival-*.js and the pieces that move during a game belong to src/carnival/stage-*.js.
import * as THREE from 'three';
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {valueNoise2} from '../lib/rng.js';
import {stone,painted} from '../lib/materials.js';
import {lone,bulbs,chaseBulbs,WOOD,CREAM,RED} from '../assets/carnival-kit.js';
import {rideGateModel,coasterStationModel,carnivalBoothModel,carnivalBannerModel,ticketBoothModel,carnivalGateModel,exitSignModel,popcornCartModel,balloonBunchModel,pieTableModel,benchModel,binModel,bigTopModel} from '../assets/carnival-booths.js';
import {mirrorHallModel} from '../assets/carnival-yard.js';
import {coasterModel,loopPoints,ferrisWheelModel,rockTowerModel,duskSkyModel,cloudSeaModel,moonModel,DUSK} from '../assets/carnival-rides.js';
import {PADDOCK,BOOTHS,BOUND,KIOSKS,GATES,EXIT_SIGNS,BENCHES,POLES} from './layout.js';
import {WHEEL,RIDES,wheelTurn} from './rides.js';
import {buildCourse} from '../kart/world.js';
import {kartPaddockModel} from '../assets/kart.js';
import {GAMES} from './rules.js';
import {WALL} from './climb.js';
import {lookAt,weatherAt,groundAt,soak,bowAt,boltAt,showAt} from './sky.js';
import {createWeather} from './weather.js';

export const WALL_TOP=WALL.height;
/** The moon: straight across from the sun, up over the High Striker. */
export const MOON={x:372,y:212,z:34,r:29};
const CLOUDS=WALL_TOP*0.76,RIDE_SIGN={wheel:34.5,wood:19.2,steel:19.2,kart:49.9};
const WOODEN=[[-40,3,28],[-40,3,8],[-40,8,-10],[-40,17,-30],[-43,19.5,-40],[-50,17,-43],[-54,7,-35],[-54,3,-24],[-54,10,-11],[-54,10.5,-5],[-54,3.4,8],[-54,8,19],[-54,8.2,24],[-56,4.5,36],[-61,6,42],[-66,8.5,35],[-66,3.2,20],[-66,7.4,7],[-66,7.4,2],[-66,3,-12],[-67,5.5,-28],[-71,6.5,-37],[-77,5,-30],[-78,2.8,-14],[-78,6,2],[-78,3,18],[-77,3.4,36],[-68,3.2,48],[-55,3,51],[-44,3,43]];
const STEEL_TRACK=[[42,3,28],[42,3,10],[42,12,-8],[42,23,-26],[45,25,-36],[52,20,-39],[57,7,-30],[57,2.6,-19],...loopPoints([57,2.6,-11],Math.PI,6.4,-3.4),[60.4,2.8,2],[61,7,13],[64,12,24],[70,12.6,29],[75,8,22],[76,3.2,9],[76,8.6,-5],[77,10,-15],[80,5,-27],[86,3.6,-32],[90,6,-22],[90,8.6,-7],[89,4,10],[86,2.8,27],[79,3.2,42],[64,3,49],[49,3,44]];

export function buildGrounds({group,scene,renderer,low,seed=7}){
  const add=(m,x=0,y=0,z=0,ry=0)=>{m.position.set(x,y,z);m.rotation.y=ry;group.add(m);return m};
  const movers=[],haze=new THREE.Color(DUSK.haze),high=new THREE.Color(),fog=new THREE.FogExp2(DUSK.haze,0.0062);
  scene.fog=fog;scene.background=haze.clone();
  const sky=add(duskSkyModel()),sea=add(cloudSeaModel(),0,CLOUDS,-28);
  const moon=add(moonModel(),MOON.x,MOON.y,MOON.z);moon.scale.setScalar(MOON.r);moon.lookAt(0,2,0);let boom=-1;
  // ---- light: a low sun, a warm sky, and lamps over the midway
  const hemi=new THREE.HemisphereLight(0xffcfae,0x5a4650,1.35),sun=new THREE.DirectionalLight(0xffbe88,2.4),fill=new THREE.DirectionalLight(0xffd9c4,1.15);
  fill.position.set(46,26,34);group.add(hemi,sun,sun.target,fill);
  // a few lamps do for the whole midway: they stand wherever the nearest poles to you are
  const LAMPS=[[0,21],[0,7],[0,-7],[-15,-16],[15,-16],[0,35],[0,49],[0,64],[0,79],[-19,76],[19,76],[PADDOCK.x+1.5,PADDOCK.z,3.1]],lamps=Array.from({length:low?2:5},(_,i)=>{const l=new THREE.PointLight(0xffc080,26,17,1.9);l.position.set(LAMPS[i][0],4.4,LAMPS[i][1]);group.add(l);return l});
  const lightUp=eye=>{const near=LAMPS.map(p=>({p,d:(p[0]-eye.x)**2+(p[1]-eye.z)**2})).sort((a,b)=>a.d-b.d).slice(0,lamps.length).map(q=>q.p),free=lamps.filter(l=>!near.some(p=>p[0]===l.position.x&&p[1]===l.position.z));for(const p of near)if(!lamps.some(l=>p[0]===l.position.x&&p[1]===l.position.z))free.pop()?.position.set(p[0],p[2]||4.4,p[1])};
  // ---- the ground: trodden straw-and-dirt streets through grass
  const S=128,data=new Uint8Array(S*S*4);for(let i=0;i<S*S;i++){const x=i%S,y=Math.floor(i/S),w=(a,f)=>valueNoise2(x*f,y*f,a)*(1-x/S)*(1-y/S)+valueNoise2((x-S)*f,y*f,a)*(x/S)*(1-y/S)+valueNoise2(x*f,(y-S)*f,a)*(1-x/S)*(y/S)+valueNoise2((x-S)*f,(y-S)*f,a)*(x/S)*(y/S);
    const v=clamp(0.8+0.22*(w(3,0.12)-0.5)+0.3*(w(9,0.55)-0.5),0,1)*255;data[i*4]=data[i*4+1]=data[i*4+2]=v;data[i*4+3]=255}
  const speck=new THREE.DataTexture(data,S,S);speck.wrapS=speck.wrapT=THREE.RepeatWrapping;speck.repeat.set(147,147);speck.magFilter=THREE.LinearFilter;speck.minFilter=THREE.LinearMipmapLinearFilter;speck.generateMipmaps=true;speck.anisotropy=8;speck.needsUpdate=true;
  const plane=new THREE.PlaneGeometry(400,400,132,132).rotateX(-Math.PI/2).translate(0,0,26),col=[],c=new THREE.Color(),grass=new THREE.Color(0x4f7038),dirt=new THREE.Color(0xa8906e);
  {const p=plane.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),n=valueNoise2(x*0.35,z*0.35,4)-0.5;
    const mid=1-smoothstep(8.2,9.8,Math.abs(x)+n*2),street=mid*smoothstep(-18.5,-16.5,z+n)*(1-smoothstep(96,110,z)),cross=Math.max(1-smoothstep(2.6,4.2,Math.abs(z+15.2)+n*2),1-smoothstep(5,6.6,Math.abs(z-77)+n*2))*(1-smoothstep(28,33,Math.abs(x)));
    c.copy(grass).multiplyScalar(0.8+0.5*(n+0.5)).lerp(dirt,Math.max(street,cross)*(0.86+0.14*n));col.push(c.r,c.g,c.b)}}
  {const p=plane.attributes.position;for(let i=0;i<p.count;i++)if(p.getZ(i)>98.5)p.setY(i,-4)}   // the course brings its own ground
  plane.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const floor=add(new THREE.Mesh(plane,painted({roughness:1,map:speck,unique:true})));
  // and grass on to the horizon, for whoever is high enough to see it
  const far=new THREE.CircleGeometry(740,48).rotateX(-Math.PI/2),fc=[];for(let i=0;i<far.attributes.position.count;i++)fc.push(grass.r*1.05,grass.g*1.05,grass.b*1.05);far.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));add(new THREE.Mesh(far,painted({roughness:1})),0,-0.25,26);const plain=group.children.at(-1);
  // ---- the fence, the far trees, the lamp poles
  const pickets=[],m4=new THREE.Matrix4(),gap=(x,z)=>GATES.some(g=>Math.abs(x-g.x)<g.w/2+0.3&&Math.abs(z-g.z)<g.w/2+0.3);
  for(let x=BOUND.x0;x<=BOUND.x1;x+=0.36)for(const z of [BOUND.z0,BOUND.z1])if(!gap(x,z)&&!(z<0&&x>10.6&&x<21.4))pickets.push([x,z]);
  for(let z=BOUND.z0;z<=BOUND.z1;z+=0.36)for(const x of [BOUND.x0,BOUND.x1])if(!gap(x,z))pickets.push([x,z]);
  const fence=new THREE.InstancedMesh(new THREE.BoxGeometry(0.16,1.15,0.05),stone({color:0xf2ead8}),pickets.length);
  pickets.forEach(([x,z],i)=>fence.setMatrixAt(i,m4.makeRotationY(Math.abs(x)>=BOUND.x1-0.1?Math.PI/2:0).setPosition(x,0.56,z)));fence.computeBoundingSphere();group.add(fence);
  add(lone(b=>{
    for(const y of [0.35,0.85]){
      for(const z of [BOUND.z0,BOUND.z1]){const cuts=z>0?[GATES[0].x-GATES[0].w/2-0.3,GATES[0].x+GATES[0].w/2+0.3]:[10.6,21.4];b.box(CREAM,(BOUND.x0+cuts[0])/2,y,z,cuts[0]-BOUND.x0,0.07,0.06);b.box(CREAM,(BOUND.x1+cuts[1])/2,y,z,BOUND.x1-cuts[1],0.07,0.06)}
      const e=GATES[1],a=e.z-e.w/2-0.3,q=e.z+e.w/2+0.3;b.box(CREAM,BOUND.x0,y,(BOUND.z0+BOUND.z1)/2,0.06,0.07,BOUND.z1-BOUND.z0);
      b.box(CREAM,BOUND.x1,y,(BOUND.z0+a)/2,0.06,0.07,a-BOUND.z0);b.box(CREAM,BOUND.x1,y,(q+BOUND.z1)/2,0.06,0.07,BOUND.z1-q);
    }
  }));
  add(lone(b=>{for(let i=0;i<(low?40:66);i++){const a=i*2.39996,r=128+((i*29)%31),x=Math.cos(a)*r,z=26+Math.sin(a)*r;if(z>98)continue;const h=6+((i*17)%6),k=[0x4a6a38,0x587a40,0x3f5e3a][i%3];b.bar(0x5a4030,[x,0,z],[x,h*0.6,z],0.4,6);b.ball(k,x,h,z,h*0.42,h*0.5,h*0.42,10);b.ball(k,x+h*0.25,h*0.8,z+h*0.1,h*0.3,h*0.32,h*0.3,9);b.ball(k,x-h*0.22,h*0.86,z-h*0.12,h*0.3,h*0.34,h*0.3,9)}}));
  const strung=[],cable=[],hang=(a,b2,sag)=>{const L=Math.hypot(b2.x-a.x,b2.z-a.z),n=Math.round(L/0.62);let last=null;for(let i=0;i<=n;i++){const u=i/n,p=[lerp(a.x,b2.x,u),4.45-sag*4*u*(1-u),lerp(a.z,b2.z,u)];strung.push([p[0],p[1]-0.06,p[2]]);if(last)cable.push([last,p]);last=p}};
  for(let i=0;i<POLES.length;i+=2){hang(POLES[i],POLES[i+1],0.75);if(i+3<POLES.length)for(const k of [0,1])hang(POLES[i+k],POLES[i+k+2],0.5)}
  add(lone(b=>{for(const p of POLES){b.bar(CREAM,[p.x,0,p.z],[p.x,4.6,p.z],0.06,8);b.ball(RED,p.x,4.66,p.z,0.1);b.cyl(WOOD,p.x,0.12,p.z,0.18,0.14,0.24)}for(const [p,q] of cable)b.bar(0x3a2a22,p,q,0.009,4)}));
  add(bulbs(strung,0.062));
  // ---- the stands
  const booths={},inner={};   // inner: a stand's own workings, put away while you are too far off to make them out
  for(const id of Object.keys(BOOTHS)){const b=BOOTHS[id],g=new THREE.Group();g.position.set(b.x,0,b.z);g.rotation.y=b.ry;group.add(g);booths[id]=g;g.add(inner[id]=new THREE.Group())}
  const tent=(id,o)=>{const m=carnivalBoothModel({name:GAMES[id]?.name||'Fresh Pies',c:BOOTHS[id].c,seed:GAMES[id]?.n||0,...o});booths[id].add(m);movers.push(m)};
  tent('skee',{w:4.9,d:4.1,counter:false});tent('darts',{d:3.2});tent('bottles',{d:3.6});tent('rings',{d:3.2});tent('cups',{d:3.2});tent('ducks',{d:3.1,counter:false});tent('claw',{d:3,counter:false,prizes:false});tent('pusher',{d:3,counter:false,prizes:false});tent('pies',{d:3.2,counter:false,prizes:false,back:false,sub:'1 COIN · 3 PIES'});
  tent('mole',{d:3.2,counter:false,prizes:false});tent('range',{d:3.4});tent('knives',{d:3.6});tent('eat',{d:3.2,counter:false,prizes:false});tent('guess',{d:3.2,counter:false,sub:'1 COIN · HE KNOWS'});tent('dunk',{d:4.3});tent('fortune',{d:3.2,counter:false,prizes:false,sub:'SEES ALL · 1 COIN'});
  booths.hall.add(mirrorHallModel());
  const pies=pieTableModel();pies.position.z=-0.62;booths.pies.add(pies);
  const flagpost=(id,o,x,y,z)=>{const m=carnivalBannerModel({name:GAMES[id].name,c:BOOTHS[id].c,...o});m.position.set(x,y,z);booths[id].add(m)};
  flagpost('hang',{w:3},0,0.2,-0.85);flagpost('ladder',{w:3.2,h:3.1},0,0,1.35);flagpost('pigs',{w:5.4,h:3.1,sub:'1 COIN AND YOUR TICKETS'},0,0,-4.6);flagpost('wall',{w:3.8,h:2.5,sub:'1 COIN · HOW HIGH?'},-5.3,0,0.4);flagpost('sack',{w:4.6,h:3.2},0,0,0.1);
  flagpost('bull',{w:3.4,h:3.1},0,0,-5.1);flagpost('pole',{w:2.6,h:2.6},0,0,-1.5);flagpost('bumper',{w:5,h:3.7},0,0,0.2);flagpost('tug',{w:3.4,h:2.9},0,0,0.3);flagpost('rope',{w:3,h:2.7},0,0,1.75);flagpost('cannon',{w:4.2,h:2.9},-3.4,0,-0.3);flagpost('log',{w:3.6,h:2.9},0,0,-5.4);
  for(const q of KIOSKS)movers.push(add(ticketBoothModel(),q.x,0,q.z));
  for(const q of GATES)add(carnivalGateModel(),q.x,0,q.z,q.ry);
  for(const q of EXIT_SIGNS)add(exitSignModel({dir:q.dir}),q.x,0,q.z,q.ry);
  // ---- the rides, out past the fence
  const rides=[coasterModel({points:WOODEN,wood:true,color:0xc8402e,lift:[0.034,0.17],station:0.034,trains:2,free:true}),coasterModel({points:STEEL_TRACK,color:0x2b62a8,rail:0xf2ead8,cars:5,lift:[0.034,0.16],offset:9,station:0.034,trains:2,free:true})];
  for(const r of rides){group.add(r);movers.push(r)}
  if(!low){const again=coasterModel({points:STEEL_TRACK.map(([x,y,z])=>[-x*0.8-46,y*0.9,-z*0.8-10]),color:0x6a3f9a,rail:0xe8b23a,cars:4,lift:[0.03,0.16]});again.position.set(0,0,0);rides.push(again);group.add(again);movers.push(again)}
  const wheel=ferrisWheelModel({n:WHEEL.n,free:WHEEL.free,r:WHEEL.r});add(wheel,WHEEL.x,0,WHEEL.z,WHEEL.ry);add(bigTopModel(),6,0,-70);
  // how you get to the ones you can ride: a sign over the gap between two stands, then the ride's own gate
  for(const [id,c] of [['wheel',4],['wood',0],['steel',1],['kart',2]]){const q=RIDES[id],s=Math.sign(q.x),face=-s*Math.PI/2;if(id!=='kart')add(rideGateModel({name:q.name,sub:'1 COIN',c}),q.x+s*1.1,0,q.z,face);add(carnivalBannerModel({name:q.name,sub:'THIS WAY · 1 COIN',c,w:2.55,h:2.65}),s*12.3,0,RIDE_SIGN[id],face)}
  add(coasterStationModel({len:15,c:0}),-39.25,0,19.4);add(coasterStationModel({len:15,c:1}),41.25,0,19.4,Math.PI);
  const tower=rockTowerModel({h:WALL_TOP});booths.wall.add(tower);movers.push(tower);
  // ---- small things
  add(popcornCartModel(),4.4,0,-1.5,-1.2);movers.push(add(balloonBunchModel(),-4.6,0,11),add(balloonBunchModel(),-4.6,0,41));
  for(const q of BENCHES)add(benchModel(),q.x,0,q.z,q.ry);
  for(const [x,z] of [[-6.2,19.2],[6.2,19.2],[-6.2,4],[6.4,11.6],[5.4,-10.6],[6.2,42.3],[-6.2,57.4],[6,73.4]])add(binModel(),x,0,z);
  // ---- the go-karts' paddock
  const paddock=add(kartPaddockModel(),PADDOCK.x,0,PADDOCK.z,PADDOCK.ry);
  // ---- the weather, and shadows. Nothing small casts one (people get a soft dark patch), so the map is cheap enough to draw again as the sun moves on
  const weather=createWeather({group,low});
  const shaded=!low&&!!renderer?.shadowMap?.enabled,cast=new THREE.Vector3(),aim=new THREE.Vector3();
  if(shaded){
    sun.castShadow=true;const c=sun.shadow.camera;c.left=-68;c.right=68;c.top=60;c.bottom=-60;c.near=2;c.far=230;sun.target.position.set(0,0,29);sun.shadow.mapSize.set(3072,3072);sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.05;
    group.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||m===sky||m.material.isShaderMaterial||m.material.isMeshBasicMaterial||m.material.transparent)return;m.receiveShadow=true;if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();m.castShadow=m!==floor&&m.geometry.boundingSphere.radius>0.5});
    sun.shadow.autoUpdate=false;
  }
  // ---- the go-kart course, over the south fence
  const course=buildCourse({low});group.add(course.group);for(const l of course.lamps)LAMPS.push(l);
  let frames=0,force='',held=null,soil=null,last=-9,w=null,look=null,lit=0,veil=1,racing=false,indoors=false;const sour=new THREE.Color(),murk=new THREE.Color(0x7a8a78),pink=new THREE.Color(),out=new THREE.Vector3(),moonDir=new THREE.Vector3(MOON.x,MOON.y,MOON.z).normalize();
  /** The light of the moment: T is the visit's clock. */
  function shine(T,dt,odd,film){
    const now=held??T,jump=!soil||Math.abs(now-last-dt)>3;w=weatherAt(seed,now,force);look=lookAt(now,w);if(jump)soil=groundAt(seed,now,force);else soak(soil,w,dt,Math.max(0,look.sun[1]));last=now;
    const b=boltAt(seed,now,force);look.flash=b?smoothstep(0,0.06,b.age)*Math.exp(-b.age*3.2)*(1-0.5*b.far):0;look.bow=boom>=0?0:bowAt(seed,now,force);look.drift=(now*0.004)%60;
    sky.userData.set(look);
    // the key light is the sun, or the moon once the sun has gone; it changes hands while it is too weak to notice
    const s=look.sun,up=s[1]>-0.1,hand=smoothstep(0.01,0.09,Math.abs(s[1]+0.1));aim.set(...(up?s:moonDir.toArray()));aim.y=Math.max(aim.y,0.42);aim.normalize();
    const day=1-look.night;hemi.color.setRGB(...look.hemi);hemi.groundColor.setRGB(...look.floor);hemi.intensity=look.hemiI+1.2*look.flash+(0.25*lit+(racing?0.45:0))*look.night+0.35*soil.white*day;sun.color.setRGB(...look.key);sun.intensity=look.keyI*hand*(up||boom<0?1:0.25);fill.intensity=look.fill;
    const k=look.lamp;for(const l of lamps)l.intensity=26*k;
    if(odd>0){hemi.color.lerp(sour.setHSL(0.36+0.16*Math.sin(T*0.17),0.45,0.66),odd*0.7);sun.color.lerp(sour.setHSL(0.9+0.08*Math.sin(T*0.13),0.7,0.72),odd*0.55);hemi.intensity*=0.86+0.05*Math.sin(T*0.7)+2.2*Math.exp(-boom*2.2)}
    if(cast.lengthSq()===0||cast.angleTo(aim)>(shaded?0.075:0.01)||frames===3){cast.copy(aim);sun.position.copy(aim).multiplyScalar(shaded?95:70);if(shaded){sun.position.add(sun.target.position);sun.shadow.needsUpdate=true}}
    // cloud hides the moon, and daylight washes it out
    veil+=((film?1:1-smoothstep(0.45,0.72,w.cover)*(1-w.fog*0.2))*(1-0.55*day*(1-look.stars))-veil)*(jump?1:Math.min(1,dt*1.5));moon.userData.shine(clamp(look.stars*0.6+0.25,0.1,1),veil);
    sea.userData.tint(look.tint,look.sun);haze.setRGB(...look.haze);
    return b;
  }
  return {course,booths,inner,rides,wheel,tower,sea,moon,weather,sun,
    /** Blow the moon to pieces: since seconds ago (a big number: long gone). */
    shootMoon(since=0){if(boom<0||since<boom)boom=since;return moon.getWorldPosition(out)},moonGone:()=>boom>=0,
    /** Tests and pictures: hold the clock at T (null lets it go) and the weather at a kind ('' lets it go). */
    hold(T=null,kind=''){held=T;force=kind;soil=null},
    /** Once everything is standing: give it all a coat that can get wet and hold snow. */
    dress(){weather.dress(group,floor,o=>o.userData.noAO);for(const m of [wheel,course.group,...rides])m.userData.noAO=true},
    now:()=>({T:held??last,w,look,soil,force}),
    /** below: true in the hall under the course, or, deeper still, the light to see by there ({hemi, floor, hemiI, fill, fog, density, lamps:[[x,y,z,color,intensity,reach]]}).
     *  Everything out here that moves; T is the visit's clock, t this screen's own, eye the camera. Returns {strike, show} for the ears. */
    update(T,eye,dt=0,busy='',t=T,film=false,swing=null,karts=false,cheer=0,below=false){racing=karts;floor.visible=plain.visible=!below;const room=below&&below.hemi?below:null;if(!room&&indoors)for(const l of lamps){l.color.setHex(0xffc080);l.distance=17;l.position.y=4.4}indoors=!!room;sky.visible=sea.visible=moon.visible=!room;
      if(boom>=0)boom+=dt;moon.userData.pose(t,boom);
      const odd=boom<0?0:smoothstep(0.4,6,boom),strike=shine(T,dt,odd,film);

      for(const m of movers)m.userData.pose?.(T);wheel.userData.pose(T,wheelTurn(T),swing?.());course.update(T,karts||eye.y>9||eye.z>70,cheer);
      for(const id in booths)booths[id].visible=id==='wall'||!karts||Math.hypot(BOOTHS[id].x-eye.x,BOOTHS[id].z-eye.z)<95;
      {const far=Math.hypot(PADDOCK.x-eye.x,PADDOCK.z-eye.z);paddock.userData.near.visible=far<(low?18:30);if(far<30)paddock.userData.pose(t)}
      chaseBulbs(t,look.bulb);
      if(frames>3){lightUp(eye);for(const id in inner){const b=BOOTHS[id];inner[id].visible=id===busy||Math.hypot(b.x-eye.x,b.z-eye.z)<(low?26:36)}}
      const u=clamp(eye.y/WALL_TOP,0,1),above=smoothstep(CLOUDS+2,CLOUDS+12,eye.y),inside=Math.exp(-(((eye.y-CLOUDS-3)/6)**2)),show=showAt(seed,held??T,force);
      sky.position.copy(eye);sky.userData.pose(t,{high:smoothstep(0.35,0.95,u),odd});sea.userData.pose(t,above);sea.userData.puffs.visible=eye.y>CLOUDS-34;
      lit=weather.update(t,dt,{w,look,soil,strike,showing:boom>=0?-1:show,below:!!below,px:(renderer?.domElement?.height||900)/900},eye);
      fog.density=lerp((karts?0.0044:0.0062)+0.031*w.fog*(1-above),0.0016,smoothstep(0.05,0.6,u)*(1-0.6*w.fog*(1-above)))+0.075*inside;fog.color.copy(haze).lerp(murk,odd*0.5).lerp(high.setRGB(0.145*look.tint[0],0.069*look.tint[1],0.188*look.tint[2]),above*0.6);if(inside>0.2)fog.color.lerp(pink.setRGB(0.87*look.tint[0],0.53*look.tint[1],0.43*look.tint[2]),inside*0.7);if(look.flash>0)fog.color.addScalar(look.flash*0.05);
      if(room){   // under everything: the lights, the lamps and the air are the room's own (src/below/below.js)
        hemi.color.setRGB(...room.hemi);hemi.groundColor.setRGB(...room.floor);hemi.intensity=room.hemiI;sun.intensity=0;fill.intensity=room.fill;fog.color.setRGB(...room.fog);fog.density=room.density;
        lamps.forEach((l,i)=>{const q=room.lamps[i];l.intensity=q?q[4]:0;if(q){l.position.set(q[0],q[1],q[2]);l.color.setRGB(...q[3]);l.distance=q[5]}});
      }
      scene.background.copy(fog.color);
      if(frames++===2&&shaded)sun.shadow.needsUpdate=true;
      return {strike,show:boom>=0?-1:show};
    }};
}
