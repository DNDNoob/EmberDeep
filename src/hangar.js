// The ship hangar behind the lobby's back wall: big glass windows, a locked blast door and one parked spaceship.
// Everything is generated in code at load time (canvas textures drawn from math, merged primitives, a lofted hull).
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bayControlStairs,buildHangarControl} from './hangar-control.js';
import {worldSign} from './archive-hall.js';

export const WALL_Z=15.03;                 // centre of the lobby stone wall (0.18 thick)
export const WINDOWS=[{x0:-6.4,x1:-0.7,y0:1.15,y1:4.25},{x0:0.7,x1:6.4,y0:1.15,y1:4.25}];
export const DOOR={x:-15.35,w:2.6,h:3.3};
export const HANGAR_BACK=59;
const HALF=21,ZMIN=15.12,ZMAX=HANGAR_BACK,TOP=14;
const WEST=-3*HALF,EAST=HALF,WIDTH=EAST-WEST,CENTER=(WEST+EAST)/2;
const emptyBerth={x:-38.2,z:36};
const hangarHall={wall:-59,entrance:23,width:3.2,ceiling:3.65,door:56.4};
export function constrainHangarWalk(body,radius){
  body.x=THREE.MathUtils.clamp(body.x,hangarHall.wall+radius+.16,EAST-.8);
  body.z=Math.min(body.z,ZMAX-1);
}

export function hangarHallClearance(origin,direction,distance){
  for(let d=.15;d<distance;d+=.15){
    const x=origin.x+d*direction.x,z=origin.z+d*direction.z;
    if(x<hangarHall.wall+.16||x>EAST-.12||z>=ZMAX-.1)return Math.max(0,d-.15);
  }
  return distance;
}
export const SHIP_DOCK={x:3.8,y:3.7,z:36};
const SHIP={...SHIP_DOCK,y:5.52,yaw:Math.PI/2};
export const SHIP_AIRLOCK={z:8.3,x:0};
const rampTop=-SHIP_AIRLOCK.z,rampBottom=-19.1,rampX=0,rampWidth=4.16;
export const hangarRamp={
  x:rampX,width:rampWidth,top:rampTop,bottom:rampBottom,yaw:Math.PI,
  height:z=>THREE.MathUtils.clamp((z-rampBottom)/(rampTop-rampBottom),0,1)*SHIP_DOCK.y,
  toWorld(x,y,z){return new THREE.Vector3(SHIP_DOCK.x+x,y,SHIP_DOCK.z-z)},
  toLocal(x,z,out){return out.set(x-SHIP_DOCK.x,0,SHIP_DOCK.z-z)}
};

// Rectangles [x0,x1,y0,y1] that make up the back wall around the window and door openings.
export function wallRects(bottom,top,half){
  const holes=[...WINDOWS,{x0:DOOR.x-DOOR.w/2,x1:DOOR.x+DOOR.w/2,y0:bottom,y1:DOOR.h}].sort((a,b)=>a.x0-b.x0);
  const out=[];let x=-half;
  for(const h of holes){
    if(h.x0>x)out.push([x,h.x0,bottom,top]);
    if(h.y0>bottom)out.push([h.x0,h.x1,bottom,h.y0]);
    out.push([h.x0,h.x1,h.y1,top]);
    x=h.x1;
  }
  out.push([x,half,bottom,top]);
  return out;
}

const rngOf=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function canvasTex(w,h,draw,{repeat=false,aniso=4}={}){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;
  if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  return t;
}

