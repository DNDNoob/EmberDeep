// What stands on the sand for one game (stage.js has its numbers): the barricades of the valley with their ramps, racks and barrels, and the timber
// tower, which falls (docs/aritor.md "Made to Suffer", "The Fourth Battle").
//   createStageThings({arena,light,solid,group}) -> {show(kind|null), lean(k 0..1,side), wreck(on), flag({x,y,z,yaw}|null), tint(school), update(dt), dispose()}
// Each is built the first time it is asked for.
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {PEN,TIMBER as T,STAGES} from './stage.js';
import {islandLit} from '../../island/standard.js';
import {TAU} from '../../lib/math.js';
import {mulberry32} from '../../lib/rng.js';

const WOOD=[0.27,0.175,0.095],PALE=[0.36,0.25,0.14],DARK=[0.15,0.095,0.05],IRON=[0.10,0.095,0.09];
const CLOTHS=[[0.36,0.035,0.022],[0.055,0.20,0.075],[0.16,0.045,0.24],[0.52,0.42,0.24],[0.045,0.042,0.042]];
export function createStageThings({arena:A,light=null,solid,group}){
  const own=[],root=new THREE.Group(),keep=g=>{own.push(g);return g},made={};group.add(root);root.position.set(A.x,A.y,A.z);root.rotation.y=A.yaw;
  const mesh=(g,to=root)=>{keep(g);const q=new THREE.Mesh(g,solid);q.castShadow=true;to.add(q);return q};
  // planks side by side from a to b along x or z, each a little different
  function planks(k,x0,x1,z0,z1,y0,y1,R,{along='x',w=0.24}={}){const n=Math.max(1,Math.round((along==='x'?z1-z0:x1-x0)/w)),d=(along==='x'?z1-z0:x1-x0)/n;for(let i=0;i<n;i++){const v=0.82+R()*0.36;k.mat(4,{color:WOOD.map(c=>c*v)});const a=i*d+0.008,b=(i+1)*d-0.008,e=R()*0.05;along==='x'?k.box(x0-e,y0,z0+a,x1+e,y1+R()*0.012,z0+b):k.box(x0+a,y0,z0-e,x0+b,y1+R()*0.012,z1+e)}}
  // a wall of upright planks along x or z
  function fence(k,x0,z0,x1,z1,y0,y1,R,{w=0.26,t=0.05}={}){const alongX=Math.abs(x1-x0)>Math.abs(z1-z0),L=alongX?x1-x0:z1-z0,n=Math.max(1,Math.round(Math.abs(L)/w)),d=L/n;for(let i=0;i<n;i++){const v=0.78+R()*0.4,top=y1+(R()-0.5)*0.09;k.mat(4,{color:WOOD.map(c=>c*v)});const a=i*d+Math.sign(d)*0.006,b=(i+1)*d-Math.sign(d)*0.006;alongX?k.box(Math.min(x0+a,x0+b),y0,z0-t/2,Math.max(x0+a,x0+b),top,z0+t/2):k.box(x0-t/2,y0,Math.min(z0+a,z0+b),x0+t/2,top,Math.max(z0+a,z0+b))}}
  const post=(k,x,z,y0,y1,r=0.09,c=DARK)=>{k.mat(4,{color:c});k.cyl(x,y0,z,r,r*0.94,y1-y0,7)};
  const beam=(k,a,b,r=0.06,c=PALE)=>{k.mat(4,{color:c});k.tube([a,b],r,{seg:5})};
  function ramp(k,q,R){const n=Math.round(Math.abs(q.x1-q.x0)/0.42),d=(q.x1-q.x0)/n,yAt=x=>q.h0+(q.h1-q.h0)*(x-q.x0)/(q.x1-q.x0);
    for(let i=0;i<n;i++){const a=q.x0+i*d,b=a+d*0.96,v=0.8+R()*0.35;k.mat(4,{color:WOOD.map(c=>c*v)});const y0=yAt(a),y1=yAt(b);k.quad([a,y0+0.012,q.z1],[b,y1+0.012,q.z1],[b,y1+0.012,q.z0],[a,y0+0.012,q.z0]);k.quad([a,y0-0.05,q.z0],[b,y1-0.05,q.z0],[b,y1-0.05,q.z1],[a,y0-0.05,q.z1]);
      if(i%2){k.mat(4,{color:DARK});k.box(a+d*0.4,yAt(a+d*0.4)+0.005,q.z0+0.1,a+d*0.55,yAt(a+d*0.5)+0.05,q.z1-0.1)}}
    for(const z of [q.z0+0.05,q.z1-0.05]){k.mat(4,{color:DARK});k.tube([[q.x0,q.h0-0.09,z],[q.x1,q.h1-0.04,z]],0.085,{seg:5});const hi=q.h0>q.h1?q.x0:q.x1,lo=q.h0>q.h1?q.x1:q.x0;for(const u of [0.12,0.45]){const x=hi+(lo-hi)*u;post(k,x,z,0,yAt(x)-0.05,0.075)}}}

  /* ---------- the valley ---------- */
  function valley(){
    const k=new Kit(),R=mulberry32(77),G=STAGES.valley,H=PEN.h,X=PEN.x1+PEN.w,Z=PEN.z+PEN.w;
    for(const s of [1,-1]){const zz=(a,b)=>s>0?[a,b]:[-b,-a];
      // the boards
      let [a,b]=zz(PEN.gap,Z);planks(k,PEN.x1,X,a,b,H-0.07,H,R,{along:'x'});[a,b]=zz(PEN.z,Z);planks(k,PEN.x0,PEN.x1,a,b,H-0.07,H,R,{along:'z'});
      // toward the pen: tall planks to breast height, and nothing to climb by but what they are held with
      fence(k,PEN.x1+0.05,s*PEN.gap,PEN.x1+0.05,s*(PEN.z+0.1),0,H+1.0,R);fence(k,PEN.x0,s*(PEN.z+0.05),PEN.x1+0.05,s*(PEN.z+0.05),0,H+1.0,R);
      for(const y of [0.7,1.9]){beam(k,[PEN.x1-0.02,y,s*(PEN.gap+0.1)],[PEN.x1-0.02,y,s*PEN.z],0.055,DARK);beam(k,[PEN.x0+0.2,y,s*(PEN.z-0.02)],[PEN.x1,y,s*(PEN.z-0.02)],0.055,DARK)}
      // the end by the opening
      fence(k,PEN.x1+0.05,s*(PEN.gap+0.03),X,s*(PEN.gap+0.03),0,H+0.9,R);
      // legs, braces and a rail behind
      for(let z=PEN.gap+0.3;z<Z;z+=2.0){post(k,X-0.08,s*z,0,H+(z>8&&z<10.2?0:0.92));if(z+2<Z)beam(k,[X-0.08,0.25,s*z],[X-0.08,H-0.15,s*(z+1.9)],0.045)}
      for(let x=PEN.x1-1.4;x>PEN.x0;x-=2.4){post(k,x,s*(Z-0.08),0,H+0.92);if(x-2.4>PEN.x0)beam(k,[x,0.25,s*(Z-0.08)],[x-2.3,H-0.15,s*(Z-0.08)],0.045)}
      post(k,X-0.08,s*(Z-0.08),0,H+0.95);
      for(const y of [0.48,0.9]){beam(k,[X-0.08,H+y,s*(PEN.gap+0.1)],[X-0.08,H+y,s*8.2],0.04);beam(k,[X-0.08,H+y,s*10.0],[X-0.08,H+y,s*(Z-0.1)],0.04);beam(k,[X-0.1,H+y,s*(Z-0.08)],[PEN.x0,H+y,s*(Z-0.08)],0.04)}
      // racks with bows, and barrels full of arrows
      for(const [x,z] of [[X-0.32,6.9],[X-0.32,11.2]]){k.mat(4,{color:DARK});k.box(x-0.03,H,s*z-0.7,x+0.03,H+0.06,s*z+0.7);for(const u of [-0.66,0.66])k.box(x-0.03,H,s*z+u-0.03,x+0.03,H+1.02,s*z+u+0.03);k.box(x-0.03,H+0.94,s*z-0.7,x+0.03,H+1.0,s*z+0.7);
        for(let i=0;i<5;i++){const w=s*z-0.48+i*0.24,P=[];for(let j=0;j<=6;j++){const t=j/3-1;P.push([x-0.06-0.14*(1-t*t),H+0.62+t*0.56,w])}k.mat(4,{color:[0.20,0.11,0.05]});k.tube(P,0.013,{seg:5})}}
      for(const [x,z] of [[PEN.x1+0.42,5.6],[PEN.x1+0.42,10.6],[PEN.x1-6.0,PEN.z+0.42],[PEN.x1-14.5,PEN.z+0.42]]){k.push().move(x,H,s*z);k.mat(4,{color:WOOD});k.lathe([[0.001,0],[0.19,0],[0.235,0.28],[0.20,0.60],[0.18,0.60],[0.18,0.5],[0.001,0.5]],12);k.mat(5,{color:IRON});for(const y of [0.10,0.46])k.cyl(0,y,0,0.232,0.232,0.035,12,{caps:false});
        k.mat(6,{color:[0.52,0.10,0.06],y:0});for(let i=0;i<11;i++){const a=i*2.4,r=0.03+0.035*Math.sqrt(i);k.push().move(Math.cos(a)*r,0.5,Math.sin(a)*r).turn(a);k.box(-0.004,0,-0.004,0.004,0.36,0.004);k.box(-0.02,0.24,-0.002,0.02,0.36,0.002);k.pop()}k.pop()}
    }
    for(const q of G.ramps)ramp(k,q,R);
    // rock painted on cloth along the inside, for those who have paid to see mountains
    for(const s of [1,-1]){const n=26;k.mat(6,{color:[0.30,0.29,0.28],y:0});for(let i=0;i<n;i++){const x0=PEN.x0+0.3+i*(PEN.x1-PEN.x0-0.5)/n,x1=x0+(PEN.x1-PEN.x0-0.5)/n,top=j=>1.7+0.55*Math.sin(j*1.3)+0.35*Math.sin(j*2.9+s),v=0.7+0.5*R();k.mat(6,{color:[0.27*v,0.255*v,0.24*v],y:0});const z=s*(PEN.z-0.06),P=[[x0,0,z],[x1,0,z],[x1,top(i+1),z],[x0,top(i),z]];s>0?k.quad(P[1],P[0],P[3],P[2]):k.quad(...P)}}
    const g=new THREE.Group();mesh(k.build(),g);root.add(g);return g;
  }

  /* ---------- the tower: its legs give, and it goes over ---------- */
  function tower(){
    const R=mulberry32(91),h=T.half,H=T.h,g=new THREE.Group(),pivot=new THREE.Group(),body=new THREE.Group();g.add(pivot);pivot.add(body);root.add(g);
    const k=new Kit();planks(k,-h,h,-h,h,H-0.09,H,R,{along:'x',w:0.27});
    for(const x of [-h+0.12,0,h-0.12])for(const z of [-h+0.12,h-0.12]){post(k,x,z,0,x?H+4.3:H,0.13)}
    for(const z of [-h+0.12,h-0.12]){for(const x of [-h+0.12,0]){beam(k,[x,0.2,z],[x+h-0.12,H-0.25,z],0.06);beam(k,[x+h-0.12,0.2,z],[x,H-0.25,z],0.06)}for(const y of [0.45,0.9])beam(k,[-h,H+y,z],[h,H+y,z],0.05);beam(k,[-h,H-0.2,z],[h,H-0.2,z],0.085,DARK);beam(k,[-h,H+4.1,z],[h,H+4.1,z],0.08,DARK)}
    for(const x of [-h+0.12,h-0.12]){beam(k,[x,H-0.2,-h],[x,H-0.2,h],0.085,DARK);beam(k,[x,H+4.1,-h],[x,H+4.1,h],0.08,DARK);beam(k,[x,H+1.1,-h+0.1],[x,H+4.0,h-0.1],0.05);for(const s of [-1,1]){post(k,x,s*T.w,H,H+0.95,0.06);beam(k,[x,H+0.9,s*T.w],[x,H+0.9,s*(h-0.1)],0.045)}}
    // a roof of hides, and the pole with the flag that all of it is about
    k.mat(6,{color:[0.30,0.20,0.11],y:0});const P=[[-h-0.3,H+4.15,-h-0.3],[h+0.3,H+4.15,-h-0.3],[h+0.3,H+4.15,h+0.3],[-h-0.3,H+4.15,h+0.3]],top=[0,H+5.5,0];for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4];k.tri(b,a,top);k.tri(a,b,[top[0],top[1]-0.04,top[2]])}
    post(k,0,0,H+5.3,H+7.6,0.05,PALE);mesh(k.build(),body);
    const r=new Kit();for(const q of STAGES.tower.ramps)ramp(r,{...q,x0:q.x0-T.x,x1:q.x1-T.x},R);const ramps=mesh(r.build(),g);
    // what is left of it
    const w=new Kit();for(let i=0;i<46;i++){const v=0.75+R()*0.45,x=(R()-0.5)*6.6,z=(R()-0.25)*7.2,l=0.7+R()*2.3,a=R()*TAU,t=(R()-0.5)*0.35,y=0.05+R()*0.42;w.push().move(x,y,z).turn(a);w.mat(4,{color:WOOD.map(c=>c*v)});i%3?w.quad([-l/2,-t,-0.12],[l/2,t,-0.12],[l/2,t+0.05,0.12],[-l/2,-t+0.05,0.12],{}):w.tube([[-l/2,-t,0],[l/2,t+0.1,0]],0.08,{seg:5});if(i%3)w.quad([-l/2,-t+0.05,0.12],[l/2,t+0.05,0.12],[l/2,t,-0.12],[-l/2,-t,-0.12]);w.pop()}
    w.mat(6,{color:[0.28,0.19,0.10],y:0});w.sheet([[[-2.2,0.15,3.4],[-0.6,0.62,3.7],[1.2,0.3,3.2],[2.3,0.1,3.6]],[[-2.5,0.1,4.9],[-0.5,0.75,5.1],[1.0,0.55,4.8],[2.2,0.12,5.2]],[[-2.1,0.05,6.3],[-0.4,0.25,6.6],[1.3,0.2,6.4],[2.6,0.05,6.2]]]);
    const wreck=mesh(w.build(),g);wreck.visible=false;g.position.set(T.x,0,0);
    return Object.assign(g,{pivot,body,ramps,wreck});
  }
  // the flag: cloth that takes the color of whoever holds the tower
  const flagMat=keep(new THREE.MeshStandardMaterial({roughness:0.95,side:THREE.DoubleSide}));if(light)islandLit(flagMat,light.U,{taps:4});let cloth=null,t=0,held=null,color=-1;
  function flag(){const g=keep(new THREE.PlaneGeometry(1.9,1.1,12,4));g.translate(0.95,0,0);cloth=new THREE.Mesh(g,flagMat);cloth.userData.base=g.attributes.position.array.slice();cloth.castShadow=true;const pole=mesh((()=>{const k=new Kit();k.mat(4,{color:PALE});k.cyl(0,-2.1,0,0.028,0.024,2.75,7);return k.build()})(),cloth);cloth.userData.pole=pole;pole.visible=false;root.add(cloth);cloth.visible=false}

  let on=null,over=0;
  const api={
    get kind(){return on},
    show(kind){if(kind===on)return;on=kind;if(kind&&!made[kind]){made[kind]=kind==='tower'?tower():valley();if(kind==='tower'&&!cloth)flag()}for(const k in made)made[k].visible=k===kind;if(cloth)cloth.visible=kind==='tower';api.lean(0,1);held=null},
    // k 0..1: how far over; side: which way along z. Past its end only the wreck lies there
    lean(k,side=1){const g=made.tower;if(!g)return;over=k;const p=T.half*side,down=k>=1;g.pivot.position.z=p;g.body.position.z=-p;g.pivot.rotation.x=side*k*1.52;g.body.visible=!down;g.wreck.visible=k>0.96;g.wreck.scale.z=side;g.ramps.visible=k<0.55},
    // where the flag is when somebody has it (the arena's own frame); null: on its pole
    flag(q){held=q},
    tint(school){if(school===color)return;color=school;const c=CLOTHS[school]||[0.55,0.50,0.42];flagMat.color.setRGB(...c)},
    update(dt){t+=dt;if(on!=='tower'||!cloth)return;const g=made.tower,P=cloth.geometry.attributes.position,B=cloth.userData.base;for(let i=0;i<P.count;i++){const x=B[i*3];P.array[i*3+2]=Math.sin(x*3.1-t*5.2+B[i*3+1])*0.10*x+Math.sin(x*1.3-t*2.7)*0.09*x;P.array[i*3+1]=B[i*3+1]-0.05*x*x}P.needsUpdate=true;cloth.geometry.computeVertexNormals();
      cloth.userData.pole.visible=!!held;if(held){cloth.visible=true;cloth.position.set(held.x,held.y,held.z);cloth.rotation.set(0,held.yaw||0.6,0)}
      else{cloth.visible=over<1;const a=g.pivot.rotation.x,y=T.h+7.0,z=-g.pivot.position.z,c=Math.cos(a),s=Math.sin(a);cloth.position.set(T.x,y*c-z*s,g.pivot.position.z+y*s+z*c);cloth.rotation.set(a,0.6,0)}},
    dispose(){root.removeFromParent();for(const o of own)o.dispose?.()},
  };
  return api;
}
