// The Neon Run's scenery: a painted vault that never ends, a floor like black glass, the lit track, and three places to ride through on the way to the
// big hall: a city that never closes, a jungle that glows, and open space. All of it follows the course (neonCourse) and moves to the music.
//   buildSets({group,C,seed,low,own}) -> {update(t,{s,beat}), fogAt(s)}
import * as THREE from 'three';
import {clamp,smoothstep} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {HASH21,VNOISE2} from '../lib/glsl.js';
import {canvasArt} from '../assets/carnival-kit.js';
import {neonArchModel,neonFloraGeometry,blacklight,NEON_INK} from '../assets/neon-kit.js';

const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const ARCHES=[NEON_INK.pink,NEON_INK.cyan,NEON_INK.lime,NEON_INK.amber,NEON_INK.violet],ARCH0=10,ARCH=13;
// where each place ends, as a share of the way to the big hall
const CITY=0.33,JUNGLE=0.67;
const FOG=[[0x1a0630],[0x04222a],[0x0a0a34],[0x2a0618]].map(([c])=>new THREE.Color(c));
/** The share of each place at s: [city, jungle, space, hall]. */
export const placeAt=(s,stop)=>{const u=s/stop,a=1-smoothstep(CITY-0.035,CITY+0.035,u),b=smoothstep(CITY-0.035,CITY+0.035,u)*(1-smoothstep(JUNGLE-0.035,JUNGLE+0.035,u)),d=smoothstep(stop-9,stop-2,s);return [a,b,Math.max(0,1-a-b)*(1-d),d]};
const PLACE=`uniform float uStop;
vec4 place(float s){float u=s/uStop,a=1.-smoothstep(${CITY-0.035},${CITY+0.035},u),b=smoothstep(${CITY-0.035},${CITY+0.035},u)*(1.-smoothstep(${JUNGLE-0.035},${JUNGLE+0.035},u)),d=smoothstep(uStop-9.,uStop-2.,s);return vec4(a,b,max(0.,1.-a-b)*(1.-d),d);}
vec3 ink(vec4 p,vec3 a,vec3 b,vec3 c,vec3 d){return a*p.x+b*p.y+c*p.z+d*p.w;}
vec3 fogInk(vec4 p){return ink(p,vec3(.055,.012,.12),vec3(.008,.075,.09),vec3(.018,.018,.13),vec3(.11,.014,.05));}`;