// ---------- textures ----------
function wallTexture(){
  return canvasTex(512,512,(g,w,h)=>{
    const r=rngOf(5);
    g.fillStyle='#69727d';g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=32){ // corrugation ribs
      const s=g.createLinearGradient(x,0,x+32,0);
      s.addColorStop(0,'rgba(255,255,255,.16)');s.addColorStop(.5,'rgba(0,0,0,.0)');s.addColorStop(1,'rgba(0,0,0,.26)');
      g.fillStyle=s;g.fillRect(x,0,32,h);
    }
    for(let i=0;i<5000;i++){g.fillStyle=`rgba(${r()<.5?0:255},${r()<.5?0:255},${r()<.5?0:255},${r()*.05})`;g.fillRect(r()*w,r()*h,1+r()*3,1+r()*5)}
    g.fillStyle='rgba(20,22,28,.55)';g.fillRect(0,0,w,5);g.fillRect(0,h/2-2,w,4);
    g.fillStyle='rgba(180,190,200,.25)';g.fillRect(0,5,w,2);g.fillRect(0,h/2+2,w,2);
    for(let x=8;x<w;x+=64)for(const y of [14,h/2-12,h/2+14,h-12]){g.fillStyle='rgba(30,32,38,.7)';g.beginPath();g.arc(x,y,2.4,0,7);g.fill()}
    for(let i=0;i<22;i++){ // rust and grime streaks
      const x=r()*w,len=60+r()*220,gr=g.createLinearGradient(0,0,0,len);
      gr.addColorStop(0,'rgba(90,60,36,.0)');gr.addColorStop(.3,'rgba(90,60,36,.17)');gr.addColorStop(1,'rgba(40,30,25,0)');
      g.fillStyle=gr;g.save();g.translate(x,r()*h);g.fillRect(0,0,3+r()*8,len);g.restore();
    }
  },{repeat:true,aniso:8});
}
function plateTexture(){
  return canvasTex(256,256,(g,w,h)=>{
    const r=rngOf(9);
    g.fillStyle='#c9ced4';g.fillRect(0,0,w,h);
    for(let i=0;i<2200;i++){g.fillStyle=`rgba(0,0,0,${r()*.05})`;g.fillRect(r()*w,r()*h,2,2)}
    g.strokeStyle='rgba(40,46,56,.8)';g.lineWidth=2;g.strokeRect(1,1,w-2,h-2);
    g.lineWidth=1;g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke();
    for(const [x,y] of [[10,10],[w-10,10],[10,h-10],[w-10,h-10],[w/2,10],[w/2,h-10]]){g.fillStyle='rgba(50,54,62,.8)';g.beginPath();g.arc(x,y,2,0,7);g.fill()}
  },{repeat:true,aniso:8});
}
function floorTexture(){
  const w=2304,h=Math.round(w*(ZMAX-ZMIN)/WIDTH),px=w/WIDTH,sx=x=>(x-WEST)*px,sz=z=>(z-ZMIN)*px;
  return canvasTex(w,h,(g)=>{
    const r=rngOf(21);
    g.fillStyle='#4f545b';g.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){const v=r()*60+60|0;g.fillStyle=`rgba(${v},${v+3},${v+8},${r()*.12})`;g.fillRect(r()*w,r()*h,1+r()*3,1+r()*3)}
    for(let i=0;i<40;i++){ // oil stains
      const x=r()*w,y=r()*h,rad=10+r()*38,gr=g.createRadialGradient(x,y,0,x,y,rad);
      gr.addColorStop(0,'rgba(14,16,20,.35)');gr.addColorStop(1,'rgba(14,16,20,0)');g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    g.strokeStyle='rgba(15,17,22,.6)';g.lineWidth=2; // slab joints
    for(let x=WEST;x<=EAST;x+=4){g.beginPath();g.moveTo(sx(x),0);g.lineTo(sx(x),h);g.stroke()}
    for(let z=ZMIN;z<=ZMAX;z+=4){g.beginPath();g.moveTo(0,sz(z));g.lineTo(w,sz(z));g.stroke()}
    // Wear follows the service routes instead of being spread uniformly across the bay.
    for(const x of [-11.4,-10.6,12.6,13.4]){
      for(let i=0;i<46;i++){
        const y=sz(23+r()*31),width=4+r()*9,length=2+r()*15;
        g.fillStyle='rgba(22,24,26,.13)';g.fillRect(sx(x)+(r()-.5)*9,y,width,length);
      }
    }
    for(let i=0;i<54;i++){
      const x=sx(WEST+1+r()*(WIDTH-2)),y=sz(ZMIN+1+r()*(ZMAX-ZMIN-2));
      g.strokeStyle='rgba(183,181,172,.10)';g.lineWidth=1;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+4+r()*35,y+1+r()*4);g.stroke();
    }
    const hazard=(x0,y0,x1,y1)=>{
      g.save();g.beginPath();g.rect(x0,y0,x1-x0,y1-y0);g.clip();g.fillStyle='#d8aa2a';g.fillRect(x0,y0,x1-x0,y1-y0);
      g.fillStyle='#1b1c20';for(let k=-(y1-y0);k<x1-x0+(y1-y0);k+=34){g.beginPath();g.moveTo(x0+k,y1);g.lineTo(x0+k+17,y1);g.lineTo(x0+k+17+(y1-y0),y0);g.lineTo(x0+k+(y1-y0),y0);g.fill()}
      g.restore();
    };
    hazard(0,0,w,px*0.55);hazard(0,h-px*0.55,w,h);
    hazard(0,0,px*0.55,h);hazard(w-px*0.55,0,w,h);
    for(const [berth,label] of [[SHIP,'03 / A'],[emptyBerth,'03 / B']]){
      const cx=sx(berth.x),cy=sz(berth.z);
      g.strokeStyle='#e0b53a';g.lineWidth=px*.34;g.beginPath();g.ellipse(cx,cy,px*10.15,px*14.3,0,0,Math.PI*2);g.stroke();
      g.strokeStyle='#e9ecef';g.lineWidth=px*.13;g.beginPath();g.ellipse(cx,cy,px*9.4,px*13.3,0,0,Math.PI*2);g.stroke();
      g.setLineDash([px*.9,px*.6]);g.beginPath();g.arc(cx,cy,px*6.6,0,7);g.stroke();g.setLineDash([]);
      g.lineWidth=px*.12;g.beginPath();g.moveTo(cx-px*9,cy);g.lineTo(cx+px*9,cy);g.moveTo(cx,cy-px*9);g.lineTo(cx,cy+px*9);g.stroke();
      g.fillStyle='rgba(235,238,240,.82)';g.textAlign='center';g.textBaseline='middle';
      g.font=`bold ${px*1.7}px sans-serif`;g.save();g.translate(cx,sz(18));g.rotate(Math.PI);g.fillText(label,0,0);g.restore();
    }
    // Twin exhaust fans break up Berth B's stencils, while its taxi arrows curve toward the shared gate.
    for(const side of [-1,1]){
      g.save();g.translate(sx(emptyBerth.x+side*3.25),sz(42));g.rotate(side*.12);g.scale(1,2.7);
      const soot=g.createRadialGradient(0,0,0,0,0,px*3.6);
      soot.addColorStop(0,'rgba(18,14,16,.89)');soot.addColorStop(.4,'rgba(37,26,23,.64)');soot.addColorStop(1,'rgba(31,24,24,0)');
      g.fillStyle=soot;g.fillRect(-px*3.6,-px*3.6,px*7.2,px*7.2);g.restore();
    }
    for(let t=.08;t<1;t+=.15){
      const x=THREE.MathUtils.lerp(emptyBerth.x,SHIP.x,THREE.MathUtils.smoothstep(t,0,1)),z=49+t*8;
      g.save();g.translate(sx(x),sz(z));g.rotate(-1.34);
      g.strokeStyle='#c99849';g.lineWidth=px*.13;g.beginPath();g.moveTo(-px*.64,px*.39);g.lineTo(0,-px*.16);g.lineTo(px*.64,px*.39);g.stroke();g.restore();
    }
    g.strokeStyle='#4aa37f';g.lineWidth=px*0.2; // walkway lane
    g.strokeRect(sx(-19.4),sz(16.6),sx(-7)-sx(-19.4),sz(40.4)-sz(16.6));
    g.fillStyle='#4aa37f';g.font=`bold ${px*0.9}px sans-serif`;g.fillText('FOOT TRAFFIC',sx(-13.2),sz(18));
    g.strokeStyle='#829ba2';g.lineWidth=px*.08;
    g.setLineDash([px*.71,px*.36]);g.strokeRect(sx(12),sz(26),px*7.28,px*17.9);g.setLineDash([]);
    g.fillStyle='#a5adab';g.font=`bold ${px*.62}px monospace`;
    g.fillText('SERVICE STAGING',sx(15.64),sz(27.24));
    for(const side of [-1,1]){
      const x=sx(SHIP.x)+side*px*2.48;
      g.fillStyle='#a8b1b2';
      for(let z=47;z<=56;z+=2.3)g.fillRect(x-px*.12,sz(z),px*.24,px*.65);
    }
  },{aniso:8});
}
function hullTexture(){
  return canvasTex(1024,512,(g,w,h)=>{
    const r=rngOf(33);
    g.fillStyle='#dfe2e5';g.fillRect(0,0,w,h);
    // u: 0 nose..1 tail, v: 0 = starboard side, .25 top, .5 port side, .75 belly
    for(let i=0;i<70;i++){ // per-panel tone variation
      const x=r()*w,y=r()*h,pw=40+r()*140,ph=30+r()*90;g.fillStyle=`rgba(${r()<.5?0:255},${r()<.5?0:255},${r()<.5?0:255},${.03+r()*.05})`;g.fillRect(x,y,pw,ph);
    }
    g.fillStyle='#8a929a';g.fillRect(0,h*.58,w,h*.34);                       // dark belly
    g.fillStyle='#2f9fa6';for(const c of [.1,.4])g.fillRect(w*.12,h*c,w*.78,h*.028); // livery stripes
    g.fillStyle='#e07a2e';for(const c of [.1,.4]){g.beginPath();g.moveTo(w*.12,h*c-2);g.lineTo(w*.3,h*c-2);g.lineTo(w*.26,h*c+h*.03+2);g.lineTo(w*.12,h*c+h*.03+2);g.fill()}
    g.fillStyle='#e07a2e';g.fillRect(w*.04,0,w*.045,h*.5);g.fillRect(w*.04,h*.5,w*.045,h*.5); // nose band
    g.strokeStyle='rgba(38,44,54,.75)';g.lineWidth=1.5;
    for(let x=w*.07;x<w;x+=40+r()*50){g.beginPath();g.moveTo(x,0);g.lineTo(x+(r()-.5)*6,h);g.stroke()}
    for(const y of [.06,.14,.2,.3,.36,.45,.52,.6,.7,.8,.9]){g.beginPath();g.moveTo(0,h*y);g.lineTo(w,h*y);g.stroke()}
    for(let i=0;i<90;i++){g.fillStyle='rgba(40,46,56,.5)';g.beginPath();g.arc(r()*w,r()*h,1.5,0,7);g.fill()} // rivets
    for(let i=0;i<14;i++){g.fillStyle='rgba(30,34,40,.7)';g.fillRect(w*(.3+r()*.5),h*(r()<.5?.19:.69)+r()*40,26,6)} // vents
    g.fillStyle='rgba(30,34,40,.9)';g.font='bold 34px sans-serif';g.textAlign='left';
    g.save();g.translate(w*.42+110,h*.082);g.scale(-1,-1);g.fillText('EK-4471',0,0);g.restore();
    g.fillText('EK-4471',w*.42,h*.382);
    for(let i=0;i<30;i++){const x=r()*w,gr=g.createLinearGradient(0,0,0,150);gr.addColorStop(0,'rgba(60,50,40,.12)');gr.addColorStop(1,'rgba(60,50,40,0)');g.fillStyle=gr;g.save();g.translate(x,r()*h);g.fillRect(0,0,4,150);g.restore()}
    for(const y of [.018,.478,.568,.948].map(v=>v*h)){
      for(let x=105;x<w-18;x+=14){
        const edge=y+(r()-.5)*1.1;
        g.fillStyle='rgba(33,42,45,.48)';g.fillRect(x,edge,2,2);
        g.fillStyle='rgba(255,255,253,.24)';g.fillRect(x+1,edge+2,2,1);
      }
    }
    for(let i=0;i<270;i++){
      const x=w*(.08+r()*.91),y=r()*h;
      g.fillStyle=i%3?'rgba(42,49,53,.12)':'rgba(247,240,221,.26)';
      g.fillRect(x,y,1+r()*9,1);
    }
  },{repeat:false,aniso:8});
}
function doorTexture(ty=0.42,title='HANGAR'){
  return canvasTex(512,650,(g,w,h)=>{
    g.fillStyle='#6a737e';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=64){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,y,w,4);g.fillStyle='rgba(255,255,255,.1)';g.fillRect(0,y+4,w,2)}
    g.fillStyle='#d8aa2a';g.fillRect(0,0,w,56);g.fillRect(0,h-56,w,56);
    g.fillStyle='#1b1c20';for(let x=-60;x<w;x+=56){for(const y of [0,h-56]){g.beginPath();g.moveTo(x,y+56);g.lineTo(x+28,y+56);g.lineTo(x+84,y);g.lineTo(x+56,y);g.fill()}}
    g.fillStyle='rgba(230,232,236,.9)';g.font='bold 120px sans-serif';g.textAlign='center';g.fillText(title,w/2,h*ty,w*.82);
    g.font='bold 52px sans-serif';g.fillText('AUTHORIZED ONLY',w/2,h*ty+70);
    g.fillStyle='#cc2d2d';g.fillRect(w*.3,h*(ty-0.15),w*.4,10);
    g.fillStyle='rgba(20,22,28,.7)';g.fillRect(w/2-3,60,6,h-120);
  },{aniso:8});
}
function glowTexture(){
  return canvasTex(64,64,(g,w,h)=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)},{aniso:1});
}

