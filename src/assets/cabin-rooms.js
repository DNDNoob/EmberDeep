// Inside the still wood cabin: rooms, secret passages, decoys, furniture and the storm hatch (footprints first: the plan places props by these ids).
// Everything is painted into four shared materials (surface, glow, painted atlas, light haze), so a whole room is a handful of draw calls.
// Props: origin at the footprint center on the floor, front +z. Passages, decoys and the hatch: origin on the wall face at floor level, +z into the room.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {HASH31,VNOISE3} from '../lib/glsl.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {mulberry32,hashStr} from '../lib/rng.js';
import {adaptPose} from '../lib/anim.js';
import {CABIN} from './cabin.js';
import {drain} from '../sculpt.js';

const P=(w,d,h,wall)=>({w,d,h,wall});
export const CABIN_PROPS={
  dresser:P(1.3,.55,1.9,true), bookshelf:P(1.4,.4,2.25,true), stove:P(1.3,.7,1.75,true), sideboard:P(1.7,.55,1.5,true),
  bed:P(1.5,1.2,1.15,true), coatrack:P(.8,.4,1.8,true), desk:P(1.5,.75,1.3,true), workbench:P(2.0,.75,1.7,true),
  'shelf-jars':P(1.4,.4,2.0,true), crates:P(1.3,.8,1.2,true), trunk:P(1.1,.6,.65,true), cot:P(2.0,.85,.7,true),
  barrels:P(1.5,.75,1.1,true), piano:P(1.6,.65,1.35,true),
  table:P(1.9,1.1,.82,false), armchair:P(.95,.95,1.2,false), rocker:P(.75,1.0,1.15,false), 'rocking-horse':P(1.2,.5,1.05,false),
  'stool-pile':P(.8,.8,1.1,false), rug:P(2.0,1.2,0,false), dollhouse:P(1.0,.6,1.25,false), 'mount-bear':P(1.0,.9,2.2,false),
  'root-heap':P(1.4,1.1,.8,false), washstand:P(.8,.55,1.35,false),
};
// Stair under the rug. The hatch is z in [front-hatchL, front] on the passage's axis; the walkable ground is the straight ramp
// y = -drop*(front-z)/(front+len) from z=front down to z=-len. `run` is the part of that ramp inside room a, so the whole run is run+len.
export const TRAPDOOR={hatchL:2.4,front:2.4,run:2.4,drop:3,width:1.2};
// Storm hatch steps: a straight ramp from (z=front, y=0) up to (z=top, y=rise), `width` wide, against the cellar wall.
export const HATCH={front:2.6,top:.95,rise:1.6,width:1.4};

/* ---------------------------------------------------------------- materials */
// surface patterns (per-vertex aPat)
const PLAIN=0,FLOOR=1,LOG=2,STRIPE=3,FLORAL=4,BLUE=5,WASH=6,TILE=7,STONE=8,DIRT=9,RAW=10,GRX=11,GRY=12,GRZ=13,METAL=14,CLOTH=15,LATH=16,BRICK=17,DAMASK=18,FUR=19,EMBER=20;

const SURF_FRAG=`
varying vec3 vP;varying vec3 vN;varying float vPat;
${HASH31}${VNOISE3}
float cbH,cbR,cbM;vec3 cbE=vec3(0.);
float cbFbm(vec3 p){return vnoise3(p)*.6+vnoise3(p*2.7)*.3+vnoise3(p*7.3)*.1;}
vec3 cbSurface(vec3 base){
  vec3 p=vP,an=abs(vN);float u=an.x>.5?p.z:p.x;float y=p.y;int k=int(vPat+.5);
  vec2 f=an.y>.5?p.xz:vec2(u,y);
  // how much of a meter one pixel covers: fine seams and grain fade out before they can break up into dots
  float px=max(length(fwidth(p)),1e-4),near=1.-smoothstep(.004,.014,px);
  float n=cbFbm(p*3.1),fine=mix(.5,vnoise3(p*38.),1.-smoothstep(.01,.035,px));
  vec3 c=base;cbH=0.;cbR=.88;cbM=0.;
  if(k==1||k==10){
    float a=k==1?p.x:u, b=k==1?p.z:y, w=k==1?.21:.19;
    float id=floor(a/w), s=fract(a/w), bb=b/1.7+hash31(vec3(id,1.,2.));
    float tone=hash31(vec3(id,floor(bb),7.));
    float side=min(s,1.-s)*w,end=fract(bb)*1.7,aa=max(px,.004);
    float gap=1.-max((1.-smoothstep(.003,.003+aa,side))*min(1.,.007/aa),(1.-smoothstep(.004,.004+aa,end))*min(1.,.009/aa));
    float grain=mix(.5,vnoise3(vec3(a*55.,b*2.2,id))*.6+vnoise3(vec3(a*140.,b*7.,id))*.4,1.-.75*smoothstep(.004,.02,px));
    c*=mix(.34,1.,gap)*(.72+.5*tone)*(.74+.5*grain);
    c*=mix(.6,1.12,smoothstep(.25,.75,n));
    float nail=(1.-smoothstep(.007,.012,length(vec2((s-.5)*w,(fract(bb)-.03)*1.7))))*(1.-smoothstep(.003,.008,px));
    c=mix(c,vec3(.02),nail);
    cbH=(gap*.008+grain*.0015)*near;cbR=k==1?.62+.3*n:.9;
  }else if(k==2){
    float s=fract(y/.3),id=floor(y/.3);float r=sqrt(max(0.,1.-pow(2.*s-1.,2.)));
    float grain=mix(.5,vnoise3(vec3(u*3.,y*60.,id))*.6+vnoise3(vec3(u*11.,y*140.,id))*.4,1.-.75*smoothstep(.004,.02,px));
    float crack=smoothstep(.72,.8,vnoise3(vec3(u*2.2,y*34.,id*3.)));
    c*=(.34+.72*r)*(.7+.5*grain)*(.82+.36*hash31(vec3(id,3.,1.)))*(1.-.55*crack);
    float chink=1.-smoothstep(.03,.075,min(s,1.-s));c=mix(c,vec3(.34,.3,.23)*(.6+.6*fine),chink);
    cbH=r*.075-chink*.005+grain*.004;
  }else if(k==3||k==4||k==5||k==18){
    float peel=smoothstep(.775,.79,cbFbm(vec3(u*1.3,y*.9,p.x+p.z)*1.)+.06*fine);
    float stain=smoothstep(.45,.8,cbFbm(vec3(u*.9,y*.45,3.)));
    if(k==3){float s=fract(u/.16);c*=1.+.28*step(.5,s)-.3*step(abs(s-.25),.035);
      vec2 g=fract(vec2(u/.16,y/.22))-.5;c+=vec3(.06,.05,.012)*(1.-smoothstep(.1,.16,abs(g.x)*1.3+abs(g.y)))*step(.5,s);}
    if(k==4){vec2 q=vec2(u,y)/.26;q.x+=.5*mod(floor(q.y),2.);vec2 g=fract(q)-.5;float ang=atan(g.y,g.x),r=length(g);
      float petal=1.-smoothstep(.17,.2,r*(1.+.32*cos(ang*5.+hash31(vec3(floor(q),1.))*6.)));
      float leaf=1.-smoothstep(.07,.09,length((g-vec2(.22,-.18))*vec2(1.,2.2)));
      c=mix(c,vec3(.19,.22,.13),leaf*.8);c=mix(c,vec3(.36,.13,.13),petal*.75);c=mix(c,vec3(.55,.4,.17),(1.-smoothstep(.035,.05,r))*.9);
      c*=1.-.09*step(abs(fract(u/.13)-.5),.06);}
    if(k==5){vec2 q=vec2(u,y)/.31;vec2 id=floor(q),g=fract(q)-.5-(vec2(hash31(vec3(id,4.)),hash31(vec3(id,9.)))-.5)*.5;
      float a=atan(g.y,g.x);float star=1.-smoothstep(.0,.02,length(g)-.085*(.6+.4*pow(abs(cos(a*2.5)),3.)));
      c=mix(c,vec3(.72,.62,.33),star*.85);c*=1.-.06*step(.5,fract(u/.22));}
    if(k==18){vec2 q=vec2(u/.34,y/.46);q.x+=.5*mod(floor(q.y),2.);vec2 g=fract(q)-.5;
      float d=abs(g.x)*1.5+abs(g.y);float m=(1.-smoothstep(.36,.39,d+.09*cos(g.y*26.)*cos(g.x*20.)))-(1.-smoothstep(.16,.19,d));
      c*=1.+.6*m;}
    c=mix(c,c*vec3(.6,.5,.34),stain*.75);
    if(k==3||k==18){   // the old red and green papers have aged: dulled, bleached in patches, run with damp and tide marked
      c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,.75);
      float l=dot(c,vec3(.299,.587,.114)),wall=p.x+p.z;
      float fade=smoothstep(.42,.72,cbFbm(vec3(u*.8,y*.7,wall+11.)));
      c=mix(c,vec3(l)*vec3(1.3,1.14,.88)+.008,fade*.5);
      float blot=cbFbm(vec3(u*1.7,y*1.5,wall+23.))+.04*fine;
      c*=mix(vec3(1.),vec3(.66,.54,.38),smoothstep(.62,.7,blot)*.6+(1.-smoothstep(.004,.022,abs(blot-.62)))*.55);
      c*=1.-.28*smoothstep(.6,.82,vnoise3(vec3(u*9.,y*.55,wall)));
    }
    vec3 under=vec3(.26,.21,.15)*(.6+.7*n)*(1.-.4*step(.8,fract(y/.075)));
    c=mix(c,under,peel);c*=1.-.35*step(abs(fract(u/.53)-.5),.0025);
    c*=.9+.2*fine;cbH=-peel*.004+fine*.0006;cbR=.94;
  }else if(k==6){
    float s=fract(u/.17),gap=smoothstep(.0,.04,s)*smoothstep(1.,.96,s);
    float chip=smoothstep(.69,.72,cbFbm(vec3(u*5.,y*1.6,2.)));
    c*=mix(.5,1.,gap)*(.82+.3*n)*(.93+.14*fine);c=mix(c,vec3(.16,.1,.06)*(.6+fine),chip);
    c*=1.-.38*smoothstep(1.7,3.,y)*smoothstep(.3,.8,n);cbH=gap*.006;
  }else if(k==7){
    vec2 q=f/.15,g=fract(q);float t=hash31(vec3(floor(q),5.));
    float m=smoothstep(.0,.07,g.x)*smoothstep(1.,.93,g.x)*smoothstep(.0,.07,g.y)*smoothstep(1.,.93,g.y);
    c*=(.72+.45*t)*(.85+.3*n);if(t>.93)c*=.55;c=mix(vec3(.09,.08,.065),c,m);cbH=m*.006;cbR=mix(.9,.25,m);
  }else if(k==8||k==17){
    vec2 q=k==8?vec2(f.x/.34,f.y/.23):vec2(f.x/.26,f.y/.085);float row=floor(q.y);q.x+=.5*mod(row,2.)+(k==8?hash31(vec3(row,1.,1.))*.7:0.);
    if(k==8)q+=(vec2(vnoise3(p*5.),vnoise3(p*5.+7.))-.5)*.34;
    vec2 g=fract(q)-.5;float t=hash31(vec3(floor(q),11.));
    vec2 d=abs(g)*2.;float e=k==8?pow(pow(d.x,4.)+pow(d.y,4.),.25):max((d.x-1.)*3.+1.,d.y);
    float m=1.-smoothstep(.78,.96,e);
    c*=(.55+.7*t)*(.7+.6*cbFbm(p*9.));if(k==8&&t>.8)c*=vec3(.8,.95,.75);
    c=mix(vec3(.075,.062,.048)*(.7+fine),c,m);cbH=m*(k==8?.03+.02*n:.008)+fine*.002;cbR=.95;
  }else if(k==9){
    float g=cbFbm(p*6.);c*=(.5+g)*(.7+.6*fine);float peb=step(.86,vnoise3(p*14.));c+=peb*.03;cbH=g*.02+peb*.012+fine*.003;cbR=.98;
  }else if(k>=11&&k<=13){
    vec3 s=k==11?vec3(2.,45.,45.):k==12?vec3(45.,2.,45.):vec3(45.,45.,2.);
    float g=vnoise3(p*s+vnoise3(p*4.)*1.5)*.65+vnoise3(p*s*3.1)*.35;
    c*=.66+.68*g;c*=.78+.44*n;
    c=mix(c,vec3(.3,.24,.17),.22*smoothstep(.62,.8,cbFbm(p*9.))*step(.7,vN.y));
    cbH=g*.0016;cbR=.5+.35*n;
  }else if(k==14){
    float rust=smoothstep(.52,.75,cbFbm(p*11.));c=mix(c,vec3(.14,.065,.028),rust*.7);c*=.82+.36*fine;
    cbR=mix(.38,.85,rust);cbM=mix(.7,.2,rust);cbH=fine*.0006;
  }else if(k==15){
    float w=vnoise3(p*vec3(120.,120.,120.));c*=.78+.42*w;c*=.72+.56*n;cbH=w*.002;cbR=.97;
  }else if(k==16){
    float s=fract(y/.085),id=floor(y/.085);
    float lath=smoothstep(.1,.18,s)*smoothstep(.86,.78,s);
    float pl=smoothstep(.5,.53,cbFbm(vec3(u*1.4,y*1.4,p.x*.3+p.z*.3))+.05*fine);
    vec3 wood=c*(.6+.5*hash31(vec3(id,floor(u*.8),2.)))*(.7+.6*vnoise3(vec3(u*4.,y*90.,id)));
    vec3 gapc=vec3(.012,.009,.006)+vec3(.12,.1,.075)*step(.62,vnoise3(vec3(u*17.,y*40.,id)));
    c=mix(gapc,wood,lath);c=mix(c,vec3(.27,.235,.18)*(.6+.7*n),pl);cbH=mix(lath*.012,.016,pl)+fine*.001;cbR=.96;
  }else if(k==20){   // a burning log: charred skin split by glowing cracks
    float a=vnoise3(p*vec3(14.,22.,22.)),b=vnoise3(p*47.);
    float crack=1.-smoothstep(.0,.11,abs(a-.5)+(b-.5)*.12);
    c*=.35+.5*b;cbE=mix(vec3(.9,.16,.01),vec3(1.,.55,.08),b)*(crack*1.5+.12*smoothstep(.55,.8,a));cbH=a*.02;cbR=.95;
  }else if(k==19){
    float h=vnoise3(p*vec3(60.,18.,60.));c*=.55+.9*h;cbH=h*.012;cbR=.95;
  }else{
    c*=.8+.4*n;c*=.92+.16*fine;cbH=fine*.0008;
  }
  c*=1.-.3*smoothstep(.55,.85,cbFbm(p*1.15+4.));
  return c;
}
vec3 cbBump(vec3 pos,vec3 nrm,float h){
  vec3 sx=dFdx(pos),sy=dFdy(pos),r1=cross(sy,nrm),r2=cross(nrm,sx);float det=dot(sx,r1);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2),b=abs(det)*nrm-g;
  // never normalize a (near) zero vector: a NaN pixel blooms into a black block half the screen wide
  return det*det>1e-30&&dot(b,b)>0.01*det*det?normalize(b):nrm;
}`;

// vF = (across -1..1, up 0..1, seed): tongues of flame; seed -1 is the sparks that rise off them, -2 a soft pool of light on brick
const FIRE_TIME={value:0};
const FIRE_FRAG=`
varying vec3 vF;uniform float uFire;
${HASH31}${VNOISE3}
vec4 cabinFire(){
  float u=vF.x,v=vF.y,s=vF.z,t=uFire;
  if(s<-1.5){
    float d=length(vec2(u,v*1.25-.1)),k=max(0.,1.-d);
    return vec4(vec3(1.,.34,.05),k*k*(.34+.09*vnoise3(vec3(t*7.,0.,0.))));
  }
  if(s<0.){
    vec2 q=vec2(u*7.+sin(v*9.+t*2.)*.35,v*9.-t*3.2),id=floor(q),g=fract(q)-.5;
    float h=hash31(vec3(id,3.)),dot_=(1.-smoothstep(.05,.14,length(g*vec2(1.,.55))))*step(.86,h);
    return vec4(vec3(1.,.55,.12),dot_*(1.-v)*smoothstep(0.,.2,v));
  }
  float n=vnoise3(vec3(u*2.2+s,v*3.-t*2.7,s*3.+t*.6))*.65+vnoise3(vec3(u*5.5+s,v*7.-t*5.2,t))*.35;
  float x=u+(n-.5)*1.5*v,wide=max(0.,1.-v)*.82+.02;
  float body=(1.-smoothstep(wide*.25,wide,abs(x)))*smoothstep(v-.34,v+.12,n*1.25)*smoothstep(0.,.1,v);
  float heat=body*(1.15-v*1.35)*(.75+.5*n);
  vec3 c=mix(vec3(.72,.07,.0),vec3(1.,.38,.02),smoothstep(.08,.42,heat));
  c=mix(c,vec3(1.,.86,.48),smoothstep(.48,.85,heat));
  return vec4(c*1.25,clamp(body*1.15,0.,1.));
}`;

