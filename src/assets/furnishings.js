// Furnishings: simple built-from-primitives room props (shelves, tables, candles, crystals, tubs, consoles...) for the room builder and any scene
// that needs set dressing. Every builder returns a THREE.Group standing on y=0 with its front toward +z (wall pieces: back at z=0), units in meters,
// and userData.pose(t,{...}) where it animates (flames flicker, holograms turn). Materials are the shared factories in src/lib/materials.js.
// Entries live in the ASSETS catalog (src/assets/index.js) as 'furn-<id>'; furnishing(id,opts) is the lookup the room builder uses.
import * as THREE from 'three';
import * as mats from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';

const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(1,1,1,14),cone=new THREE.ConeGeometry(1,1,10),sph=new THREE.SphereGeometry(1,12,8),
  oct=new THREE.OctahedronGeometry(1,0),tor=new THREE.TorusGeometry(1,0.12,6,18);
function part(g,geo,mat,x,y,z,sx=1,sy=1,sz=1,ry=0){
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=ry;g.add(m);return m;
}
const B=(g,mat,x,y,z,w,h,d,ry=0)=>part(g,box,mat,x,y,z,w,h,d,ry);          // box centered at x,y,z
const C=(g,mat,x,y,z,r,h)=>part(g,cyl,mat,x,y,z,r,h,r);
const wood=(c=0x6a4426)=>mats.wood({color:c,roughness:0.78});
const stone=(c=0x8a8780)=>mats.stone({color:c});
const metal=(c=0x8a8f96)=>mats.metal({color:c});
const cloth=(c=0x8a3a3a)=>mats.cloth({color:c});
const flameMat=mats.glow({color:0xffb347,fog:false}),coolMat=mats.glow({color:0x9fe8ff,fog:false});

function flame(g,x,y,z,s=1,mat=flameMat){
  const f=part(g,cone,mat,x,y,z,0.035*s,0.11*s,0.035*s);f.userData.flame=s;return f;
}
function done(g,pose){
  g.userData.pose=(t=0,o={})=>pose?.(t,o);
  return adaptPose(g,['phase']);
}
const flicker=(g)=>t=>g.traverse(m=>{if(m.userData.flame){const s=m.userData.flame;m.scale.y=0.11*s*(1+0.25*Math.sin(t*17+m.id)+0.12*Math.sin(t*31+m.id*2))}});