// ---------- geometry bags: everything with one material merges into one draw ----------
function boxGeo(w,h,d,tile){
  const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
  for(let i=0;i<24;i++){const [a,b]=dims[i>>2];uv.setXY(i,uv.getX(i)*a/tile,uv.getY(i)*b/tile)}
  return g;
}
function makeBag(){
  const lists=new Map(),q=new THREE.Quaternion(),e=new THREE.Euler(),m=new THREE.Matrix4(),one=new THREE.Vector3(1,1,1);
  const put=(name,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=one)=>{
    geo=geo.index?geo.toNonIndexed():geo;
    geo.applyMatrix4(m.compose(new THREE.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),s));
    if(!lists.has(name))lists.set(name,[]);
    lists.get(name).push(geo);
  };
  return {
    put,
    box:(name,x,y,z,w,h,d,tile=4,ry=0,rz=0,rx=0)=>put(name,boxGeo(w,h,d,tile),x,y,z,rx,ry,rz),
    cyl:(name,x,y,z,r0,r1,len,rx=0,ry=0,rz=0,seg=12)=>put(name,new THREE.CylinderGeometry(r0,r1,len,seg),x,y,z,rx,ry,rz),
    // cylinder between two points
    rod:(name,a,b,r,seg=8)=>{
      const v=new THREE.Vector3().subVectors(b,a),len=v.length(),qq=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
      const eu=new THREE.Euler().setFromQuaternion(qq);
      put(name,new THREE.CylinderGeometry(r,r,len,seg),(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,eu.x,eu.y,eu.z);
    },
    flush:(parent,mats)=>{
      for(const [name,list] of lists){
        const mesh=new THREE.Mesh(mergeGeometries(list,false),mats[name]);
        mesh.matrixAutoUpdate=false;parent.add(mesh);list.forEach(g=>g.dispose());
      }
    }
  };
}

// Glass with a fresnel rim and a couple of faint reflection streaks.
function glassMaterial({color,opacity,rim=0.5,streak=0.1,tint=new THREE.Color(0x7fd0e0),side=THREE.FrontSide}){
  const m=new THREE.MeshStandardMaterial({color,roughness:0.08,metalness:0,transparent:true,opacity,depthWrite:false,side});
  m.onBeforeCompile=sh=>{
    sh.uniforms.uTint={value:tint};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vGl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGl=position.xy;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vGl;\nuniform vec3 uTint;')
      .replace('#include <opaque_fragment>',`
        float fr=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),3.0);
        float band=smoothstep(0.0,0.06,fract(vGl.x*0.22+vGl.y*0.34))*(1.0-smoothstep(0.06,0.16,fract(vGl.x*0.22+vGl.y*0.34)));
        float band2=smoothstep(0.0,0.03,fract(vGl.x*0.22+vGl.y*0.34+0.37))*(1.0-smoothstep(0.03,0.06,fract(vGl.x*0.22+vGl.y*0.34+0.37)));
        float k=${rim.toFixed(2)}*fr+${streak.toFixed(2)}*(band+0.6*band2);
        outgoingLight+=uTint*k;
        diffuseColor.a=clamp(diffuseColor.a+k*0.9,0.0,1.0);
        #include <opaque_fragment>`);
  };
  return m;
}

// ---------- the ship ----------
const noseX=15.7,sternX=-SHIP_AIRLOCK.z;
// Longitudinal sections of the pressure hull. The wider aft sections enclose the quarters and keep the ramp central.
const hullSections=[[noseX,.05,.08,.10],[15.56,1.53,.56,.62],[15.12,3.05,1.14,1.24],
  [14.30,4.39,1.65,1.90],[12.68,4.96,2.06,2.13],[9.72,5.23,2.24,2.22],
  [6.65,5.93,2.24,2.30],[4.25,6.45,2.29,2.32],[1.26,7.80,2.47,2.37],
  [-2.82,8.43,2.56,2.41],[-5.63,8.28,2.45,2.40],[-7.18,7.36,2.17,2.36],[sternX,5.27,1.86,2.25]];
const hullSlopes=hullSections.map((section,i)=>[1,2,3].map(axis=>{
  const before=hullSections[i-1],after=hullSections[i+1];
  const left=before&&(section[axis]-before[axis])/(section[0]-before[0]);
  const right=after&&(after[axis]-section[axis])/(after[0]-section[0]);
  if(!before)return right;
  if(!after)return left;
  return left*right>0?2*left*right/(left+right):0;
}));

function hullPoint(x,angle,offset=0){
  let section=0;
  while(section<hullSections.length-2&&x<hullSections[section+1][0])section++;
  const start=hullSections[section],end=hullSections[section+1],length=end[0]-start[0];
  const t=(x-start[0])/length,blend=t*t*(3-2*t);
  function size(axis){
    const m0=hullSlopes[section][axis-1],m1=hullSlopes[section+1][axis-1];
    return THREE.MathUtils.lerp(start[axis],end[axis],blend)+t*(1-t)*length*((1-t)*m0-t*m1)+offset;
  }
  const c=Math.cos(angle),s=Math.sin(angle),roundness=s>=0?.67:.58;
  const lateral=Math.sign(c)*Math.abs(c)**roundness,vertical=Math.sign(s)*Math.abs(s)**roundness;
  return [x,vertical*size(s>=0?2:3),lateral*size(1)];
}
function loftGeometry(rows,segments,point){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=segments;j++){
    const u=i/rows,v=j/segments;
    pos.push(...point(u,v));uv.push(u,v);
  }
  for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){
    const a=i*(segments+1)+j,b=a+segments+1;idx.push(a,a+1,b,a+1,b+1,b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function canopyGeometry(from,to,trim=false){
  return loftGeometry(12,20,(u,v)=>{
    const angle=THREE.MathUtils.lerp(from,to,v),sweep=Math.abs(Math.cos(angle))**1.8;
    const edge=trim?.15:0;
    const x=THREE.MathUtils.lerp(15.05-2.62*sweep+edge,13.21-3.63*sweep-edge,u);
    return hullPoint(x,angle,trim?.088:.11);
  });
}
let shipHull,canopyFrame,canopyPanes,shipSkin,panelSkin;
function wingGeometry(side,thick=0.15){
  const sh=new THREE.Shape();
  sh.moveTo(3.10,-side*1.2);
  sh.quadraticCurveTo(.1,-side*2.75,-3.4,-side*5.78);
  sh.quadraticCurveTo(-4.3,-side*6.25,-5.4,-side*5.81);
  sh.quadraticCurveTo(-5.9,-side*4.48,-5.6,-side*1.20);
  sh.closePath();
  const g=new THREE.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:true,bevelThickness:.085,bevelSize:.12,bevelSegments:2,curveSegments:7});
  g.rotateX(-Math.PI/2);
  return g;
}
function finGeometry(){
  const sh=new THREE.Shape();
  sh.moveTo(-2.80,.12);sh.quadraticCurveTo(-4.54,.38,-6.12,3.05);
  sh.quadraticCurveTo(-6.56,3.59,-7.09,3.23);sh.lineTo(-6.68,.05);sh.closePath();
  const g=new THREE.ExtrudeGeometry(sh,{depth:0.1,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.03,bevelSegments:1});
  g.translate(0,0,-0.05);return g;
}
function nozzleGeometry(){
  const pts=[[0.5,0],[0.66,0.35],[0.7,1.6],[0.58,2.0],[0.7,2.35],[0.9,2.85],[0.84,2.85],[0.62,2.2],[0.0,2.1]].map(([r,y])=>new THREE.Vector2(r,y));
  const g=new THREE.LatheGeometry(pts,18);g.rotateZ(Math.PI/2);return g;
}
function nacelleGeometry(){
  const profile=[[.98,0],[1.19,.16],[1.3,.71],[1.3,2.63],[1.19,3.94],[1.0,5.14],[.71,6.08],[.25,6.72],[0,6.84]];
  const shell=new THREE.LatheGeometry(profile.map(([r,x])=>new THREE.Vector2(r,x)),26);
  shell.rotateZ(-Math.PI/2);
  return shell;
}