let MATS=null;
const materials=()=>MATS??drain(materialSteps());
function* materialSteps(){
  if(MATS)return MATS;
  const surf=mats.painted({unique:true,roughness:.88,metalness:0});
  surf.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPat;varying vec3 vP;varying vec3 vN;varying float vPat;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vN=normal;vPat=aPat;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+SURF_FRAG)
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=cbSurface(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=cbR;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=cbM;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cbE;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=cbBump(-vViewPosition,normal,cbH);');
  };
  surf.customProgramCacheKey=()=>'cabinSurf';
  const map=yield* paintAtlas();
  if(MATS)return MATS;   // something needed them while this was still painting
  const art=mats.cloth({unique:true,map,vertexColors:true,alphaTest:.3,side:THREE.DoubleSide,roughness:.75,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.06});
  const lit=mats.glow({unique:true,vertexColors:true});
  const haze=mats.glow({unique:true,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const fire=mats.glow({unique:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
  fire.onBeforeCompile=sh=>{
    sh.uniforms.uFire=FIRE_TIME;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aFire;varying vec3 vF;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvF=aFire;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+FIRE_FRAG)
      .replace('#include <color_fragment>','diffuseColor=cabinFire();');
  };
  fire.customProgramCacheKey=()=>'cabinFire';
  return MATS={surf,art,glow:lit,haze,fire};
}

/* ---------------------------------------------------------------- painted atlas (1024 square) */
const CELL={portrait:[0,0,512,832],web:[512,0,512,512],clock:[512,512,256,256],moon:[768,512,256,256],land:[0,832,320,192],
  face:[320,832,192,192],plan:[512,768,256,256],kid:[768,768,256,256]};
function* paintAtlas(){
  const cv=document.createElement('canvas');cv.width=cv.height=1024;
  const g=cv.getContext('2d'),R=mulberry32(77);
  const oval=(x,y,rx,ry,fill,rot=0)=>{g.fillStyle=fill;g.beginPath();g.ellipse(x,y,rx,ry,rot,0,TAU);g.fill()};
  const soft=(x,y,r,col,a=1)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${col},${a})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)};
  const poly=(pts,fill)=>{g.fillStyle=fill;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  const line=(pts,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
  const brush=(x0,y0,w,h,n,a)=>{for(let i=0;i<n;i++){const x=x0+R()*w,y=y0+R()*h,l=4+R()*14;line([[x,y],[x+(R()-.5)*5,y+l]],R()<.5?`rgba(255,230,190,${a})`:`rgba(0,0,0,${a*1.6})`,1+R()*3)}};
  const inCell=(c,fn)=>{g.save();g.beginPath();g.rect(...c);g.clip();g.translate(c[0],c[1]);fn(c[2],c[3]);g.restore()};
  // the old hunter: stiff, gray, looking straight out
  yield;
  inCell(CELL.portrait,(w,h)=>{
    let gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#3a3320');gr.addColorStop(.55,'#262415');gr.addColorStop(1,'#120f0a');g.fillStyle=gr;g.fillRect(0,0,w,h);
    soft(256,230,330,'128,104,58',.55);
    for(let i=0;i<9;i++){const x=20+R()*130+(i%2?330:0),b=380+R()*120;poly([[x,b],[x+22,b-190-R()*120],[x+46,b]],'rgba(14,20,12,.75)')}
    poly([[40,832],[82,500],[150,420],[216,388],[296,388],[362,420],[430,500],[478,832]],'#1c1613');
    poly([[82,500],[150,420],[200,460],[170,700],[60,832],[40,832]],'#2a1f18');
    poly([[206,392],[256,520],[306,392],[282,372],[230,372]],'#b9ab8c');poly([[244,420],[268,420],[280,610],[256,640],[232,610]],'#4a1513');
    line([[150,420],[234,560],[220,832]],'#3b2c20',10);line([[362,420],[278,560],[292,832]],'#3b2c20',10);
    for(const y of [600,660,720])oval(300,y,9,9,'#8a6a2c');
    poly([[226,330],[286,330],[292,398],[220,398]],'#8a6148');
    oval(256,250,92,118,'#a97b5b');oval(246,238,70,96,'#bd9070');soft(228,222,60,'226,190,156',.6);soft(318,270,86,'52,28,18',.75);
    oval(162,262,15,26,'#99684c');oval(350,262,15,26,'#7c523c');
    for(let i=0;i<260;i++){const a=Math.PI*(.95+R()*1.1),x=256+Math.cos(a)*92,y=232+Math.sin(a)*112;line([[x,y],[x+Math.cos(a)*14+(R()-.5)*16,y+10+R()*26]],`rgba(${150+R()*60},${145+R()*55},${135+R()*45},.8)`,2+R()*3)}
    for(const s of [-1,1]){
      const x=256+s*37,y=234;
      oval(x,y+2,27,17,'rgba(70,36,24,.55)');oval(x,y+3,18,9,'#d9cdb2');oval(x,y+3,8.5,8.5,'#4a5a48');oval(x,y+3,4,4,'#070503');oval(x-2,y,2,2,'#fff6dc');
      line([[x-20,y],[x-4,y-8],[x+19,y+1]],'#4a2c1e',5);line([[x-18,y+13],[x+2,y+17],[x+18,y+11]],'rgba(90,50,34,.6)',2);
      line([[x-28,y-16+s*s*2],[x-s*4,y-22],[x+24,y-14]],'#8b8272',8);
    }
    for(let i=0;i<520;i++){const a=R()*TAU,q=Math.sqrt(R()),x=256+Math.cos(a)*86*q,y=250+Math.sin(a)*110*q,lit=x<250;
      line([[x,y],[x+4+R()*7,y+(R()-.5)*8]],lit?`rgba(${190+R()*40},${140+R()*35},${108+R()*30},.32)`:`rgba(${90+R()*50},${52+R()*30},${40+R()*24},.34)`,2+R()*4)}
    for(const s of [-1,1]){soft(256+s*48,282,30,'70,34,22',.45);line([[256+s*20,296],[256+s*36,318],[256+s*40,336]],'rgba(80,42,28,.55)',3)}
    for(let i=0;i<3;i++)line([[212,178+i*11],[256,172+i*11],[298,180+i*11]],'rgba(95,58,40,.35)',2);
    line([[252,240],[244,296],[262,304],[274,298]],'rgba(90,50,34,.8)',4);soft(250,290,20,'214,160,130',.6);
    for(let i=0;i<150;i++){const x=200+R()*112,y=316+R()*14+Math.abs(x-256)*.25;line([[256+(x-256)*.3,314],[x,y+8]],`rgba(${165+R()*60},${158+R()*55},${142+R()*50},.75)`,2)}
    line([[232,336],[256,333],[282,337]],'#59231c',5);
    for(let i=0;i<60;i++){const x=214+R()*84;line([[x,350+R()*14],[x+(R()-.5)*8,372+R()*26]],'rgba(170,165,150,.45)',2)}
    line([[70,800],[150,600],[210,560]],'#2c2018',34);line([[96,832],[330,470]],'#53351f',16);line([[250,590],[360,424]],'#3d4044',9);oval(205,645,30,24,'#a06f52',-.8);
    brush(0,0,w,h,3200,.05);
    for(let i=0;i<90;i++){let x=R()*w,y=R()*h;const pts=[[x,y]];for(let j=0;j<4;j++){x+=(R()-.5)*26;y+=R()*16;pts.push([x,y])}line(pts,'rgba(12,8,4,.22)',1)}
    gr=g.createRadialGradient(256,330,200,256,400,560);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(8,4,0,.8)');g.fillStyle=gr;g.fillRect(0,0,w,h);
  });
  // a corner web: transparent ground, strands from the top left corner
  yield;
  inCell(CELL.web,(w,h)=>{
    const spokes=9,pt=(i,r)=>{const a=i/(spokes-1)*Math.PI/2;return [6+Math.cos(a)*r,6+Math.sin(a)*r]};
    for(let i=0;i<spokes;i++)line([pt(i,0),pt(i,430+R()*70)],'rgba(196,190,178,.95)',3);
    for(let r=50;r<430;r+=30+R()*16)for(let i=0;i<spokes-1;i++){if(R()<.14)continue;const a=pt(i,r),b=pt(i+1,r*(.97+R()*.06)),m=pt(i+.5,r*.9);
      g.strokeStyle='rgba(188,182,170,.85)';g.lineWidth=2.2;g.beginPath();g.moveTo(...a);g.quadraticCurveTo(...m,...b);g.stroke()}
    for(let i=0;i<60;i++)oval(...pt(R()*8,40+R()*340),1+R()*3,1+R()*3,'rgba(150,140,125,.9)');
  });
  yield;
  inCell(CELL.clock,()=>{
    oval(128,128,126,126,'#6e5526');oval(128,128,112,112,'#d8cba6');soft(128,128,112,'120,90,40',.25);
    g.fillStyle='#231a10';g.font='bold 22px serif';g.textAlign='center';g.textBaseline='middle';
    'XII,I,II,III,IV,V,VI,VII,VIII,IX,X,XI'.split(',').forEach((s,i)=>{const a=i/12*TAU;g.fillText(s,128+Math.sin(a)*88,128-Math.cos(a)*88)});
    line([[128,128],[128,56]],'#140d08',5);line([[128,128],[82,108]],'#140d08',8);oval(128,128,9,9,'#3a2a12');
  });
  yield;
  inCell(CELL.moon,()=>{
    soft(128,128,126,'240,220,150',.35);g.fillStyle='#e8d68e';g.beginPath();g.arc(128,128,92,.55,TAU-.55+Math.PI*.0);g.fill();
    g.globalCompositeOperation='destination-out';oval(178,112,76,76,'#000');g.globalCompositeOperation='source-over';
    oval(74,106,7,10,'#2a2418');line([[56,160],[78,172],[104,164]],'#2a2418',4);oval(62,142,12,8,'rgba(190,90,80,.55)');
    brush(30,30,90,200,200,.08);
  });
  yield;
  inCell(CELL.land,(w,h)=>{
    const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#59624f');gr.addColorStop(.55,'#8a7a4e');gr.addColorStop(1,'#241d12');g.fillStyle=gr;g.fillRect(0,0,w,h);
    poly([[0,130],[70,70],[130,115],[210,52],[320,125],[320,192],[0,192]],'#38402f');
    for(let i=0;i<60;i++){const x=R()*w,b=130+R()*55;poly([[x-9,b],[x,b-26-R()*30],[x+9,b]],'#161c10')}
    poly([[150,150],[150,124],[168,108],[188,124],[188,150]],'#2a1a10');g.fillStyle='#e0a040';g.fillRect(162,128,9,9);brush(0,0,w,h,500,.06);
  });
  yield;
  inCell(CELL.face,()=>{
    g.fillStyle='#8c7a58';g.fillRect(0,0,192,192);soft(96,80,110,'220,200,160',.7);
    for(const [x,s] of [[58,1],[134,.82]]){poly([[x-46*s,192],[x-28*s,120],[x+28*s,120],[x+46*s,192]],'#261d14');oval(x,88,24*s,31*s,'#a89070');oval(x,66,27*s,15*s,'#3a2c1c');
      for(const d of [-9,9])oval(x+d*s,86,3,3.5,'#140e08');line([[x-8,104],[x+8,104]],'#3a2414',2)}
    brush(0,0,192,192,250,.07);
  });
  yield;
  inCell(CELL.plan,()=>{   // an old hand-drawn map of the wood
    g.fillStyle='#b6a272';g.fillRect(0,0,256,256);soft(70,60,120,'90,60,20',.3);soft(200,200,110,'90,60,20',.4);
    let y=30;line(Array.from({length:12},(_,i)=>[i*24,y+=(R()-.35)*40]),'#5a3a20',5);
    for(let i=0;i<70;i++){const x=12+R()*232,v=12+R()*232;line([[x-5,v+5],[x,v-7],[x+5,v+5]],'#44502c',2)}
    line([[140,120],[164,144]],'#7a1a10',6);line([[164,120],[140,144]],'#7a1a10',6);brush(0,0,256,256,300,.05);
  });
  yield;
  inCell(CELL.kid,()=>{
    g.fillStyle='#c9c0a4';g.fillRect(0,0,256,256);
    line([[40,200],[40,130],[78,95],[116,130],[116,200],[40,200]],'#7a2a20',6);
    for(const x of [142,166])line([[x,200],[x,165],[x-12,185],[x,165],[x+12,185]],'#2a3a6a',5);
    for(const x of [142,166])oval(x,155,9,9,'#2a3a6a');
    line([[206,205],[200,60],[232,40]],'#241a10',9);for(let i=0;i<9;i++)line([[202,80+i*13],[172+R()*20,55+i*14]],'#241a10',4);
    oval(204,62,5,5,'#c02010');oval(222,54,5,5,'#c02010');for(let i=0;i<30;i++)line([[R()*256,212+R()*30],[R()*256,215+R()*30]],'#4a6a30',3);
  });
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}

/* ---------------------------------------------------------------- painter: every shape goes into one bucket per material */
const col=new THREE.Color(),V=new THREE.Vector3(),N=new THREE.Vector3(),M3=new THREE.Matrix3(),E=new THREE.Euler(),Q=new THREE.Quaternion(),ONE=new THREE.Vector3(1,1,1);
const unit=g=>{const n=g.index?g.toNonIndexed():g;return {p:n.attributes.position.array,n:n.attributes.normal.array}};
const SPH=unit(new THREE.IcosahedronGeometry(1,1)),SPH2=unit(new THREE.SphereGeometry(1,12,8)),
  CYL=unit(new THREE.CylinderGeometry(1,1,1,10)),CONE=unit(new THREE.ConeGeometry(1,1,5)),BOX=unit(new THREE.BoxGeometry(1,1,1));

class Bag{
  constructor(){this.b={};this.m=new THREE.Matrix4();this.stack=[]}
  // draw fn() in a frame moved to x,y,z and turned by ry (then rx, rz)
  at(x,y,z,ry,fn,rx=0,rz=0){this.push(x,y,z,ry,rx,rz);fn();this.m=this.stack.pop();return this}
  // the same, for a generator that stops part way through: the frame stays until it ends
  *atSteps(x,y,z,ry,steps,rx=0,rz=0){this.push(x,y,z,ry,rx,rz);yield* steps();this.m=this.stack.pop()}
  push(x,y,z,ry,rx,rz){
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(V.set(x,y,z).clone(),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),ONE));
  }
  bucket(k){return this.b[k]||(this.b[k]={p:[],n:[],c:[],a:[],u:[],f:[]})}
  // an upright (or, with `flat`, lying) card for the fire shader, w wide and h tall from its base
  fire(x,y,z,w,h,seed,ry=0,flat=false){
    const B=this.bucket('fire'),c=Math.cos(ry),s=Math.sin(ry);col.set(0xffffff);
    const q=[[-1,0],[1,0],[1,1],[-1,1]];
    for(const i of [0,1,2,0,2,3]){
      const [u,v]=q[i],p=flat?_v.set(x+u*w/2,y,z+v*h):_v.set(x+u*w/2*c,y+v*h,z-u*w/2*s);
      this.vert(B,p,_n.set(0,1,0),null,0);B.f.push(u,v,seed);
    }
  }
  vert(B,p,n,uv,pat){
    V.copy(p).applyMatrix4(this.m);B.p.push(V.x,V.y,V.z);
    V.copy(n).applyMatrix3(M3.setFromMatrix4(this.m)).normalize();B.n.push(V.x,V.y,V.z);
    B.c.push(col.r,col.g,col.b);B.a.push(pat);B.u.push(uv?uv[0]:0,uv?uv[1]:0);
  }
  tri(a,b,c,hex,pat=PLAIN,key='surf',uv,shade){
    N.subVectors(_b.fromArray(b),_a.fromArray(a)).cross(_c.fromArray(c).sub(_a)).normalize();
    const n=N.clone(),B=this.bucket(key);
    [a,b,c].forEach((q,i)=>{col.set(hex);if(shade)col.multiplyScalar(shade[i]);this.vert(B,_v.fromArray(q),n,uv&&uv[i],pat)});
  }
  // a,b,c,d counterclockwise seen from the front; shade = brightness per corner (baked soft shadow)
  quad(a,b,c,d,hex,pat,key,uv,shade){
    this.tri(a,b,c,hex,pat,key,uv&&[uv[0],uv[1],uv[2]],shade&&[shade[0],shade[1],shade[2]]);
    this.tri(a,c,d,hex,pat,key,uv&&[uv[0],uv[2],uv[3]],shade&&[shade[0],shade[2],shade[3]]);
  }
  mesh(U,x,y,z,sx,sy,sz,hex,pat=PLAIN,rot,key='surf'){
    const B=this.bucket(key);col.set(hex);
    if(rot)Q.setFromEuler(E.set(rot[0],rot[1],rot[2],'YXZ'));else Q.identity();
    const q=Q.clone();
    for(let i=0;i<U.p.length;i+=3){
      _v.set(U.p[i]*sx,U.p[i+1]*sy,U.p[i+2]*sz).applyQuaternion(q);_v.x+=x;_v.y+=y;_v.z+=z;
      _n.set(U.n[i]/sx,U.n[i+1]/sy,U.n[i+2]/sz).normalize().applyQuaternion(q);
      this.vert(B,_v,_n,null,pat);
    }
  }
  // wood grain follows the longest side, wherever the frame has turned it
  grain(w,h,d){
    const v=_g.set(w>=h&&w>=d?1:0,h>w&&h>=d?1:0,d>w&&d>h?1:0).applyMatrix3(M3.setFromMatrix4(this.m));
    const x=Math.abs(v.x),y=Math.abs(v.y),z=Math.abs(v.z);return x>y&&x>z?GRX:y>z?GRY:GRZ;
  }
  // chamfered box (centered); pat 'wood' picks the grain axis
  box(x,y,z,w,h,d,hex,pat='wood',rot,bev=.012,key='surf'){
    if(pat==='wood')pat=this.grain(w,h,d);
    bev=Math.min(bev,w*.3,h*.3,d*.3);
    if(bev<.004||Math.min(w,h,d)<.035){this.mesh(BOX,x,y,z,w,h,d,hex,pat,rot,key);return}
    const H=[w/2,h/2,d/2];
    this.at(x,y,z,rot?rot[1]:0,()=>{
      const pt=(s,full)=>[0,1,2].map(i=>s[i]*(i===full?H[i]:H[i]-bev));
      const face=(pts,o)=>{_a.fromArray(pts[0]);_b.fromArray(pts[1]).sub(_a);_c.fromArray(pts[2]).sub(_a);
        if(_b.cross(_c).dot(_d.fromArray(o))<0)pts.reverse();
        if(pts.length===4)this.quad(...pts,hex,pat,key);else this.tri(...pts,hex,pat,key)};
      for(let a=0;a<3;a++)for(const s of [-1,1]){const b=(a+1)%3,c=(a+2)%3;
        face([[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,q])=>{const k=[0,0,0];k[a]=s;k[b]=p;k[c]=q;return pt(k,a)}),[0,1,2].map(i=>i===a?s:0))}
      for(let a=0;a<3;a++){const b=(a+1)%3,c=(a+2)%3;for(const p of [-1,1])for(const q of [-1,1]){
        const k=s=>{const v=[0,0,0];v[a]=s;v[b]=p;v[c]=q;return v};
        face([pt(k(-1),b),pt(k(1),b),pt(k(1),c),pt(k(-1),c)],[0,1,2].map(i=>i===b?p:i===c?q:0))}}
      for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])face([pt([i,j,k],0),pt([i,j,k],1),pt([i,j,k],2)],[i,j,k]);
    },rot?rot[0]:0,rot?rot[2]:0);
  }
  ball(x,y,z,rx,ry,rz,hex,pat=PLAIN,rot,key,smooth){this.mesh(smooth?SPH2:SPH,x,y,z,rx,ry,rz,hex,pat,rot,key)}
  cyl(x,y,z,r,h,hex,pat=PLAIN,rot,key){this.mesh(CYL,x,y,z,r,h,r,hex,pat,rot,key)}
  cone(x,y,z,r,h,hex,pat=PLAIN,rot,key){this.mesh(CONE,x,y,z,r,h,r,hex,pat,rot,key)}
  // tube through points with a tapering radius
  tube(pts,r0,r1,hex,pat=PLAIN,seg=6,key='surf'){
    const P3=pts.map(p=>new THREE.Vector3(...p)),rings=P3.map((p,i)=>{
      const t=P3[Math.min(i+1,P3.length-1)].clone().sub(P3[Math.max(i-1,0)]).normalize();
      const u=new THREE.Vector3(Math.abs(t.y)<.9?0:1,Math.abs(t.y)<.9?1:0,0).cross(t).normalize(),v=t.clone().cross(u),r=lerp(r0,r1,i/(P3.length-1));
      return Array.from({length:seg},(_,k)=>{const n=u.clone().multiplyScalar(Math.cos(k/seg*TAU)).addScaledVector(v,Math.sin(k/seg*TAU));return [p.clone().addScaledVector(n,r),n]});
    });
    const B=this.bucket(key);col.set(hex);
    for(let i=0;i<rings.length-1;i++)for(let k=0;k<seg;k++){
      const a=rings[i][k],b=rings[i][(k+1)%seg],c=rings[i+1][(k+1)%seg],d=rings[i+1][k];
      for(const q of [a,b,c,a,c,d])this.vert(B,q[0],q[1],null,pat);
    }
  }
  // surface of revolution from [radius,y] pairs
  lathe(x,y,z,prof,hex,pat=PLAIN,seg=12,key='surf'){
    const B=this.bucket(key);col.set(hex);
    const at=(i,k)=>{const [r,h]=prof[i],a=k/seg*TAU,pa=prof[Math.max(i-1,0)],pb=prof[Math.min(i+1,prof.length-1)];
      const dr=pb[0]-pa[0],dy=pb[1]-pa[1],l=Math.hypot(dr,dy)||1;
      return [new THREE.Vector3(x+Math.cos(a)*r,y+h,z+Math.sin(a)*r),new THREE.Vector3(Math.cos(a)*dy/l,-dr/l,Math.sin(a)*dy/l)]};
    for(let i=0;i<prof.length-1;i++)for(let k=0;k<seg;k++){
      const a=at(i,k),b=at(i+1,k),c=at(i+1,k+1),d=at(i,k+1);for(const q of [a,b,c,a,c,d])this.vert(B,q[0],q[1],null,pat);
    }
  }
  // a painted atlas cell on a plane facing +z
  art(cell,x,y,z,w,h,tint=0xffffff,flipX=false,rz=0){
    const [cx,cy,cw,ch]=CELL[cell];let u0=(cx+1)/1024,u1=(cx+cw-1)/1024;const v0=1-(cy+ch-1)/1024,v1=1-(cy+1)/1024;
    if(flipX)[u0,u1]=[u1,u0];
    this.at(x,y,z,0,()=>this.quad([-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],tint,0,'art',[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]),0,rz);
  }
  group(into){return drain(this.groupSteps(into))}
  *groupSteps(into=new THREE.Group()){
    const m=materials();
    for(const [key,B] of Object.entries(this.b)){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3));
      if(key==='surf')g.setAttribute('aPat',new THREE.Float32BufferAttribute(B.a,1));
      if(key==='art')g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));
      if(key==='fire')g.setAttribute('aFire',new THREE.Float32BufferAttribute(B.f,3));
      const mesh=new THREE.Mesh(g,m[key]);mesh.castShadow=key==='surf';mesh.receiveShadow=key==='surf';
      if(key==='haze'||key==='fire')mesh.renderOrder=2;
      if(key==='fire')mesh.onBeforeRender=()=>{FIRE_TIME.value=performance.now()/1000%600};
      into.add(mesh);
      yield;
    }
    this.b={};return into;
  }
}
const _a=new THREE.Vector3(),_b=new THREE.Vector3(),_c=new THREE.Vector3(),_d=new THREE.Vector3(),_v=new THREE.Vector3(),_n=new THREE.Vector3(),_g=new THREE.Vector3();

function finish(group,pose,order){
  group.userData.pose=pose;adaptPose(group,order);
  group.userData.dispose=()=>group.traverse(o=>o.geometry?.dispose());   // materials and atlas are shared by the whole house
  return group;
}
const part=(parent,fn,x=0,y=0,z=0)=>drain(partSteps(parent,fn,x,y,z));
// a builder is a plain function, or a generator that yields between its pieces so it can be run a step at a time
function* run(r){if(r?.next)yield* r}
function* partSteps(parent,fn,x=0,y=0,z=0){const b=new Bag();yield* run(fn(b));const g=yield* b.groupSteps();g.position.set(x,y,z);parent.add(g);yield;return g}

/* ---------------------------------------------------------------- small shared pieces */
const DAY=0xbccabd;   // foggy daylight, seen through a window
const BRASS=0xb89048,IRON=0x2c2b2a,DARKWOOD=0x3a2213,WOOD=0x6a4022,PALEWOOD=0x8a6236,CREAM=0xd8cba8,LINEN=0xb8ab8e,SHEET=0xc4bba4;
function flame(B,x,y,z,s=1){
  B.cone(x,y+.035*s,z,.016*s,.075*s,0xffc25a,0,0,'glow');B.ball(x,y+.006*s,z,.017*s,.017*s,.017*s,0xfff0b0,0,0,'glow');
  B.ball(x,y+.03*s,z,.07*s,.09*s,.07*s,0x2a1503,0,0,'haze');
}
function candle(B,x,y,z,h=.14){B.cyl(x,y+.008,z,.05,.016,BRASS,METAL);B.cyl(x,y+h/2,z,.018,h,CREAM);flame(B,x,y+h+.008,z)}
function oilLamp(B,x,y,z){
  B.lathe(x,y,z,[[.001,0],[.085,0],[.08,.03],[.035,.05],[.07,.1],[.05,.14],[.03,.16]],BRASS,METAL,10);
  B.lathe(x,y+.16,z,[[.034,0],[.058,.05],[.038,.11],[.028,.17]],0xffb050,0,10,'glow');B.cyl(x,y+.34,z,.034,.012,IRON,METAL);
  B.ball(x,y+.24,z,.14,.14,.14,0x1c0e02,0,0,'haze');
}
function knob(B,x,y,z,r=.022){B.ball(x,y,z,r,r,r*.8,BRASS,METAL,0,'surf')}
const BOOKS=[0x6a2222,0x243c5c,0x2e4a28,0x76561e,0x4a2a50,0x5a3c28,0x1e1a18,0x8a7a58,0x702e18];
function books(B,x0,x1,y,z,depth,maxH,R){
  let x=x0;
  while(x<x1-.05){
    const w=.03+R()*.045,h=maxH*(.62+R()*.36),c=BOOKS[R()*BOOKS.length|0];
    if(R()<.07){   // a leaning book or a gap
      const l=maxH*.8;if(x+l*.4<x1){B.box(x+l*.17+w/2,y+l*.47,z,w,l,depth*.9,c,PLAIN,[0,0,-.34],.006);x+=l*.36+w}else x+=.1;continue}
    const d=depth*(.8+R()*.2);B.box(x+w/2,y+h/2,z+(d-depth)/2,w*.94,h,d,c,PLAIN,0,.006);
    if(R()<.5){B.box(x+w/2,y+h*.78,z+d-depth/2+.002,w*.96,.012,.004,BRASS,METAL);B.box(x+w/2,y+h*.22,z+d-depth/2+.002,w*.96,.012,.004,BRASS,METAL)}
    x+=w;
  }
}
// bookcase with its back on z=0; `pull` leaves one odd red book standing out
const bookcaseBody=(...a)=>drain(bookcaseSteps(...a));
function* bookcaseSteps(B,w,h,d,seed,pull,ox=0){
  const R=mulberry32(seed*31+5),n=5,sh=(h-.22)/n;
  yield* B.atSteps(ox,0,0,0,function*(){
    B.box(0,h/2,.015,w-.04,h-.02,.03,0x2a1a0e);
    for(const s of [-1,1])B.box(s*(w/2-.035),h/2,d/2,.07,h,d,DARKWOOD);
    B.box(0,.07,d/2,w,.14,d,DARKWOOD);B.box(0,h-.05,d/2,w+.04,.1,d+.015,DARKWOOD,'wood',0,.03);B.box(0,h-.115,d/2,w-.08,.04,d-.01,WOOD);
    for(let i=0;i<n;i++){
      const y=.14+i*sh;if(i)B.box(0,y,d/2,w-.1,.035,d-.015,WOOD);
      if(pull&&i===2){books(B,-w/2+.08,.1,y+.018,d*.55,d*.7,sh-.07,R);books(B,.2,w/2-.08,y+.018,d*.55,d*.7,sh-.07,R);
        B.box(.15,y+.018+sh*.4,d*.55+.085,.075,sh*.78,d*.7,0x9a2a18,PLAIN,[.07,0,0],.008);
        B.box(.15,y+.018+sh*.62,d*.9+.08,.078,.016,.008,BRASS,METAL,[.07,0,0]);yield;continue}
      books(B,-w/2+.08,w/2-.08,y+.018,d*.55,d*.7,sh-.07,R);yield;
    }
  });
}
function scrapeArc(B,cx,cz,r,a0,a1){
  for(const [dr,shade] of [[0,0x9a8260],[-.07,0x6e5a40],[-.3,0x7a6448]]){
    let prev=null;
    for(let i=0;i<=14;i++){
      const a=lerp(a0,a1,i/14),rr=r+dr,w=.005+.013*Math.sin(i/14*Math.PI);
      const cur=[[cx+Math.cos(a)*(rr-w),.004,cz+Math.sin(a)*(rr-w)],[cx+Math.cos(a)*(rr+w),.004,cz+Math.sin(a)*(rr+w)]];
      if(prev)B.quad(prev[0],prev[1],cur[1],cur[0],shade,PLAIN);
      prev=cur;
    }
  }
}
function scrapes(B,cx,cz,r,side){side<0?scrapeArc(B,cx,cz,r,.1,1.2):scrapeArc(B,cx,cz,r,1.94,3.04)}
// jagged board end: a flat spike from a base edge toward tip
function shard(B,x,y,z,len,w,ang,hex=WOOD,t=.035,yaw=0){
  B.at(x,y,z,yaw,()=>{
    const a=[-w/2,0,t/2],b=[w/2,0,t/2],c=[w*.18,len,0],a2=[-w/2,0,-t/2],b2=[w/2,0,-t/2];
    B.tri(a,b,c,hex,GRY);B.tri(b2,a2,c,hex,GRY);B.tri(b,b2,c,0xb89664,GRY);B.tri(a2,a,c,0xb89664,GRY);
  },0,ang);
}
// flat rubble on the floor (never taller than .15)
function rubble(B,R,x0,x1,z0,z1,n,colors,y=0){
  for(let i=0;i<n;i++){
    const x=lerp(x0,x1,R()),z=lerp(z0,z1,R()),c=colors[R()*colors.length|0],yaw=R()*TAU;
    if(R()<.55){const l=.14+R()*.34;B.box(x,y+.018+R()*.03,z,l,.028,.04+R()*.07,c,'wood',[(R()-.5)*.25,yaw,(R()-.5)*.2],.006);
      shard(B,x+Math.cos(yaw)*l/2,y+.03,z-Math.sin(yaw)*l/2,.1+R()*.1,.06,-Math.PI/2,c,.025,yaw)}
    else B.ball(x,y+.03,z,.03+R()*.08,.02+R()*.04,.03+R()*.07,c,PLAIN,[0,yaw,0]);
  }
}
function webAt(B,x,y,z,s,flip,ry=0,tint=0x8a857a){B.at(x,y,z,ry,()=>B.art('web',flip?-s/2:s/2,-s/2,0,s,s,tint,flip))}
// a coat on a hanger, hanging from y down; broad in z, thin in x (seen edge on from the front of a wardrobe)
function coat(B,x,y,z,hex,len=1.25,thick=.07){
  B.tube([[x,y+.09,z],[x,y+.04,z]],.006,.006,IRON,METAL,4);
  B.box(x,y,z,.03,.025,.4,DARKWOOD);
  const lv=[[.01,.05,.022],[-.05,.19,.5],[-.14,.245,.62],[-.32,.215,.5],[-.6,.18,.42],[-len*.82,.22,.55],[-len,.245,.62]],n=12;
  const ring=([h,dz,tk],i)=>Array.from({length:n},(_,k)=>{const a=k/n*TAU,f=i>2?1+(k%2?.22:-.22)*Math.min(1,(i-2)/3):1,tx=i?thick*tk*f:tk;
    return [x+Math.cos(a)*tx,y+h-(i===lv.length-1?(k%3)*.025:0),z+Math.sin(a)*dz]});
  const rings=lv.map(ring);
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<n;k++){const j=(k+1)%n,sh=k%2?[1,.72,.72,1]:[.72,1,1,.72];B.quad(rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k],hex,CLOTH,'surf',0,[sh[1],sh[1],sh[0],sh[0]])}
  for(const s of [-1,1])B.tube([[x+s*thick*.25,y-.1,z+.18*s],[x+s*thick*.45,y-.42,z+.215*s],[x+s*thick*.4,y-.76,z+.18*s]],.042,.03,hex,CLOTH,6);
  B.tube([[x,y+.015,z-.07],[x,y-.02,z],[x,y+.015,z+.07]],.02,.02,0x1a140e,CLOTH,5);
}