const MODELS={
  bookshelf(o){
    const g=new THREE.Group(),w=1.8,h=2.3,d=0.38,body=wood(o.color||0x5a3a20);
    B(g,body,0,h/2,d/2,w,h,0.04);                                   // back
    for(const s of [-1,1])B(g,body,s*(w/2-0.03),h/2,d/2,0.06,h,d);
    for(let i=0;i<=5;i++)B(g,body,0,0.04+i*(h-0.08)/5,d/2,w,0.05,d);
    const cols=[0x7a2e2e,0x2e4f7a,0x3a6a3a,0x8a6a2a,0x5a3a6a,0x6a5040,0x2a2a2a];
    let k=(o.seed|0)*7+3;
    for(let r=0;r<5;r++){
      let x=-w/2+0.1;const y0=0.07+r*(h-0.08)/5;
      while(x<w/2-0.16){
        k=(k*1103515245+12345)&0x7fffffff;const bw=0.045+(k%5)*0.012,bh=0.28+(k%7)*0.03;
        if(k%9===0){x+=0.12;continue}
        B(g,cloth(cols[k%cols.length]),x+bw/2,y0+bh/2,d/2,bw,bh,d*0.72);x+=bw+0.006;
      }
    }
    return done(g);
  },
  table(o){
    const g=new THREE.Group(),m=wood(o.color||0x7a5230),w=1.7,d=0.95;
    B(g,m,0,0.74,0,w,0.07,d);
    for(const sx of [-1,1])for(const sz of [-1,1])B(g,m,sx*(w/2-0.08),0.36,sz*(d/2-0.08),0.08,0.72,0.08);
    return done(g);
  },
  chair(o){
    const g=new THREE.Group(),m=wood(o.color||0x6a4426);
    B(g,m,0,0.45,0,0.46,0.05,0.46);
    for(const sx of [-1,1])for(const sz of [-1,1])B(g,m,sx*0.2,0.22,sz*0.2,0.05,0.44,0.05);
    B(g,m,0,0.78,-0.21,0.46,0.6,0.05);
    return done(g);
  },
  desk(o){
    const g=new THREE.Group(),m=wood(o.color||0x5f4128);
    B(g,m,0,0.76,0.4,1.5,0.06,0.78);B(g,m,-0.62,0.37,0.4,0.22,0.72,0.7);B(g,m,0.62,0.37,0.4,0.22,0.72,0.7);B(g,m,0,0.45,0.08,1.1,0.5,0.04);
    B(g,mats.cloth({color:0x2a4a3a}),0,0.795,0.42,0.6,0.01,0.4);
    return done(g);
  },
  candle(o){
    const g=new THREE.Group();
    C(g,mats.cloth({color:0xf1e6c8,roughness:0.6}),0,0.09,0,0.03,0.18);flame(g,0,0.2,0,1);
    return done(g,flicker(g));
  },
  candelabra(o){
    const g=new THREE.Group(),m=metal(0xb08a3a);
    C(g,m,0,0.02,0,0.14,0.04);C(g,m,0,0.55,0,0.018,1.05);C(g,m,0,1.1,0,0.1,0.03);
    for(const x of [-0.3,0,0.3]){
      if(x)B(g,m,x/2,1.1,0,Math.abs(x),0.02,0.02);
      C(g,mats.cloth({color:0xf1e6c8,roughness:0.6}),x,1.18,0,0.025,0.14);flame(g,x,1.29,0,1);
    }
    return done(g,flicker(g));
  },
  torch(o){   // wall sconce: back at z=0
    const g=new THREE.Group(),m=metal(0x3a3430);
    B(g,m,0,1.9,0.03,0.12,0.3,0.05);
    const arm=B(g,m,0,1.82,0.14,0.05,0.05,0.24);
    const cup=C(g,m,0,1.9,0.26,0.06,0.1);
    C(g,wood(0x4a3220),0,1.98,0.26,0.035,0.22);flame(g,0,2.14,0.26,2.4);
    return done(g,flicker(g));
  },
  pillar(o){
    const g=new THREE.Group(),m=stone(o.color||0xb2ada0),h=o.h||3.2;
    C(g,m,0,0.14,0,0.42,0.28);C(g,m,0,h/2,0,0.3,h-0.5);C(g,m,0,h-0.14,0,0.42,0.28);
    return done(g);
  },
  crystal(o){
    const g=new THREE.Group(),col=o.color||[0x7ad8ff,0xc79cff,0x8affc7,0xff9ad0][(o.seed|0)%4];
    const m=mats.glass({color:col,opacity:0.85,rim:1});
    const lit=mats.lamp({color:col,emissive:col,emissiveIntensity:0.55,roughness:0.25});
    for(let i=0;i<5;i++){
      const a=i*1.26+(o.seed|0),r=i?0.22:0,h=i?0.55+0.2*((i*37)%3):1.1;
      const c=part(g,oct,lit,Math.cos(a)*r,h*0.5,Math.sin(a)*r,0.14+0.03*(i%2),h*0.5,0.14+0.03*(i%2));c.rotation.z=i?Math.cos(a)*0.28:0;c.rotation.x=i?Math.sin(a)*0.28:0;
    }
    void m;
    return done(g,(t)=>{lit.emissiveIntensity=0.5+0.2*Math.sin(t*1.5)});
  },
  bed(o){
    const g=new THREE.Group(),m=wood(0x5a3a22);
    B(g,m,0,0.25,0,1.0,0.28,2.0);B(g,cloth(o.color||0xb04848),0,0.45,0.12,0.94,0.16,1.7);B(g,cloth(0xf0ebe0),0,0.56,-0.7,0.7,0.12,0.38);B(g,m,0,0.65,-1.0,1.0,0.9,0.08);
    return done(g);
  },
  bathtub(o){
    const g=new THREE.Group(),porcelain=mats.stone({color:0xf0f1ec,roughness:0.3});
    B(g,porcelain,0,0.3,0.4,0.8,0.6,1.7);B(g,mats.glow({color:0x8fcfe6}),0,0.58,0.4,0.62,0.02,1.5);
    for(const sx of [-1,1])for(const sz of [0,0.9])C(g,metal(0xb8a060),sx*0.3,0.04,sz-0.05+0.0,0.05,0.08);
    C(g,metal(0xc0c4c8),0,0.85,0.08,0.025,0.3);
    return done(g);
  },
  lamppost(o){
    const g=new THREE.Group(),m=metal(0x2c2c30),col=o.glow||0xffd58a;
    C(g,m,0,0.04,0,0.16,0.08);C(g,m,0,1.2,0,0.03,2.4);
    B(g,mats.glow({color:col,fog:false}),0,2.5,0,0.22,0.3,0.22);B(g,m,0,2.7,0,0.3,0.05,0.3);
    return done(g);
  },
  plant(o){
    const g=new THREE.Group(),leaf=mats.cloth({color:o.color||0x3f7a3a,roughness:0.8});
    C(g,mats.stone({color:0xa5623a,roughness:0.8}),0,0.2,0,0.22,0.4,0.16);
    for(let i=0;i<9;i++){const a=i*0.7,l=part(g,cone,leaf,Math.cos(a)*0.1,0.75,Math.sin(a)*0.1,0.09,0.7,0.09);l.rotation.z=Math.cos(a)*0.55;l.rotation.x=-Math.sin(a)*0.55}
    return done(g);
  },
  rug(o){
    const g=new THREE.Group(),c=o.color||0x8a2f35;
    const r=part(g,cyl,cloth(c),0,0.008,0,1.5,0.016,1.0);part(g,cyl,cloth(0xd8c08a),0,0.012,0,1.3,0.016,0.82);part(g,cyl,cloth(c),0,0.016,0,1.0,0.016,0.55);void r;
    return done(g);
  },
  barrel(o){
    const g=new THREE.Group(),m=wood(0x6a4527),hoop=metal(0x4a4a50);
    part(g,new THREE.CylinderGeometry(0.34,0.3,1,12),m,0,0.45,0,1,0.9,1);for(const y of [0.18,0.72])C(g,hoop,0,y,0,0.345,0.04);
    return done(g);
  },
  chest(o){
    const g=new THREE.Group(),m=wood(0x6e4a26),band=metal(0xb08a3a);
    B(g,m,0,0.2,0.3,0.9,0.4,0.55);const lid=part(g,new THREE.CylinderGeometry(0.275,0.275,0.9,12,1,false,0,Math.PI),m,0,0.4,0.3,1,1,1);lid.rotation.z=Math.PI/2;
    B(g,band,0,0.22,0.58,0.1,0.14,0.03);for(const x of [-0.3,0.3])B(g,band,x,0.2,0.3,0.05,0.42,0.57);
    return done(g);
  },
  statue(o){
    const g=new THREE.Group(),m=stone(o.color||0xa8a498);
    B(g,m,0,0.25,0,0.8,0.5,0.8);C(g,m,0,1.05,0,0.2,1.1,0.3);part(g,sph,m,0,1.8,0,0.2,0.22,0.2);B(g,m,0.3,1.2,0,0.1,0.7,0.12).rotation.z=-0.3;B(g,m,-0.3,1.2,0,0.1,0.7,0.12).rotation.z=0.3;
    return done(g);
  },
  fountain(o){
    const g=new THREE.Group(),m=stone(0x9a9890);
    C(g,m,0,0.25,0,1.3,0.5);C(g,mats.glow({color:0x6fb6d8,fog:false}),0,0.48,0,1.15,0.02);C(g,m,0,0.8,0,0.2,1.1);C(g,m,0,1.4,0,0.55,0.12);C(g,mats.glow({color:0x8fd0ea,fog:false}),0,1.47,0,0.5,0.02);
    const jet=part(g,cone,mats.glow({color:0xc8ecff,fog:false}),0,1.75,0,0.05,0.5,0.05);
    return done(g,t=>{jet.scale.y=0.5+0.08*Math.sin(t*6)});
  },
  anvil(o){
    const g=new THREE.Group(),m=metal(0x45474c);
    B(g,wood(0x5a3a22),0,0.25,0,0.5,0.5,0.4);B(g,m,0,0.58,0,0.7,0.14,0.28);B(g,m,0,0.7,0,0.45,0.12,0.26);B(g,m,0.42,0.68,0,0.22,0.06,0.16);
    return done(g);
  },
  brazier(o){
    const g=new THREE.Group(),m=metal(0x2e2a28);
    for(const a of [0,2.1,4.2])B(g,m,Math.cos(a)*0.2,0.3,Math.sin(a)*0.2,0.05,0.6,0.05).rotation.z=0.12;
    part(g,new THREE.CylinderGeometry(0.34,0.2,1,12),m,0,0.7,0,1,0.26,1);
    part(g,sph,mats.glow({color:0xff5a1e,fog:false}),0,0.8,0,0.28,0.08,0.28);
    for(const [x,z,s] of [[0,0,2.8],[0.12,0.06,2],[-0.1,0.08,2.2]])flame(g,x,0.95,z,s);
    return done(g,flicker(g));
  },
  couch(o){
    const g=new THREE.Group(),c=cloth(o.color||0x4a5a8a);
    B(g,c,0,0.25,0.4,1.9,0.4,0.85);B(g,c,0,0.65,0.05,1.9,0.5,0.2);for(const s of [-1,1])B(g,c,s*0.95,0.45,0.4,0.18,0.5,0.85);
    return done(g);
  },
  bench(o){
    const g=new THREE.Group(),m=wood(o.color||0x6a4a2a);
    B(g,m,0,0.45,0.25,1.5,0.07,0.4);B(g,m,0,0.75,0.05,1.5,0.35,0.05);for(const s of [-1,1])B(g,m,s*0.65,0.22,0.25,0.07,0.45,0.35);
    return done(g);
  },
  throne(o){
    const g=new THREE.Group(),m=wood(0x4a2a1a),gold=metal(0xc9a13f),red=cloth(0x7a1f2a);
    B(g,m,0,0.3,0.4,0.9,0.6,0.8);B(g,red,0,0.65,0.4,0.7,0.12,0.62);B(g,m,0,1.4,0.05,0.9,1.6,0.14);B(g,gold,0,2.3,0.05,0.5,0.25,0.12);
    for(const s of [-1,1]){B(g,m,s*0.5,0.8,0.4,0.12,0.5,0.7);part(g,sph,gold,s*0.5,1.1,0.72,0.07,0.07,0.07)}
    return done(g);
  },
  mushroom(o){
    const g=new THREE.Group(),cap=mats.lamp({color:0xd8556a,emissive:0x8a2a48,emissiveIntensity:0.45,roughness:0.6});
    for(const [x,z,s] of [[0,0,1],[0.35,0.15,0.6],[-0.28,0.2,0.45]]){
      C(g,cloth(0xe9dfc8),x,0.18*s,z,0.07*s,0.36*s);part(g,sph,cap,x,0.38*s,z,0.22*s,0.13*s,0.22*s);
    }
    return done(g);
  },
  stalagmite(o){
    const g=new THREE.Group(),m=stone(o.color||0x6a625c);
    part(g,cone,m,0,0.7,0,0.28,1.4,0.28);part(g,cone,m,0.3,0.35,0.1,0.15,0.7,0.15);part(g,cone,m,-0.2,0.25,-0.15,0.12,0.5,0.12);
    return done(g);
  },
  console(o){   // wall console with a lit screen: back at z=0
    const g=new THREE.Group(),m=metal(0x3a424e),scr=mats.glow({color:o.glow||0x5fe0ff,fog:false});
    B(g,m,0,0.45,0.3,1.3,0.9,0.6);B(g,m,0,1.2,0.12,1.3,0.7,0.1).rotation.x=-0.2;B(g,scr,0,1.2,0.19,1.15,0.55,0.02).rotation.x=-0.2;
    for(let i=0;i<6;i++)B(g,mats.glow({color:[0xff6a4a,0x6aff8a,0xffd24a][i%3],fog:false}),-0.45+i*0.18,0.92,0.4,0.07,0.02,0.07);
    return done(g);
  },
  banner(o){
    const g=new THREE.Group(),c=o.color||0x8a1f2e;
    B(g,metal(0xb08a3a),0,3.15,0.05,0.9,0.05,0.05);B(g,cloth(c),0,2.4,0.05,0.8,1.5,0.02);B(g,cloth(0xc9a13f),0,2.4,0.07,0.28,0.28,0.01).rotation.z=Math.PI/4;
    return done(g);
  },
  chandelier(o){
    const g=new THREE.Group(),m=metal(0x3a3430);
    C(g,m,0,-0.5,0,0.015,1);part(g,tor,m,0,-1.0,0,0.55,0.55,0.55).rotation.x=Math.PI/2;
    for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.cos(a)*0.55,z=Math.sin(a)*0.55;C(g,mats.cloth({color:0xf1e6c8}),x,-0.9,z,0.025,0.14);flame(g,x,-0.78,z,1)}
    return done(g,flicker(g));
  },
  sink(o){
    const g=new THREE.Group(),p=mats.stone({color:0xf0f1ec,roughness:0.3});
    B(g,p,0,0.82,0.22,0.6,0.1,0.42);B(g,p,0,0.4,0.1,0.14,0.8,0.14);C(g,metal(0xc0c4c8),0,0.97,0.08,0.02,0.2);B(g,mats.glass({basic:true,color:0xcfe8ef,opacity:0.7}),0,1.45,0.02,0.5,0.7,0.02);
    return done(g);
  },
  toilet(o){
    const g=new THREE.Group(),p=mats.stone({color:0xf0f1ec,roughness:0.3});
    B(g,p,0,0.2,0.4,0.38,0.4,0.55);B(g,p,0,0.7,0.1,0.4,0.45,0.18);B(g,p,0,0.43,0.42,0.42,0.05,0.5);
    return done(g);
  },
  cactus(o){
    const g=new THREE.Group(),m=cloth(0x4a8a4a);
    C(g,m,0,0.6,0,0.15,1.2);B(g,m,0.28,0.8,0,0.32,0.1,0.1);C(g,m,0.4,0.95,0,0.09,0.4);B(g,m,-0.26,0.55,0,0.3,0.1,0.1);C(g,m,-0.38,0.7,0,0.08,0.36);
    return done(g);
  },
  window(o){   // wall window: back at z=0, a lit pane
    const g=new THREE.Group(),fr=wood(0x4a3220);
    B(g,mats.glow({color:o.glow||0xbfe4ff,fog:false}),0,1.7,0.02,0.9,1.2,0.02);
    B(g,fr,0,2.32,0.04,1.1,0.1,0.08);B(g,fr,0,1.08,0.04,1.1,0.1,0.1);for(const s of [-1,1])B(g,fr,s*0.5,1.7,0.04,0.1,1.3,0.08);B(g,fr,0,1.7,0.04,0.05,1.2,0.06);B(g,fr,0,1.7,0.04,0.9,0.05,0.06);
    return done(g);
  },
  tank(o){
    const g=new THREE.Group(),m=metal(0x4a5260);
    C(g,m,0,0.08,0,0.55,0.16);C(g,m,0,1.95,0,0.55,0.16);part(g,new THREE.CylinderGeometry(0.5,0.5,1,16,1,true),mats.glass({color:0x7ad8c8,opacity:0.35,rim:1}),0,1.0,0,1,1.8,1);
    C(g,mats.glow({color:0x4ae0b8,fog:false}),0,0.9,0,0.28,1.4);
    return done(g,(t)=>{g.children[3].scale.y=1.4+0.05*Math.sin(t*2)});
  },
  hologram(o){
    const g=new THREE.Group(),m=metal(0x2c333c),h=mats.glow({color:o.glow||0x5ff0ff,fog:false,transparent:true,opacity:0.5,wireframe:true});
    C(g,m,0,0.15,0,0.35,0.3);const ball=part(g,new THREE.IcosahedronGeometry(1,1),h,0,1.1,0,0.4,0.4,0.4);
    return done(g,t=>{ball.rotation.y=t*0.8;ball.position.y=1.1+0.05*Math.sin(t*1.5)});
  },
};
export const FURNISHINGS=Object.keys(MODELS);
export function furnishing(id,opts={}){
  const make=MODELS[id];
  if(!make)throw new Error('Unknown furnishing '+id);
  const g=make(opts);g.name='furn-'+id;return g;
}
