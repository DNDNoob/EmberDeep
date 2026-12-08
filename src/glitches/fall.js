// Falling Through the World: falling through the floor, out of the underside of the maze, down a black void to a giant baby, and into its mouth.
// Sink through the stone, hang a beat, then fall (gently, to a terminal speed) while the camera eases to look down at the face. The mouth opens
// as you near it; you drop in, the screen goes dark, and you wake at the start.
import {createBabyFace,createFallVoid} from '../babyface.js';
import {glTrapAt} from './util.js';
import {clamp,DEFAULT_STROKE} from './art.js';

const FALL={hang:1.6,tFall:5.2,vt:19,tau:1.4,wake:8.4,pitch:-1.35,gridY:-5,far:420};
FALL.dist=FALL.vt*(FALL.tFall-FALL.tau*(1-Math.exp(-FALL.tFall/FALL.tau)));   // metres from where you hang to the lips
let BABY=null,VOID=null,camVec=null;

function build(c){   // built once, kept for every later fall
  if(BABY)return true;
  try{BABY=createBabyFace(c.THREE,{quality:c.Q});VOID=createFallVoid(c.THREE,{quality:c.Q})}catch(e){BABY=VOID=null;console.warn('glFallBuild failed',e);return false}
  return true;
}
// tear everything down; safe to call at any time, whatever stage the fall is in
function end(c,waking){
  const {GL,P}=c,L=GL.fall;GL.fall=null;
  if(BABY&&BABY.group.parent)c.scene.remove(BABY.group);
  if(VOID&&VOID.group.parent)c.scene.remove(VOID.group);
  if(!L)return;
  c.camera.far=L.far;c.camera.updateProjectionMatrix();if(c.gtaoPass)c.gtaoPass.enabled=L.ao;
  const f=c.$('fade').style;f.transition='';if(!waking)f.opacity=0;
  P.y=0;P.vy=0;P.pitch=0;if(P.inv>50)P.inv=0;
}