/* ---------------------------------------------------------------- passage furniture (back on z=0, front +z) */
const COATS=[0x3a2a1c,0x4a1c18,0x24301e,0x2a2a30,0x6a5434,0x1e1a18];

function clockLeaf(B,ox,seed){
  B.at(ox,0,0,0,()=>{
    // flanking panels
    for(const s of [-1,1]){const x=s*.55;
      B.box(x,1.06,.09,.4,2.12,.18,DARKWOOD);B.box(x,.09,.11,.42,.18,.22,DARKWOOD,'wood',0,.02);
      for(const [y,h] of [[.62,.72],[1.48,.82]]){B.box(x,y,.185,.3,h,.02,WOOD);B.box(x,y,.2,.22,h-.1,.02,DARKWOOD,'wood',0,.01)}
      B.box(x,2.15,.11,.44,.07,.23,DARKWOOD,'wood',0,.02);B.lathe(x,2.18,.11,[[.001,0],[.07,0],[.04,.05],[.065,.11],[.001,.17]],BRASS,METAL,8);
    }
    // the case: open trunk with the pendulum inside
    B.box(0,.21,.13,.72,.42,.26,WOOD);B.box(0,.21,.265,.5,.26,.02,DARKWOOD);B.box(0,.03,.14,.76,.06,.28,DARKWOOD);
    B.box(0,.44,.14,.74,.05,.28,DARKWOOD,'wood',0,.02);
    B.box(0,1.08,.03,.6,1.24,.02,0x150c06);
    for(const s of [-1,1]){B.box(s*.27,1.08,.13,.09,1.24,.24,WOOD);B.cyl(s*.3,1.08,.25,.022,1.2,DARKWOOD,GRY)}
    for(const y of [.5,1.66])B.box(0,y,.235,.45,.06,.03,WOOD);
    for(const s of [-1,1])B.box(s*.2,1.08,.245,.035,1.12,.02,BRASS,METAL);
    B.box(0,1.73,.14,.74,.06,.29,DARKWOOD,'wood',0,.02);
    // hood and dial
    B.box(0,2.07,.13,.68,.62,.26,WOOD);
    B.cyl(0,2.08,.262,.26,.014,BRASS,METAL,[Math.PI/2,0,0]);B.art('clock',0,2.08,.271,.48,.48);
    for(const s of [-1,1]){B.cyl(s*.31,2.07,.265,.024,.56,DARKWOOD,GRY);knob(B,s*.31,2.36,.265,.032)}
    B.box(0,2.4,.14,.8,.08,.29,DARKWOOD,'wood',0,.03);
    for(const s of [-1,1])B.box(s*.18,2.49,.13,.42,.07,.22,DARKWOOD,'wood',[0,0,-s*.33],.02);
    B.lathe(0,2.52,.13,[[.001,0],[.05,0],[.03,.04],[.07,.1],[.001,.18]],BRASS,METAL,8);
  });
}
function pendulum(B){
  B.tube([[0,0,0],[0,-.72,0]],.008,.008,BRASS,METAL,5);
  B.cyl(0,-.8,0,.12,.022,0xd0a850,METAL,[Math.PI/2,0,0]);B.cyl(0,-.8,.016,.075,.012,0xe8c870,METAL,[Math.PI/2,0,0]);
  for(const s of [-1,1]){B.tube([[s*.09,0,-.01],[s*.09,-.45,-.01]],.003,.003,IRON,METAL,4);B.cyl(s*.09,-.55,-.01,.028,.2,0x9a7a34,METAL)}
}

function wardrobeShell(B){
  for(const s of [-1,1]){
    B.box(s*.72,1.11,.275,.09,2.22,.55,DARKWOOD);
    B.box(s*.73,.06,.29,.13,.12,.58,DARKWOOD,'wood',0,.02);
    B.cyl(s*.72,1.15,.55,.028,2.04,WOOD,GRY);
  }
  B.box(0,2.27,.28,1.53,.12,.56,DARKWOOD);B.box(0,2.37,.3,1.64,.09,.62,WOOD,'wood',0,.04);
  B.box(0,2.46,.27,1.5,.1,.52,DARKWOOD);
  for(const s of [-1,1])B.box(s*.36,2.55,.52,.74,.07,.05,WOOD,'wood',[0,0,-s*.13],.02);
  knob(B,0,2.62,.52,.05);
  B.box(0,.008,.28,1.38,.016,.52,0x2e1c10,GRZ);
}
// one wardrobe door, hinge line at x=0, reaching toward +x*s
function wardrobeDoor(B,s){
  const x=s*.335;
  B.box(x,1.14,0,.665,2.12,.045,WOOD,'wood',0,.014);
  for(const [y,h] of [[.62,.82],[1.62,.94]]){B.box(x,y,.028,.48,h,.018,DARKWOOD);B.box(x,y,.04,.36,h-.13,.02,WOOD,'wood',0,.02)}
  knob(B,s*.6,1.12,.06,.03);B.box(s*.6,1,.028,.03,.08,.008,BRASS,METAL);
  for(const y of [.35,1.95])B.cyl(0,y,.02,.02,.14,BRASS,METAL);
  B.box(x,1.14,-.028,.6,2.02,.01,0x4a3020,GRY);
}
function wardrobeCoats(B,s,seed){
  const R=mulberry32(seed*7+(s>0?11:3));
  for(let i=0;i<4;i++)coat(B,s*(.07+i*.155),2.07,.24+(R()-.5)*.04,COATS[(R()*COATS.length+i)%COATS.length|0],1.1+R()*.4,.11);
}

function fireBreast(B,h,seed){
  const R=mulberry32(seed+9),C=0x746b5e;
  // jambs and breast are shells (front, outer sides, firebox cheeks) so the grate and fireback can slide away inside them
  for(const s of [-1,1]){
    const q=(a,b,c,d,hex,pat,sh)=>s>0?B.quad(a,b,c,d,hex,pat,'surf',0,sh):B.quad(...[b,a,d,c].map(([x,y,z])=>[-x,y,z]),hex,pat,'surf',0,sh&&[sh[1],sh[0],sh[3],sh[2]]);
    q([.6,0,.48],[1,0,.48],[1,1.45,.48],[.6,1.45,.48],C,STONE);
    q([1,0,.48],[1,0,0],[1,1.45,0],[1,1.45,.48],C,STONE);
    q([.6,0,0],[.6,0,.48],[.6,1.27,.48],[.6,1.27,0],0x3a332c,BRICK,[.25,.8,.6,.2]);
    q([.86,1.45,.4],[.86,1.45,0],[.72,h,0],[.72,h,.4],C,STONE);
    B.box(s*.82,.66,.5,.3,1.18,.05,0x857a6a,STONE,0,.03);
    B.box(s*.81,.05,.51,.4,.1,.08,0x6a6258,STONE,0,.02);
    B.box(s*.82,1.28,.52,.36,.1,.09,0x8d8272,STONE,0,.025);
  }
  B.quad([-.6,1.25,.48],[.6,1.25,.48],[.6,1.45,.48],[-.6,1.45,.48],C,STONE);
  B.quad([-.6,1.27,0],[.6,1.27,0],[.6,1.25,.48],[-.6,1.25,.48],0x241e19,BRICK);
  for(let i=-3;i<=3;i++)B.box(i*.17,1.34+(i?0:.02),.5,.155,.2+(i?0:.04),.06,i%2?0x857a6a:0x948876,STONE,[0,0,-i*.03],.022);
  B.quad([-.86,1.45,.4],[.86,1.45,.4],[.72,h,.4],[-.72,h,.4],C,STONE,'surf',0,[1,1,.5,.5]);
  B.box(0,1.53,.3,2.16,.11,.62,WOOD,'wood',0,.028);B.box(0,1.46,.27,2.02,.05,.55,DARKWOOD);
  for(const s of [-1,1])B.box(s*.85,1.4,.55,.09,.14,.1,DARKWOOD);
  // hearth stones, flush
  for(let i=0;i<7;i++)B.box(-.78+i*.26,.01,.66+(R()-.5)*.02,.245,.022,.34,[0x615a50,0x6e665a,0x575049][i%3],STONE,0,.008);
  B.quad([-.6,.006,0],[-.6,.006,.48],[.6,.006,.48],[.6,.006,0],0x241d17,DIRT,'surf');
  // soot and mantel things
  candle(B,-.82,1.585,.3,.17);candle(B,-.68,1.585,.33,.1);
  B.lathe(-.35,1.585,.28,[[.001,0],[.06,0],[.09,.08],[.05,.17],[.035,.2],[.045,.23]],0x3c4a58,PLAIN,10);
  B.box(.05,1.7,.2,.24,.22,.05,DARKWOOD);B.art('face',.05,1.7,.228,.19,.17);
  B.box(.78,1.6,.3,.22,.04,.14,DARKWOOD);
}
// the mantel ornament that turns: a small brass stag head on a disc
function ornament(B){
  B.cyl(0,.02,0,.07,.04,DARKWOOD,GRY);B.cyl(0,.09,0,.022,.11,BRASS,METAL);B.ball(0,.17,0,.045,.055,.045,BRASS,METAL);B.ball(0,.15,.045,.025,.028,.05,BRASS,METAL);
  for(const s of [-1,1]){B.ball(s*.045,.2,0,.014,.028,.01,BRASS,METAL);
    B.tube([[s*.02,.21,0],[s*.09,.27,0],[s*.1,.35,0]],.011,.005,BRASS,METAL,5);B.tube([[s*.08,.26,0],[s*.15,.29,.01]],.008,.003,BRASS,METAL,4);B.tube([[s*.097,.31,0],[s*.05,.37,0]],.006,.003,BRASS,METAL,4)}
}
function grate(B,s){
  B.at(s*.24,0,.27,0,()=>{
    B.box(0,.06,0,.36,.02,.26,IRON,METAL);
    for(const x of [-.14,.14])B.box(x,.03,0,.025,.05,.3,IRON,METAL);
    B.tube([[s*.15,.05,.15],[s*.15,.34,.15]],.014,.014,IRON,METAL,5);knob(B,s*.15,.37,.15,.032);
    B.tube([[-.17,.11,.05],[.17,.12,-.02]],.055,.05,0x3a1f0e,EMBER,9);B.tube([[-.15,.13,-.08],[.14,.17,.06]],.045,.04,0x341c0c,EMBER,9);
  });
}
function flames(B){
  B.fire(0,-.1,-.185,1.5,1.05,-2);                       // glow on the back of the hearth
  B.fire(0,-.068,-.2,1.3,.75,-2,0,true);                 // and on the stones
  for(const [x,h,w,z,ry] of [[-.25,.5,.3,0,.55],[-.12,.74,.34,-.05,-.3],[.02,.6,.36,.06,.15],[.13,.82,.32,-.03,.4],[.27,.46,.28,.03,-.55],[-.03,.4,.5,.1,0],[-.2,.34,.26,.09,-.5],[.2,.32,.24,.1,.5]]){
    B.fire(x,-.02,z,w,h,1+x*7+z*31,ry);B.fire(x,-.02,z-.01,w*.75,h*.8,9+x*13,ry+1.25);
  }
  B.fire(0,.1,.07,.8,1.0,-1);
  for(let i=0;i<14;i++)B.ball(-.36+i*.055,-.01+(i%2)*.02,.02+Math.sin(i*5)*.08,.04,.018,.03,i%2?0xff5a10:0xc02a04,0,0,'glow');
}
function fireback(B){
  B.box(0,.64,0,1.19,1.27,.05,0x24211e,METAL,0,.015);
  B.box(0,.64,.03,.98,1.02,.02,0x35302b,METAL,0,.012);
  B.cyl(0,.72,.035,.27,.03,0x2a2622,METAL,[Math.PI/2,0,0]);
  for(const s of [-1,1]){B.tube([[s*.02,.68,.06],[s*.14,.82,.06],[s*.2,.99,.06]],.022,.012,0x4a423a,METAL,5);B.tube([[s*.13,.81,.06],[s*.29,.85,.06]],.015,.007,0x4a423a,METAL,4)}
  B.ball(0,.66,.055,.06,.1,.03,0x4a423a,METAL);
  for(const x of [-.52,.52])for(const y of [.1,.45,.82,1.18])knob(B,x,y,.03,.022);
}

const FRAME_GOLD=0x80622c;
function paintingLeaf(B,ox){
  B.at(ox,0,0,0,()=>{
    B.box(0,1.19,.02,1.36,2.34,.04,DARKWOOD);
    B.art('portrait',0,1.19,.043,1.16,1.886+.2);
    const rail=(x,y,w,h)=>{B.box(x,y,.06,w,h,.07,FRAME_GOLD,METAL,0,.025);B.box(x,y,.1,w*(w>h?1:.45),h*(w>h?.45:1),.035,0xa88438,METAL,0,.014)};
    for(const s of [-1,1]){rail(s*.64,1.19,.15,2.36);rail(0,1.19+s*1.11,1.14,.15)}
    for(const x of [-.64,.64])for(const y of [.08,2.3]){B.ball(x,y,.11,.085,.085,.045,0xa88438,METAL);B.ball(x,y,.14,.035,.035,.03,FRAME_GOLD,METAL)}
    for(const y of [.08,2.3]){B.ball(0,y,.115,.16,.06,.035,0xa88438,METAL);for(const s of [-1,1])B.ball(s*.2,y,.11,.07,.035,.025,FRAME_GOLD,METAL,[0,0,s*.5])}
    B.box(0,.24,.082,.34,.07,.01,BRASS,METAL);
  });
}

// what a plain stretch of wall looks like in each room, so the sliding panel passes for it
const LOOK={
  parlor:{pat:LOG,hex:0x7a5232},kitchen:{pat:WASH,hex:0xbdb6a0},study:{pat:STRIPE,hex:0x41694a,wain:0x3a2414},bedroom:{pat:FLORAL,hex:0x9c8a70},
  nursery:{pat:BLUE,hex:0x6c8698},trophy:{pat:DAMASK,hex:0x74221a,wain:0x2a180e},workshop:{pat:RAW,hex:0x80603c},attic:{pat:RAW,hex:0x5c4830},cellar:{pat:STONE,hex:0x84807a},
};
function panelLeaf(B,kind,ox){
  const L=LOOK[kind]||LOOK.parlor;
  B.at(ox,0,0,0,()=>{
    B.box(0,1.15,0,1.34,2.3,.04,L.hex,L.pat,0,.004);
    const w=L.wain||0x40281a;
    if(L.wain)wainscot(B,-.67,.67,0,w,.02);
    else B.box(0,.07,.028,1.34,.14,.025,w);
    for(const s of [-1,1])B.box(s*.655,1.15,.028,.035,2.3,.022,w);
    B.box(0,2.29,.028,1.34,.035,.022,w);
  });
}
// wall sconce hung upside down: origin at its wall plate
function sconce(B){
  B.lathe(0,-.09,.02,[[.001,0],[.05,.02],[.06,.09],[.05,.16],[.001,.18]],BRASS,METAL,8);
  B.tube([[0,0,.03],[0,.02,.13],[0,-.06,.18]],.014,.012,BRASS,METAL,6);
  B.lathe(0,-.11,.18,[[.02,.05],[.05,.02],[.062,0],[.055,-.012]],BRASS,METAL,10);
  B.cyl(0,-.18,.18,.02,.13,CREAM);B.cone(0,-.262,.18,.012,.035,IRON,METAL,[Math.PI,0,0]);
  for(const [x,l] of [[-.016,.05],[.014,.08]])B.ball(x,-.12-l/2,.195,.006,l/2,.006,CREAM);
}

function plankDoor(B,hex=0x5a3c22){
  for(let i=0;i<5;i++)B.box(-.44+i*.22,1.09,.05,.214,2.18,.05,i%2?hex:0x4e341e);
  for(const y of [.35,1.85]){B.box(0,y,.09,1.08,.14,.035,0x3e2a18);B.box(-.3,y,.112,.56,.055,.012,IRON,METAL);for(const x of [-.5,-.3,-.1])knob(B,x,y,.118,.014)}
  B.box(0,1.1,.088,1.2,.13,.028,0x3e2a18,'wood',[0,0,.93]);
}

function trapRug(B){   // hinge line at x=0, lies toward +x, top face up
  const W=1.56,z0=.06,z1=2.64,L=z1-z0;
  const stripe=(x0,x1,a,b,y,hex)=>B.quad([x0,y,a],[x0,y,b],[x1,y,b],[x1,y,a],hex,CLOTH);
  stripe(0,W,z0,z1,.012,0x5a1e18);
  stripe(.09,W-.09,z0+.09,z1-.09,.0135,0xa08452);stripe(.14,W-.14,z0+.14,z1-.14,.015,0x2e3a30);stripe(.3,W-.3,z0+.34,z1-.34,.0165,0x6a2a1e);
  for(let i=0;i<4;i++){const z=z0+.62+i*.44,x=W/2;
    B.quad([x-.3,.018,z],[x,.018,z+.2],[x+.3,.018,z],[x,.018,z-.2],0xa08452,CLOTH);B.quad([x-.15,.0195,z],[x,.0195,z+.1],[x+.15,.0195,z],[x,.0195,z-.1],0x1e2420,CLOTH)}
  // underside (seen once flipped)
  B.quad([0,.008,z0],[W,.008,z0],[W,.008,z1],[0,.008,z1],0x6a5238,CLOTH);
  for(let i=0;i<22;i++){const x=.04+i*(W-.08)/21;for(const [z,s] of [[z0,-1],[z1,1]])B.box(x,.01,z+s*.045,.012,.008,.09,LINEN,CLOTH)}
  for(let i=0;i<7;i++)B.box(W/2,.006,z0+i*L/6.5+.15,W-.1,.003,.04,0x4a3826,CLOTH);
}

/* ---------------------------------------------------------------- inside the walls */
function* corridor(B,{len,hw,h,seed,floor=true}){
  const R=mulberry32(seed*13+7),z0=-len+.12,z1=-.12,L=z1-z0,zm=(z0+z1)/2;
  if(floor){
    B.quad([-hw,0,0],[hw,0,0],[hw,0,-len],[-hw,0,-len],0x574028,FLOOR);
  }
  for(const s of [-1,1]){
    const a=[s*hw,0,s<0?z0:z1],b=[s*hw,0,s<0?z1:z0];
    // wound so the face looks into the corridor
    B.quad(s<0?[-hw,0,z1]:[hw,0,z0],s<0?[-hw,0,z0]:[hw,0,z1],s<0?[-hw,h,z0]:[hw,h,z1],s<0?[-hw,h,z1]:[hw,h,z0],0x6a4c2e,LATH,'surf',0,[.7,.7,.55,.55]);
    for(let z=z1-.16;z>z0+.05;z-=.52+R()*.08){B.box(s*(hw-.025),h/2,z,.05,h,.085,0x5a3e24,GRY,0,.008);
      if(h>2)B.box(s*(hw-.02),.9+R()*.8,z-.26,.035,.06,.56,0x4a3420,GRZ,[(R()-.5)*.5,0,0])}
    // scratches, four at a time
    for(let k=0;k<2;k++){const y=.7+R()*(h>2?1:.2),z=lerp(z0+.2,z1-.3,R()),tilt=(R()-.5)*.9;
      for(let i=0;i<4;i++)B.box(s*(hw-.004),y+i*.012,z+i*.055,.004,.42-Math.abs(i-1.5)*.08,.007,0xc8b090,PLAIN,[tilt+s*.25,0,0])}
    B.box(s*(hw-.05),h-.06,zm,.1,.1,L,0x3e2a18,GRZ);
    B.box(s*(hw-.02),.04,zm,.04,.08,L,0x342416,GRZ);
    yield;
  }
  B.quad([-hw,h,z0],[hw,h,z0],[hw,h,z1],[-hw,h,z1],0x2a1c10,RAW);
  for(let z=z1-.3;z>z0;z-=.55)B.box(0,h-.035,z,hw*2,.07,.09,0x34220f,GRX);
  if(h>2){
    B.tube([[hw-.13,h-.19,z1],[hw-.13,h-.19,z0]],.04,.04,0x6a3e28,METAL,7);
    B.tube([[hw-.2,h-.09,z1],[hw-.2,h-.09,z0]],.022,.022,0x4a4a44,METAL,5);
    for(let z=z1-.3;z>z0;z-=.7)B.cyl(hw-.13,h-.19,z,.052,.05,IRON,METAL,[Math.PI/2,0,0]);
    B.tube([[-hw+.04,h-.3,z1],[-hw+.08,h-.5,zm],[-hw+.05,h-.28,z0]],.008,.008,0x14100c,PLAIN,4);
  }
  yield;
  for(let i=0,z=z1-.2;z>z0+.1;z-=.62,i++){const s=i%2?1:-1;webAt(B,s*hw,h-.02,z,Math.min(.55,h*.3),s>0,0,0x8a857a)}
  rubble(B,R,-hw+.1,-hw+.3,z0+.2,z1-.2,Math.round(len*2),[0x5a4a36,0x6e6250]);
}