export function buildSets({group,C,seed,low,own}){
  const {curve,L,stop}=C,dice=mulberry32(seed^0x51ed),u={uT:{value:0},uS:{value:0},uBeat:{value:0},uStop:{value:stop},uL:{value:L}};
  // the course sampled finely, and run on a little past both ends
  const N=Math.ceil(L/0.9),ext=9,row=[];for(let i=-ext;i<=N+ext;i++){const k=clamp(i,0,N),p=curve.getPointAt(k/N),t=curve.getTangentAt(k/N);if(i!==k)p.addScaledVector(t,(i-k)*L/N);row.push({p,t,r:new THREE.Vector3(-t.z,0,t.x).normalize(),s:i*L/N})}
  const at=(s,off,y=0)=>{const k=clamp(s/L,0,1),p=curve.getPointAt(k),t=curve.getTangentAt(k),r=new THREE.Vector3(-t.z,0,t.x).normalize();return {p:new THREE.Vector3(p.x+r.x*off,y,p.z+r.z*off),t,r}};
  /** A sheet swept along the course: shape is [[off, y], ...]. a.x is meters along, a.y meters round from the first point. */
  const sweep=(shape,mat,a=0,b=row.length)=>{
    const pos=[],uv=[],idx=[],rows=row.slice(a,b),m=shape.length;let arc=0;const arcs=shape.map((q,i)=>i?arc+=Math.hypot(q[0]-shape[i-1][0],q[1]-shape[i-1][1]):0);
    rows.forEach((w,i)=>shape.forEach((q,j)=>{pos.push(w.p.x+w.r.x*q[0],q[1],w.p.z+w.r.z*q[0]);uv.push(w.s,arcs[j]);if(i&&j){const k=i*m+j;idx.push(k,k-1,k-m,k-1,k-m-1,k-m)}}));
    const g=own(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.userData.noAO=true;group.add(mesh);return {mesh,len:arc}};
  const paint=(frag,o={})=>own(new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,fog:false,...o,vertexShader:'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'varying vec2 vU;varying vec3 vW;uniform float uT,uS,uBeat,uL;\n'+HASH21+VNOISE2+PLACE+'float haze(){float d=distance(vW,cameraPosition);return 1.-exp(-d*d*.0009);}\n'+frag}));

  // ---- the vault: sky, and what stands on the horizon in each place ----------------------------------------------------------------------
  const arc=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI;arc.push([-Math.cos(a)*(10+0.6*Math.sin(a)),Math.pow(Math.sin(a),0.62)*8.2])}
  const vaultLen=arc.reduce((n,q,i)=>i?n+Math.hypot(q[0]-arc[i-1][0],q[1]-arc[i-1][1]):0,0);
  const sky=paint(`
    float fbm(vec2 p){return vnoise2(p)*.5+vnoise2(p*2.1+5.)*.28+vnoise2(p*4.4+9.)*.15+vnoise2(p*9.)*.07;}
    float star(vec2 p,float k){vec2 i=floor(p),f=fract(p)-.5;float h=hash21(i);vec2 o=(vec2(hash21(i+3.),hash21(i+8.))-.5)*.6;return step(k,h)*smoothstep(.13,.0,length(f-o))*(.55+.45*sin(uT*(1.+h*4.)+h*60.));}
    void main(){
      vec4 z=place(vU.x);float side=vU.y<${(vaultLen/2).toFixed(2)}?0.:1.,y=vW.y,h=y/8.2;vec2 p=vec2(vU.x,vU.y);
      float n=fbm(p*vec2(.11,.16)+vec2(uT*.012,0.)),n2=fbm(p*vec2(.2,.26)+vec2(-uT*.02,4.)+n*1.6);
      vec3 top=ink(z,vec3(.02,.008,.07),vec3(.0,.022,.045),vec3(.008,.008,.045),vec3(.05,.004,.03)),low=ink(z,vec3(.42,.05,.36),vec3(.02,.30,.27),vec3(.10,.09,.42),vec3(.5,.05,.12));
      vec3 c=mix(low,top,smoothstep(.0,.55,h+n*.16-.05));
      c+=ink(z,vec3(.55,.10,.62),vec3(.04,.62,.42),vec3(.30,.16,.95),vec3(.85,.10,.28))*pow(smoothstep(.42,.86,n2),2.)*.62*smoothstep(.05,.4,h);
      c+=ink(z,vec3(.08,.22,.6),vec3(.35,.6,.08),vec3(.85,.14,.55),vec3(.5,.1,.7))*pow(smoothstep(.5,.92,n),2.)*.55;
      c+=vec3(.9,.95,1.)*(star(p*1.15,.80)*.9+star(p*2.3+7.,.88)*.6)*smoothstep(.16,.5,h)*(1.-.55*z.y);
      // city: two rows of towers with their lights on
      for(int k=0;k<2;k++){float f=float(k),w=2.1-f*.7,i=floor(vU.x/w+f*.37+side*11.),b=hash21(vec2(i,3.+f+side*7.)),H=(1.5+3.9*b*b)*(1.-.34*f),x=fract(vU.x/w+f*.37+side*11.);
        float in_=step(y,H)*step(.05,x)*step(x,.95)*z.x;vec2 g=vec2(x*w*3.2,y*3.4),q=fract(g);float lit=step(.52,hash21(floor(g)+i*3.1+f*17.))*step(.22,q.x)*step(q.x,.8)*step(.25,q.y)*step(q.y,.78);
        vec3 hue=mix(vec3(1.,.72,.32),mix(vec3(.3,.9,1.),vec3(1.,.3,.85),step(.5,hash21(vec2(i,9.)))),step(.45,hash21(vec2(i,5.))));
        vec3 body=mix(vec3(.022,.012,.06),vec3(.05,.018,.09),f)+hue*lit*(.62-.2*f)*(.8+.2*sin(uT*3.*step(.93,hash21(floor(g)))+i));body+=hue*(smoothstep(.09,.0,abs(y-H))+.35*smoothstep(.045,.0,min(x-.05,.95-x)*w))*(.9+.8*uBeat*step(.6,b));c=mix(c,body,in_);}
      // jungle: trunks, hanging leaves, and things that blink
      {float x=vU.x*.62+vnoise2(vec2(y*.6,side*4.+floor(vU.x*.3)))*.5,i=floor(x),f=abs(fract(x)-.5),w=.10+.13*hash21(vec2(i,2.+side))+.12*smoothstep(1.4,.0,y);float tr=smoothstep(w,w-.03,f)*z.y;vec3 bark=vec3(.006,.035,.04)+vec3(.05,.95,.6)*pow(max(0.,1.-abs(f-w)/.05),2.)*.42+vec3(.1,.9,.7)*step(.82,hash21(floor(vec2(x*7.,y*5.))))*.35;c=mix(c,bark,tr);
        float leaf=smoothstep(.1,.0,(8.2-y)-1.3-2.1*vnoise2(vec2(vU.x*1.1,side*7.))-.5*vnoise2(vec2(vU.x*5.,2.)))*z.y;c=mix(c,vec3(.004,.05,.045)+vec3(.1,.9,.5)*.2*vnoise2(vec2(vU.x*9.,y*4.)),leaf*.92);
        vec2 e=vec2(vU.x*.7,y*1.1),ei=floor(e),ef=fract(e)-.5;float eh=hash21(ei+side*31.);float blink=step(.12,fract(uT*.21+eh*7.));c+=z.y*step(.84,eh)*blink*step(1.,ei.y)*step(ei.y,3.)*vec3(1.2,1.,.2)*(smoothstep(.085,.05,length(ef-vec2(.13,0.)))+smoothstep(.085,.05,length(ef+vec2(.13,0.))));}
      // the horizon burns, and brightens with the beat
      c+=low*exp(-y*1.1)*(.7+.9*uBeat);
      c=mix(c,fogInk(z)*1.6,haze()*.8);gl_FragColor=vec4(c,1.);${OUT}}`);sweep(arc,sky);
  // both ends are closed with the same sky
  for(const w of [row[0],row.at(-1)]){const pos=[],uv=[],idx=[],n=24;for(let j=0;j<=8;j++)for(let i=0;i<=n;i++){const x=-10.6+21.2*i/n,y=8.3*j/8;pos.push(w.p.x+w.r.x*x,y,w.p.z+w.r.z*x);uv.push(w.s+x+10,2+y);if(i&&j){const k=j*(n+1)+i;idx.push(k,k-1,k-n-1,k-1,k-n-2,k-n-1)}}
    const g=own(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);const m=new THREE.Mesh(g,sky);m.frustumCulled=false;m.userData.noAO=true;group.add(m)}

  // ---- the floor: black glass with a grid in it, holding the light of everything over it ------------------------------------------------------
  sweep([[-10.1,0],[-6,0],[-3,0],[0,0],[3,0],[6,0],[10.1,0]],paint(`
    void main(){float x=vU.y-10.1,s=vU.x;vec4 z=place(s);vec2 g=abs(fract(vec2(x,s)+.5)-.5);vec2 fw=fwidth(vec2(x,s))+.006;float far=1.-haze();
      vec3 hue=ink(z,vec3(1.,.16,.8),vec3(.1,1.,.6),vec3(.32,.4,1.),vec3(1.,.14,.3));
      float line=max(smoothstep(fw.x*1.6+.012,.0,g.x),smoothstep(fw.y*1.6+.012,.0,g.y)),wave=exp(-abs(mod(s-uT*11.+abs(x)*.5,26.)-13.)*.75);
      float n=vnoise2(vec2(x*.7,s*.45))*.6+vnoise2(vec2(x*2.,s*1.1+uT*.1))*.4;
      vec3 c=ink(z,vec3(.012,.004,.03),vec3(.0,.014,.02),vec3(.004,.004,.026),vec3(.03,.002,.012))+hue*line*(.10+.75*wave+.16*uBeat);
      float b=abs(abs(x)-2.05);c+=(x<0.?vec3(.16,.95,1.):vec3(1.,.2,.84))*(exp(-b*2.3)*.22+exp(-b*9.)*.35)*(.75+.5*n);
      float a=mod(s-${ARCH0}.+${ARCH/2},${ARCH}.)-${ARCH/2},k=mod(floor((s-${ARCH0}.+${ARCH/2})/${ARCH}.),5.);vec3 ac=k<1.?vec3(1.,.2,.84):k<2.?vec3(.16,.95,1.):k<3.?vec3(.7,1.,.16):k<4.?vec3(1.,.62,.16):vec3(.54,.35,1.);
      c+=ac*exp(-a*a*1.6)*(.12+.26*exp(-abs(abs(x)-2.7)*1.7))*step(s,uStop-3.)*step(${ARCH0-2}.,s);
      c+=hue*exp(-(10.1-abs(x))*.8)*(.3+.3*uBeat);
      c=mix(c,fogInk(z)*1.5,(1.-far)*.85);gl_FragColor=vec4(c,1.);${OUT}}`));
  // the track itself: a lit runway between two rails, arrows running on ahead
  sweep([[-1.02,0.03],[0,0.03],[1.02,0.03]],paint(`
    void main(){float x=vU.y-1.02,s=vU.x;vec4 z=place(s);float v=fract((s-abs(x)*.62-uT*2.6)*.4),ar=smoothstep(.0,.03,v)*smoothstep(.17,.13,v)*step(abs(x),.36)*step(.05,abs(x)+.05);
      float tie=smoothstep(.09,.05,abs(fract(s/1.1)-.5)*1.1);vec3 c=vec3(.012,.008,.03)+vec3(.05,.035,.12)*tie+ink(z,vec3(1.,.25,.85),vec3(.35,1.,.5),vec3(.4,.6,1.),vec3(1.,.3,.35))*ar*(.55+.8*uBeat);
      c+=vec3(.42,.3,1.)*smoothstep(.05,.0,abs(abs(x)-.96))*.9;c=mix(c,fogInk(z)*1.5,haze()*.85);gl_FragColor=vec4(c,1.);${OUT}}`));
  // the walls of the run: smoked panels with light sliding along inside them
  for(const d of [-1,1])sweep([[d*2.3,0],[d*2.12,0.3],[d*2.05,0.72],[d*2.16,0.78]],paint(`
    void main(){float s=vU.x,y=vU.y;vec4 z=place(s);vec3 hue=${d<0?'vec3(.16,.95,1.)':'vec3(1.,.2,.84)'};float seam=smoothstep(.03,.0,abs(fract(s/2.2)-.5)*2.2-.0);
      float run=exp(-abs(fract(s*.09-uT*.42)-.5)*13.),bar=smoothstep(.05,.02,abs(y-.42));vec3 c=vec3(.03,.018,.07)*(1.+y)+hue*bar*(.12+1.1*run)+hue*seam*.05+hue*smoothstep(.55,.8,y)*.22;
      c=mix(c,fogInk(z)*1.5,haze()*.85);gl_FragColor=vec4(c,1.);${OUT}}`));
  const tube=(off,y,r,col)=>{const pts=[];for(let s=0;s<=L;s+=1.4)pts.push(at(s,off,y).p);const m=new THREE.Mesh(own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),Math.ceil(L*0.8),r,6,false)),own(new THREE.MeshBasicMaterial({color:col,toneMapped:false})));m.userData.noAO=true;group.add(m);return m};
  tube(-2.1,0.81,0.032,NEON_INK.cyan);tube(2.1,0.81,0.032,NEON_INK.pink);for(const s of [-1,1])tube(s*0.62,0.075,0.035,0x8f94c4);

  // ---- arches: each one flares as you go under it ----------------------------------------------------------------------------------------
  const arches=[];for(let s=ARCH0,i=0;s<stop-4;s+=ARCH,i++){const c=ARCHES[i%5],m=neonArchModel({color:c}),q=at(s,0);m.position.copy(q.p);m.lookAt(q.p.clone().add(q.t));own(m.userData.tube.material);group.add(m);arches.push({s,m:m.userData.tube.material,c:new THREE.Color(c)})}

  // ---- what grows and stands beside the track: small things near, tall things at the back, nothing in front of a target ------------------------
  const plant={mushroom:[],fern:[],pod:[],crystal:[],spire:[],rock:[],lamp:[]},clear=(s,off,r)=>C.targets.every(t=>Math.abs(t.s-s)>r||Math.abs(t.side*t.off-off)>r)&&Math.hypot(s-C.alien.s,off-C.alien.side*C.alien.off)>3.4&&s<L-6;
  const put=(k,s,off,size,y=0,tilt=0)=>plant[k].push({s,off,size,y,ry:dice()*6.28,tilt,c:0.75+dice()*0.5});
  for(let s=2;s<L-6;s+=low?1.15:0.62)for(const d of [-1,1]){
    const w=placeAt(s,stop),r=dice(),back=d*(8.3+dice()*1.3),near=d*(2.75+dice()*4.8),ss=s+(dice()-0.5);
    if(r<w[1]){const k=dice();put(k<0.45?'fern':k<0.8?'mushroom':'pod',ss,back,1.4+dice()*1.7);if(clear(ss,near,0.85)&&dice()<0.62)put(dice()<0.55?'fern':'mushroom',ss,near,0.24+dice()*0.36)}
    else if(r<w[1]+w[2]+w[3]){if(dice()<0.62)put('crystal',ss,back,1.1+dice()*1.9,0,0.12);if(clear(ss,near,0.85)&&dice()<0.3)put('crystal',ss,near,0.26+dice()*0.34);if(w[2]>0.5&&dice()<0.2)put('rock',ss,d*(4.4+dice()*4.6),0.5+dice()*1.4,3.7+dice()*2.6,0.6)}
    else{if(dice()<0.13)put('spire',ss,back,2+dice()*2);if(clear(ss,near,0.8)&&dice()<0.13)put('lamp',ss,near,0.7+dice()*0.25)}
  }
  const mat=blacklight(0.5),glass=blacklight(0.2,{roughness:0.12,metalness:0.25,rim:2.4}),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),col=new THREE.Color();
  for(const [k,list] of Object.entries(plant)){if(!list.length)continue;const g=neonFloraGeometry(k);
    // in runs along the course, so what is behind you or round the bend is not drawn
    for(let a=0;a<L;a+=30){const mine=list.filter(q=>q.s>=a&&q.s<a+30);if(!mine.length)continue;const im=new THREE.InstancedMesh(g,k==='crystal'?glass:mat,mine.length);im.userData.noAO=true;
      mine.forEach((q,i)=>{const w=at(q.s,q.off,q.y).p;im.setMatrixAt(i,m4.compose(w,q4.setFromEuler(e.set(q.tilt*(q.c-1),q.ry,q.tilt*(q.c-1)*1.7)),sc.setScalar(q.size)));im.setColorAt(i,col.setScalar(q.c))});im.computeBoundingSphere();group.add(im)}}
  // ---- the city's signs, on poles, leaning over the wall --------------------------------------------------------------------------------------
  const WORDS=[['ZORP','NOODLES'],['MOONWASH','24 HOURS'],['ORBIT','HOTEL'],['EAT','(PLEASE)'],['GLORBO\'S','PAWN & LOAN'],['NO','GRAVITY'],['LOST','ASTRONAUTS'],['TELEPORT','BACK SOON']],INKS=['#ff3ad6','#2af0ff','#b6ff2a','#ffa22a'];
  for(let i=0,s=14;s<stop*CITY;s+=9.5,i++){const w=WORDS[i%WORDS.length],a=INKS[i%4],b=INKS[(i+1)%4],d=i%2?1:-1;
    const art=canvasArt(384,288,(g,W,H)=>{g.fillStyle='#0a0418';g.fillRect(0,0,W,H);g.strokeStyle=a;g.lineWidth=7;g.shadowColor=a;g.shadowBlur=22;g.beginPath();g.roundRect(20,20,W-40,H-40,26);g.stroke();g.textAlign='center';g.textBaseline='middle';
      for(const [t,y,z,c] of [[w[0],H*0.4,86,a],[w[1],H*0.71,44,b]]){let f=z;g.font='900 '+f+'px "Trebuchet MS",sans-serif';const m=g.measureText(t).width;if(m>W-84)f*=(W-84)/m;g.font='900 '+f+'px "Trebuchet MS",sans-serif';g.shadowColor=g.fillStyle=c;g.shadowBlur=26;g.fillText(t,W/2,y);g.shadowBlur=0;g.fillStyle='rgba(255,255,255,.75)';g.fillText(t,W/2,y)}});
    own(art.tex);const q=at(s,d*7.9,3.5+dice()*1.1),m=new THREE.Mesh(own(new THREE.PlaneGeometry(2.5,1.88)),own(new THREE.MeshBasicMaterial({map:art.tex,toneMapped:false,side:THREE.DoubleSide})));m.position.copy(q.p);m.lookAt(at(Math.max(0,s-7),0,2).p);group.add(m)}
  // ---- worlds hung in the dark, big and slow ----------------------------------------------------------------------------------------------
  const worlds=[];[[0.52,1,6.3,5.6,1.0,[0.1,0.9,0.7],[0.7,1,0.2],0],[0.74,-1,7.2,5.2,1.9,[1,0.3,0.75],[0.35,0.12,0.7],1],[0.87,1,7.0,5.3,1.5,[0.2,0.6,1],[1,0.62,0.2],0],[0.965,-1,7.3,5.6,1.2,[1,0.55,0.15],[0.7,0.08,0.3],1]].forEach(([f,d,off,y,R,a,b,ringed])=>{
    const q=at(f*stop,d*off,y),U={uT:u.uT,uA:{value:new THREE.Color(...a)},uB:{value:new THREE.Color(...b)}},m=new THREE.Mesh(own(new THREE.SphereGeometry(R,36,24)),own(new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vN,vP,vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 w=modelViewMatrix*vec4(position,1.);vV=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
      fragmentShader:'varying vec3 vN,vP,vV;uniform float uT;uniform vec3 uA,uB;'+HASH21+VNOISE2+`void main(){vec3 p=normalize(vP);float n=vnoise2(vec2(atan(p.z,p.x)*3.+uT*.05,p.y*5.)),b=vnoise2(vec2(p.y*9.+n*1.7,uT*.03))+.35*n;vec3 c=mix(uB,uA,smoothstep(.3,.85,b));float l=.32+.85*max(0.,dot(vN,normalize(vec3(-.5,.6,.6)))),e=1.-max(0.,dot(vN,vV));c=c*l+uA*pow(e,2.4)*1.1;gl_FragColor=vec4(c,1.);${OUT}}`})));
    m.position.copy(q.p);m.rotation.z=0.4;group.add(m);worlds.push(m);
    if(ringed){const g=new THREE.Mesh(own(new THREE.RingGeometry(R*1.35,R*2.05,64)),own(new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:U,vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vP;uniform vec3 uA,uB;'+HASH21+`void main(){float r=length(vP.xy)/${R.toFixed(2)};float b=.35+.65*hash21(vec2(floor(r*26.),3.));gl_FragColor=vec4(mix(uA,vec3(1.),.25)*b,.62*b*smoothstep(1.35,1.42,r)*smoothstep(2.05,1.95,r));${OUT}}`})));g.position.copy(m.position);g.rotation.set(1.25,0.35,0);group.add(g)}});
  // ---- motes in the air, always round you ---------------------------------------------------------------------------------------------------
  {const n=low?160:420,pos=new Float32Array(n*3);for(let i=0;i<n*3;i++)pos[i]=dice();const g=own(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const m=new THREE.Points(g,own(new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`varying float vA;varying vec3 vC;uniform float uT,uS;${PLACE}
      void main(){vec3 B=vec3(18.,6.4,18.),d=vec3(sin(uT*.3+position.x*40.)*.5,uT*.16+sin(position.z*30.)*.3,cos(uT*.24+position.y*50.)*.5);vec3 c=vec3(cameraPosition.x,0.,cameraPosition.z);vec3 p=mod(position*B+d-c,B)-B*vec3(.5,0.,.5)+c;p.y=mod(position.y*B.y+d.y,B.y)+.15;
        vec4 w=viewMatrix*vec4(p,1.);float r=length(w.xyz),k=hash(position.xy);vec4 z=place(uS);vC=ink(z,mix(vec3(1.,.4,.85),vec3(.4,.8,1.),k),mix(vec3(.6,1.,.3),vec3(.2,1.,.8),k),mix(vec3(.8,.85,1.),vec3(.6,.5,1.),k),mix(vec3(1.,.5,.3),vec3(1.,.2,.5),k));vA=smoothstep(9.,5.,r)*smoothstep(.4,1.3,r)*(.45+.55*sin(uT*(1.+k*2.)+k*40.));gl_PointSize=(1.6+3.4*k*k)*(6.5/max(r,.6));gl_Position=projectionMatrix*w;}`.replace('varying float vA;','varying float vA;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}'),
      fragmentShader:`varying float vA;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC,max(0.,vA)*smoothstep(1.,.1,r)*.85);${OUT}}`})));m.frustumCulled=false;m.userData.noAO=true;group.add(m)}

  const fog=new THREE.Color();
  return {
    fogAt(s){const w=placeAt(s,stop);fog.setRGB(0,0,0);w.forEach((k,i)=>{fog.r+=FOG[i].r*k;fog.g+=FOG[i].g*k;fog.b+=FOG[i].b*k});return fog},
    update(t,{s,beat}){
      u.uT.value=t;u.uS.value=s;u.uBeat.value=beat;worlds.forEach((m,i)=>{m.rotation.y=t*(0.05+0.02*i)});
      for(const a of arches){const d=s-a.s,near=Math.exp(-d*d*0.35);a.m.color.copy(a.c).multiplyScalar(0.95+0.55*beat*Math.max(0,1-Math.abs(d)/45)+2.2*near)}
    }};
}