export default {
  id:'fall',
  name:'Falling Through the World',
  director:{order:5,weight:1,when:c=>c.R.depth>=3},
  start(c){
    const {P,F,GL,THREE,camera,scene,renderer}=c;
    if(glTrapAt(c,P.tx,P.ty)||Math.hypot(F.exit.x-P.x,F.exit.z-P.z)<2||!build(c))return false;
    const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw),g=BABY.group,gtaoPass=c.gtaoPass;
    GL.fall={t:0,li:0,fx,fz,x0:P.x,z0:P.z,far:camera.far,ao:gtaoPass&&gtaoPass.enabled,sy:0,coo:0,wind:0};
    P.vx=P.vz=0;P.inv=99;
    // the head lies face-up: its forehead points the way you were looking, so it is the right way up on screen
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-fz,0,fx),new THREE.Vector3(fx,0,fz),new THREE.Vector3(0,1,0)));
    GL.fall.lipY=c.EYE-0.95-FALL.dist;                                          // camera height as it crosses the lips
    scene.add(g,VOID.group);camera.far=FALL.far;camera.updateProjectionMatrix();if(gtaoPass)gtaoPass.enabled=false;
    BABY.update(0,{camPos:camera.position,open:0,t:0,fade:0});VOID.update(0,{camPos:camera.position,t:0,fade:0,gridY:FALL.gridY});
    renderer.compile(scene,camera);
    c.tone(70,2.6,'sine',0.12,0.3,-40);c.noise(0.25,0.08,2400,3);
    return true;
  },
  busy:c=>!!c.GL.fall,
  // build the face while nobody is looking
  prep(c){
    const {GL}=c;
    if(!BABY&&!GL.prep&&c.R.depth>=3){GL.prep=1;window.requestIdleCallback?requestIdleCallback(()=>build(c),{timeout:9000}):setTimeout(()=>build(c),3000)}
  },
  end,
  // the pipeline warm-up builds the face ahead of time; __game.BABY reads it
  api:{build,baby:()=>BABY},
  // mouse and touch look during the fall only nudge the view
  look(c,dyaw,dpitch){
    const {GL,P}=c,L=GL.fall;if(!L)return false;P.yaw+=dyaw*0.3;L.li=clamp(L.li+dpitch*0.3,-0.25,0.25);return true},
  order:{tick:5,prep:1},
  tick(c,dt){
    const {GL,P,F}=c,L=GL.fall;if(!L)return;
    const {tone,noise}=c;
    L.t+=dt;const t=L.t,sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
    const tf=Math.max(0,t-FALL.hang),k=FALL.tau;
    if(t<0.9)P.y=-0.85*(t/0.9)**2;                 // sink slowly through the stone
    else if(t<FALL.hang)P.y=-0.85-0.05*(t-0.9);    // hang for a moment just under it, looking at the underside
    else P.y=-0.95-FALL.vt*(tf-k*(1-Math.exp(-tf/k)));   // then drop, up to a terminal speed
    const vy=tf>0?FALL.vt*(1-Math.exp(-tf/k)):0;
    // look down at the face: ease the pitch, with a slow sway, and let the player's own input push a little
    if(t>1.45)P.pitch+=(FALL.pitch-0.17*sm(3.5,6.4,t)+L.li+0.035*Math.sin(t*1.7)-P.pitch)*(1-Math.exp(-dt*1.8));
    const cam=camVec||(camVec=new c.THREE.Vector3());cam.set(P.x,c.EYE+P.y,P.z);
    // where the face is: under you at first, sliding so that its mouth is directly beneath you when you reach it
    const e=sm(0,FALL.tFall,tf),mouthD=(-BABY.mouth[1])*BABY.scale,lipD=BABY.lipZ*BABY.scale;
    BABY.group.position.set(L.x0+L.fx*mouthD*e,L.lipY-lipD,L.z0+L.fz*mouthD*e);
    const toLip=cam.y-L.lipY;                                    // metres still to fall to the lips
    const open=0.10+0.90*sm(55,6,toLip)+(tf>0?0.05*Math.sin(t*5)*sm(60,30,toLip):0);
    const fade=sm(1.5,3.2,t);
    BABY.update(dt,{camPos:cam,open:t>FALL.hang+FALL.tFall+0.6?Math.max(0,1-(t-FALL.hang-FALL.tFall-0.6)*2):open,t,fade});
    VOID.update(dt,{camPos:cam,t,fade:sm(0.9,1.6,t),gridY:FALL.gridY,px:c.renderer.getPixelRatio()});
    // sound: wind that rises with speed, a coo as the face wakes, a giggle as the mouth opens, a rising coo at the gape
    if(vy>0&&t>L.wind){L.wind=t+0.45;noise(0.9,0.06+0.07*vy/FALL.vt,200+vy*22,0.6)}
    if(tf>1.2&&L.coo<1){L.coo=1;tone(392,0.5,'sine',0.05,0,+90,-0.2);tone(588,0.5,'sine',0.02,0,+130,-0.2)}
    if(tf>2.6&&L.coo<2){L.coo=2;[440,523,587,523,659,740].forEach((f,i)=>tone(f,0.11,'sine',0.06,i*0.12,f*0.08,(i%2?0.3:-0.3)))}
    if(tf>FALL.tFall-0.9&&L.coo<3){L.coo=3;tone(330,0.9,'sine',0.07,0,+330);tone(660,0.9,'sine',0.025,0.02,+500)}
    const tl=FALL.hang+FALL.tFall;                              // the moment you pass the lips
    if(t>tl-0.3&&!L.dark){L.dark=1;const f=c.$('fade').style;f.transition='opacity .5s ease-in';f.opacity=1}
    if(t>tl+0.6&&!L.gulp){L.gulp=1;tone(95,0.3,'sine',0.28,0,-45);noise(0.2,0.2,300,1.4);tone(70,0.4,'sine',0.2,0.32,-30)}
    if(t>FALL.wake){
      // wake at the start of the floor. The map remembers only the path you walked
      end(c,true);
      P.x=F.start.tx+0.5;P.z=F.start.ty+0.5;P.yaw=F.start.yaw;P.pitch=0;P.y=0;P.vy=0;P.inv=2;
      if(GL.walked)for(let i=0;i<F.seen.length;i++)F.seen[i]=GL.walked[i];
      c.$('fade').style.opacity=1;
      c.onTileChange();tone(48,0.4,'sine',0.3);noise(0.2,0.2,200,1);
      c.say('Something enormous giggles, far beneath the floor.',4);
      setTimeout(()=>{c.$('fade').style.opacity=0},400);
    }
  },
  archive:{
    clip:'src/art/glitches/fall.webm',
    animation(f){
      const {ctx,width,height,tick}=f,drift=(tick%28)/28;
      ctx.strokeStyle=DEFAULT_STROKE;
      for(let i=0;i<8;i++){
        const p=((i+drift)/8)**2,w=20+p*350,h=14+p*220;
        ctx.strokeRect(width/2-w/2,height/2-h/2,w,h);
      }
    },
  },
};