/* ---------------------------------------------------------------- passages */
const PASS_H={fireplace:1.25};
export const cabinPassageModel=(type,opts)=>drain(cabinPassageSteps(type,opts));
export function* cabinPassageSteps(type,{len=1.6,width=1.2,seed=0,low=false,kind='parlor'}={}){
  const group=new THREE.Group(),moving=new THREE.Group(),wreck=new THREE.Group();group.add(moving,wreck);
  const isLow=low||type==='fireplace',H=isLow?1.27:2.24,R=mulberry32(seed*101+hashStr(type));
  const still=new Bag();let anim=()=>{},trigger={x:0,y:1.2,z:.3};
  const mpart=(fn,x,y,z)=>partSteps(moving,fn,x,y,z);
  // jambs torn open, splinters on the floor: the shared part of every wreck
  const wreckage=function*(hex,h=2.2,top=true){
    const b=new Bag();
    for(const s of [-1,1])for(let i=0;i<7;i++){
      const y=.1+i*(h-.4)/6+R()*.25,q=R();shard(b,s*(.62+R()*.04),y,.04+R()*.1,.05+q*q*.16,.03+R()*.13,s*(Math.PI/2+(R()-.5)*1.3),i%3?hex:0x8a6a44,.02+R()*.03);
      if(i%2)b.box(s*.7,y,.05,.12,.16+R()*.2,.035,hex,'wood',[0,0,(R()-.5)*.5]);
    }
    yield;
    if(top){for(let i=0;i<10;i++){const q=R(),x=-.6+i*.12+R()*.08;shard(b,x,h+.07,.04+R()*.1,.05+q*q*.42,.04+R()*.15,Math.PI+(R()-.5)*.8,i%3?hex:0x8a6a44,.02+R()*.03)}
      b.box(-.2,h+.1,.07,.95,.09,.05,hex,'wood',[0,0,.09]);b.box(.5,h-.06,.1,.5,.06,.04,0x8a6a44,'wood',[0,0,-.75])}
    yield;
    rubble(b,R,-.95,.95,.1,1.15,30,[hex,0x6a4a2c,0x3a2616,0xa0845a]);
    yield;
    rubble(b,R,-.5,.5,-Math.min(len,1.5),-.1,12,[hex,0x6a4a2c,0x8a7a60]);
    yield;
    return b;
  };
  const leafDoor=function*(build,hex,wide=1.5,depth=.3){   // a whole piece of furniture hinged at its left back corner
    const inward=len>=wide+.08,hx=-.75,leaf=new THREE.Group();leaf.position.set(hx,0,0);moving.add(leaf);
    yield* partSteps(leaf,b=>build(b,.75));
    return {leaf,inward,set:u=>{const k=smoothstep(0,1,clamp((u-.12)/.88,0,1)),jolt=Math.sin(clamp(u/.12,0,1)*Math.PI)*.012;leaf.rotation.y=(inward?1:-1)*k*Math.PI/2;leaf.position.z=-jolt}};
  };
  // the broken version of a swinging piece: a slab of it hanging crooked off the lower hinge, clear of the way through
  const hanging=(b,hex,h=1.9)=>{
    b.at(-.74,.02,.08,0,()=>{
      b.box(0,h*.42,.34,.06,h*.8,.66,hex,'wood',[0,.06,0]);
      for(let i=0;i<4;i++)shard(b,0,h*.82,.08+i*.17,.14+R()*.3,.17,(R()-.5)*.3,hex,.05,Math.PI/2);
      for(const y of [.35,1.1])b.box(.035,y,.34,.02,.07,.6,DARKWOOD);
    },0,.035);
    b.box(.78,.5,.12,.07,.9,.2,hex,'wood',[0,0,-.09]);shard(b,.8,.95,.12,.34,.2,-.2,hex);
  };

  if(type==='bookcase'){
    const d=yield* leafDoor((b,ox)=>bookcaseSteps(b,1.5,2.36,.24,seed,true,ox),DARKWOOD);
    trigger={x:.15,y:1.36,z:.3};
    anim=(t,u)=>d.set(u);
    const b=yield* wreckage(DARKWOOD);hanging(b,DARKWOOD,2.1);yield;
    for(let i=0;i<34;i++){const x=(R()-.5)*2,z=.15+R()*1.1;b.box(x,.02+R()*.05,z,.05+R()*.03,.035,.2+R()*.1,BOOKS[R()*9|0],PLAIN,[0,R()*TAU,(R()-.5)*.2],.006);if(i%12===11)yield}
    books(b,.68,.95,.05,.15,.18,.3,R);b.box(.82,.03,.15,.34,.04,.22,WOOD);
    yield* b.groupSteps(wreck);
  }else if(type==='clock'){
    const d=yield* leafDoor((b,ox)=>clockLeaf(b,ox),WOOD);
    const bob=new THREE.Group();bob.position.set(.75,1.62,.16);d.leaf.add(bob);yield* partSteps(bob,pendulum);
    scrapes(still,-.75,.26,1.42,-1);
    yield;
    trigger={x:0,y:1.0,z:.28};
    anim=(t,u)=>{d.set(u);bob.rotation.z=Math.sin(t*3.1)*.09};
    const b=yield* wreckage(WOOD);hanging(b,WOOD,1.9);yield;
    b.at(.8,.05,.75,.5,()=>{b.cyl(0,0,0,.24,.03,BRASS,METAL);b.at(0,.018,0,0,()=>b.art('clock',0,0,0,.44,.44),-Math.PI/2)});
    for(let i=0;i<9;i++){const x=(R()-.5)*1.4,z=.3+R()*.8,r=.03+R()*.05;b.cyl(x,.012,z,r,.014,BRASS,METAL);for(let k=0;k<8;k++){const a=k/8*TAU;b.box(x+Math.cos(a)*r,.012,z+Math.sin(a)*r,.018,.012,.018,BRASS,METAL,[0,-a,0])}}
    b.at(-.55,.03,.9,1.1,()=>b.at(0,0,0,0,()=>pendulum(b),Math.PI/2));
    yield* b.groupSteps(wreck);
  }else if(type==='wardrobe'){
    wardrobeShell(still);
    yield;
    const doors=[];for(const s of [-1,1])doors.push(yield* mpart(b=>wardrobeDoor(b,-s),s*.68,0,.575));
    const coats=[];for(const s of [-1,1])coats.push(yield* mpart(b=>wardrobeCoats(b,s,seed)));
    yield* mpart(b=>{b.tube([[-.68,2.175,.24],[.68,2.175,.24]],.016,.016,BRASS,METAL,6)});
    const back=yield* mpart(b=>{for(let i=0;i<6;i++)b.box(-.55+i*.22,1.11,0,.217,2.22,.035,i%2?0x5a3c22:0x4c321c,GRY,0,.006);for(const y of [.4,1.8])b.box(0,y,.025,1.3,.09,.012,0x35230f)},0,0,.035);
    // the tell: a web at the top corner of the door, stirring in a draft from behind
    const web=new THREE.Group();web.position.set(-.68,2.22,.625);group.add(web);yield* partSteps(web,b=>webAt(b,0,0,0,.4,false,0,0xb0aa9c));
    trigger={x:0,y:1.12,z:.62};
    anim=(t,u,br)=>{
      const a=smoothstep(0,.34,u),p=smoothstep(.3,.66,u),f=clamp((u-.66)/.34,0,1);
      doors.forEach((g,i)=>g.rotation.y=(i?1:-1)*a*1.85);
      coats.forEach((g,i)=>{const s=i?1:-1;g.children.forEach(m=>{m.position.x=0});g.scale.x=1-.69*p;g.position.x=s*.485*p;g.rotation.z=s*Math.sin(p*Math.PI)*.04});
      back.position.y=-2.32*f*f;back.rotation.z=Math.sin(f*Math.PI)*.04;
      web.visible=!br&&u<.1;web.rotation.x=-.18-Math.max(0,Math.sin(t*2.3))*.35-Math.sin(t*7)*.05;
    };
    const b=yield* wreckage(WOOD,2.2,false);
    b.at(-.74,0,.6,0,()=>b.at(0,0,0,-1.75,()=>b.at(.02,-.02,0,0,()=>wardrobeDoor(b,1),0,-.06)));
    b.at(1.05,.04,.75,-.4,()=>b.at(0,0,0,0,()=>{b.box(0,.02,0,.66,.045,1.4,WOOD,GRZ);b.box(0,.05,.1,.46,.02,.9,DARKWOOD,GRZ);knob(b,.2,.07,0,.03)}));
    for(const s of [-1,1]){for(let i=0;i<3;i++)shard(b,s*.62,2.2,.1+i*.14,.2+R()*.25,.14,Math.PI+s*.25,0x4c321c,.03);coat(b,s*.6,1.9,.24,COATS[s+2],1.2)}
    b.box(.2,.03,.55,.45,.06,.7,0x4a1c18,CLOTH,[0,.6,0]);b.box(-.35,.025,-.4,.5,.05,.6,0x24301e,CLOTH,[0,-.4,0]);
    yield* b.groupSteps(wreck);
  }else if(type==='fireplace'){
    fireBreast(still,3.0,seed);
    yield;
    const grates=[];for(const s of [-1,1])grates.push(yield* mpart(b=>grate(b,s)));
    const fire=yield* mpart(flames,0,.1,.27),back=yield* mpart(fireback,0,0,.04);
    const orn=yield* mpart(ornament,.78,1.62,.3);
    // the tell: a thread of cold light under the fireback
    const sliver=yield* mpart(b=>b.box(0,.012,.075,1.12,.012,.008,0x8fc4ff,PLAIN,0,0,'glow'));
    trigger={x:.78,y:1.78,z:.34};
    anim=(t,u,br)=>{
      const die=smoothstep(.08,.4,u),slide=smoothstep(.34,.62,u),up=smoothstep(.55,1,u);
      orn.rotation.y=smoothstep(0,.18,u)*Math.PI*.75;sliver.visible=u<.3;
      const s=(1-die)*(1+.09*Math.sin(t*13)+.05*Math.sin(t*29));
      fire.visible=!br&&die<.98;fire.scale.set((1-die*.4)*(1+.04*Math.sin(t*17)),Math.max(.01,s),1-die*.5);fire.rotation.x=-.13-.05*Math.sin(t*2.3);
      grates.forEach((g,i)=>g.position.x=(i?1:-1)*slide*.58);   // each half of the grate is pushed into its jamb
      back.position.y=up*1.3;
    };
    const b=new Bag();
    for(const s of [-1,1])for(let i=0;i<5;i++)b.box(s*(.66+R()*.06),.15+i*.24,.45+R()*.05,.14,.17,.12,0x7a7064,STONE,[R()*.3,R()*.4,(R()-.5)*.5],.03);
    for(let i=0;i<6;i++)b.box(-.5+i*.2,1.3+R()*.07,.47,.16,.14,.1,0x857a6a,STONE,[(R()-.5)*.3,0,(R()-.5)*.7],.03);
    b.box(-.55,1.0,.42,.09,1.0,.04,0x24211e,METAL,[0,0,.5]);
    for(let i=0;i<46;i++){const x=(R()-.5)*1.9,z=.15+R()*1.2;b.box(x,.03+R()*.04,z,.08+R()*.14,.05+R()*.05,.06+R()*.1,[0x746b5e,0x6e3a2a,0x857a6a,0x2a2420][R()*4|0],STONE,[0,R()*TAU,(R()-.5)*.3],.014)}
    rubble(b,R,-.45,.45,-Math.min(len,1.3),-.1,14,[0x746b5e,0x24211e,0x6e3a2a]);
    b.box(.3,.03,-.45,.8,.04,.55,0x24211e,METAL,[0,.5,.03]);
    yield* b.groupSteps(wreck);
  }else if(type==='painting'){
    const d=yield* leafDoor((b,ox)=>paintingLeaf(b,ox),FRAME_GOLD,1.44,.16);
    // the tell: a sliver of light down the frame's free edge
    const sliver=yield* mpart(b=>{b.box(.722,1.18,.012,.012,2.24,.012,0xbfe0ff,PLAIN,0,0,'glow');b.quad([.73,.1,.014],[.79,.1,.014],[.79,2.25,.014],[.73,2.25,.014],0x18283c,0,'haze',0,[1,0,0,1])});
    trigger={x:.62,y:1.15,z:.16};
    anim=(t,u,br)=>{d.set(u);sliver.visible=!br&&u<.1};
    const b=yield* wreckage(FRAME_GOLD);
    b.at(-.76,.02,.1,0,()=>{b.box(0,1.05,.3,.05,2.0,.14,FRAME_GOLD,METAL,[0,0,.03]);b.box(0,.1,.45,.06,.14,.5,FRAME_GOLD,METAL);
      for(let i=0;i<3;i++)b.at(.03,1.7-i*.5,.35,Math.PI/2,()=>b.art('portrait',0,0,0,.3+R()*.15,.6,0x9a9a9a,false,(R()-.5)*.5))});
    b.box(.78,.6,.08,.13,1.1,.07,FRAME_GOLD,METAL,[0,0,-.16]);shard(b,.87,1.14,.08,.3,.13,-.2,0xa88438);
    b.at(.45,.02,.85,.7,()=>b.at(0,0,0,0,()=>b.art('portrait',0,0,0,.75,1.2,0xbbbbbb),-Math.PI/2));
    b.box(-.3,.04,.65,1.2,.06,.13,FRAME_GOLD,METAL,[0,-.5,0]);
    yield* b.groupSteps(wreck);
  }else if(type==='panel'){
    const leaf=yield* mpart(b=>panelLeaf(b,kind,0),0,0,.012);
    const lamp2=yield* mpart(sconce,.93,1.62,0);
    const web=new THREE.Group();web.position.set(-.67,2.28,.06);group.add(web);yield* partSteps(web,b=>webAt(b,0,0,0,.36,false,0,0xb0aa9c));
    still.box(.93,1.62,.012,.13,.26,.024,DARKWOOD);
    trigger={x:.93,y:1.5,z:.18};
    anim=(t,u,br)=>{
      lamp2.rotation.z=smoothstep(0,.28,u)*2.2;
      const back=smoothstep(.2,.45,u),side=smoothstep(.45,1,u);
      leaf.position.set(-1.42*side,0,.012-back*.19);
      web.visible=!br&&u<.1;web.rotation.x=-.2-Math.max(0,Math.sin(t*2.1))*.4-Math.sin(t*8)*.05;
    };
    const L=LOOK[kind]||LOOK.parlor,b=yield* wreckage(L.wain||0x40281a);
    for(let i=0;i<9;i++){const s=i%2?1:-1,y=.2+i*.22+R()*.1;b.box(s*.64,y,.03,.14+R()*.1,.3,.035,L.hex,L.pat,[0,0,(R()-.5)*.9]);shard(b,s*.6,y,.04,.12+R()*.14,.17,s*Math.PI/2+(R()-.5)*.5,L.hex)}
    for(let i=0;i<5;i++)shard(b,-.44+i*.22,2.27,.03,.2+R()*.35,.21,Math.PI+(R()-.5)*.4,L.hex);
    b.box(.45,.04,.7,.7,.05,1.1,L.hex,L.pat,[0,.5,0]);b.box(-.55,.05,.95,.5,.04,.8,L.hex,L.pat,[0,-.9,.04]);
    yield* b.groupSteps(wreck);
  }else if(type==='trapdoor'){
    const {front,hatchL,drop,width:w}=TRAPDOOR,run=front+len,hw=w/2+.02,gy=z=>-drop*clamp((front-z)/run,0,1),back=front-hatchL;
    const n=Math.round(drop/.19),tread=run/n,riser=drop/n;
    for(let i=0;i<n;i++){
      const zf=front-i*tread,y=-(i+1)*riser;
      still.box(0,y-.035,zf-tread/2,w+.04,.07,tread+.03,i%3?0x5c4026:0x523820,GRX,0,.012);
      still.box(0,y+riser/2-.04,zf-.012,w+.02,riser-.05,.024,0x33200f,GRX,0,.005);
    }
    // stone sides under the floor, then lath and a sloped ceiling in the gap behind the wall
    const zs=[front,back,-.12,-len+.12,-len],cy=z=>Math.min(gy(z)+2.2,z>=back-.001?-.02:9);
    for(const s of [-1,1])for(let i=0;i<zs.length-1;i++){
      const a=zs[i],b=zs[i+1];if(a-b<.001)continue;
      const top=z=>i>1?gy(z)+2.2:0,bot=z=>gy(z)-.25,p=(z,y)=>[s*hw,y,z];
      const pts=[p(a,bot(a)),p(b,bot(b)),p(b,top(b)),p(a,top(a))];
      if(s>0)pts.reverse();
      still.quad(...pts,i>1?0x6a4c2e:0x615c52,i>1?LATH:STONE);
    }
    const c=(z,x)=>[x,gy(z)+2.2,z];
    still.quad(c(-len,-hw),c(-len,hw),c(-.12,hw),c(-.12,-hw),0x2a1c10,RAW);
    for(let z=-.35;z>-len+.15;z-=.55)still.box(0,gy(z)+2.15,z,hw*2,.09,.09,0x34220f,GRX);
    for(const s of [-1,1]){
      const rz=front-run*.4;
      still.tube([[s*(hw-.04),gy(rz)+.95,rz],[s*(hw-.04),gy(-len+.1)+.95,-len+.1]],.025,.025,0x4a3018,GRZ,6);
      for(let z=front-.25;z>-len;z-=1.1){const lo=gy(z),hi=z<-.15?lo+2.2:Math.min(-.08,lo+2.2);if(hi-lo>.25)still.box(s*(hw-.02),(lo+hi)/2,z,.05,hi-lo,.07,0x4a3420,GRY)}
      still.box(s*(w/2+.03),-.035,(front+back)/2,.03,.07,hatchL,0x3a2616,GRZ);
    }
    still.box(0,-.035,front+.005,w+.1,.07,.03,0x3a2616,GRX);
    for(let i=0;i<3;i++){const z=-.4-i*.55;if(z>-len+.2)webAt(still,i%2?hw:-hw,gy(z)+2.15,z,.55,i%2===1)}
    rubble(still,R,-hw+.1,hw-.1,-len+.15,-len+.6,6,[0x5a4a36,0x6e6250],-drop);
    const lid=yield* mpart(b=>{
      for(let i=0;i<5;i++)b.box(-w/2+w/10+i*w/5-w/2,-.022,(front+back)/2,w/5-.006,.04,hatchL-.02,i%2?0x5a4028:0x4e3622,GRZ,0,.006);
      for(const z of [back+.3,front-.35]){b.box(-w/2,-.052,z,w-.12,.02,.11,0x33220f,GRX);b.box(-.3,.001,z,.56,.006,.06,IRON,METAL);b.cyl(0,-.015,z,.02,.16,IRON,METAL,[Math.PI/2,0,0])}
      b.mesh(unit(new THREE.TorusGeometry(.075,.012,6,14)),-w+.18,.004,front-.6,1,1,1,IRON,METAL,[Math.PI/2,0,0]);
    },w/2,0,0);
    const rug=yield* mpart(trapRug,-.79,0,0);
    // the tell: cold light leaking past the rug's far corner
    const sliver=yield* mpart(b=>{b.quad([.79,.004,1.95],[.79,.004,2.4],[.812,.004,2.4],[.812,.004,1.95],0x9fd0ff,0,'glow');
      b.quad([.81,.006,1.9],[.81,.006,2.45],[.92,.006,2.45],[.92,.006,1.9],0x1c3048,0,'haze',0,[1,1,0,0]);
      b.quad([.79,.008,1.95],[.79,.008,2.4],[.79,.09,2.4],[.79,.09,1.95],0x102034,0,'haze',0,[1,1,0,0])});
    trigger={x:.72,y:.04,z:2.2};
    anim=(t,u,br)=>{
      const a=smoothstep(0,.55,u),o=smoothstep(.45,1,u);
      rug.rotation.z=a*Math.PI*.999;rug.position.y=Math.sin(a*Math.PI)*.12+a*.022;
      lid.rotation.z=-o*Math.PI*.53;
      sliver.visible=!br&&u<.05;
    };
    const b=new Bag();
    for(const s of [-1,1])for(let i=0;i<9;i++){const z=back+.15+i*.27;shard(b,s*.63,-.02,z,.08+R()*.07,.1+R()*.14,s*(Math.PI/2+(R()-.5)*.4),0x5a4028,.035)}
    for(let i=0;i<5;i++)shard(b,-.45+i*.22,-.02,front,.1+R()*.2,.18,0,0x5a4028,.035,0);
    b.at(.72,0,1.3,0,()=>b.box(0,.45,0,.05,.95,1.3,0x5a4028,GRZ,[.08,0,-.25]));
    b.box(-1.15,.02,1.2,.7,.04,1.7,0x5a1e18,CLOTH,[0,.25,0]);b.box(-1.1,.045,1.5,.45,.025,.8,0x6a5238,CLOTH,[0,-.3,0]);
    rubble(b,R,.75,1.4,.2,2.6,16,[0x5a4028,0x3a2616,0xa0845a]);
    for(let i=0;i<14;i++){const z=front-.4-R()*(run-.6);b.box((R()-.5)*.9,gy(z)+.05,z,.3+R()*.3,.03,.07,0x5a4028,GRX,[0,R()*TAU,0])}
    yield* b.groupSteps(wreck);
  }else throw new Error('cabin passage '+type);
  if(type!=='trapdoor'){
    yield* corridor(still,{len,hw:isLow?.62:.76,h:H,seed});
    if(isLow){   // soot-black brick crawlway liner
      for(const s of [-1,1])still.quad([s*.605,0,s<0?-.12:-len+.12],[s*.605,0,s<0?-len+.12:-.12],[s*.605,1.25,s<0?-len+.12:-.12],[s*.605,1.25,s<0?-.12:-len+.12],0x54342a,BRICK);
    }
  }
  yield* still.groupSteps(group);
  wreck.visible=false;
  group.userData.trigger=trigger;group.userData.low=isLow;
  return finish(group,(t=0,open=0,broken=0)=>{
    const br=broken>.01,u=br?1:clamp(open||0,0,1);
    anim(t,u,br);
    moving.visible=!br;
    wreck.visible=br;
  },['open','broken']);
}

