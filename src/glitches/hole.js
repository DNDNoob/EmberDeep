// Unloaded Wall: a wall that never loaded. Through the gap, a grey floor that goes on forever and one lit doorway. Walk up to it and it pops
// back in, after a stutter.
import * as THREE from 'three';
import {corridor,drift28} from './art.js';

// built once when the game loads, like the other shared materials
const holeMat=new THREE.ShaderMaterial({
    uniforms:{uN:{value:new THREE.Vector3()},uC:{value:new THREE.Vector3()},uA:{value:1}},
    vertexShader:`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 vW;uniform vec3 uN,uC;uniform float uA;
  void main(){
    vec3 d=normalize(vW-cameraPosition);
    float fy=cameraPosition.y-1.3;
    vec3 col=mix(vec3(0.075),vec3(0.095),clamp(d.y*2.5,0.0,1.0));
    if(d.y<-0.001){float tt=(cameraPosition.y-fy)/(-d.y);vec2 p=(cameraPosition+d*tt).xz;vec2 g=abs(fract(p*0.5)-0.5);
      float line=smoothstep(0.47,0.5,max(g.x,g.y));float fade=exp(-tt*0.025);col=mix(vec3(0.075),mix(vec3(0.07),vec3(0.035),line),fade);}
    float dn=dot(d,-uN);
    if(dn>0.01){vec3 dc=uC-uN*45.0;float tt=dot(dc-cameraPosition,-uN)/dn;vec3 q=cameraPosition+d*tt;
      vec3 sd=vec3(-uN.z,0.0,uN.x);float u=dot(q-dc,sd),v=q.y-fy;
      if(abs(u)<0.7&&v>0.0&&v<2.3)col=vec3(1.0,0.86,0.58)*0.9;
      else col+=vec3(0.5,0.4,0.25)*0.08*exp(-length(vec2(u,v-1.1))*0.6);}
    gl_FragColor=vec4(col*uA,1.0);
  }`,
    fog:false,side:THREE.DoubleSide
});
function off(c){const {GL}=c;if(GL.hole){c.scene.remove(GL.hole.m);GL.hole.m.geometry.dispose();GL.hole=null}}

export default {
  id:'hole',
  name:'Unloaded Wall',
  director:{order:4,weight:2.5},
  start(c){
    const {P,F,GL}=c;
    // a wall face a few steps ahead, square to the view
    const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);let best=null,bs=-1;
    for(let y=P.ty-7;y<=P.ty+7;y++)for(let x=P.tx-7;x<=P.tx+7;x++){
      if(x<1||y<1||x>=F.W-1||y>=F.H-1||F.g[y*F.W+x]!==0)continue;
      for(const k of c.DIRS){
        const wx=x+k[0],wy=y+k[1];if(F.g[wy*F.W+wx]!==1)continue;
        if(F.sdoors&&F.sdoors.some(D=>D.tx===x&&D.ty===y&&D.dx===k[0]&&D.dz===k[1]))continue;
        const cx=x+0.5+k[0]*0.5,cz=y+0.5+k[1]*0.5,dx=cx-P.x,dz=cz-P.z,d=Math.hypot(dx,dz);
        if(d<3.2||d>7.5)continue;
        const facing=(k[0]*dx+k[1]*dz)/d,ahead=(dx*fx+dz*fz)/d;
        if(facing<0.55||ahead<0.8||!c.los(P.x,P.z,x+0.5,y+0.5))continue;
        const sc=ahead*facing+Math.random()*0.1;if(sc>bs){bs=sc;best={x,y,k,cx,cz}}
      }
    }
    if(!best)return false;
    const hm=holeMat;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(1,c.WALL_H),hm);
    const n=[-best.k[0],0,-best.k[1]];
    m.position.set(best.cx+n[0]*0.004,c.WALL_H/2,best.cz+n[2]*0.004);
    m.rotation.y=Math.atan2(n[0],n[2]);
    hm.uniforms.uN.value.set(n[0],0,n[2]);hm.uniforms.uC.value.set(best.cx,c.WALL_H/2,best.cz);hm.uniforms.uA.value=1;
    c.scene.add(m);GL.hole={m,cx:best.cx,cz:best.cz,t:0,pop:0};
    return true;
  },
  busy:c=>!!c.GL.hole,
  order:{tick:4},
  tick(c,dt){
    const {GL,P}=c,h=GL.hole;if(!h)return;
    h.t+=dt;
    const d=Math.hypot(h.cx-P.x,h.cz-P.z);
    // walk up to it and it pops in, after a stutter
    if(d<1.9&&!h.pop)h.pop=0.3;
    if(h.pop){h.pop-=dt;h.m.visible=Math.sin(h.pop*90)>0;if(h.pop<=0){off(c);return}}
    if(h.t>45)off(c);
  },
  end:off,
  archive:{
    clip:'src/art/glitches/hole.webm',
    animation(f){corridor(f,{drift:drift28(f.tick),hole:true})},
  },
};
