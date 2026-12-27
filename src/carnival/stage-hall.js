// Inside the hall of mirrors. There is no geometry in there: a box round your head is painted by following every ray of sight through the maze, off
// each mirror it meets, to a floor, a ceiling, the way out, you, or the one who is not you. That makes the reflections real, all the way down,
// for the price of one draw.
import * as THREE from 'three';
import {HALL} from './rules-row.js';

export const HALL_Y=-300;   // far under the carnival, where nothing else is
const VIEWS=8,WIDE=1.36,HIGH=2.34;   // each figure from eight sides, in a frame this many meters across and up
/** The real you, and whoever else is in there, drawn from all round into one picture every frame: a row each, a column a side. */
function figures(renderer,low){
  const cw=low?110:300,ch=Math.round(cw*HIGH/WIDE),target=new THREE.WebGLRenderTarget(cw*VIEWS,ch*2,{type:THREE.HalfFloatType}),scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-WIDE/2,WIDE/2,HIGH,0,0.1,8),key=new THREE.DirectionalLight(0xffe0b8,2.2),rim=new THREE.DirectionalLight(0xa0b0ff,1.1);
  scene.add(new THREE.HemisphereLight(0xffe8d0,0x5a4a68,1.9),key,rim);
  return {tex:target.texture,
    /** who: up to two avatars already posed at the origin, facing -z. */
    draw(who){
      if(!renderer?.render)return;const was={rt:renderer.getRenderTarget(),color:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate};
      try{
        renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0,0);renderer.autoClear=false;target.scissorTest=true;
        who.forEach((a,row)=>{
          if(row===0||a){target.scissor.set(0,row*ch,cw*VIEWS,ch);target.viewport.set(0,row*ch,cw*VIEWS,ch);renderer.setRenderTarget(target);renderer.clear()}if(!a)return;scene.add(a);a.visible=true;
          for(let k=0;k<VIEWS;k++){const q=k/VIEWS*Math.PI*2,x=Math.sin(q),z=-Math.cos(q);cam.position.set(-x*3,0,-z*3);cam.lookAt(0,0,0);key.position.set(-x*2-z,3,-z*2+x);rim.position.set(x*2,1.5,z*2);target.viewport.set(k*cw,row*ch,cw,ch);target.scissor.set(k*cw,row*ch,cw,ch);renderer.setRenderTarget(target);renderer.render(scene,cam)}
          scene.remove(a);
        });
      }finally{renderer.setRenderTarget(was.rt);renderer.setClearColor(was.color,was.alpha);renderer.autoClear=was.auto;renderer.shadowMap.autoUpdate=was.shadow}
    },
    dispose(){target.dispose()}};
}
const FRAG=(bounces,n)=>`varying vec3 vD;uniform sampler2D uMap,uMan;uniform vec3 uEye;uniform vec4 uYou,uHim;uniform vec2 uOut;uniform float uT,uHurt,uFake;
const float C=${HALL.cell.toFixed(2)},N=${n}.,TOP=2.7;
float solid(vec2 c){return texture2D(uMap,(c+.5)/N).r;}
// a flat figure that always turns to the ray, showing the side of them that the ray would see. The one who is not you has no color, and no eyes to speak of
vec4 man(vec4 who,float him,vec3 o,vec3 d,out float t){
  vec2 h=normalize(d.xz);t=dot(who.xy-o.xz,h)/length(d.xz);if(t<.02)return vec4(0.);
  vec3 p=o+d*t;float side=dot(p.xz-who.xy,vec2(-h.y,h.x));float x=side/${WIDE.toFixed(2)}+.5,y=p.y/${HIGH.toFixed(2)};
  if(x<0.||x>1.||y<0.||y>1.)return vec4(0.);
  vec2 f=vec2(sin(who.z),-cos(who.z));float k=mod(floor(atan(f.x*h.y-f.y*h.x,dot(f,h))/6.28319*${VIEWS}.+.5)+${VIEWS}.,${VIEWS}.);
  vec4 c=texture2D(uMan,vec2((clamp(x,.004,.996)+k)/${VIEWS}.,(clamp(y,.004,.996)+him)*.5));
  if(him>.5&&uFake>.5&&c.a>.5){c.rgb=vec3(dot(c.rgb,vec3(.3,.5,.2)))*vec3(.5,.4,.52);if(k==${VIEWS/2}.){float e=length(vec2(abs(side)-.062,(p.y-1.63)*.85));c.rgb=mix(c.rgb,vec3(.004),smoothstep(.042,.03,e));c.rgb=mix(c.rgb,vec3(1.6),smoothstep(.011,.007,e));}}
  return c;}
void main(){
  vec3 o=uEye,d=normalize(vD),col=vec3(0.),k=vec3(1.);float far=0.;
  for(int b=0;b<${bounces};b++){
    vec2 cell=floor(o.xz/C),s=vec2(d.x<0.?-1.:1.,d.z<0.?-1.:1.),dl=C/max(abs(d.xz),vec2(1e-5)),nx=(C*(cell+max(s,0.))-o.xz)/(d.xz+vec2(d.x==0.?1e-5:0.,d.z==0.?1e-5:0.));
    float t=0.;int ax=0;bool hit=false;
    for(int i=0;i<16;i++){if(nx.x<nx.y){t=nx.x;nx.x+=dl.x;cell.x+=s.x;ax=0;}else{t=nx.y;nx.y+=dl.y;cell.y+=s.y;ax=1;}if(solid(cell)>.5){hit=true;break;}}
    float tf=d.y<0.?-o.y/d.y:(TOP-o.y)/max(d.y,1e-5);
    // whoever is standing in the way: you only once the ray has been round a mirror
    float ty=1e6,th=1e6,tw=min(t,tf);vec4 A=vec4(0.),B=vec4(0.);if(b>0)A=man(uYou,0.,o,d,ty);B=man(uHim,1.,o,d,th);if(uHim.x<0.)B=vec4(0.);
    // light from the way out hangs in its cell
    {vec2 e=(uOut+.5)*C-o.xz,h=d.xz;float q=clamp(dot(e,h)/max(dot(h,h),1e-4),0.,tw);float r=length(o.xz+h*q-(uOut+.5)*C);col+=k*vec3(.15,.95,.45)*.32*smoothstep(.75,0.,r);}
    bool a=A.a>.5&&ty<tw,c=B.a>.5&&th<tw;
    if(a||c){bool you=a&&(!c||ty<th);vec4 F=you?A:B;float T=you?ty:th;far+=T;col+=k*F.rgb*1.*exp(-far*.045);k=vec3(0.);break;}
    if(tf<t||!hit){vec3 p=o+d*tf;far+=tf;vec3 g;
      if(d.y<0.){vec2 q=floor(p.xz/(C*.25)+.001);g=mix(vec3(.055,.04,.09),vec3(.62,.52,.42),mod(q.x+q.y,2.));vec2 u=abs(fract(p.xz/C)-.5);g*=.55+.6*exp(-dot(u,u)*7.);if(floor(p.xz/C)==uOut)g=vec3(.12,.9,.4)*(.8+.2*sin(uT*4.));}
      else{vec2 u=fract(p.xz/(C*.5))-.5;float l=smoothstep(.13,.04,length(u));vec2 id=floor(p.xz/(C*.5));vec3 w=mod(id.x+id.y+floor(uT*2.),2.)<1.?vec3(1.9,1.15,.55):vec3(1.2,.5,1.5);g=vec3(.05,.03,.08)+w*l+w*.06;}
      col+=k*g*exp(-far*.05);k=vec3(0.);break;}
    vec3 p=o+d*t;far+=t;float u=fract((ax==0?p.z:p.x)/C),e=min(u,1.-u);
    float post=step(e,.028),rail=step(p.y,.09)+step(2.5,p.y);
    if(post+rail>0.){float bulb=smoothstep(.05,.02,length(vec2(e-.014,fract(p.y*3.2)-.5)*vec2(1.6,.32)));vec3 g=mix(vec3(.42,.26,.1),vec3(.75,.5,.2),step(.5,fract(p.y*2.+floor(p.x+p.z))))+vec3(2.2,1.4,.6)*bulb*post*(1.-min(1.,rail));col+=k*g*exp(-far*.05);k=vec3(0.);break;}
    // the glass: a little green, a little light of its own, and round again
    float wob=.006*sin(p.y*7.+floor(p.x/C)*3.)+.004*sin(u*19.);col+=k*vec3(.012,.02,.03);k*=vec3(.86,.92,.9);
    o=p;if(ax==0){d.x=-d.x;d.z+=wob;o.x+=d.x>0.?.002:-.002;}else{d.z=-d.z;d.x+=wob;o.z+=d.z>0.?.002:-.002;}d=normalize(d);
  }
  col+=k*vec3(.03,.035,.06);col=mix(col,vec3(.5,0.,.02),uHurt*.7);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function hallStage(root,{low,renderer,avatar,rival}){
  let box=null,u=null,map=null,pics=null,step=0,lastWalk=0,stride=0;const n=HALL.n;
  const make=()=>{   // built the first time anybody walks in
    map=new THREE.DataTexture(new Uint8Array(n*n*4),n,n);map.magFilter=map.minFilter=THREE.NearestFilter;
    u={uMap:{value:map},uMan:{value:(pics=figures(renderer,low)).tex},uFake:{value:1},uEye:{value:new THREE.Vector3()},uYou:{value:new THREE.Vector4()},uHim:{value:new THREE.Vector4(-9,-9,0,0)},uOut:{value:new THREE.Vector2()},uT:{value:0},uHurt:{value:0}};
    box=new THREE.Mesh(new THREE.BoxGeometry(6,6,6),new THREE.ShaderMaterial({side:THREE.BackSide,fog:false,uniforms:u,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:FRAG(low?4:8,n)}));
    box.frustumCulled=false;box.userData.noAO=true;root.add(box);
  };
  return {
    enter(G){if(!box)make();const d=map.image.data;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const o=(y*n+x)*4;d[o]=G.g[y][x]?255:0;d[o+3]=255}map.needsUpdate=true;u.uOut.value.set(G.ex,G.ey)},
    draw(G,t){
      if(!box)return;box.visible=!!G&&G.phase!=='done';if(!box.visible)return;const h=G.him,eye=1.62+0.02*Math.sin(G.walk*5);
      box.position.set(0,HALL_Y+eye,0);u.uEye.value.set(G.x,eye,G.y);u.uYou.value.set(G.x,G.y,G.yaw,G.walk);u.uT.value=t;u.uHurt.value=G.flash;
      const going=Math.min(1,Math.abs(G.walk-lastWalk)*30);stride+=(going-stride)*0.2;lastWalk=G.walk;const foe=G.duel?rival():null;u.uFake.value=foe?0:1;
      if(step++%2===0){const pose=(a,walk,v,pitch)=>{a?.stand(t,walk*1.5,v,pitch);return a?.m||null};pics.draw([pose(avatar('you'),G.walk,stride*2.6,G.pitch),h.on?pose(avatar(foe||'him'),h.step,foe||G.moving?2.2:2.9,0):null])}
      // he always faces you
      if(h.on)u.uHim.value.set(h.x,h.y,Math.atan2(G.x-h.x,-(G.y-h.y)),h.step);else u.uHim.value.set(-9,-9,0,0);
    },
    body(){return {x:0,y:0,z:0.2}},
    cam(G,c){
      if(G.phase==='done'){c.p.set(0,1.6,1.9);c.look.set(0,1.5,-1);return}
      const eye=HALL_Y+1.62+0.02*Math.sin(G.walk*5),cp=Math.cos(G.pitch);c.p.set(0,eye,0);c.look.set(Math.sin(G.yaw)*cp*4,eye+Math.sin(G.pitch)*4,-Math.cos(G.yaw)*cp*4);c.fov=74;
    },
  };
}