/* ---------------------------------------------------------------- decoys: the same furniture, nothing behind */
export const cabinDecoyModel=(type,opts)=>drain(cabinDecoySteps(type,opts));
export function* cabinDecoySteps(type,{seed=0,kind='parlor'}={}){
  const group=new THREE.Group(),still=new Bag();let anim=()=>{};
  const add=(fn,x=0,y=0,z=0)=>partSteps(group,fn,x,y,z);
  const rattle=(g,t,use,amp=.012)=>{const k=use*Math.sin(t*38);g.rotation.z=k*amp;return k};
  if(type==='bookcase'){
    const g=yield* add(b=>bookcaseSteps(b,1.5,2.36,.24,seed,false));anim=(t,use)=>rattle(g,t,use);
  }else if(type==='clock'){
    const g=yield* add(b=>clockLeaf(b,0,seed)),bob=yield* add(pendulum,0,1.62,.16);anim=(t,use)=>{rattle(g,t,use);bob.rotation.z=Math.sin(t*3.1)*.09*(1+use*2)};
  }else if(type==='wardrobe'){
    wardrobeShell(still);yield;still.box(0,1.11,.035,1.34,2.22,.035,0x4c321c,GRY);
    const doors=[];for(const s of [-1,1])doors.push(yield* add(b=>wardrobeDoor(b,-s),s*.68,0,.575));
    anim=(t,use)=>doors.forEach((d,i)=>d.rotation.y=(i?1:-1)*use*(.09+.07*Math.sin(t*21+i)));
  }else if(type==='painting'){
    const g=yield* add(b=>paintingLeaf(b,0));anim=(t,use)=>rattle(g,t,use,.02);
  }else if(type==='panel'){
    yield* add(b=>panelLeaf(b,kind,0),0,0,.012);still.box(.93,1.62,.012,.13,.26,.024,DARKWOOD);
    const l=yield* add(sconce,.93,1.62,0);anim=(t,use)=>{l.rotation.z=use*(.45+.15*Math.sin(t*25))};
  }else if(type==='fireplace'){
    fireBreast(still,3.0,seed);yield;still.quad([-.6,0,.015],[.6,0,.015],[.6,1.27,.015],[-.6,1.27,.015],0x1c1815,BRICK,'surf',0,[.8,.8,.3,.3]);
    for(const s of [-1,1])grate(still,s);
    fireback(still);
    const fire=yield* add(flames,0,.1,.27),orn=yield* add(ornament,.78,1.62,.3);
    anim=(t,use)=>{fire.scale.y=1+.09*Math.sin(t*13)+.05*Math.sin(t*29);fire.rotation.x=0;orn.rotation.y=use*Math.sin(t*24)*.3};
  }else if(type==='door'){
    for(const s of [-1,1]){still.box(s*.68,1.15,.08,.15,2.3,.16,DARKWOOD);still.box(s*.68,.1,.09,.18,.2,.19,DARKWOOD)}
    still.box(0,2.3,.085,1.6,.16,.18,DARKWOOD,'wood',0,.03);
    const bricked=seed&1;
    if(bricked)still.quad([-.6,0,.008],[.6,0,.008],[.6,2.22,.008],[-.6,2.22,.008],0x7a3a28,BRICK);
    else still.box(0,1.11,.012,1.22,2.22,.015,0x0a0705,PLAIN);
    const door=yield* add(b=>b.at(.6,0,0,0,()=>{plankDoor(b);knob(b,-.45,1.05,.13,.04);b.box(-.45,.93,.092,.07,.11,.01,BRASS,METAL);
      if(!bricked){b.box(-.52,1.3,.12,.22,.035,.02,IRON,METAL);b.box(-.56,1.2,.135,.09,.11,.05,0x6a5a30,METAL);
        b.mesh(unit(new THREE.TorusGeometry(.035,.009,5,10,Math.PI)),-.56,1.26,.135,1,1,1,IRON,METAL)}}),-.6,0,0);
    anim=(t,use)=>{door.rotation.y=-use*(bricked?.55:.035*(1+Math.sin(t*34)))};
  }else throw new Error('cabin decoy '+type);
  yield* still.groupSteps(group);
  return finish(group,(t=0,use=0)=>anim(t,clamp(use||0,0,1)),['use']);
}

/* ---------------------------------------------------------------- furniture: origin at footprint center, front +z */
const drawer=(B,x,y,z,w,h,hex=WOOD)=>{B.box(x,y,z,w,h,.025,hex,'wood',0,.01);if(w>.6)for(const s of [-1,1])knob(B,x+s*w*.28,y,z+.024);else knob(B,x,y,z+.024)};
const legs=(B,x,z,h,r,hex=DARKWOOD,taper=true)=>{for(const i of [-1,1])for(const k of [-1,1])B.tube([[i*x,0,k*z],[i*x,h*.6,k*z],[i*x,h,k*z]],taper?r*.6:r,r,hex,GRY,7)};
const jar=(B,x,y,z,r,h,hex)=>{B.lathe(x,y,z,[[.001,0],[r*.9,0],[r,h*.12],[r,h*.72],[r*.66,h*.86],[r*.66,h*.93]],hex,0,9);B.cyl(x,y+h*.97,z,r*.74,h*.09,0x8a7248,METAL)};
function quilt(B,x0,x1,y,z0,z1,R){
  const nx=Math.round((x1-x0)/.22),nz=Math.max(2,Math.round((z1-z0)/.22)),C=[0x7a2a22,0x2e4a3a,0x9a8250,0x34425e,0x8a5a32,0xb0a080];
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const w=(x1-x0)/nx,d=(z1-z0)/nz,c=C[R()*C.length|0];
    B.box(x0+(i+.5)*w,y+(R()-.5)*.012,z0+(j+.5)*d,w,.05,d,c,CLOTH,0,.018);
    B.box(x0+(i+.5)*w,y-.14,z1+.004,w-.008,.26,.016,c,CLOTH,0,.006);
  }
}
function sheeted(B,w,d,h,R){   // a dust sheet thrown over a box of w x d x h
  const n=7,m=4,pt=(i,j,ring)=>{
    const u=i/n*2-1,f=ring===0?1:ring===1?.95:.9,wave=Math.sin(i*2.3+j)*.025;
    const y=[0.02,h*.55,h*1.0][ring]+(ring?wave:0);
    const c=[[-1,-1],[1,-1],[1,1],[-1,1]];return [u,y,f,c]};
  const outline=[];for(let i=0;i<24;i++){const a=i/24*TAU,c=Math.cos(a),s=Math.sin(a),e=Math.pow(Math.pow(Math.abs(c),6)+Math.pow(Math.abs(s),6),-1/6);outline.push([c*e,s*e,i%2?1:.9+R()*.05])}
  const ring=(k)=>outline.map(([cx,cz,f],i)=>{const sc=[1,.93,.86,.5][k],fold=k<2?f:1;return [cx*w/2*sc*fold,[.01,h*.6,h*.98,h*1.02+.015][k]+(k===2?(i%3)*.012:0),cz*d/2*sc*fold]});
  const rings=[0,1,2,3].map(ring);
  for(let k=0;k<3;k++)for(let i=0;i<24;i++){const j=(i+1)%24;B.quad(rings[k][j],rings[k][i],rings[k+1][i],rings[k+1][j],SHEET,CLOTH,'surf',0,i%2?[.8,1,1,.8]:[1,.8,.8,1])}
  for(let i=0;i<24;i++)B.tri(rings[3][(i+1)%24],rings[3][i],[0,h*1.03+.02,0],SHEET,CLOTH);
}