function buildShip(glowMap,{surfaceRamp=false,flight=false}={}){
  const ship=new THREE.Group(),bag=makeBag();
  ship.name='Passenger ship exterior';
  shipSkin??=Object.assign(hullTexture(),{flipY:false});
  const mats={
    hull:new THREE.MeshStandardMaterial({map:shipSkin,bumpMap:shipSkin,bumpScale:.045,roughness:.42,metalness:.31}),
    plate:new THREE.MeshStandardMaterial({map:null,color:0xc4c9cf,roughness:0.5,metalness:0.3}),
    dark:new THREE.MeshStandardMaterial({color:0x6a737e,roughness:0.5,metalness:0.2,emissive:0x20262e,side:THREE.DoubleSide}),
    steel:new THREE.MeshStandardMaterial({color:0xaab3bd,roughness:0.35,metalness:0.4,emissive:0x1a1e24}),
    accent:new THREE.MeshStandardMaterial({color:0xe07a2e,roughness:0.5,metalness:0.2}),
    teal:new THREE.MeshStandardMaterial({color:0x2f9fa6,roughness:0.45,metalness:0.2}),
    gasket:new THREE.MeshStandardMaterial({color:0x172530,roughness:.66,metalness:.1}),
    workLight:new THREE.MeshBasicMaterial({color:0xc1dfeb}),
  };
  if(!panelSkin){panelSkin=plateTexture();panelSkin.repeat.set(.5,.5)}
  mats.plate.map=mats.plate.bumpMap=panelSkin;mats.plate.bumpScale=.036;
  shipHull??=loftGeometry(95,56,(u,v)=>hullPoint(THREE.MathUtils.lerp(noseX,sternX,u**1.18),v*Math.PI*2));
  const hull=new THREE.Mesh(shipHull,mats.hull);ship.add(hull);

  // The glazed bridge spans the full flight deck. Its ledge and mullions follow the interior windows.
  const glass=new THREE.MeshStandardMaterial({color:0x254253,roughness:.19,metalness:.21,emissive:0x1b3847,emissiveIntensity:.65});
  canopyFrame??=canopyGeometry(.20,Math.PI-.20,true);
  const paneEdges=[.235,.69,Math.PI/2,Math.PI-.69,Math.PI-.235];
  canopyPanes??=paneEdges.slice(0,-1).map((angle,i)=>canopyGeometry(angle+.023,paneEdges[i+1]-.023));
  ship.add(new THREE.Mesh(canopyFrame,mats.gasket));
  for(const pane of canopyPanes)ship.add(new THREE.Mesh(pane,glass));
  const stern=-SHIP_AIRLOCK.z;
  for(const z of [-3.72,3.72]){
    bag.box('plate',stern,-0.07,z,0.25,3.77,3.02,2);
    bag.box('dark',stern-0.16,-0.37,z*0.575,0.45,3.18,0.3,2);
    bag.box('teal',stern-0.40,0.3,z*0.57,0.056,1.38,0.08,2);
  }
  for(const y of [-1.93,1.31])bag.box('dark',stern,y,0,0.32,0.26,4.56,2);
  bag.box('accent',stern-0.19,1.25,0,0.056,0.07,4.12,2);
  const sternHatch=new THREE.Group();ship.add(sternHatch);
  const door=makeBag();
  door.box('dark',stern+.86,-.35,0,.18,2.93,3.96,2);
  door.box('teal',stern+.75,.91,0,.08,.08,3.8,2);
  door.flush(sternHatch,mats);
  if(surfaceRamp){
    bag.box('gasket',stern+2.14,-.36,0,.16,2.98,4.03,2);
    bag.box('steel',stern+1.09,-1.82,0,2.18,.14,3.99,2);
    for(const z of [-1.95,1.95])bag.box('dark',stern+1.09,-.32,z,2.18,2.89,.16,2);
    bag.box('workLight',stern+1.60,1.02,0,.11,.08,2.65,2);
  }
  for(const side of [-1,1]){
    bag.box('gasket',stern-.174,.43,side*3.73,.11,.98,1.06,2);
    for(let i=0;i<5;i++)bag.box('steel',stern-.234,.106+i*.16,side*3.73,.083,.052,.84,2);
    bag.box('workLight',stern-.35,1.16,side*1.45,.078,.09,.51,2);
    bag.box('accent',stern-.35,-1.12,side*2.115,.071,.43,.12,2);
  }
  const engineY=-.72,engineZ=7.32;
  for(const side of [-1,1]){
    const angle=side===1?.19:Math.PI-.19;
    const sideGlass=loftGeometry(10,6,(u,v)=>hullPoint(THREE.MathUtils.lerp(-1.3,-4.7,u),angle+(v-.5)*.13,.025));
    ship.add(new THREE.Mesh(sideGlass,glass));
    // Swept wings and nacelles sit behind the passenger deck and stay clear of the ramp.
    bag.put('plate',wingGeometry(side),-3.1,-1.11,side*3.75,0,0,0,new THREE.Vector3(0.85,1.7,0.94));
    bag.put('plate',finGeometry(),-3.2,0.72,side*3.37,side*0.32,0,0);
    bag.put('plate',nacelleGeometry(),-9.65,engineY,side*engineZ);
    bag.cyl('accent',-8.27,engineY,side*engineZ,1.305,1.305,.24,0,0,Math.PI/2,24);
    bag.put('dark',nozzleGeometry(),-8.4,engineY,side*engineZ,0,0,0,new THREE.Vector3(.82,1.21,1.21));
    for(const [x,r] of [[-9.71,1.13],[-7.24,1.31],[-5.67,1.2]]){
      bag.put('steel',new THREE.TorusGeometry(r,.042,7,24),x,engineY,side*engineZ,0,Math.PI/2,0);
    }
    for(let i=0;i<10;i++){
      const angle=i*Math.PI/5,y=engineY+Math.cos(angle)*1.068,z=side*engineZ+Math.sin(angle)*1.068;
      bag.box('gasket',-9.54,y,z,.72,.143,.22,2,0,0,angle);
    }
    for(const x of [2.9,1.45,-.25]){
      const [,,z]=hullPoint(x,side===1?0:Math.PI,.04);
      bag.box('gasket',x,-.30,z,.71,.22,.11,2,-side*.43);
      bag.box('teal',x,-.30,z+side*.061,.52,.046,.025,2,-side*.43);
    }
  }
  bag.box('dark',3.1,2.12,0,2.85,0.39,2.14,2);
  bag.cyl('steel',1.74,2.63,0.41,0.055,0.08,1.43,0,0,0.37,8);

  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  if(!flight)for(const [x,z] of [[11.4,0],[-4.1,-4.15],[-4.1,4.15]]){
    bag.rod('steel',V(x,-1.43,z*0.66),V(x-.37,-5.18,z),0.16);
    bag.rod('dark',V(x+.91,-1.79,z*.73),V(x-.32,-4.07,z*.94),0.105);
    bag.cyl('dark',x-.32,-5.39,z,0.57,0.68,0.24,0,0,0,16);
    bag.box('steel',x-.37,-5.03,z,0.52,0.18,0.4,2);
    bag.rod('gasket',V(x-.25,-4.9,z+.17),V(x+.16,-2.54,z*.76+.17),.064,7);
    bag.cyl('steel',x-.32,-5.48,z,.68,.68,.082,0,0,0,16);
  }
  bag.flush(ship,mats);

  // engine glow: faint discs plus soft additive sprites
  const glowMat=new THREE.MeshBasicMaterial({color:0x6fbaff,transparent:true,opacity:0.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
  const sprites=[];
  for(const z of [-engineZ,engineZ]){
    const r=.82;
    const d=new THREE.Mesh(new THREE.CircleGeometry(r,18),glowMat);d.rotation.y=-Math.PI/2;d.position.set(-10.69,engineY,z);ship.add(d);
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0x6aa8ff,transparent:true,opacity:0.5,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    s.scale.setScalar(r*4.2);s.position.set(d.position.x-.35,engineY,z);ship.add(s);sprites.push(s);
  }

  // running lights
  const lights=[];
  const lamp=(x,y,z,color,kind)=>{
    const m=new THREE.MeshBasicMaterial({color,fog:false}),mesh=new THREE.Mesh(new THREE.SphereGeometry(0.09,8,6),m);
    mesh.position.set(x,y,z);ship.add(mesh);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    sp.scale.setScalar(0.9);sp.position.copy(mesh.position);ship.add(sp);
    lights.push({m,sp,color:new THREE.Color(color),kind});
  };
  lamp(-6.36,-0.71,9.12,0x35ff7a,'nav');lamp(-6.36,-0.71,-9.12,0xff3030,'nav');
  lamp(-8.52,1.25,0,0xffffff,'tail');
  lamp(3.28,2.38,0,0xff4040,'beacon');lamp(1.55,-2.22,0,0xff4040,'beacon2');
  lamp(-8.64,-0.66,8.91,0xffffff,'strobe');lamp(-8.64,-0.66,-8.91,0xffffff,'strobe');
  return {group:ship,mats,glow:glowMat,sprites,lights,sternHatch,
    update(t,power=0){
      glowMat.opacity=0.5+0.07*Math.sin(t*3.1)+0.04*Math.sin(t*7.7)+.20*power;
      sprites.forEach((s,i)=>{s.material.opacity=0.42+0.06*Math.sin(t*2.3+i)+.26*power});
      for(const l of lights){
        let k=1;
        if(l.kind==='beacon')k=Math.sin(t*3.6)>0.55?1:0.08;
        else if(l.kind==='beacon2')k=Math.sin(t*3.6+Math.PI)>0.55?1:0.08;
        else if(l.kind==='strobe'){const p=t%1.7;k=(p<0.07||(p>0.2&&p<0.27))?1:0}
        else if(l.kind==='nav')k=0.85;
        else k=0.8;
        l.m.color.copy(l.color).multiplyScalar(0.25+0.75*k);
        if(l.kind==='strobe')l.m.visible=k>0;
        l.sp.material.opacity=k*0.8;
      }
    }};
}

function buildSternRamp(parent,x,z,mats){
  const ramp=new THREE.Group();parent.add(ramp);
  const start=new THREE.Vector3(x,SHIP_DOCK.y,z-rampTop);
  const end=new THREE.Vector3(x,.015,z-rampBottom),length=start.distanceTo(end);
  ramp.position.copy(start).lerp(end,.5);
  ramp.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(start,end,new THREE.Vector3(0,1,0)));
  const rb=makeBag();
  rb.box('truss',0,-.07,0,rampWidth,.14,length,2);
  for(let z=-length/2+.17;z<length/2;z+=.28)rb.box('wall',0,.014,z,rampWidth-.25,.028,.061,2);
  for(const x of [-1.98,1.98]){
    rb.box('yellow',x,.029,0,.053,.061,length,2);
    rb.box('truss',x,.72,0,.069,.059,length,2);
    for(let z=-length/2+.22;z<length/2;z+=1.05)rb.box('truss',x,.36,z,.062,.72,.062,2);
  }
  rb.box('yellow',0,.024,-length/2+.24,rampWidth-.23,.035,.095,2);
  rb.flush(ramp,mats);
  return ramp;
}

export function createSurfaceShip(parent){
  const glow=glowTexture(),ship=buildShip(glow,{surfaceRamp:true});
  ship.group.position.y=SHIP.y;ship.group.rotation.y=SHIP.yaw;parent.add(ship.group);
  const ramp=buildSternRamp(parent,0,0,{
    truss:new THREE.MeshStandardMaterial({color:0x3a414b,roughness:.6,metalness:.4}),
    wall:new THREE.MeshStandardMaterial({color:0x737b7f,roughness:.82}),
    yellow:new THREE.MeshStandardMaterial({color:0xd0a02a,roughness:.57})
  });
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(19,31),new THREE.MeshBasicMaterial({
    map:glow,color:0x141115,opacity:.55,transparent:true,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.026;parent.add(shadow);
  return {update(time,outside,deployed){
    ship.group.visible=shadow.visible=outside;ramp.visible=deployed;
    ship.sternHatch.visible=!deployed;
    if(outside)ship.update(time);
  }};
}

export function createFlightShip(parent){
  const ship=buildShip(glowTexture(),{flight:true});
  ship.group.position.y=SHIP.y-SHIP_DOCK.y;
  ship.group.rotation.y=SHIP.yaw;parent.add(ship.group);
  ship.group.traverse(object=>object.layers.set(3));
  const key=new THREE.DirectionalLight(0xe5efff,2.35);
  key.position.set(-18,22,28);key.layers.set(3);
  const fill=new THREE.HemisphereLight(0xbcdbff,0x777084,1.05);
  fill.layers.set(3);parent.add(key,fill);
  return ship;
}

// ---------- the hangar ----------
function buildHangarHall(root,bag,mats,glowMap){
  const {wall,entrance,width,ceiling,door}=hangarHall;
  const B=bag.box,center=(WEST+wall)/2,start=ZMIN+.22,middle=(door+start)/2,depth=door-start;
  const entryStart=entrance-width/2,entryEnd=entrance+width/2;
  // An opaque bulkhead and locked leaf hide the corridor and its windows from the bay.
  for(const [from,to] of [[ZMIN,entryStart],[entryEnd,ZMAX]])
    B('wall',wall+.02,TOP/2,(from+to)/2,.31,TOP,to-from,4);
  B('wall',wall+.02,(TOP+2.88)/2,entrance,.31,TOP-2.88,width,4);
  B('service',center,.014,middle,wall-WEST,.028,depth,2);
  B('ceil',center,ceiling+.14,middle,wall-WEST+.2,.28,depth,2);
  B('truss',wall,ceiling-.24,middle,.24,.48,depth,2);
  B('wall',wall,ceiling/2,(start+entryStart)/2,.24,ceiling,entryStart-start,2);
  B('truss',wall,.55,(entryEnd+door)/2,.22,1.1,door-entryEnd,2);
  for(const x of [WEST+.4,wall-.4])B('yellow',x,.034,middle,.063,.012,depth,2);
  for(const z of [entryStart,entryEnd])B('truss',wall,ceiling/2,z,.36,ceiling,.24,2);
  const lastWindow=door-1;
  for(let from=entryEnd;from<lastWindow;from+=5){
    const to=Math.min(from+5,lastWindow),z=(from+to)/2;
    B('hallwayGlass',wall,2.25,z,.034,2.29,to-from,2);
    B('truss',wall,2.15,to,.34,2.93,.18,2);
    B('cyan',wall+.131,1.15,z,.025,.035,to-from-.16,2);
  }
  B('wall',wall,ceiling/2,door-.5,.24,ceiling,1,2);
  B('wall',wall,ceiling/2,(door+ZMAX)/2,.24,ceiling,ZMAX-door,2);
  B('wall',center,ceiling/2,door+.13,wall-WEST,ceiling,.26,2);
  const frameOptions={background:'#341b21',border:'#a24e44',color:'#ffb6a0',font:'700 57px monospace',subFont:'700 41px monospace'};
  const sign=worldSign(root,['EMERGENCY ACCESS','LOCKED'],wall+.219,3.4,entrance,2.95,.58,frameOptions);
  sign.rotation.y=Math.PI/2;
  worldSign(root,['SERVICE ACCESS','LOCKED'],center,2.85,door-.09,2.36,.56,frameOptions).rotation.y=Math.PI;
  const leaf=new THREE.Mesh(new THREE.PlaneGeometry(2.42,2.59),
    new THREE.MeshStandardMaterial({map:doorTexture(.46,'SERVICE'),roughness:.7,metalness:.24}));
  leaf.position.set(center,1.3,door-.02);leaf.rotation.y=Math.PI;root.add(leaf);
  for(const side of [-1,1]){
    B('truss',center+side*1.25,1.4,door-.06,.12,2.8,.18,2);
    B('emergency',center+side*1.27,2.62,door-.17,.08,.24,.04,2);
  }
  B('truss',center+.99,1.31,door-.11,.29,.39,.18,2);
  B('emergency',center+.99,1.4,door-.21,.16,.065,.023,2);
  const entranceLeaf=new THREE.Mesh(new THREE.PlaneGeometry(width,2.89),leaf.material);
  entranceLeaf.name='Locked emergency access door';
  entranceLeaf.position.set(wall+.19,1.445,entrance);entranceLeaf.rotation.y=Math.PI/2;root.add(entranceLeaf);
  B('emergency',wall+.263,2.78,entryEnd+.19,.065,.11,.13,2);
  const glow=new THREE.SpriteMaterial({map:glowMap,color:0xff401e,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false});
  const floorGlow=new THREE.MeshBasicMaterial({map:glowMap,color:0xc92919,opacity:.43,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false});
  mats.hallwayGlow=floorGlow;
  for(let z=entrance;z<=door;z+=5.2){
    B('truss',center,ceiling-.1,z,.99,.18,.34,2);
    B('emergency',center,ceiling-.218,z,.7,.05,.19,2);
    const halo=new THREE.Sprite(glow);halo.position.set(center,ceiling-.26,z);halo.scale.set(1.45,.67,1);root.add(halo);
    bag.put('hallwayGlow',new THREE.PlaneGeometry(3.5,4.7),center,.048,z,-Math.PI/2);
  }
  for(const z of [31,50]){
    const light=new THREE.PointLight(0xff4028,49,9,2);
    light.position.set(center,ceiling-.43,z);root.add(light);
  }
  return entranceLeaf;
}

function addDepartureEquipment(bag,root){
  const B=bag.box,{x,z}=emptyBerth;
  for(const offset of [-8.9,8.9]){
    B('truss',x+offset,.04,z+5,.42,.076,2.1,2);
    for(const dz of [-.67,0,.67])B('stripW',x+offset,.082,z+5+dz,.18,.018,.29,2);
  }
  // Unstowed chocks and a disconnected umbilical are left together just outside the touchdown marks.
  for(const [dx,dz,angle] of [[-10.5,-3,.32],[-11,-2.1,-.12]]){
    bag.box('yellow',x+dx,.16,z+dz,.71,.29,.35,2,angle);
    bag.box('rubber',x+dx,.29,z+dz,.67,.056,.27,2,angle);
  }
  B('service',x-11.7,.58,z-4.7,1.12,1.16,.92,2);
  B('stripW',x-11.7,.91,z-4.22,.43,.075,.027,2);
  const hose=new THREE.CatmullRomCurve3([[-11.7,.64,-4.15],[-12,.13,-3.38],[-11.45,.07,-2.65],
    [-10.73,.07,-2.9],[-10.2,.07,-2.48],[-9.55,.11,-2.6]].map(([dx,y,dz])=>new THREE.Vector3(x+dx,y,z+dz)));
  bag.put('rubber',new THREE.TubeGeometry(hose,24,.047,7,false));
  bag.cyl('pipe',x-9.55,.11,z-2.6,.145,.145,.37,0,0,Math.PI/2,12);
  bag.cyl('yellow',x-9.39,.11,z-2.6,.153,.153,.068,0,0,Math.PI/2,12);
  worldSign(root,['BERTH B','DEPARTURE CLEARANCE ACTIVE'],x,4.8,ZMIN+.29,7.8,1.33,{
    background:'#29241c',border:'#b68742',color:'#ffdda1',font:'700 67px monospace',subFont:'700 38px monospace'
  });
}

export function buildHangar(parent){
  const root=new THREE.Group();parent.add(root);
  root.name='Station hangar';
  const tower=buildHangarControl(root,{...DOOR,z:WALL_Z});
  const glowMap=glowTexture();
  const wallTex=wallTexture(),floorTex=floorTexture();
  const mats={
    wall:new THREE.MeshStandardMaterial({map:wallTex,bumpMap:wallTex,bumpScale:.08,roughness:0.67,metalness:0.2}),
    floor:new THREE.MeshStandardMaterial({map:floorTex,roughness:0.69,metalness:0.08}),
    truss:new THREE.MeshStandardMaterial({color:0x3a414b,roughness:0.55,metalness:0.45}),
    ceil:new THREE.MeshStandardMaterial({color:0x22262d,roughness:0.8}),
    yellow:new THREE.MeshStandardMaterial({color:0xd0a02a,roughness:0.55,metalness:0.2}),
    crate:new THREE.MeshStandardMaterial({color:0x6a5a44,roughness:0.8}),
    pipe:new THREE.MeshStandardMaterial({color:0x8c929a,roughness:0.4,metalness:0.6}),
    red:new THREE.MeshStandardMaterial({color:0xa23a32,roughness:0.5,metalness:0.3}),
    strip:new THREE.MeshBasicMaterial({color:0xe9f3ff,fog:true}),
    stripW:new THREE.MeshBasicMaterial({color:0xffe2b0,fog:true}),
    guide:new THREE.MeshBasicMaterial({color:0x73ceba,fog:true}),
    cyan:new THREE.MeshBasicMaterial({color:0x7dd9f2,fog:true}),
    service:new THREE.MeshStandardMaterial({color:0x314454,roughness:.63,metalness:.29}),
    rubber:new THREE.MeshStandardMaterial({color:0x15161a,roughness:0.9}),
    emergency:new THREE.MeshBasicMaterial({color:0xff4c32,toneMapped:false}),
    hallwayGlass:new THREE.MeshBasicMaterial({color:0x84c6db,transparent:true,opacity:.13,depthWrite:false}),
  };
  const bag=makeBag(),B=bag.box;
  const D=ZMAX-ZMIN,cz=(ZMIN+ZMAX)/2;
  // floor, ceiling, walls
  bag.put('floor',new THREE.PlaneGeometry(WIDTH,D),CENTER,0,cz,-Math.PI/2,0,0);
  B('ceil',CENTER,TOP+0.1,cz,WIDTH,0.2,D,4);
  B('wall',CENTER,TOP/2,ZMAX+0.1,WIDTH,TOP,0.2,4);
  for(const x of [WEST-.1,EAST+.1])B('wall',x,TOP/2,cz,.2,TOP,D,4);
  B('wall',(WEST-HALF)/2,TOP/2,ZMIN+.12,2*HALF,TOP,.24,4);
  for(const [x0,x1,y0,y1] of wallRects(0,TOP,HALF+0.2))B('wall',(x0+x1)/2,(y0+y1)/2,ZMIN+0.12,x1-x0,y1-y0,0.24,4);
  // pilasters and rails
  for(let z=ZMIN+4;z<ZMAX;z+=5){
    B('truss',EAST-.25,TOP/2,z,.5,TOP,.5,4);
    B('truss',EAST-.3,3.6,z,.7,.22,5,4);
  }
  for(let x=WEST+3;x<EAST;x+=6)B('truss',x,TOP/2,ZMAX-0.25,0.5,TOP,0.5,4);
  for(const y of [4.2,9.4])B('truss',CENTER,y,ZMAX-0.1,WIDTH,0.3,0.3,4);
  // yellow safety line at the base of the walls
  B('yellow',CENTER,0.18,ZMAX-0.02,WIDTH,0.16,0.04,4);
  for(const x of [WEST+.01,EAST-.01])B('yellow',x,.18,cz,.04,.16,D,4);
  // roof trusses
  for(let z=ZMIN+2.5;z<ZMAX;z+=5){
    B('truss',CENTER,TOP-0.35,z,WIDTH,0.35,0.4,4);B('truss',CENTER,TOP-2.0,z,WIDTH,0.3,0.34,4);
    const n=56,seg=WIDTH/n;
    for(let i=0;i<n;i++){
      const x0=WEST+i*seg,up=i%2===0,len=Math.hypot(seg,1.65);
      bag.box('truss',x0+seg/2,TOP-1.18,z,len,0.16,0.2,4,0,up?Math.atan2(1.65,seg):-Math.atan2(1.65,seg));
    }
  }
  for(let x=WEST+3;x<EAST;x+=6)B('truss',x,TOP-0.7,cz,0.3,0.3,D,4);
  // Angled armored frames leave the service aisles and flight path clear.
  for(const z of [21.2,31.4,42,52.5])for(const offset of [0,-2*HALF]){
    for(const side of [-1,1]){
      bag.box('service',offset+side*17.55,10.9,z,.88,6.5,1.2,3,0,side*-.83);
      bag.box('cyan',offset+side*17.55,10.9,z+.611,.073,5.77,.025,2,0,side*-.83);
      B('service',offset+side*19.85,8.29,z,1.42,2.2,.97,3);
      B('cyan',offset+side*19.13,8.29,z+.498,.063,1.51,.028,2);
    }
    B('service',offset,13.03,z,27.9,.52,1.28,3);
    B('cyan',offset,12.75,z,26.2,.041,.085,2);
  }
  for(const x of [-8.62,8.62]){
    B('service',x,10.14,ZMIN+.41,1.44,4.7,.62,2);
    for(let y=8.32;y<=11.95;y+=.42)B('truss',x,y,ZMIN+.745,1.12,.117,.056,2);
    B('cyan',x,12.15,ZMIN+.794,1.1,.07,.043,2);
  }
  B('service',0,6.22,ZMIN+.45,14.1,.62,.86,3);
  B('cyan',0,6.05,ZMIN+.90,12.5,.068,.036,2);
  // light strips under the trusses + a few lamp housings
  for(const x of [-53,-43,-33,-23,-14,-5,5,14])for(let z=ZMIN+5;z<ZMAX;z+=10){
    B('truss',x,TOP-2.35,z,0.9,0.12,4.2,4);B('strip',x,TOP-2.43,z,0.5,0.05,3.8,4);
    for(const dz of [-1.92,1.92])B('pipe',x,TOP-2.4,z+dz,.72,.13,.21,3);
    for(const side of [-1,1])B('pipe',x+side*.365,TOP-2.41,z,.063,.053,3.68,3);
  }
  for(const s of [-1,1])for(let z=ZMIN+3;z<ZMAX;z+=5)B('stripW',s*(HALF-0.52),9.8,z,0.08,0.24,2.4,4);
  // the big bay door on the back wall
  const doorMat=new THREE.MeshStandardMaterial({map:doorTexture(0.17),roughness:0.6,metalness:0.25});
  const bay=new THREE.Mesh(new THREE.PlaneGeometry(22,10),doorMat);bay.position.set(SHIP_DOCK.x,5,ZMAX-0.01);bay.rotation.y=Math.PI;root.add(bay);
  B('truss',SHIP_DOCK.x,10.2,ZMAX-0.12,22.8,0.4,0.3,4);for(const s of [-1,1])B('truss',SHIP_DOCK.x+s*11.2,5,ZMAX-0.12,0.4,10,0.3,4);
  // catwalk across the back wall
  B('truss',0,5.0,ZMAX-1.0,HALF*2-1,0.14,1.8,4);B('yellow',0,6.0,ZMAX-1.9,HALF*2-1,0.07,0.07,4);B('yellow',0,5.5,ZMAX-1.9,HALF*2-1,0.05,0.05,4);
  for(let x=-HALF+1;x<=HALF-1;x+=2.5)B('yellow',x,5.55,ZMAX-1.9,0.06,1.1,0.06,4);
  // pipes and fuel lines along the walls
  for(const y of [1.0,1.45,2.4])bag.cyl('pipe',0,y,ZMAX-0.55,0.09,0.09,HALF*2-1,0,0,Math.PI/2,10);
  for(let x=-HALF+3;x<HALF;x+=6)for(const y of [1.0,1.45,2.4])bag.cyl('pipe',x,y,ZMAX-0.55,0.14,0.14,0.14,0,0,Math.PI/2,10);
  for(const y of [1.2,2.2])bag.cyl('pipe',EAST-.5,y,cz,.1,.1,D-1,Math.PI/2,0,0,10);
  for(const x of [-13,12])bag.cyl('red',x,1.5,ZMAX-0.45,0.16,0.16,3,0,0,0,10);
  // props: crates, cart, tug, fuel tanks, bollards
  const cr=[[-18,0.7,19,1.4,1.4,1.4],[-18,2.05,19,1.2,1.3,1.2],[-16.3,0.55,19.4,1.1,1.1,1.1],[16,0.7,37,1.4,1.4,1.4],[17.6,0.55,37.4,1.1,1.1,1.1],[16.4,1.9,37,1.1,1.3,1.1],[-19,0.7,38,1.5,1.4,1.5]];
  for(const [x,y,z,w,h,d] of cr){
    B('crate',x,y,z,w,h,d,1.5);
    for(const side of [-1,1]){
      const dx=side*(w/2-.08);
      for(const other of [-1,1])B('truss',x+dx,y,z+other*(d/2-.08),.178,h+.06,.178,2);
      for(const sign of [-1,1]){
        B('pipe',x,y+side*(h/2-.09),z+sign*(d/2+.008),w,.057,.058,2);
        B('pipe',x+sign*(w/2+.008),y+side*(h/2-.09),z,.058,.057,d,2);
      }
      B('yellow',x+w*.27,y+h*.17,z+side*(d/2+.025),.22,.088,.036,2);
    }
  }
  bag.cyl('red',-7,1.0,29,0.9,0.9,3.4,0,0,Math.PI/2,18);B('truss',-7,0.4,29,3.2,0.3,1.0,4);
  for(const x of [-8.15,-5.85])bag.put('pipe',new THREE.TorusGeometry(.903,.044,7,22),x,1,29,0,Math.PI/2);
  bag.cyl('pipe',-7.21,2.015,29,.115,.115,.22,0,0,0,12);
  bag.cyl('red',-7.21,2.13,29,.235,.235,.045,0,0,0,12);
  for(const x of [-8.3,-5.7])for(const z of [28.5,29.5])bag.cyl('rubber',x,0.25,z,0.25,0.25,0.18,0,0,Math.PI/2,10);
  B('service',-9.4,.94,29.14,1.46,1.88,1.04,3);
  B('truss',-9.4,1.45,29.67,1.38,.48,.05,2);
  B('stripW',-9.84,1.13,29.704,.19,.07,.022,2);
  for(let z=bayControlStairs.z+2;z<=48;z+=2.6){
    B('truss',bayControlStairs.x,.029,z,.77,.05,.34,2);
    B('cyan',bayControlStairs.x,.057,z,.48,.018,.092,2);
  }
  B('yellow',-12,0.7,22,2.6,0.9,1.4,4);B('yellow',-12.6,1.45,22,1.2,0.7,1.3,4);B('truss',-12.6,1.55,21.32,1.0,0.5,0.04,4);
  for(const x of [-13,-11])for(const z of [21.4,22.6])bag.cyl('rubber',x,0.3,z,0.3,0.3,0.2,Math.PI/2,0,0,10);
  for(const x of [-12,-4,-14])for(const z of [30,33])bag.cyl('yellow',x,0.5,z,0.1,0.1,1.0,0,0,0,8);
  // Flush guide lights and fixed services leave the walking lanes clear.
  for(let z=21.7;z<56;z+=3.4){
    for(const x of [-17.9,SHIP.x+10.42]){
      B('truss',x,.023,z,.26,.045,.63,2);
      B('guide',x,.05,z,.1,.018,.38,2);
    }
  }
  for(const z of [24.3,32.4,40.5,48.6,55.1]){
    const x=EAST-.73;
    B('pipe',x,.71,z,.29,1.42,1.1,2);
    B('truss',x-.17,.87,z,.075,.77,.89,2);
    for(const dz of [-.31,.31])B('yellow',x-.219,.96,z+dz,.035,.53,.063,2);
    B('stripW',x-.226,1.03,z,.027,.068,.22,2);
  }
  const serviceDoor=buildHangarHall(root,bag,mats,glowMap);
  addDepartureEquipment(bag,root);
  bag.flush(root,mats);
  worldSign(root,['FUEL DEPOT 03','0% / EMPTY'],-9.4,1.52,29.71,1.21,.47,{
    background:'#251e25',border:'#aa765a',color:'#ffd2a4',font:'700 47px monospace',subFont:'600 42px monospace'
  });
  const bayMarker=worldSign(root,['BAY 03','SERVICE APRON'],12.32,5.19,ZMIN+.28,4.18,1.1,{
    background:'#23313c',border:'#69818a',color:'#e7dfc6',font:'700 66px monospace',subFont:'600 36px monospace'
  });
  bayMarker.name='Hangar bay marker';

  // overhead bridge crane (drifts slowly)
  const crane=new THREE.Group();root.add(crane);
  const cb=makeBag();
  cb.box('truss',0,11.2,0,HALF*2,0.7,0.8,4);cb.box('yellow',0,11.6,0,HALF*2-2,0.06,0.9,4);
  cb.box('truss',-6,10.7,0,2.0,0.6,1.4,4);cb.rod('pipe',new THREE.Vector3(-6,10.4,0),new THREE.Vector3(-6,6.3,0),0.03);
  cb.box('red',-6,6.1,0,0.5,0.4,0.4,4);cb.box('truss',-6,5.8,0,0.2,0.3,0.3,4);
  for(const s of [-1,1])cb.box('truss',s*(HALF-0.9),11.2,0,0.9,0.9,1.4,4);
  cb.flush(crane,mats);
  for(const s of [-1,1]){const r=new THREE.Mesh(boxGeo(0.4,0.5,D,4),mats.truss);r.position.set(s*(HALF-0.9),10.55,cz);root.add(r)}
  crane.position.z=22;

  // hazy light shafts under the lamps (cheap additive cones)
  const shaftMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{c:{value:new THREE.Color(0.55,0.65,0.8)}},
    vertexShader:'varying vec3 n;varying vec3 v;varying float k;void main(){n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;k=clamp(uv.y,0.,1.);gl_Position=projectionMatrix*m;}',
    fragmentShader:'uniform vec3 c;varying vec3 n;varying vec3 v;varying float k;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.5);gl_FragColor=vec4(c*f*k*k*0.11,1.);}'});
  for(const [x,z] of [[-5,22],[5,22],[-5,32],[5,32]]){
    const m=new THREE.Mesh(new THREE.ConeGeometry(4.6,TOP-2.6,24,1,true),shaftMat);
    m.position.set(x,(TOP-2.6)/2+0.1,z);m.renderOrder=2;root.add(m);
  }

  // the ship
  const ship=buildShip(glowMap);
  ship.group.position.set(SHIP.x,SHIP.y,SHIP.z);ship.group.rotation.y=SHIP.yaw;root.add(ship.group);
  const ramp=buildSternRamp(root,SHIP_DOCK.x,SHIP_DOCK.z,mats);
  root.updateMatrixWorld(true);
  // The docked ship's hose runs from the depot to a belly port, clear of the shared taxi lane.
  const port=ship.group.localToWorld(new THREE.Vector3(-0.4,-0.78,0.0));
  const hose=new THREE.CatmullRomCurve3([new THREE.Vector3(-7.21,1.95,29.73),new THREE.Vector3(-6.3,.1,31),
    new THREE.Vector3(-3.2,.08,32),new THREE.Vector3(port.x-1.5,.1,port.z+1.2),
    new THREE.Vector3(port.x-.6,.6,port.z+.3),port]);
  const serviceHose=new THREE.Mesh(new THREE.TubeGeometry(hose,48,0.07,6),mats.rubber);root.add(serviceHose);

  const shipShadow=new THREE.Group();root.add(shipShadow);
  const shadowMat=new THREE.MeshBasicMaterial({map:glowMap,color:0x10131b,opacity:.53,transparent:true,depthWrite:false});
  const shadowQuad=new THREE.PlaneGeometry(1,1);
  function contactShadow(parent,x,z,w,d){
    const shadow=new THREE.Mesh(shadowQuad,shadowMat);
    shadow.rotation.x=-Math.PI/2;shadow.position.set(x,.026,z);shadow.scale.set(w,d,1);
    parent.add(shadow);
  }
  contactShadow(shipShadow,SHIP.x,SHIP.z,19.7,28.7);
  for(const [x,z] of [[SHIP.x,24.96],[SHIP.x-4.15,40.47],[SHIP.x+4.15,40.47]])contactShadow(shipShadow,x,z,3.6,4.05);
  contactShadow(root,-7,29,5.3,3.4);
  for(const [x,,z,w,,d] of cr.filter(c=>c[1]<1))contactShadow(root,x,z,w*1.8,d*1.75);

  // two real lights: cool overhead wash on the ship and a warm fill
  const keyLight=new THREE.PointLight(0xcfe3ff,330,26,2);keyLight.position.set(7,TOP-3,30);root.add(keyLight);
  const fill=new THREE.PointLight(0xffc99a,170,23,2);fill.position.set(14,7,44);root.add(fill);
  const towerWash=new THREE.PointLight(0x93d9fb,165,17,2);
  towerWash.position.set(5.4,9.2,22.3);root.add(towerWash);
  const berthWash=new THREE.PointLight(0x9acbff,300,38,2);
  berthWash.position.set(emptyBerth.x,9,emptyBerth.z);root.add(berthWash);

  return {
    root,ship,tower,
    aimServiceDoor(ray,eye){
      if(eye.x<=hangarHall.wall||Math.abs(eye.z-hangarHall.entrance)>4)return null;
      serviceDoor.updateWorldMatrix(true,false);
      const hit=ray.intersectObject(serviceDoor,false)[0];
      return hit&&hit.point.distanceTo(eye)<2.5?'serviceDoor':null;
    },
    setFlightView(on,airlockOpen=false){ship.group.visible=serviceHose.visible=shipShadow.visible=!on;ramp.visible=!on||airlockOpen},
    update(t){
      ship.update(t);
      crane.position.z=24+3*Math.sin(t*0.05);
    },
    stats(){let tri=0,calls=0;root.traverse(o=>{if(o.isMesh){calls++;const g=o.geometry;tri+=(g.index?g.index.count:g.attributes.position.count)/3}});return {tri,calls}}
  };
}

// ---------- window frames and the locked blast door (lobby side) ----------
export function buildHangarFront(parent){
  const mats={
    frame:new THREE.MeshStandardMaterial({color:0x4a4858,roughness:0.55,metalness:0.2,emissive:0x16151c}),
    brass:new THREE.MeshStandardMaterial({color:0xa68152,roughness:0.5,metalness:0.44}),
    door:new THREE.MeshStandardMaterial({color:0x7a828c,roughness:0.55,metalness:0.1,emissive:0x1c1f24}),
    doorDark:new THREE.MeshStandardMaterial({color:0x3a3e46,roughness:0.6,metalness:0.1,emissive:0x101216}),
    hazard:new THREE.MeshStandardMaterial({map:doorTexture(),roughness:0.6,metalness:0,emissive:0x383c44}),
    black:new THREE.MeshStandardMaterial({color:0x12151a,roughness:0.5}),
  };
  const bag=makeBag(),B=bag.box,zf=WALL_Z-0.09; // lobby-facing stone face
  for(const w of WINDOWS){
    const cx=(w.x0+w.x1)/2,ww=w.x1-w.x0,hh=w.y1-w.y0,cy=(w.y0+w.y1)/2;
    const t=0.16;
    B('frame',cx,w.y1+t/2,zf-0.03,ww+0.5,t,0.2);B('frame',cx,w.y0-t/2,zf-0.03,ww+0.5,t,0.2);
    for(const s of [-1,1])B('frame',cx+s*(ww/2+t/2),cy,zf-0.03,t,hh+0.35,0.2);
    B('brass',cx,w.y0-t-0.04,zf-0.1,ww+0.7,0.08,0.34);                 // sill
    B('frame',cx,cy+0.55,zf-0.02,ww,0.07,0.12);                          // transom
    for(const f of [1/3,2/3])B('frame',w.x0+ww*f,cy,zf-0.02,0.07,hh,0.12);
    for(const s of [-1,1])for(const y of [w.y0-0.08,w.y1+0.08])B('brass',cx+s*(ww/2+0.08),y,zf-0.14,0.07,0.07,0.04);
  }
  // blast door
  const dx=DOOR.x,dw=DOOR.w,dh=DOOR.h;
  B('frame',dx,dh+0.14,zf-0.03,dw+0.7,0.28,0.22);
  for(const s of [-1,1])B('frame',dx+s*(dw/2+0.16),dh/2,zf-0.03,0.32,dh,0.22);
  B('brass',dx,dh+0.33,zf-0.07,dw+0.8,0.08,0.3);
  const leaf=new THREE.Group();parent.add(leaf);
  const slab=new THREE.Mesh(boxGeo(dw,dh,0.16,2),mats.door);
  slab.position.set(dx,dh/2,WALL_Z+0.03);leaf.add(slab);
  B('doorDark',dx,dh-0.1,zf-0.09,dw+0.6,0.14,0.14);                        // top rail and hangers
  for(const s of [-1,1]){B('doorDark',dx+s*0.8,dh-0.22,zf-0.09,0.25,0.2,0.12)}
  B('doorDark',dx,0.05,zf-0.06,dw+0.3,0.1,0.12);                             // floor track
  // hazard chevrons on the leading edge
  const haz=new THREE.Mesh(new THREE.PlaneGeometry(dw-0.1,dh-0.12),mats.hazard);haz.position.set(dx,dh/2,WALL_Z-0.0765);haz.rotation.y=Math.PI;
  // keypad and indicator housing
  const kx=dx+dw/2+0.95;
  B('frame',kx,1.45,zf-0.05,0.5,0.8,0.1);B('black',kx,1.62,zf-0.108,0.34,0.2,0.02);
  for(let i=0;i<9;i++)B('brass',kx-0.1+(i%3)*0.1,1.4-Math.floor(i/3)*0.09,zf-0.108,0.07,0.05,0.02);
  bag.flush(parent,mats);
  leaf.add(haz);

  // red lamp in a cage above the door, plus a dim red status light on the keypad
  const lampMat=new THREE.MeshBasicMaterial({color:0xff2418}),lamp=new THREE.Mesh(new THREE.SphereGeometry(0.17,14,10),lampMat);
  lamp.position.set(dx,dh+0.62,zf-0.2);parent.add(lamp);
  const cage=makeBag();cage.box('frame',dx,dh+0.62,zf-0.12,0.5,0.46,0.12);
  for(const s of [-1,1])cage.box('brass',dx+s*0.24,dh+0.62,zf-0.26,0.03,0.4,0.03);
  cage.box('brass',dx,dh+0.84,zf-0.26,0.5,0.03,0.03);cage.box('brass',dx,dh+0.4,zf-0.26,0.5,0.03,0.03);
  cage.flush(parent,mats);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color:0xff2a1a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  glow.scale.setScalar(1.1);glow.position.copy(lamp.position);glow.position.z-=0.1;parent.add(glow);
  const led=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.04,0.02),new THREE.MeshBasicMaterial({color:0xff3322}));led.position.set(kx,1.62,zf-0.12);parent.add(led);
  const redLight=new THREE.PointLight(0xff2a1a,4,6,2);redLight.position.set(dx,dh+0.4,zf-0.9);parent.add(redLight);
  let open=false;
  const sign=canvasTex(512,128,(g,w,h)=>{
    g.fillStyle='#1b1d22';g.fillRect(0,0,w,h);g.strokeStyle='#d8aa2a';g.lineWidth=6;g.strokeRect(5,5,w-10,h-10);
    g.fillStyle='#e8e2d0';g.font='bold 52px sans-serif';g.textAlign='center';g.fillText('HANGAR 3',w/2,58);
    g.fillStyle='#ff5a48';g.font='bold 34px sans-serif';g.fillText('LOCKED',w/2,104);
  });
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.6,0.4),new THREE.MeshBasicMaterial({map:sign}));
  plate.position.set(dx,dh+1.3,zf-0.03);plate.rotation.y=Math.PI;parent.add(plate);

  // window glass
  const glass=glassMaterial({color:0x9cc4d4,opacity:0.1,rim:0.55,streak:0.22,tint:new THREE.Color(0x9fdcf0),side:THREE.DoubleSide});
  for(const w of WINDOWS){
    const g=new THREE.Mesh(new THREE.PlaneGeometry(w.x1-w.x0,w.y1-w.y0),glass);
    g.position.set((w.x0+w.x1)/2,(w.y0+w.y1)/2,WALL_Z);g.rotation.y=Math.PI;g.renderOrder=5;parent.add(g);
  }
  const doorLabels=['LOCKED','LOBBY ACCESS'].map((label,i)=>canvasTex(512,128,(g,w,h)=>{
    g.fillStyle='#1b1d22';g.fillRect(0,0,w,h);g.strokeStyle='#d8aa2a';g.lineWidth=6;g.strokeRect(5,5,w-10,h-10);
    g.fillStyle=i?'#8ceac0':'#ff654f';g.font='bold 46px monospace';g.textAlign='center';g.fillText(label,w/2,82);
  }));
  const inside=new THREE.Mesh(new THREE.PlaneGeometry(2.05,0.51),new THREE.MeshBasicMaterial({map:doorLabels[0]}));
  inside.position.set(dx,dh+0.52,WALL_Z+0.34);parent.add(inside);
  return {
    setAccess(progress){
      leaf.position.y=dh*progress;open=progress>0;
      inside.material.map=doorLabels[Number(open)];
    },
    update(t){
      if(open){
        lampMat.color.setHex(0x67d0a1);glow.material.opacity=0.2;redLight.intensity=0;
        led.material.color.setHex(0x97dea8);return;
      }
      const k=0.5+0.5*Math.sin(t*2.1);
      lampMat.color.setRGB(0.35+0.65*k,0.05+0.07*k,0.04+0.04*k);
      glow.material.opacity=0.2+0.5*k;redLight.intensity=0.8+4*k;
      led.material.color.setRGB(0.5+0.5*(Math.sin(t*4.2)>0?1:0.3),0.1,0.08);
    },
    door:{x:dx,y:dh/2,z:zf,w:dw,h:dh}
  };
}