const PROPS={
  dresser(B,R){
    legs(B,.58,.21,.14,.045);B.box(0,.54,0,1.28,.8,.52,WOOD,'wood',0,.02);B.box(0,.97,.005,1.3,.06,.54,DARKWOOD);
    for(let i=0;i<3;i++){const y=.29+i*.25;if(i<2)drawer(B,0,y,.27,1.14,.21,PALEWOOD);else for(const s of [-1,1])drawer(B,s*.29,y,.27,.56,.21,PALEWOOD)}
    for(const s of [-1,1])B.box(s*.43,1.38,-.2,.07,.78,.05,DARKWOOD);
    B.box(0,1.42,-.215,.8,.66,.02,DARKWOOD);B.box(0,1.42,-.2,.72,.58,.008,0x5a6a72,METAL);B.box(0,1.81,-.2,.94,.1,.07,DARKWOOD,'wood',0,.035);B.ball(0,1.85,-.2,.17,.05,.03,DARKWOOD);
    candle(B,-.5,1.0,.08,.18);jar(B,.45,1.0,.05,.07,.2,0x2a4a5a);B.box(.12,1.015,.1,.26,.03,.18,0x5a1e18,PLAIN,[0,.3,0]);B.box(-.14,1.006,.08,.2,.008,.14,LINEN,CLOTH);
  },
  *bookshelf(B,R,seed){yield* B.atSteps(0,0,-.2,0,()=>bookcaseSteps(B,1.38,2.18,.37,seed+3,false));jar(B,-.4,2.18,0,.08,.07,0x6a5a3a);B.box(.25,2.215,0,.34,.07,.24,0x2e4a28,PLAIN,[0,.2,0])},
  stove(B){
    for(const s of [-1,1])for(const k of [-1,1])B.tube([[s*.52,0,k*.27],[s*.44,.1,k*.23],[s*.47,.2,k*.24]],.028,.045,0x1c1b1a,METAL,7);
    B.box(-.07,.5,0,1.08,.6,.56,0x262422,METAL,0,.035);B.box(-.07,.83,0,1.18,.07,.66,0x35322e,METAL,0,.022);
    B.box(-.3,.5,.29,.42,.34,.02,0x1a1918,METAL);B.fire(-.3,.36,.303,.4,.27,3.1);B.fire(-.36,.36,.304,.24,.2,7.7);B.fire(-.22,.36,.305,.22,.23,5.2);B.fire(-.3,.3,.301,.5,.4,-2);
    B.box(-.3,.35,.306,.36,.025,.01,0xff6a12,0,0,0,'glow');for(let i=0;i<5;i++)B.box(-.46+i*.08,.49,.312,.018,.3,.012,IRON,METAL);
    B.box(.22,.56,.29,.3,.26,.02,0x1a1918,METAL);knob(B,.1,.56,.31);knob(B,-.12,.56,.31);
    B.tube([[-.66,.76,.31],[.5,.76,.31]],.012,.012,BRASS,METAL,6);B.box(.1,.69,.325,.3,.16,.02,0x8a2a20,CLOTH,[.06,0,0]);
    B.cyl(.34,1.16,-.18,.085,.6,0x1c1b1a,METAL);B.cyl(.34,1.47,-.18,.098,.05,0x35322e,METAL);B.tube([[.34,1.45,-.18],[.34,1.62,-.2],[.34,1.66,-.35]],.085,.085,0x1c1b1a,METAL,10);
    B.lathe(-.32,.87,.02,[[.001,0],[.14,0],[.19,.07],[.18,.17],[.13,.2],[.14,.22],[.001,.25]],0x2a2826,METAL,12);knob(B,-.32,1.13,.02,.03);
    B.lathe(.14,.87,.08,[[.001,0],[.1,0],[.11,.09],[.075,.15],[.001,.17]],0x8a5030,METAL,11);B.tube([[.22,.93,.08],[.31,1.04,.08]],.022,.012,0x8a5030,METAL,6);
  },
  sideboard(B,R){
    legs(B,.77,.2,.18,.045);B.box(0,.5,0,1.66,.66,.5,WOOD,'wood',0,.02);B.box(0,.86,0,1.7,.06,.55,DARKWOOD,'wood',0,.02);
    for(const s of [-1,0,1]){drawer(B,s*.54,.73,.26,.5,.14,PALEWOOD);B.box(s*.54,.43,.255,.5,.42,.02,DARKWOOD);B.box(s*.54,.43,.268,.38,.3,.018,PALEWOOD,'wood',0,.012);knob(B,s*.54+.14,.43,.29)}
    B.box(0,1.18,-.255,1.62,.58,.03,DARKWOOD);for(const s of [-1,1])B.box(s*.79,1.18,-.17,.05,.58,.18,DARKWOOD);
    B.box(0,1.475,-.17,1.7,.05,.21,WOOD);B.box(0,1.14,-.17,1.58,.03,.18,WOOD);
    for(let i=0;i<5;i++){const x=-.6+i*.3;B.cyl(x,1.29,-.21,.125,.015,0xcfc6ac,0,[Math.PI/2-.15,0,0]);B.cyl(x,1.29,-.2,.08,.015,0x3a4e7a,0,[Math.PI/2-.15,0,0])}
    candle(B,-.65,.89,.05,.2);candle(B,-.52,.89,.1,.11);jar(B,.6,.89,0,.1,.24,0x6a4a2a);B.lathe(.1,.89,.02,[[.001,0],[.09,0],[.18,.09],[.19,.1]],0xcfc6ac,0,14);
    for(const [x,z] of [[.07,0],[.15,.05],[.11,-.05]])B.ball(x,.98,z,.045,.045,.045,0x8a2a1a);
  },
  bed(B,R){
    for(const [x,h] of [[-.71,1.12],[.71,.82]]){
      for(const k of [-1,1]){B.cyl(x,h/2,k*.54,.04,h,DARKWOOD,GRY);knob(B,x,h+.015,k*.54,.05)}
      B.box(x,h-.16,0,.045,.22,1.05,WOOD,GRZ,0,.015);B.box(x,.3,0,.05,.2,1.05,DARKWOOD,GRZ);
      for(let i=-2;i<=2;i++)B.cyl(x,(h-.27+.4)/2,i*.2,.018,h-.67,WOOD,GRY);
    }
    for(const k of [-1,1])B.box(0,.33,k*.55,1.4,.16,.05,DARKWOOD,GRX);
    B.box(0,.45,0,1.36,.16,1.08,LINEN,CLOTH,0,.06);quilt(B,-.22,.66,.54,-.54,.56,R);
    B.box(-.29,.555,0,.14,.04,1.1,LINEN,CLOTH,0,.015);
    B.ball(-.5,.6,.02,.18,.1,.4,0xc8bea4,CLOTH,[0,.08,0],'surf',true);
  },
  coatrack(B,R){
    B.box(0,1.62,-.175,.8,.18,.04,WOOD);B.box(0,1.77,-.11,.8,.035,.17,DARKWOOD);for(const s of [-1,1])B.box(s*.36,.86,-.17,.05,1.72,.05,DARKWOOD);
    for(let i=0;i<3;i++){const x=-.24+i*.24;B.tube([[x,1.62,-.15],[x,1.6,-.08],[x,1.65,-.06]],.012,.012,BRASS,METAL,5)}
    B.at(-.22,0,-.07,Math.PI/2,()=>coat(B,0,1.53,0,0x4a1c18,.95,.1));B.at(.17,0,-.05,Math.PI/2,()=>coat(B,0,1.53,0,0x24301e,1.15,.11));
    B.lathe(.24,1.78,-.05,[[.001,.02],[.12,0],[.13,.015],[.075,.02],[.065,.1],[.001,.12]],0x3a2a1c,CLOTH,12);
    for(const [x,a] of [[-.14,.15],[.05,-.2]]){B.cyl(x,.17,.02,.065,.3,0x241a12,CLOTH);B.box(x+Math.sin(a)*.05,.05,.07,.13,.1,.22,0x241a12,CLOTH,[0,a,0],.04)}
  },
  desk(B,R){
    B.box(0,.77,0,1.5,.055,.75,WOOD,'wood',0,.018);
    for(const s of [-1,1]){B.box(s*.53,.4,-.02,.36,.69,.66,DARKWOOD);for(let i=0;i<3;i++)drawer(B,s*.53,.18+i*.22,.315,.3,.18,WOOD);B.box(s*.53,.03,-.02,.38,.06,.68,DARKWOOD)}
    B.box(0,.5,-.32,.7,.5,.03,DARKWOOD);B.box(0,.7,.3,.66,.09,.03,WOOD);knob(B,0,.7,.32);
    B.box(-.02,.803,.08,.62,.006,.42,0x24402e,CLOTH);
    for(let i=0;i<4;i++)B.box(-.1+R()*.2,.809+i*.002,.03+R()*.14,.19,.002,.26,CREAM,PLAIN,[0,(R()-.5),0]);
    oilLamp(B,-.55,.8,-.18);jar(B,.3,.8,-.1,.035,.08,0x141018);B.tube([[.31,.87,-.1],[.4,1.04,-.14]],.004,.018,CREAM,PLAIN,4);
    for(let i=0;i<3;i++)B.box(.55,.82+i*.045,-.15,.24-i*.02,.043,.18,BOOKS[i*2],PLAIN,[0,i*.2,0]);
  },
  workbench(B,R){
    for(const s of [-1,1])for(const k of [-1,1])B.box(s*.9,.42,k*.28,.11,.84,.11,WOOD);
    B.box(0,.9,0,1.98,.11,.72,PALEWOOD,GRX,0,.02);B.box(0,.26,0,1.86,.04,.62,WOOD,GRX);
    for(const s of [-1,1]){B.box(s*.9,.26,0,.05,.08,.56,DARKWOOD);B.box(s*.93,1.32,-.33,.08,.75,.06,DARKWOOD)}
    B.box(0,1.36,-.35,1.96,.68,.035,0x6a5030,RAW);
    // saw, hammer, chisels
    B.box(-.55,1.38,-.32,.55,.15,.006,0x9a9a96,METAL,[0,0,-.12]);B.box(-.87,1.43,-.31,.14,.17,.03,WOOD);
    B.tube([[-.05,1.15,-.31],[-.05,1.52,-.31]],.018,.022,PALEWOOD,GRY);B.box(-.05,1.54,-.31,.18,.07,.06,IRON,METAL);
    for(let i=0;i<4;i++){const x=.25+i*.13;B.cyl(x,1.5,-.31,.022,.14,WOOD,GRY);B.box(x,1.33,-.31,.02,.2,.008,0x8a8a86,METAL)}
    B.box(0,1.68,-.33,1.96,.04,.08,WOOD);
    B.box(.82,1.01,.22,.14,.11,.16,IRON,METAL);B.box(.82,1.08,.3,.18,.08,.04,0x3a3a3c,METAL);B.tube([[.7,.99,.36],[.95,.99,.36]],.012,.012,0x8a8a86,METAL,5);
    B.box(-.45,.99,.05,.34,.07,.12,WOOD,GRX,[0,.3,0]);B.box(.2,.975,.14,.5,.04,.09,PALEWOOD,GRX,[0,-.2,0]);
    for(let i=0;i<14;i++)B.ball(-.6+R()*1.3,.962,-.1+R()*.4,.022,.006,.018,0xc8a468);
    for(let i=0;i<3;i++)B.box(-.5+i*.5,.4,0,.36,.24,.4,i===1?0x4a2a22:WOOD,'wood',[0,(R()-.5)*.3,0],.02);
    for(let i=0;i<60;i++)B.ball(-.9+R()*1.8,.008,-.2+R()*.55,.02+R()*.03,.006,.015+R()*.02,0xb8945c);
  },
  'shelf-jars'(B,R){
    for(const s of [-1,1])for(const k of [-1,1])B.box(s*.665,1.0,k*.17,.07,2.0,.05,DARKWOOD);
    for(let i=0;i<4;i++){const y=.22+i*.48;B.box(0,y,0,1.4,.045,.4,WOOD,GRX);
      let x=-.58;while(x<.56){const r=.055+R()*.055,h=.16+R()*.2;if(x+r*2>.62)break;
        const c=[0x7a2a18,0x8a6a1a,0x3a5a24,0x5a2a3a,0x8a8a6a,0x2a4a4a][R()*6|0];jar(B,x+r,y+.023,(R()-.5)*.1,r,h,c);
        if(R()<.4)B.box(x+r,y+h*.45,(R()-.5)*.02+r+.004,r*1.1,h*.25,.004,CREAM);x+=r*2+.03+R()*.08}}
    webAt(B,-.65,1.93,.15,.45,false);
  },
  crates(B,R){
    const crate=(x,y,z,s,h,ry)=>B.at(x,y,z,ry,()=>{B.box(0,h/2,0,s-.05,h-.04,s-.05,0x3a2814);
      for(const k of [-1,1]){for(const q of [-1,1]){B.box(k*(s/2-.04),h/2,q*(s/2-.04),.08,h,.08,WOOD,GRY)}
        for(const v of [.05,h-.05]){B.box(0,v,k*(s/2-.01),s,.09,.03,PALEWOOD,GRX);B.box(k*(s/2-.01),v,0,.03,.09,s,PALEWOOD,GRZ)}
        B.box(0,h/2,k*(s/2-.012),Math.hypot(s,h)-.2,.075,.022,WOOD,GRX,[0,0,k*Math.atan2(h,s)*.9])}
      B.box(0,h-.015,0,s-.02,.03,s-.02,PALEWOOD,GRX)});
    crate(-.3,0,-.03,.66,.62,.05);crate(.36,0,.04,.6,.55,-.12);crate(-.22,.62,-.05,.52,.48,.3);
    B.lathe(.38,.55,.02,[[.001,0],[.16,0],[.2,.12],[.14,.3],[.05,.36],[.08,.42]],0x8a7248,CLOTH,11);
  },
  trunk(B){
    B.box(0,.24,0,1.06,.44,.56,0x4a2a18,GRX,0,.03);
    for(let i=0;i<5;i++){const a=(i-2)*.36;B.box(0,.46+Math.cos(a)*.13-.0,Math.sin(a)*.28,1.06,.05,.16,0x54301a,GRX,[a,0,0],.015)}
    B.box(0,.5,0,1.03,.12,.46,0x3a2012,GRX,0,.04);
    for(const x of [-.4,.4]){B.box(x,.24,0,.07,.46,.58,IRON,METAL);for(let i=0;i<5;i++){const a=(i-2)*.36;B.box(x,.475+Math.cos(a)*.13,Math.sin(a)*.285,.07,.03,.16,IRON,METAL,[a,0,0])}}
    B.box(0,.4,.29,.12,.14,.02,BRASS,METAL);knob(B,0,.37,.3,.018);for(const s of [-1,1])B.tube([[s*.53,.32,-.09],[s*.55,.27,0],[s*.53,.32,.09]],.012,.012,IRON,METAL,5);
  },
  cot(B,R){
    for(const s of [-1,1])for(const k of [-1,1])B.cyl(s*.96,.27,k*.38,.035,.54,DARKWOOD,GRY);
    for(const k of [-1,1])B.box(0,.33,k*.39,1.96,.08,.05,WOOD,GRX);for(const s of [-1,1])B.box(s*.97,.48,0,.045,.14,.76,WOOD,GRZ);
    B.box(0,.42,0,1.9,.11,.76,0x9a8e72,CLOTH,0,.045);B.box(.28,.49,0,1.25,.06,.8,0x3a4434,CLOTH,0,.025);B.box(.28,.34,.405,1.2,.28,.016,0x3a4434,CLOTH,[.04,0,.02]);
    for(const x of [-.15,.6])B.box(x,.524,0,.08,.006,.8,0x8a3a28,CLOTH);
    B.ball(-.72,.53,0,.2,.085,.3,0xb4aa90,CLOTH,[0,.15,0],'surf',true);
    B.box(.55,.12,.05,.4,.22,.3,0x5a3c22,'wood',[0,.2,0],.02);
  },
  barrels(B){
    const barrel=(x,y,z,r,h)=>{const prof=[[.001,0],[r*.82,0],[r*.95,h*.2],[r,h*.5],[r*.95,h*.8],[r*.82,h],[r*.74,h],[r*.74,h-.04],[.001,h-.04]];
      B.lathe(x,y,z,prof,0x5a3a1e,GRY,16);for(const [v,k] of [[.1,.9],[.3,.985],[.7,.985],[.9,.9]])B.lathe(x,y+h*v-.022,z,[[r*k+.006,0],[r*k+.008,.044]],IRON,METAL,16)};
    barrel(-.4,0,0,.34,.95);barrel(.33,0,-.01,.34,1.05);
    B.tube([[.33,.3,.32],[.33,.3,.37]],.025,.025,BRASS,METAL,6);B.box(.33,.34,.36,.07,.02,.02,BRASS,METAL);
    B.lathe(-.42,.91,0,[[.001,0],[.11,0],[.13,.07],[.12,.13],[.06,.15],[.001,.17]],0x6a5a44,0,11);
  },
  piano(B,R){
    B.box(0,.68,-.12,1.5,1.24,.36,0x24120a,GRY,0,.02);B.box(0,1.32,-.11,1.6,.06,.42,0x2e180c,GRX,0,.022);
    for(const s of [-1,1]){B.box(s*.76,.37,.07,.08,.74,.5,0x24120a,GRY,0,.025);B.tube([[s*.72,.76,.2],[s*.72,.3,.27],[s*.72,0,.24]],.045,.03,0x24120a,GRY,7)}
    B.box(0,.69,.17,1.46,.07,.3,0x2e180c,GRX);B.box(0,.735,.19,1.32,.02,.19,0xd8ceb0,PLAIN,0,.004);
    for(let i=1;i<36;i++){const x=-.66+i*1.32/36;B.box(x,.746,.19,.004,.002,.19,0x3a3026);if([1,2,4,5,6].includes(i%7))B.box(x,.757,.155,.022,.024,.11,0x0c0806,PLAIN,0,.004)}
    B.box(0,.78,.075,1.42,.08,.04,0x2e180c,GRX);
    for(const s of [-1,0,1]){B.box(s*.46,1.05,.065,.4,.38,.018,0x3a2010,GRY);B.box(s*.46,1.05,.076,.3,.28,.012,0x24120a,GRY)}
    B.box(0,.93,.1,.44,.3,.008,CREAM,PLAIN,[-.12,0,.02]);for(let i=0;i<5;i++)B.box(0,.86+i*.035,.118-i*.004,.36,.004,.002,0x2a2018,PLAIN,[-.12,0,.02]);
    candle(B,-.64,1.35,0,.2);candle(B,.62,1.35,0,.13);B.box(.15,1.46,-.12,.2,.22,.03,BRASS,METAL,[-.1,0,0]);B.art('face',.15,1.46,-.1,.16,.18);
    B.box(0,.05,.0,1.3,.1,.1,0x1a0c06);for(const x of [-.09,.09])B.box(x,.07,.08,.04,.02,.1,BRASS,METAL);
  },
  table(B,R){
    for(const s of [-1,1])for(const k of [-1,1]){B.lathe(s*.83,0,k*.44,[[.001,0],[.04,0],[.055,.06],[.038,.14],[.06,.4],[.045,.6],[.065,.68],[.065,.72]],DARKWOOD,GRY,9)}
    B.box(0,.685,0,1.76,.09,.96,DARKWOOD);B.box(0,.76,0,1.9,.06,1.1,WOOD,GRX,0,.02);
    B.box(0,.794,0,1.92,.006,.4,0x7a2a20,CLOTH);for(const s of [-1,1])B.box(s*.962,.7,0,.008,.19,.4,0x7a2a20,CLOTH);
    for(const [x,z] of [[-.55,.33],[.5,-.33],[.55,.32]]){B.lathe(x,.797,z,[[.001,.004],[.09,.004],[.14,.022],[.145,.02]],0xcfc6ac,0,14);B.tube([[x+.18,.797,z-.1],[x+.18,.797,z+.1]],.007,.005,0x9a9a92,METAL,4)}
    candle(B,-.15,.797,0,.2);candle(B,0,.797,.07,.13);
    B.lathe(.35,.797,.0,[[.001,0],[.07,0],[.1,.08],[.075,.2],[.04,.24],[.055,.3]],0x6a4a32,0,11);B.tube([[.43,1.04,0],[.5,.97,0],[.44,.9,0]],.012,.012,0x6a4a32,0,5);
    B.ball(-.72,.83,-.1,.14,.055,.09,0x8a5a28,CLOTH,[0,.4,0],'surf',true);B.box(-.52,.807,-.18,.26,.012,.035,0x9a9a92,METAL,[0,-.6,0]);
  },
  armchair(B,R){
    const V1=0x5a2420,V2=0x6a2c24;
    for(const s of [-1,1])for(const k of [-1,1])B.tube([[s*.36,0,k*.3],[s*.34,.16,k*.28]],.028,.045,DARKWOOD,GRY,7);
    B.box(0,.26,0,.86,.22,.76,V1,CLOTH,0,.07);B.box(0,.42,.06,.6,.14,.64,V2,CLOTH,0,.065);
    B.box(0,.78,-.33,.7,.82,.2,V1,CLOTH,[-.1,0,0],.09);B.ball(0,.8,-.22,.25,.3,.08,V2,CLOTH,[-.1,0,0],'surf',true);
    for(const s of [-1,1]){B.box(s*.37,.48,.02,.18,.3,.72,V1,CLOTH,0,.07);B.cyl(s*.38,.64,.03,.1,.72,V2,CLOTH,[Math.PI/2,0,0]);B.ball(s*.38,.64,.39,.102,.102,.03,V2,CLOTH,0,'surf',true);knob(B,s*.38,.64,.42,.02);
      B.box(s*.35,.98,-.25,.1,.4,.26,V1,CLOTH,[-.1,s*.15,0],.045)}
    for(const x of [-.14,.14])for(const y of [.7,.94])knob(B,x,y,-.145-(y-.7)*.1,.016);
    B.box(-.38,.75,-.02,.24,.012,.34,LINEN,CLOTH);B.box(.1,.55,.05,.3,.11,.3,0x8a7a44,CLOTH,[0,.5,.1],.05);
  },
  rocker(B){
    for(const s of [-1,1]){const pts=Array.from({length:9},(_,i)=>{const z=-.46+i*.115;return [s*.3,.025+z*z*.55,z]});B.tube(pts,.026,.026,DARKWOOD,GRZ,6);
      B.tube([[s*.28,.07,.26],[s*.27,.46,.24]],.022,.024,WOOD,GRY,6);B.tube([[s*.28,.07,-.24],[s*.27,.46,-.2],[s*.25,1.1,-.38]],.025,.022,WOOD,GRY,6);
      B.tube([[s*.3,.46,.22],[s*.31,.66,.22]],.018,.018,WOOD,GRY,6);B.box(s*.31,.68,0,.075,.035,.56,DARKWOOD,GRZ)}
    B.box(0,.46,.02,.6,.05,.52,WOOD);B.box(0,.5,.02,.5,.04,.44,0x3a4a34,CLOTH,0,.018);
    for(let i=0;i<4;i++)B.tube([[-.15+i*.1,.48,-.22],[-.15+i*.1,1.02,-.36]],.013,.013,WOOD,GRY,5);
    B.box(0,1.06,-.37,.56,.13,.04,DARKWOOD,GRX,[-.25,0,0],.018);
    B.box(.02,.92,-.3,.42,.3,.03,0x8a3a28,CLOTH,[-.27,0,.05]);
  },
  'rocking-horse'(B){
    for(const k of [-1,1]){const pts=Array.from({length:9},(_,i)=>{const x=-.57+i*.1425;return [x,.025+x*x*.42,k*.17]});B.tube(pts,.026,.026,0x6a1a12,GRX,6)}
    for(const x of [-.28,.26])for(const k of [-1,1])B.tube([[x*1.3,.07,k*.17],[x,.5,k*.09]],.028,.045,0xc8bca0,0,7);
    const H=0xbfb49a;
    B.ball(0,.58,0,.34,.17,.15,H,0,0,'surf',true);B.tube([[.22,.62,0],[.34,.82,0],[.39,.93,0]],.11,.07,H,0,9);
    B.ball(.45,.94,0,.13,.085,.075,H,0,[0,0,-.5],'surf',true);B.ball(.53,.88,0,.065,.055,.055,H,0,0,'surf',true);
    for(const k of [-1,1]){B.cone(.38,1.035,k*.045,.028,.08,H);B.ball(.47,.965,k*.07,.022,.022,.012,0x0c0806);B.ball(.475,.972,k*.079,.006,.006,.004,0xffffff,0,0,'glow');
      B.tube([[.52,.89,k*.058],[.3,.74,k*.11],[.05,.72,k*.15]],.006,.006,0x6a1a12,CLOTH,4)}
    for(let i=0;i<8;i++){const u=i/7;B.tube([[lerp(.38,.16,u),lerp(1.0,.72,u),0],[lerp(.3,.04,u),lerp(.96,.66,u),(i%2?.09:-.09)]],.028,.006,0x2a1a10,CLOTH,5)}
    for(const k of [-.06,0,.06])B.tube([[-.32,.62,0],[-.47,.55,k],[-.5,.3,k*1.6]],.04,.008,0x2a1a10,CLOTH,5);
    B.box(-.03,.745,0,.24,.05,.24,0x8a2018,CLOTH,0,.022);for(const k of [-1,1])B.box(-.03,.66,k*.147,.22,.17,.012,0x8a2018,CLOTH,[k*-.2,0,0]);
  },
  'stool-pile'(B){
    const stool=(x,y,z,rx,ry,rz)=>B.at(x,y,z,ry,()=>{B.cyl(0,.2,0,.19,.05,WOOD,GRX);for(let i=0;i<3;i++){const a=i/3*TAU;B.tube([[Math.cos(a)*.18,-.22,Math.sin(a)*.18],[Math.cos(a)*.11,.19,Math.sin(a)*.11]],.022,.026,DARKWOOD,GRY,6)}
      for(let i=0;i<3;i++){const a=i/3*TAU,b=(i+1)/3*TAU;B.tube([[Math.cos(a)*.155,-.07,Math.sin(a)*.155],[Math.cos(b)*.155,-.07,Math.sin(b)*.155]],.012,.012,DARKWOOD,GRY,5)}},rx,rz);
    stool(-.14,.22,.06,0,.3,0);stool(.02,.69,.02,Math.PI,.9,.05);stool(.17,.22,-.12,0,1.9,.02);B.box(-.04,.945,.02,.26,.05,.19,0x2e4a28,PLAIN,[0,.4,0]);
  },
  rug(B){
    const strip=(w,d,y,hex)=>B.quad([-w/2,y,-d/2],[-w/2,y,d/2],[w/2,y,d/2],[w/2,y,-d/2],hex,CLOTH);
    strip(1.9,1.14,.006,0x5a1e18);strip(1.74,.98,.0075,0xa08452);strip(1.66,.9,.009,0x2e3a30);strip(1.4,.64,.0105,0x6a2a1e);
    for(const x of [-.42,0,.42])for(const [r,y,c] of [[.2,.012,0xa08452],[.11,.0135,0x1e2420]])B.quad([x-r,y,0],[x,y,r*1.2],[x+r,y,0],[x,y,-r*1.2],c,CLOTH);
    for(let i=0;i<18;i++)for(const s of [-1,1])B.box(s*.975,.004,-.54+i*.0635,.05,.004,.014,LINEN,CLOTH);
  },
  dollhouse(B,R){
    legs(B,.42,.22,.4,.03);B.box(0,.42,0,.98,.05,.58,WOOD,GRX);
    B.box(0,.68,-.02,.8,.48,.4,0x8a9aa0,WASH,0,.008);
    for(const s of [-1,1])B.box(s*.21,1.04,-.02,.5,.035,.48,0x5a1e18,GRX,[0,0,-s*.55],.01);
    B.tri([-.4,.92,.18],[.4,.92,.18],[0,1.18,.18],0x8a9aa0,WASH);B.tri([.4,.92,-.22],[-.4,.92,-.22],[0,1.18,-.22],0x8a9aa0,WASH);
    B.box(.22,1.14,-.08,.08,.16,.08,0x7a3a28,BRICK);
    for(const [x,y,lit] of [[-.25,.8,0],[0,.8,1],[.25,.8,0],[-.25,.58,0],[.25,.58,0],[0,1.0,0]]){
      B.box(x,y,.182,.13,.14,.012,CREAM);B.box(x,y,.19,.1,.11,.004,lit?0xffb84a:0x0c1016,PLAIN,0,0,lit?'glow':'surf');B.box(x,y,.194,.008,.11,.004,CREAM);B.box(x,y,.194,.1,.008,.004,CREAM)}
    B.box(0,.54,.188,.11,.2,.012,0x4a1c18,GRY);knob(B,.03,.54,.2,.009);
    // one little figure at the open window, one fallen
    B.ball(0,.8,.196,.018,.022,.006,0x0a0806);B.cone(0,.76,.196,.02,.04,0x0a0806);
    B.ball(.4,.475,.2,.035,.035,.035,0xd8c0a4,0,0,'surf',true);B.cone(.32,.47,.2,.045,.13,0x8a2a3a,CLOTH,[0,0,Math.PI/2]);
    for(const k of [-.012,.012])B.ball(.405+k,.508,.2,.006,.003,.006,0x0a0806);
  },
  'mount-bear'(B){
    const F=0x3e2616,F2=0x6a4a2c;
    B.box(0,.06,0,.96,.12,.86,DARKWOOD,GRX,0,.025);B.box(0,.135,0,.88,.03,.78,0x4a4438,STONE);
    for(const s of [-1,1]){
      B.tube([[s*.2,.16,.03],[s*.22,.55,.08],[s*.17,.95,-.04]],.12,.19,F,FUR,10);B.ball(s*.21,.2,.14,.13,.08,.2,F,FUR,0,'surf',true);
      for(const k of [-.06,0,.06])B.cone(s*.21+k,.18,.345,.018,.07,0xd8ccae,0,[Math.PI/2,0,0]);
      B.tube([[s*.26,1.52,-.04],[s*.41,1.34,.12],[s*.33,1.52,.36]],.14,.075,F,FUR,9);B.ball(s*.32,1.56,.38,.085,.095,.07,F,FUR,0,'surf',true);
      for(const k of [-.045,0,.045])B.cone(s*.32+k,1.66,.41,.014,.075,0xd8ccae,0,[.4,0,0]);
      B.ball(s*.13,2.07,.0,.065,.075,.035,F,FUR,0,'surf',true);B.ball(s*.13,2.07,.025,.032,.04,.02,F2,FUR);
      B.ball(s*.072,1.965,.205,.02,.018,.014,0xffb040,0,0,'glow');B.ball(s*.072,1.965,.217,.008,.011,.004,0x100804);
    }
    B.ball(0,.99,-.05,.3,.3,.27,F,FUR,0,'surf',true);B.ball(0,1.36,-.04,.34,.36,.27,F,FUR,0,'surf',true);B.ball(0,1.33,.15,.22,.3,.1,F2,FUR,0,'surf',true);
    B.ball(0,1.69,-.02,.23,.2,.21,F,FUR,0,'surf',true);B.ball(0,1.93,.04,.18,.16,.18,F,FUR,0,'surf',true);
    B.tube([[0,1.91,.14],[0,1.89,.31]],.1,.068,F2,FUR,10);B.ball(0,1.91,.33,.05,.04,.035,0x0c0806,0,0,'surf',true);
    B.ball(0,1.82,.23,.07,.035,.1,0x2a0806,0,[.35,0,0]);B.tube([[0,1.8,.1],[0,1.76,.27]],.07,.045,F2,FUR,8);
    for(const s of [-1,1]){B.cone(s*.042,1.835,.29,.012,.05,0xe8dcc0,0,[Math.PI,0,0]);B.cone(s*.035,1.805,.27,.01,.04,0xe8dcc0)}
    B.box(0,.07,.437,.26,.07,.01,BRASS,METAL);
  },
  'root-heap'(B,R){
    B.ball(0,.02,0,.55,.22,.45,0x3a2a1c,DIRT);
    for(let i=0;i<13;i++){
      const a=i/13*TAU+R()*.4,r=.45+R()*.18,h=.22+R()*.45,m=a+(R()-.5)*1.2;
      B.tube([[Math.cos(m)*.1,.05,Math.sin(m)*.08],[Math.cos(a)*r*.55,h,Math.sin(a)*r*.42],[Math.cos(a+.35)*r*.85,h*.55,Math.sin(a+.35)*r*.68],[Math.cos(a+.2)*r*1.05,.03,Math.sin(a+.2)*r*.82]],.07+R()*.04,.012,i%3?0x4a3420:0x5e4428,GRY,7);
    }
    for(let i=0;i<5;i++)B.ball((R()-.5)*1.0,.06,(R()-.5)*.8,.05+R()*.08,.05+R()*.05,.05+R()*.07,0x6c675c,STONE);
    for(let i=0;i<7;i++){const x=(R()-.5)*.7,z=(R()-.5)*.6,y=.18+R()*.1;B.cyl(x,y-.04,z,.008,.08,0xc8c0a0);B.ball(x,y,z,.028,.014,.028,0x8ae0b0,0,0,'glow')}
  },
  washstand(B){
    legs(B,.33,.21,.78,.028,WOOD);B.box(0,.8,0,.8,.045,.55,0xb8b2a4,STONE,0,.015);B.box(0,.62,0,.74,.16,.5,WOOD);drawer(B,0,.62,.26,.62,.12,PALEWOOD);B.box(0,.2,0,.7,.03,.46,WOOD,GRX);
    B.lathe(-.08,.823,.02,[[.001,0],[.09,0],[.19,.09],[.205,.11],[.19,.105],[.09,.025],[.001,.02]],0xd8d2c0,0,16);
    B.lathe(.24,.823,-.07,[[.001,0],[.065,0],[.1,.09],[.055,.19],[.07,.25]],0xd8d2c0,0,13);B.tube([[.33,1.0,-.07],[.38,.94,-.07],[.31,.88,-.07]],.012,.012,0xd8d2c0,0,5);
    for(const s of [-1,1])B.tube([[s*.3,.82,-.23],[s*.3,1.32,-.23]],.02,.018,WOOD,GRY,6);
    B.at(0,1.14,-.23,0,()=>{B.cyl(0,0,0,.185,.03,DARKWOOD,GRY,[Math.PI/2,0,0]);B.cyl(0,0,.012,.15,.012,0x6a7a82,METAL,[Math.PI/2,0,0]);B.box(-.05,.02,.02,.006,.2,.002,0xd8e0e4,PLAIN,[0,0,.5])});
    B.box(.415,.6,0,.014,.36,.2,0xb8ae94,CLOTH);
  },
};
export const cabinPropModel=(id,opts)=>drain(cabinPropSteps(id,opts));
export function* cabinPropSteps(id,{seed=0,sheet=false}={}){
  const fn=PROPS[id];if(!fn)throw new Error('cabin prop '+id);
  const B=new Bag(),R=mulberry32(seed*53+hashStr(id)),f=CABIN_PROPS[id];
  if(sheet&&id!=='rug')sheeted(B,f.w-.02,f.d-.02,Math.min(f.h,1.5)*.92,R);else yield* run(fn(B,R,seed));
  yield;
  const g=yield* B.groupSteps();g.userData.footprint=f;
  return finish(g,()=>{},['phase']);
}

/* ---------------------------------------------------------------- rooms */
const ROOM={
  parlor:{wall:[LOG,0x7a5232],floor:[FLOOR,0x6a4a2c],ceil:[RAW,0x6a4828],beam:0x4a2e18,trim:0x3a2412},
  kitchen:{wall:[WASH,0xc2bba4],floor:[STONE,0x74675a],ceil:[WASH,0x8a826e],beam:0x4a3220,trim:0x4a3220},
  study:{wall:[STRIPE,0x41694a],floor:[FLOOR,0x4e321c],ceil:[PLAIN,0x8a7e62],beam:0x33200f,trim:0x33200f},
  bedroom:{wall:[FLORAL,0x9c8a70],floor:[FLOOR,0x6a4a30],ceil:[PLAIN,0x9a8e74],beam:0x4a3220,trim:0x4a3220},
  nursery:{wall:[BLUE,0x6c8698],floor:[FLOOR,0x8a6a46],ceil:[BLUE,0x35475e],beam:0xc0b69a,trim:0xc0b69a},
  trophy:{wall:[DAMASK,0x74221a],floor:[FLOOR,0x452a18],ceil:[RAW,0x3a2414],beam:0x24140a,trim:0x2a180c},
  workshop:{wall:[RAW,0x8a6a44],floor:[FLOOR,0x6e5638],ceil:[RAW,0x6a5034],beam:0x4a3420,trim:0x4a3420},
  attic:{wall:[RAW,0x5e4a32],floor:[FLOOR,0x5a4630],ceil:[RAW,0x4a3826],beam:0x3a2614,trim:0x3a2614},
  cellar:{wall:[STONE,0x84807a],floor:[DIRT,0x665642],ceil:[RAW,0x54402c],beam:0x2e1e10,trim:0x2e1e10},
};
const WALL_T=.12;
// wall frames: local x runs along the wall (world = sign*x), +z into the room
function wallFrames(r){
  return {n:{x:0,z:r.z0,ry:0,sign:1,a:r.x0,b:r.x1},s:{x:0,z:r.z1,ry:Math.PI,sign:-1,a:r.x0,b:r.x1},
    e:{x:r.x1,z:0,ry:-Math.PI/2,sign:1,a:r.z0,b:r.z1},w:{x:r.x0,z:0,ry:Math.PI/2,sign:-1,a:r.z0,b:r.z1}};
}
function wainscot(B,x0,x1,y0,hex,z=0){
  const w=x1-x0;if(w<.12)return;
  B.box(x0+w/2,y0+.52,z+.008,w,1.04,.016,hex,GRY,0,.004);
  B.box(x0+w/2,y0+1.07,z+.03,w,.07,.06,hex,GRX,0,.018);B.box(x0+w/2,y0+.09,z+.025,w,.18,.04,hex,GRX,0,.012);
  const n=Math.max(1,Math.round(w/.62)),s=w/n;
  for(let i=0;i<n;i++)if(s>.3){B.box(x0+(i+.5)*s,y0+.6,z+.022,s-.16,.66,.014,hex,GRY,0,.006);B.box(x0+(i+.5)*s,y0+.6,z+.032,s-.28,.54,.012,hex,GRY,0,.008)}
}
function buildWall(B,r,side,F,openings,style){
  const [pat,hex]=style.wall,y0=r.y,y1=r.y+r.h,ops=openings.filter(o=>o.side===side).map(o=>({a:o.at-(o.width||1.2)/2,b:o.at+(o.width||1.2)/2,y0:Math.max(y0,o.y??y0),y1:Math.min(y1,(o.y??y0)+(o.height||2.2))}));
  const cuts=[F.a,F.a+.45,F.b-.45,F.b];for(const o of ops)cuts.push(o.a,o.b);
  const xs=[...new Set(cuts.map(v=>clamp(v,F.a,F.b)))].sort((p,q)=>p-q),solids=[];
  const end=u=>Math.min(u-F.a,F.b-u)<.01?.62:1;
  for(let i=0;i<xs.length-1;i++){
    const a=xs[i],b=xs[i+1];if(b-a<.005)continue;
    const holes=ops.filter(o=>o.a<(a+b)/2&&o.b>(a+b)/2).sort((p,q)=>p.y0-q.y0);
    let y=y0;for(const o of holes){if(o.y0>y+.005)solids.push([a,b,y,o.y0]);y=o.y1}
    if(y1>y+.005)solids.push([a,b,y,y1]);
  }
  B.at(F.x,0,F.z,F.ry,()=>{
    const L=u=>u*F.sign,bands=[y0,y0+.35,y1-.55,y1],shadeAt=y=>y<=y0+.01?.6:y>=y1-.01?.55:1;
    for(const [a,b,lo,hi] of solids){
      const [p,q]=F.sign>0?[a,b]:[b,a],ys=[lo,...bands.filter(v=>v>lo+.01&&v<hi-.01),hi];
      for(let i=0;i<ys.length-1;i++){
        const c=ys[i],d=ys[i+1];
        B.quad([L(p),c,0],[L(q),c,0],[L(q),d,0],[L(p),d,0],hex,pat,'surf',0,[shadeAt(c)*end(p),shadeAt(c)*end(q),shadeAt(d)*end(q),shadeAt(d)*end(p)]);
      }
      B.quad([L(q),lo,-WALL_T],[L(p),lo,-WALL_T],[L(p),hi,-WALL_T],[L(q),hi,-WALL_T],0x6a4c2e,LATH);
    }
    // the cut edges of each opening: rough timber
    for(const o of ops){
      const l=Math.min(L(o.a),L(o.b)),h=Math.max(L(o.a),L(o.b));
      B.quad([l,o.y0,-WALL_T],[l,o.y0,0],[l,o.y1,0],[l,o.y1,-WALL_T],0x3a2814,GRY);
      B.quad([h,o.y0,0],[h,o.y0,-WALL_T],[h,o.y1,-WALL_T],[h,o.y1,0],0x3a2814,GRY);
      if(o.y1<y1-.01)B.quad([l,o.y1,-WALL_T],[l,o.y1,0],[h,o.y1,0],[h,o.y1,-WALL_T],0x2a1c0e,GRX);
      if(o.y0>y0+.01)B.quad([l,o.y0,0],[l,o.y0,-WALL_T],[h,o.y0,-WALL_T],[h,o.y0,0],0x3a2814,GRX);
    }
    // skirting and cornice, stopped at the openings
    let u=F.a;
    for(const o of [...ops].sort((p,q)=>p.a-q.a).concat([{a:F.b,b:F.b}])){
      const w=o.a-u;if(w>.04){
        if(r.kind==='kitchen'){B.box(L(u+w/2),y0+1.15,.008,w,.62,.016,0x9fb0a4,TILE,0,.002);B.box(L(u+w/2),y0+1.49,.022,w,.05,.044,0x4a3220,GRX,0,.01)}
        if(r.kind==='study'||r.kind==='trophy')wainscot(B,Math.min(L(u),L(o.a)),Math.max(L(u),L(o.a)),y0,r.kind==='study'?0x3a2414:0x2a180e);
        else if(r.kind!=='cellar')B.box(L(u+w/2),y0+.065,.016,w,.13,.032,style.trim,GRX,0,.008);
      }
      u=Math.max(u,o.b);
    }
    if(r.kind!=='cellar'&&r.kind!=='attic')B.box(L((F.a+F.b)/2),y1-.05,.025,F.b-F.a,.1,.05,style.trim,GRX,0,.02);
    if(r.kind==='parlor'||r.kind==='workshop'||r.kind==='attic')for(const end of [F.a+.07,F.b-.07])B.box(L(end),y0+r.h/2,.05,.14,r.h,.1,style.beam,GRY,0,.025);
  });
}

// free stretches of wall for set dressing: keeps clear of openings, decoys and tall furniture, and of what was placed before
function allocator(r,frames,openings,sides){
  const used=[];
  const near=(side,x,z,reach)=>side==='n'?z-r.z0<reach:side==='s'?r.z1-z<reach:side==='e'?r.x1-x<reach:x-r.x0<reach;
  const along=(side,x,z)=>side==='n'||side==='s'?x:z;
  for(const o of openings)if(o.side!=='floor')used.push({side:o.side,u:o.at,half:(o.width||1.2)/2+.42,y0:r.y,y1:r.y+2.75});
  for(const side of sides){
    for(const d of r.decoys||[])if(near(side,d.x,d.z,.8))used.push({side,u:along(side,d.x,d.z),half:1.0,y0:r.y,y1:r.y+2.75});
    for(const p of r.props||[]){const h=p.h??CABIN_PROPS[p.id]?.h??1;if(CABIN_PROPS[p.id]?.wall&&near(side,p.x,p.z,.9))used.push({side,u:along(side,p.x,p.z),half:(p.w??1.4)/2,y0:r.y,y1:r.y+h+.08})}
  }
  let turn=0;
  // returns fn(cb) placed on a free wall, or nothing if there is no room
  return (B,w,y0,y1,fn)=>{
    for(let k=0;k<sides.length;k++){
      const side=sides[(turn+k)%sides.length],F=frames[side],half=w/2,a=F.a+half+.2,b=F.b-half-.2;if(b<a)continue;
      const mid=(a+b)/2;
      for(let i=0;i<40;i++){
        const u=mid+(i%2?1:-1)*Math.ceil(i/2)*(b-a)/40;
        if(used.some(o=>o.side===side&&Math.abs(o.u-u)<o.half+half&&o.y0<r.y+y1&&o.y1>r.y+y0))continue;
        used.push({side,u,half,y0:r.y+y0,y1:r.y+y1});turn+=k+1;
        B.at(F.x,0,F.z,F.ry,()=>B.at(u*F.sign,r.y,0,0,fn));return true;
      }
    }
    return false;
  };
}

/* wall pieces: origin on the wall at floor level, +z into the room */
function framed(B,x,y,w,h,cell,hex=DARKWOOD,tint=0xffffff,rz=0){
  B.at(x,y,.03,0,()=>{B.box(0,0,0,w,h,.03,0x1c120a);B.art(cell,0,0,.018,w-.07,h-.07,tint);
    for(const s of [-1,1]){B.box(s*(w/2-.02),0,.018,.055,h+.02,.04,hex,hex===FRAME_GOLD?METAL:GRY,0,.014);B.box(0,s*(h/2-.02),.018,w,.055,.04,hex,hex===FRAME_GOLD?METAL:GRX,0,.014)}},0,rz);
}
function antlers(B,x,y,s=1,hex=0xcbb892){
  for(const k of [-1,1]){
    const p=(a,b,c)=>[x+k*a*s,y+b*s,c*s];
    B.tube([p(.05,0,.07),p(.2,.1,.17),p(.36,.22,.19),p(.44,.4,.16)],.03*s,.008*s,hex,GRY,7);
    for(const [a,b,c,d,e] of [[.14,.07,.14,.1,.27],[.27,.16,.18,.25,.36],[.39,.29,.18,.53,.42]])B.tube([p(a,b,c),p(d,e,c+.03)],.016*s,.004*s,hex,GRY,5);
  }
  B.ball(x,y,.06*s,.08*s,.06*s,.05*s,0xb8a47c);B.box(x,y-.05*s,.02,.22*s,.24*s,.04,DARKWOOD,'wood',0,.03);
}
function deerHead(B,x,y){
  B.at(x,y,0,0,()=>{
    B.ball(0,-.05,.03,.24,.3,.03,DARKWOOD,GRY,0,'surf',true);
    B.tube([[0,-.14,.04],[0,-.02,.2],[0,.11,.3]],.14,.085,0x6a4226,FUR,10);
    B.ball(0,.13,.32,.095,.09,.11,0x6a4226,FUR,0,'surf',true);B.tube([[0,.13,.36],[0,.06,.52]],.07,.042,0x7a5232,FUR,9);
    B.ball(0,.055,.53,.045,.038,.035,0x140c08,0,0,'surf',true);
    for(const k of [-1,1]){B.cone(k*.13,.22,.27,.045,.17,0x5a3820,FUR,[0,0,-k*.95]);B.ball(k*.078,.16,.385,.018,.018,.012,0x080503,METAL)}
    B.at(0,.2,.22,0,()=>antlers(B,0,.03,.62));
  });
}
function boarHead(B,x,y){
  B.at(x,y,0,0,()=>{
    B.cyl(0,0,.025,.27,.05,DARKWOOD,GRY,[Math.PI/2,0,0]);B.ball(0,0,.14,.19,.2,.18,0x35261a,FUR,0,'surf',true);
    B.tube([[0,-.01,.2],[0,-.09,.43]],.13,.075,0x3c2c1e,FUR,10);B.ball(0,-.095,.445,.075,.07,.025,0x6a4438,0,0,'surf',true);
    for(const k of [-1,1]){B.tube([[k*.06,-.15,.36],[k*.12,-.15,.42],[k*.13,-.07,.45]],.018,.004,0xe0d4b4,0,6);
      B.cone(k*.13,.19,.14,.055,.14,0x2a1c12,FUR,[0,0,-k*.5]);B.ball(k*.09,.06,.3,.018,.015,.012,0x0a0504,METAL);B.ball(k*.025,-.095,.47,.014,.022,.006,0x100604)}
    for(let i=0;i<7;i++)B.cone(0,.2-i*.008,.05+i*.04,.018,.09,0x140c08);
  });
}
function rifles(B,x,y){
  for(const [s,z] of [[-1,.05],[1,.085]])B.at(x,y,z,0,()=>{
    B.box(-.47,0,0,.3,.13,.04,WOOD,GRX,[0,0,.1],.015);B.box(-.25,.01,0,.22,.065,.04,WOOD,GRX,0,.015);B.box(-.08,.012,0,.2,.085,.05,IRON,METAL);
    B.box(.14,.005,0,.3,.05,.035,WOOD,GRX);B.tube([[0,.035,0],[.62,.035,0]],.018,.015,IRON,METAL,7);
    B.tube([[-.14,-.03,0],[-.1,-.08,0],[-.02,-.035,0]],.006,.006,BRASS,METAL,4);
  },0,s*.34);
  knob(B,x,y,.11,.045);
}
function shutterWindow(B,w=1.0,h=1.1,y=.95){
  const cy=y+h/2;
  B.box(0,cy,.012,w,h,.012,DAY,PLAIN,0,0,'glow');
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)B.box(s*(w/4)+(i-1)*(w/6-.003),cy,.04,w/6-.018,h,.03,0x4a321c,GRY,0,.008);
    for(const v of [-.33,.33])B.box(s*w/4,cy+v,.064,w/2-.05,.09,.022,0x33210f,GRX);
  }
  for(const s of [-1,1]){B.box(s*(w/2+.05),cy,.05,.1,h+.2,.1,DARKWOOD,GRY,0,.025);B.box(0,cy+s*(h/2+.05),.05,w+.2,.1,.1,DARKWOOD,GRX,0,.025)}
  B.box(0,y-.11,.08,w+.3,.05,.17,DARKWOOD,GRX,0,.015);
  B.box(0,cy,.09,w+.16,.075,.035,IRON,METAL);
  B.quad([-.012,y,.058],[.012,y,.058],[.012,y+h,.058],[-.012,y+h,.058],0x343c34,0,'haze');
}
function fogWindow(B){
  const y=1.0,h=1.15,w=.95,cy=y+h/2;
  // the foggy day outside: a pale sky, and the wood fading into it
  B.box(0,cy,.008,w,h,.01,DAY,PLAIN,0,0,'glow');
  for(let i=0;i<8;i++){const x=-.39+i*.11;B.tri([x-.08,y,.0165],[x+.08,y,.0165],[x+.03,y+.42+(i*5%7)*.06,.0165],0x93a492,0,'glow')}
  for(let i=0;i<9;i++){const x=-.4+i*.1;B.tri([x-.075,y,.018],[x+.075,y,.018],[x,y+.22+(i*7%5)*.07,.018],0x66755f,0,'glow')}
  for(const s of [-1,1]){B.box(s*(w/2+.035),cy,.04,.08,h+.14,.08,CREAM,GRY);B.box(0,cy+s*(h/2+.035),.04,w+.15,.08,.08,CREAM,GRX)}
  B.box(0,cy,.03,.04,h,.04,CREAM);B.box(0,cy,.03,w,.04,.04,CREAM);
  B.box(0,cy-.05,.07,w+.1,.1,.025,0x5a3c22,'wood',[0,0,.34]);B.box(.02,cy+.2,.085,w+.05,.09,.025,0x4a321c,'wood',[0,0,-.22]);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)B.tube([[s*(.5+i*.055),2.34,.12],[s*(.52+i*.06),1.55,.1+(i%2)*.04],[s*(.56+i*.045),.75,.12+(i%2)*.03]],.045,.05,i%2?0x5a2a2e:0x6a343a,CLOTH,6);
    B.box(s*.6,1.55,.15,.26,.07,.05,BRASS,CLOTH);
  }
  B.tube([[-.85,2.37,.13],[.85,2.37,.13]],.022,.022,BRASS,METAL,7);
}
function hearthWall(B){fireBreast(B,3.0,4);B.quad([-.6,0,.015],[.6,0,.015],[.6,1.27,.015],[-.6,1.27,.015],0x1c1815,BRICK,'surf',0,[.8,.8,.3,.3]);for(const s of [-1,1])grate(B,s);fireback(B)}
function pan(B,x,y,r,hex){
  B.tube([[x,y,.14],[x,y-.16,.12]],.012,.016,IRON,METAL,5);
  B.cyl(x,y-.16-r,.115,r,.04,hex,METAL,[Math.PI/2,0,0]);B.cyl(x,y-.16-r,.14,r*.8,.012,0x1a1614,METAL,[Math.PI/2,0,0]);
}
function herbs(B,x,y,z,R){
  B.tube([[x,y+.25,z],[x,y,z]],.004,.004,0x5a4a30,0,4);
  for(let i=0;i<9;i++){const a=R()*TAU,r=.03+R()*.08;B.tube([[x,y,z],[x+Math.cos(a)*r,y-.18-R()*.14,z+Math.sin(a)*r]],.005,.022,[0x5a6a34,0x6e7040,0x7a5a38][i%3],CLOTH,4)}
}
function onions(B,x,y,z){B.tube([[x,y+.3,z],[x,y-.3,z]],.006,.006,0x8a7248,0,4);for(let i=0;i<8;i++)B.ball(x+((i%2)-.5)*.08,y-i*.042,z+((i%3)-1)*.03,.05,.045,.05,i%3?0xa86a2a:0x8a3a3a,CLOTH,0,'surf',true)}
function hangingSheet(B,w,top,R){
  const n=12,pt=(i,v)=>{const u=i/n,x=(u-.5)*w*(1+v*.12),fold=Math.sin(u*TAU*3+R.ph)*(.02+v*.06);return [x,top-Math.sin(u*Math.PI)*.16-v*(top-.25)+v*v*Math.sin(u*9)*.04,.09+fold]};
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){const a=j/3,b=(j+1)/3,s=i%2?[.6,.95]:[.95,.6];
    B.quad(pt(i,b),pt(i+1,b),pt(i+1,a),pt(i,a),SHEET,CLOTH,'surf',0,[s[0],s[1],s[1],s[0]])}
  B.tube([[-w/2-.1,top+.05,.07],[w/2+.1,top+.05,.07]],.012,.012,0x8a7248,0,5);
}

const DRESS={
  parlor(B,put,r,R){
    put(B,1.1,2.35,2.95,()=>antlers(B,0,2.55,1.15));
    put(B,1.1,1.35,2.15,()=>{framed(B,-.28,1.75,.45,.56,'face',DARKWOOD,0xffffff,.03);framed(B,.28,1.66,.4,.3,'land',FRAME_GOLD)});
    put(B,1.0,2.2,2.85,()=>rifles(B,0,2.45));
    put(B,.8,1.3,2.1,()=>{B.box(0,1.72,.07,.3,.62,.13,DARKWOOD,GRY,0,.025);B.art('clock',0,1.86,.14,.24,.24);B.box(0,1.52,.14,.14,.2,.01,0x100a05);B.cyl(0,1.52,.15,.05,.01,BRASS,METAL,[Math.PI/2,0,0])});
    put(B,1.3,1.3,2.3,()=>framed(B,0,1.75,.9,.6,'plan',DARKWOOD));
    put(B,1.2,2.35,2.95,()=>antlers(B,0,2.55,.85));
  },
  kitchen(B,put,r,R,F,openings){
    for(let i=0;i<3;i++)put(B,1.5,1.65,2.45,()=>{
      B.tube([[-.7,2.35,.14],[.7,2.35,.14]],.016,.016,IRON,METAL,6);for(const s of [-1,1])B.box(s*.66,2.35,.07,.04,.05,.14,IRON,METAL);
      [[-.5,.17,0x9a5a34],[-.14,.13,0x2a2826],[.17,.2,0x2a2826],[.52,.12,0x9a5a34]].forEach(([x,q,c])=>pan(B,x,2.34,q,c));
    });
    for(let i=0;i<3;i++)put(B,1.0,2.15,2.6,()=>{B.box(0,2.3,.11,1.0,.04,.22,WOOD);for(let j=0;j<4;j++)jar(B,-.36+j*.24,2.32,.11,.07,.14+j%2*.08,[0x7a2a18,0x8a6a1a,0x3a5a24,0x8a8a6a][j]);for(const s of [-1,1])B.box(s*.4,2.22,.07,.04,.14,.12,DARKWOOD)});
  },
  study(B,put,r,R){
    for(let i=0;i<3;i++)put(B,1.3,2.25,2.9,()=>{B.box(0,2.36,.13,1.3,.05,.26,DARKWOOD,GRX);for(const s of [-1,1])B.box(s*.52,2.26,.07,.05,.18,.14,DARKWOOD);books(B,-.62,.6,2.385,.13,.2,.36,R)});
    put(B,1.4,1.3,2.3,()=>framed(B,0,1.78,1.1,.82,'plan',FRAME_GOLD));
    put(B,.9,1.3,2.2,()=>framed(B,0,1.75,.56,.74,'face',FRAME_GOLD));
    put(B,1.1,1.3,2.0,()=>framed(B,0,1.68,.8,.52,'land',DARKWOOD));
    put(B,1.1,2.35,2.95,()=>antlers(B,0,2.55,.85));
    put(B,.5,1.45,1.95,()=>{B.box(0,1.6,.012,.14,.24,.02,DARKWOOD);B.tube([[0,1.6,.02],[0,1.58,.14],[0,1.66,.16]],.012,.012,BRASS,METAL,5);candle(B,0,1.66,.16,.12)});
  },
  bedroom(B,put,r,R){
    put(B,1.9,.75,2.45,()=>fogWindow(B));
    put(B,.75,1.35,2.2,()=>framed(B,0,1.78,.5,.66,'face',FRAME_GOLD,0xffffff,-.05));
    put(B,.75,1.35,2.2,()=>framed(B,0,1.74,.44,.58,'face',DARKWOOD,0xbbaa99,.09));
    put(B,1.2,1.35,2.15,()=>framed(B,0,1.76,.85,.55,'land',FRAME_GOLD));
    put(B,.5,1.45,1.95,()=>{B.box(0,1.62,.012,.14,.24,.02,BRASS,METAL);B.tube([[0,1.6,.02],[0,1.58,.14],[0,1.66,.16]],.012,.012,BRASS,METAL,5);candle(B,0,1.66,.16,.12)});
    put(B,1.0,2.4,2.9,()=>{B.box(0,2.62,.02,.5,.36,.02,CREAM,CLOTH);for(let i=0;i<7;i++)B.box(-.18+i*.06,2.62+(i%2?.02:-.02),.035,.02,.1,.006,0x6a2a2a,CLOTH);framed(B,.42,2.62,.22,.28,'face')});
  },
  nursery(B,put,r,R){
    for(let i=0;i<5;i++){const s=.34+(i%3)*.13,y=1.75+(i*5%3)*.35;put(B,s+.35,y-s/2,y+s/2,()=>B.art('moon',0,y,.008,s,s,0xffffff,i%2===1,(R()-.5)*.5))}
    for(let i=0;i<2;i++)put(B,.75,1.0,1.7,()=>{framed(B,0,1.36,.5,.5,'kid',CREAM,0xffffff,(R()-.5)*.14)});
    put(B,1.9,.75,2.45,()=>fogWindow(B));
    for(let k=0;k<3;k++)put(B,1.5,2.3,2.8,()=>{
      const sag=u=>2.72-Math.sin(u*Math.PI)*.22;
      B.tube(Array.from({length:9},(_,i)=>[-.72+i*.18,sag(i/8),.04]),.005,.005,CREAM,0,4);
      for(let i=0;i<8;i++){const x=-.63+i*.18,y=sag((i+.5)/8);B.tri([x-.065,y,.045],[x,y-.17,.05],[x+.065,y,.045],[0x8a2a2a,0xc0a050,0x3a6a5a,0xc8bca0][i%4],CLOTH)}
    });
    for(let k=0;k<2;k++)put(B,1.1,1.75,2.35,()=>{   // a shelf of staring dolls
      B.box(0,1.9,.11,1.1,.04,.22,CREAM);for(const s of [-1,1])B.box(s*.45,1.82,.07,.04,.14,.12,CREAM);
      for(let i=0;i<4;i++){const x=-.39+i*.26,c=[0x7a2a3a,0x2a4a6a,0x4a5a2a,0x8a7a50][(i+k)%4],tilt=(R()-.5)*.6;
        B.cone(x,2.03,.11,.085,.22,c,CLOTH);B.at(x,2.19,.11,0,()=>{B.ball(0,0,0,.065,.07,.06,0xe0c8ac,0,0,'surf',true);B.ball(0,.035,-.012,.072,.055,.062,[0x3a2414,0x9a7a30,0x1c140e][i%3],CLOTH);
          for(const s of [-1,1])B.ball(s*.022,.002,.056,.012,.012,.006,0x08050a,METAL);if(i===2)B.ball(-.022,.002,.06,.006,.006,.003,0xffffff,0,0,'glow')},0,tilt)}
    });
  },
  trophy(B,put,r,R){
    put(B,1.3,2.2,3.0,()=>deerHead(B,0,2.42));put(B,.9,2.2,2.9,()=>boarHead(B,0,2.5));put(B,1.3,2.2,3.0,()=>deerHead(B,0,2.42));
    put(B,1.3,2.2,2.9,()=>rifles(B,0,2.5));put(B,.9,1.25,2.05,()=>boarHead(B,0,1.68));put(B,1.2,1.3,2.1,()=>antlers(B,0,1.62,1.0));
    put(B,1.2,1.3,2.1,()=>rifles(B,0,1.7));put(B,1.1,2.3,2.95,()=>antlers(B,0,2.52,.9));put(B,.9,1.3,2.2,()=>framed(B,0,1.75,.6,.78,'face',FRAME_GOLD));
  },
  workshop(B,put,r,R){
    for(let k=0;k<2;k++)put(B,1.7,1.1,2.35,()=>{
      B.box(0,1.75,.014,1.65,1.1,.028,0x9a7a4c,PLAIN,0,.004);
      for(const s of [-1,1]){B.box(s*.83,1.75,.03,.05,1.16,.04,DARKWOOD);B.box(0,1.75+s*.57,.03,1.7,.05,.04,DARKWOOD)}
      const P=0x1a120a,z=.031;   // painted outlines; some tools are missing
      const bx=(x,y,w,h,a=0,c=P,d=.004)=>B.box(x,y,z,w,h,d,c,PLAIN,[0,0,a]);
      bx(-.62,1.8,.09,.6);bx(-.62,2.16,.26,.14);
      B.tri([-.45,1.5,z+.003],[-.05,1.62,z+.003],[-.45,1.95,z+.003],P,PLAIN);bx(-.47,2.02,.14,.18,.3);
      bx(.14,1.82,.05,.66);bx(.14,2.17,.3,.07);
      for(let i=0;i<4;i++)bx(.38+i*.09,1.99-i*.03,.035,.26+i*.04);
      B.mesh(unit(new THREE.TorusGeometry(.13,.028,6,16)),.55,1.52,.04,1,1,1,0x6a5030,CLOTH);
      if(k){B.box(-.62,1.79,.052,.04,.56,.03,WOOD,GRY);B.box(-.62,2.13,.06,.22,.1,.04,IRON,METAL)}else{B.box(.14,1.82,.052,.03,.62,.03,WOOD,GRY);B.box(.14,2.17,.055,.27,.045,.035,IRON,METAL)}
      for(const [x,y] of [[-.62,2.1],[-.45,2.02],[.14,2.14],[.55,1.66]])knob(B,x,y,.06,.016);
    });
    for(let k=0;k<2;k++)put(B,1.7,2.4,2.9,()=>{for(const s of [-1,1])B.box(s*.6,2.52,.12,.06,.06,.24,DARKWOOD);for(let i=0;i<5;i++)B.box((R()-.5)*.1,2.57+(i%2)*.05,.05+i*.038,1.6-R()*.3,.045,.035,[PALEWOOD,WOOD,0x9a7448][i%3],GRX)});
    put(B,.9,1.2,2.2,()=>{B.mesh(unit(new THREE.TorusGeometry(.26,.03,6,18)),0,1.75,.06,1,1,1,0x8a7248,CLOTH);B.mesh(unit(new THREE.TorusGeometry(.22,.028,6,18)),.04,1.73,.09,1,1,1,0x7a6238,CLOTH);knob(B,0,2.04,.07,.03)});
    for(let i=0;i<260;i++){const x=lerp(r.x0+.2,r.x1-.2,R()),z=lerp(r.z0+.2,r.z1-.2,R()*R()),c=[0xb89058,0xa07c48,0xc8a468][i%3];B.quad([x,r.y+.006,z],[x-.015,r.y+.006,z+.05],[x+.03,r.y+.006,z+.045],[x+.035,r.y+.006,z+.01],c,CLOTH)}
  },
  attic(B,put,r,R){
    for(let i=0;i<4;i++){R.ph=R()*6;put(B,1.55,.25,2.45,()=>hangingSheet(B,1.25+R()*.2,2.25+R()*.15,R))}
    put(B,.8,1.1,2.2,()=>{B.mesh(unit(new THREE.TorusGeometry(.3,.022,6,18)),0,1.65,.05,1,1,1,IRON,METAL);for(let i=0;i<6;i++){const a=i/6*Math.PI;B.tube([[Math.cos(a)*.3,1.65+Math.sin(a)*.3,.05],[-Math.cos(a)*.3,1.65-Math.sin(a)*.3,.05]],.012,.012,WOOD,GRY,5)}});
    put(B,.9,1.2,2.15,()=>framed(B,0,1.62,.62,.74,'face',FRAME_GOLD,0x777068,.22));
    put(B,.9,0,1.2,()=>{for(let i=0;i<4;i++)B.box(-.24+i*.15,.55,.1+i*.02,.11,1.1-i*.12,.04,[0x4a321c,0x5a4028,0x3a2614][i%3],GRY,[-.12,0,.05*(i%2?1:-1)])});
  },
  cellar(B,put,r,R){
    for(let i=0;i<3;i++)put(B,1.4,1.45,2.2,()=>{for(const y of [1.55,1.98]){B.box(0,y,.13,1.35,.05,.26,0x4a3420,GRX);let x=-.62;while(x<.52){const q=.05+R()*.045,h=.14+R()*.18;jar(B,x+q,y+.025,.13,q,h,[0x6a2a14,0x7a6414,0x344e22,0x4a2432,0x6a7a62][R()*5|0]);x+=q*2+.025+R()*.07}}for(const s of [-1,1])B.box(s*.62,1.75,.04,.06,.75,.08,DARKWOOD)});
    for(let i=0;i<6;i++)put(B,.8,0,2.9,()=>{
      const top=Math.min(r.h,2.6+R()*.6),x=(R()-.5)*.3,x1=x+(R()-.5)*.6,x2=x1+(R()-.5)*.5;
      B.tube([[x,top,-.06],[x1,top*.72,.09],[x2,top*.4,.05],[x2+(R()-.5)*.4,.06,.16],[x2+(R()-.5)*.5,.02,.55]],.075,.018,0x4a3420,GRY,7);
      B.tube([[x1,top*.72,.09],[x1+.35,top*.5,.04],[x1+.3,top*.25,.0]],.035,.006,0x5e4428,GRY,5);
      B.tube([[x2,top*.4,.05],[x2-.32,top*.2,.07],[x2-.36,.0,.3]],.028,.006,0x3a2818,GRY,5);
      for(let k=0;k<5;k++)B.ball((R()-.5)*.6,.04,.1+R()*.2,.06+R()*.07,.04+R()*.05,.06+R()*.06,0x6c675c,STONE);
    });
  },
};

// the shared materials and painted atlas, worth a slice of their own before the first room
export const warmCabinRooms=materialSteps;
export const cabinRoomModel=(room,opts)=>drain(cabinRoomSteps(room,opts));
export function* cabinRoomSteps(room,{openings=[],low=false}={}){
  const r={y:0,h:3,decoys:[],props:[],...room},style=ROOM[r.kind]||ROOM.parlor,group=new THREE.Group();
  const B=new Bag(),R=mulberry32(hashStr('cabin:'+r.kind+':'+(r.id??0))),frames=wallFrames(r);
  const sides=r.kind==='parlor'?['n','e','w']:['n','e','w','s'];
  const floorHoles=openings.filter(o=>o.side==='floor');
  // floor: a grid, darker toward the walls, with real holes
  const grid=(a,b,extra)=>{const n=Math.max(1,Math.round((b-a)/.55)),v=[];for(let i=0;i<=n;i++)v.push(a+(b-a)*i/n);v.push(a+.18,b-.18,...extra.filter(x=>x>a&&x<b));return [...new Set(v)].sort((p,q)=>p-q)};
  const xs=grid(r.x0,r.x1,floorHoles.flatMap(h=>[h.x0,h.x1])),zs=grid(r.z0,r.z1,floorHoles.flatMap(h=>[h.z0,h.z1]));
  const shade=(x,z)=>.5+.5*smoothstep(0,.75,Math.min(x-r.x0,r.x1-x,z-r.z0,r.z1-z));
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
    const a=xs[i],b=xs[i+1],c=zs[j],d=zs[j+1],mx=(a+b)/2,mz=(c+d)/2;
    if(floorHoles.some(h=>mx>h.x0&&mx<h.x1&&mz>h.z0&&mz<h.z1))continue;
    B.quad([a,r.y,c],[a,r.y,d],[b,r.y,d],[b,r.y,c],style.floor[1],style.floor[0],'surf',0,[shade(a,c),shade(a,d),shade(b,d),shade(b,c)]);
  }
  yield;
  for(const s of sides)buildWall(B,r,s,frames[s],openings,style);
  // the parlor's fourth wall lines the inside of the cabin model's front, so all four are the same logs
  if(r.kind==='parlor'){
    const front=[{side:'s',at:CABIN.doorX,width:CABIN.doorW,height:CABIN.doorH,y:r.y},...[1,3].map(at=>({side:'s',at,width:1,height:1.1,y:r.y+.95}))];
    buildWall(B,r,'s',frames.s,front,style);
  }
  yield;
  // ceiling and beams
  const top=r.y+r.h,W=r.x1-r.x0,D=r.z1-r.z0,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,alongX=W<=D;
  B.quad([r.x0,top,r.z0],[r.x1,top,r.z0],[r.x1,top,r.z1],[r.x0,top,r.z1],style.ceil[1],style.ceil[0],'surf',0,[.7,.7,.7,.7]);
  const span=alongX?D:W,nb=Math.max(2,Math.round(span/1.7));
  for(let i=0;i<nb;i++){
    const t=(alongX?r.z0:r.x0)+(i+.5)*span/nb;
    if(alongX)B.box(cx,top-.09,t,W,.18,.17,style.beam,GRX,0,.03);else B.box(t,top-.09,cz,.17,.18,D,style.beam,GRZ,0,.03);
  }
  if(r.kind==='attic'){   // rafters pitching up from the walls, and a ridge
    const half=(alongX?W:D)/2,len=Math.min(1.5,half),a=Math.atan2(.6,len);
    for(let i=0;i<=nb*2;i++){
      const t=(alongX?r.z0:r.x0)+.1+i*(span-.2)/(nb*2);
      for(const s of [-1,1]){
        const u=s*(half-len/2);
        if(alongX){B.box(cx+u,top-.36,t,Math.hypot(len,.6),.1,.11,style.beam,GRX,[0,0,-s*a],.02);B.box(cx+s*(half-.05),top-.82,t,.09,.3,.11,style.beam,GRY)}
        else{B.box(t,top-.36,cz+u,.11,.1,Math.hypot(len,.6),style.beam,GRZ,[s*a,0,0],.02);B.box(t,top-.82,cz+s*(half-.05),.11,.3,.09,style.beam,GRY)}
      }
    }
    for(const [x,z] of [[r.x0,r.z0],[r.x1,r.z0],[r.x1,r.z1],[r.x0,r.z1]])webAt(B,x<cx?x+.02:x-.02,top-.6,z<cz?z+.02:z-.02,.8,x>cx,x<cx?(z<cz?-.6:.6):(z<cz?.6:-.6));
  }else for(const [x,z] of [[r.x0,r.z0],[r.x1,r.z0]])if(R()<.8)webAt(B,x<cx?x+.02:x-.02,top-.2,z+.05,.5+R()*.3,x>cx,x<cx?-.6:.6);
  if(r.kind==='kitchen')for(let i=0;i<9;i++){const t=(R()-.5)*(W-1.4),z=(alongX?r.z0:cz)+(alongX?(1+(i%nb))*span/nb-span/nb/2:(R()-.5)*(D-1.4));
    if(i%3)herbs(B,cx+t,top-.45,z,R);else onions(B,cx+t,top-.5,z)}
  // a parlor hearth where the chimney stands, and the shuttered side windows
  if(r.kind==='parlor'){
    const busy=(side,z,reach)=>openings.some(o=>o.side===side&&Math.abs(o.at-z)<reach)||[...r.decoys,...r.props].some(p=>Math.abs(p.x-(side==='w'?r.x0:r.x1))<.9&&Math.abs(p.z-z)<reach);
    if(!busy('w',-5.3,1.7)){B.at(r.x0,r.y,-5.3,Math.PI/2,()=>hearthWall(B));B.at(r.x0,r.y+.1,-5.3,Math.PI/2,()=>B.at(0,0,.27,0,()=>flames(B)));
      (r.decoys=[...r.decoys,{x:r.x0,z:-5.3}])}
    for(const [side,x,ry] of [['w',r.x0,Math.PI/2],['e',r.x1,-Math.PI/2]])if(!busy(side,-3.6,1.25)){B.at(x,r.y,-3.6,ry,()=>shutterWindow(B));r.decoys=[...r.decoys,{x,z:-3.6}]}
  }
  yield;
  const dresser=allocator(r,frames,openings,sides);
  if(!low)DRESS[r.kind]?.(B,dresser,r,R,frames,openings);
  yield;
  // flat dressing on the floor
  if(r.kind==='parlor'||r.kind==='trophy'||r.kind==='bedroom'||r.kind==='nursery'){
    const x=cx,z=cz,y=r.y;
    if(!floorHoles.some(h=>h.x0<x+1.4&&h.x1>x-1.4&&h.z0<z+1.2&&h.z1>z-1.2)){
      if(r.kind==='trophy'){   // a bear skin
        B.ball(x,y+.02,z,.7,.035,.95,0x3a2414,FUR,0,'surf',true);for(const [a,b,t] of [[-.75,-.6,.7],[.75,-.6,-.7],[-.7,.7,-.7],[.7,.7,.7]])B.ball(x+a,y+.015,z+b,.42,.022,.15,0x3a2414,FUR,[0,t,0],'surf',true);
        B.ball(x,y+.09,z+1.02,.19,.1,.2,0x34200f,FUR,0,'surf',true);B.ball(x,y+.08,z+1.22,.09,.055,.09,0x6a4a2c,FUR);for(const k of [-1,1]){B.ball(x+k*.13,y+.17,z+.95,.05,.05,.03,0x2a180c,FUR);B.ball(x+k*.07,y+.14,z+1.17,.018,.014,.012,0x080402,METAL)}
      }else{
        if(r.kind==='parlor')for(let i=0;i<9;i++){const k=1-i*.107,n=28,c=[0x6a2a1e,0x2e3a34,0xa08452][i%3],yy=y+.006+i*.0009;   // braided oval
          for(let j=0;j<n;j++){const a=j/n*TAU,b=(j+1)/n*TAU;B.tri([x,yy,z],[x+Math.cos(b)*1.25*k,yy,z+Math.sin(b)*.9*k],[x+Math.cos(a)*1.25*k,yy,z+Math.sin(a)*.9*k],i%2?c:c+0x0a0804,CLOTH)}}
        else{
          const flat=(w,d,dy,c)=>B.quad([x-w,y+dy,z-d],[x-w,y+dy,z+d],[x+w,y+dy,z+d],[x+w,y+dy,z-d],c,CLOTH);
          if(r.kind==='bedroom'){flat(1.4,.95,.006,0x4a1c24);flat(1.26,.81,.0075,0x9a8a68);flat(1.18,.73,.009,0x3a2a34);
            for(let i=-2;i<=2;i++)for(const [k,dy,c] of [[.22,.0105,0x7a3a44],[.09,.012,0xa89470]])B.quad([x+i*.44-k,y+dy,z],[x+i*.44,y+dy,z+k*2],[x+i*.44+k,y+dy,z],[x+i*.44,y+dy,z-k*2],c,CLOTH)}
          else{flat(1.2,1.2,.006,0x263a5c);flat(1.08,1.08,.0075,0x2e4a6a);   // a star mat
            for(let i=0;i<5;i++){const a=i/5*TAU,p=(r2,o)=>[x+Math.sin(a+o)*r2,y+.009,z+Math.cos(a+o)*r2];B.tri([x,y+.009,z],p(.38,-.63),p(.9,0),0xbfa850,CLOTH);B.tri([x,y+.009,z],p(.9,0),p(.38,.63),0xa89040,CLOTH)}}
        }
      }
    }
  }
  if(r.kind==='cellar')for(let i=0;i<40;i++){const x=lerp(r.x0+.15,r.x1-.15,R()),z=lerp(r.z0+.15,r.z1-.15,R());B.ball(x,r.y+.01,z,.03+R()*.07,.015+R()*.03,.03+R()*.06,0x5e574a,STONE,[0,R()*6,0])}
  yield;
  B.group(group);
  yield;
  // oil lamps hanging on chains, one per light
  const lamps=(r.lights?.length?r.lights:[[cx,r.y+2.35,cz]]).map(([x,y,z])=>[x,clamp(y,r.y+2.05,top-.3),z]);
  const hung=part(group,b=>{for(const [x,y,z] of lamps){
    b.tube([[x,y+.12,z],[x,top,z]],.007,.007,IRON,METAL,4);b.cyl(x,top-.012,z,.07,.024,IRON,METAL);
    oilLamp(b,x,y-.24,z);
    for(let i=0;i<3;i++){const a=i/3*TAU;b.tube([[x+Math.cos(a)*.085,y-.22,z+Math.sin(a)*.085],[x,y+.13,z]],.004,.004,IRON,METAL,4)}
    b.cyl(x,y-.245,z,.1,.014,IRON,METAL);
  }});
  group.userData.lamps=lamps;
  return finish(group,(t=0,shake=0)=>{hung.position.x=Math.sin(t*23)*.012*shake;hung.position.z=Math.sin(t*17)*.009*shake},['shake']);
}

/* ---------------------------------------------------------------- the storm hatch out of the cellar */
export const cabinHatchModel=()=>drain(cabinHatchSteps());
export function* cabinHatchSteps(){
  const group=new THREE.Group(),still=new Bag(),R=mulberry32(19);
  const {front,top,rise,width:w}=HATCH,n=8,tread=(front-top)/n,riser=rise/n;
  for(let i=0;i<n;i++){
    const z=front-(i+.5)*tread,y=(i+1)*riser;
    still.box(0,(y-riser)/2,z,w,Math.max(.001,y-riser),tread,0x59544a,STONE,0,.008);
    still.box((R()-.5)*.03,y-riser/2,z+.015,w+.04,riser-.008,tread+.04,[0x7a746a,0x6e695f,0x827a6c][i%3],STONE,[0,(R()-.5)*.02,0],.035);
  }
  still.box(0,rise/2,top/2,w,rise,top,0x59544a,STONE,0,.02);
  // doors lie in a plane sloping from the lower lintel (z1,y0) back to the wall (y1)
  const z1=1.4,y0=1.78,y1=2.78,L=Math.hypot(z1-.04,y1-y0),tilt=-Math.atan2(z1-.04,y1-y0);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)for(let k=0;k<2;k++){
      const z=z1-.12-i*.25+(k?.01:0),h=Math.min(2.7,y0+(z1-z)*(y1-y0)/(z1-.04)-.08);
      if(k)continue;
      still.box(s*(w/2+.14),h/2,z-.0,.26,h,.245,[0x6c675c,0x77716a,0x625d53][(i+(s>0))%3],STONE,[0,(R()-.5)*.05,0],.04);
    }
    still.at(s*(w/2+.06),(y0+y1)/2,(z1+.04)/2,0,()=>still.box(0,0,0,.16,L+.12,.16,DARKWOOD,GRY,0,.03),tilt);
  }
  still.box(0,y1+.07,.07,w+.3,.16,.16,DARKWOOD,GRX,0,.03);still.box(0,y0-.07,z1+.01,w+.3,.14,.14,DARKWOOD,GRX,0,.03);
  yield;
  yield* still.groupSteps(group);
  const slope=new THREE.Group();slope.position.set(0,(y0+y1)/2,(z1+.04)/2);slope.rotation.x=tilt;group.add(slope);
  const hw=w/2-.02;
  const sky=part(slope,b=>{b.quad([-hw,-L/2,-.07],[hw,-L/2,-.07],[hw,L/2,-.07],[-hw,L/2,-.07],0x9ab4d8,0,'glow');
    for(let i=0;i<7;i++){const x=-hw+.1+i*(2*hw-.2)/6;b.tri([x-.14,-L/2,-.065],[x+.14,-L/2,-.065],[x,-L/2+.3+(i*5%4)*.11,-.065],0x0c1610,0,'glow')}});
  yield;
  const doors=[-1,1].map(s=>{const g=new THREE.Group();g.position.x=s*hw;slope.add(g);part(g,b=>{
    for(let i=0;i<4;i++){const pw=hw/4;b.box(-s*(i+.5)*pw,0,0,pw-.016,L-.04,.05,i%2?0x54381f:0x462e18,GRY,0,.008)}
    for(const v of [-.34,.34]){b.box(-s*hw/2,v*L,.035,hw-.05,.11,.025,0x33210f,GRX);b.box(-s*.22,v*L,.052,.42,.05,.012,IRON,METAL);b.cyl(0,v*L,.03,.025,.18,IRON,METAL)}
    for(const x of [.1,.28,.5])for(const v of [-.34,.34])knob(b,-s*x,v*L,.064,.016);
    b.mesh(unit(new THREE.TorusGeometry(.065,.012,6,14)),-s*(hw-.12),-.12,.05,1,1,1,IRON,METAL);
  });return g});
  yield;
  // daylight between the planks, and shafts of it falling into the dust
  const light=part(slope,b=>{
    for(let i=-3;i<=3;i++){const x=i*hw/4;b.box(x,0,-.02,.014,L-.06,.004,0xdcecff,PLAIN,0,0,'glow')}
    b.box(0,L/2-.012,-.01,2*hw,.02,.004,0xdcecff,PLAIN,0,0,'glow');
  });
  yield;
  const shafts=part(group,b=>{for(const [x,k] of [[-.34,.6],[0,1],[.34,.75]])for(const dx of [-.01,.01])
    b.quad([x+dx-.012,y1-.25,.3],[x+dx+.012,y1-.25,.3],[x*1.25+dx+.09*k,rise*.4,1.9],[x*1.25+dx-.09*k,rise*.4,1.9],0x3a4c68,0,'haze',0,[.8,.8,0,0])});
  const by=(y0+y1)/2-.12,bz=(z1+.04)/2+.14;
  const bar=part(group,b=>b.at(0,0,0,0,()=>{b.box(0,0,0,w-.02,.13,.09,0x6a4a28,GRX,0,.025);for(const s of [-1,1])b.box(s*.45,0,.01,.09,.15,.1,IRON,METAL)},tilt),0,by,bz);
  yield;
  const irons=new Bag();for(const s of [-1,1])irons.at(s*(w/2-.02),by,bz-.02,0,()=>{irons.box(0,-.08,.02,.07,.05,.13,IRON,METAL);irons.box(0,-.03,.085,.07,.14,.025,IRON,METAL)},tilt);irons.group(group);
  group.userData.trigger={x:0,y:by,z:bz+.05};group.userData.hatch=HATCH;
  return finish(group,(t=0,b=0,o=0)=>{
    const lift=smoothstep(0,.35,b),slide=smoothstep(.35,1,b);
    bar.position.set(slide*1.25,by+lift*.1-slide*slide*(by-.35),bz+lift*.08+slide*.25);bar.rotation.z=-slide*1.45;
    const u=smoothstep(0,1,o);
    doors.forEach((d,i)=>d.rotation.y=(i?1:-1)*u*1.75);
    sky.visible=o>.001;light.visible=o<.15;
    if(b<1&&o<=0){const j=Math.sin(t*31)*.004*(b>0&&b<.3?1:0);doors.forEach((d,i)=>d.position.z=j*(i?1:-1))}
  },['bar','open']);
}
