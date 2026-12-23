// Keep Siege towers, traps and props beyond the arrow tower, cannon and spikes (siege.js). Towers pose(t,{aim,attack,fallen}) with
// userData.setLevel(1..3); traps pose(t,{attack,spent}) (spent 0 armed, 1 used up). Footprints are a 1.6 m road tile. Feet at y=0, meters.
import * as THREE from 'three';
import {painted,glow} from '../lib/materials.js';
import {adaptPose,sway} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {furnishing} from './furnishings.js';
import {EMBER,SOOT,HORN,IRON,BLUE,STEEL,GOLD,LEATHER,STONE,STONED,TIMBER,DARK,
  eyes,shiny,turn,tint,plate,part,pivot,tower,towerBase} from './siege-kit.js';

const ICE=0x9fe0f6,ICED=0x4aa8dc,SNOW=0xeef6fb,COPPER=0xc8743a,COPPERD=0x8a4a26,HOT=0xff6a14,FIRE=0xffc040,ARC=0xbfeaff,TAR=0x231c18,ROPE=0xc9a86a;
const icy=()=>painted({roughness:0.18,metalness:0.1,flatShading:true,emissive:0x0e3448});
const ring=(hex,radius,tube,y,segments=14)=>tint(new THREE.TorusGeometry(radius,tube,6,segments),hex,{y,q:turn(TAU/4)});
const crystal=(r,up,down,hex,where={})=>[tint(new THREE.ConeGeometry(r,up,6),hex,{...where,y:(where.y||0)+up/2}),
  tint(new THREE.ConeGeometry(r,down,6),hex===ICE?ICED:ICE,{...where,y:(where.y||0)-down/2,q:turn(Math.PI)})];

// ---- frost: a floating crystal over a ring of leaning ice stones --------------------------------------------------------------
export const siegeFrostTowerModel=()=>tower('siege-frost',{h:0.5,r:0.62,recoil:0,extend({top,body}){
    const shards=pivot(top,0,0.75,0,part('siege-frost:shards',()=>{
      const out=[];
      for(let i=0;i<4;i++){const a=i/4*TAU;out.push(...crystal(0.085,0.24,0.16,ICE,{x:Math.sin(a)*0.55,y:i%2?0.14:-0.1,z:Math.cos(a)*0.55}))}
      return out;
    },icy()));
    const heart=top.children[0];
    return (t,aim,attack)=>{
      heart.position.y=sway(t*1.6,0.06);heart.rotation.y=t*0.6;shards.rotation.y=-t*(0.9+attack*3);
      heart.scale.setScalar(1+Math.sin(attack*Math.PI)*0.22);
    };
  }},
  b=>{
    const out=[tint(new THREE.CylinderGeometry(0.66,0.74,0.34,9),STONED,{y:0.17}),ring(STONE,0.57,0.11,0.42,9)];
    out.push(tint(new THREE.CylinderGeometry(0.46,0.46,0.1,9),ICED,{y:0.36}));
    for(let i=0;i<5;i++){
      const a=i/5*TAU+0.3,x=Math.sin(a)*0.56,z=Math.cos(a)*0.56;
      // great splinters of ice leaning out of the ring, each with a stone footing
      b.box(i%2?STONE:STONED,x,0.52,z,0.2,0.16,0.16,turn(0,a,0));
      const lean=turn(Math.cos(a)*0.24,0,-Math.sin(a)*0.24);
      b.cone(i%2?ICE:ICED,x*1.08,0.84,z*1.08,0.1,0.66,0.1,lean);b.cone(SNOW,x*1.19,1.11,z*1.19,0.035,0.16,0.035,lean);
      b.cone(ICE,Math.sin(a+0.6)*0.4,0.53,Math.cos(a+0.6)*0.4,0.07,0.28,0.07,turn(Math.cos(a)*0.3,0,-Math.sin(a)*0.3));
    }
    return out;
  },
  ()=>crystal(0.3,0.85,0.5,ICE,{y:0.82}),icy());

// ---- flame: a tripod brazier with a brass nozzle that turns on its victims ----------------------------------------------------
export const siegeFlameTowerModel=()=>tower('siege-flame',{h:1.25,r:0.56,collar:{r:0.34,y:0.82},recoil:0.08,extend({top}){
    const fire=pivot(top,0,0.34,0,part('siege-flame:fire',b=>{
      b.cone(HOT,0,0.26,0,0.26,0.55,0.26);b.cone(FIRE,0,0.2,0.07,0.15,0.4,0.15);
      for(let i=0;i<5;i++){const a=i/5*TAU;b.cone(i%2?HOT:0xe8420c,Math.sin(a)*0.24,0.15,Math.cos(a)*0.24,0.1,0.32,0.1,turn(Math.cos(a)*0.25,0,-Math.sin(a)*0.25))}
    },eyes()));
    const jet=pivot(top,0,0.17,0.92,part('siege-flame:jet',b=>{
      b.cone(HOT,0,0,0.5,0.3,1,0.3,turn(-TAU/4));b.cone(FIRE,0,0,0.3,0.15,0.6,0.15,turn(-TAU/4));
    },glow({vertexColors:true,toneMapped:false,transparent:true,opacity:0.85,depthWrite:false})));
    return (t,aim,attack)=>{
      fire.scale.set(1+sway(t*13,0.07),1+sway(t*9,0.14)+sway(t*17,0.07),1+sway(t*11,0.07));fire.rotation.y=t*1.3;
      jet.visible=attack>0;jet.scale.set(0.7+attack*0.4+sway(t*31,0.1),0.7+attack*0.4+sway(t*27,0.1),attack*(1.25+sway(t*23,0.15)));
    };
  }},
  b=>{
    const out=[tint(new THREE.CylinderGeometry(0.56,0.66,0.22,9),STONE,{y:0.11})];
    for(let i=0;i<3;i++){const a=i/3*TAU+Math.PI/3,x=Math.sin(a),z=Math.cos(a);
      b.pipe(IRON,[x*0.52,0.2,z*0.52],[x*0.2,1.25,z*0.2],0.07);b.ellipsoid(DARK,x*0.52,0.22,z*0.52,0.11,0.08,0.11);}
    b.pipe(DARK,[0,0.2,0],[0,1.25,0],0.09);
    out.push(ring(IRON,0.31,0.035,0.72),tint(new THREE.CylinderGeometry(0.2,0.2,0.12,8),IRON,{y:1.22}));
    return out;
  },
  b=>{
    const out=[tint(new THREE.CylinderGeometry(0.48,0.22,0.38,10),DARK,{y:0.2}),ring(IRON,0.48,0.055,0.39)];
    for(let i=0;i<8;i++){const a=i/8*TAU+0.39;b.cone(IRON,Math.sin(a)*0.48,0.52,Math.cos(a)*0.48,0.045,0.2,0.045)}
    b.pipe(GOLD,[0,0.17,0.2],[0,0.17,0.82],0.085);b.pipe(COPPERD,[0,0.17,0.74],[0,0.17,0.92],0.13);b.pipe(SOOT,[0,0.17,0.9],[0,0.17,0.935],0.09);
    for(const z of [0.4,0.62])b.pipe(IRON,[0,0.17,z],[0,0.17,z+0.05],0.11);
    return out;
  },shiny());

// ---- storm: a copper-ringed spire with a charged ball on top -------------------------------------------------------------------
export const siegeStormTowerModel=()=>tower('siege-storm',{h:0.75,r:0.55,recoil:0,extend({top}){
    const arcs=pivot(top,0,1.72,0,part('siege-storm:arcs',b=>{
      for(let i=0;i<5;i++){
        const a=i/5*TAU,x=Math.sin(a),z=Math.cos(a),up=i%2?0.16:-0.12;
        b.pipe(ARC,[x*0.2,0,z*0.2],[x*0.32+z*0.09,up*0.4+0.08,z*0.32-x*0.09],0.014);
        b.pipe(ARC,[x*0.32+z*0.09,up*0.4+0.08,z*0.32-x*0.09],[x*0.52,up,z*0.52],0.01);
      }
    },eyes()));
    return (t,aim,attack)=>{
      // a restless spark now and then, a full crown while it fires
      arcs.visible=attack>0||Math.sin(t*7)*Math.sin(t*2.3)>0.55;arcs.rotation.y=Math.floor(t*17)*2.4;
      arcs.scale.setScalar(0.6+attack*0.8);
    };
  }},
  b=>{
    towerBase(b,0.75,0.5);
    for(let i=0;i<4;i++){const a=i/4*TAU+TAU/8;b.pipe(COPPERD,[Math.sin(a)*0.5,0.75,Math.cos(a)*0.5],[Math.sin(a)*0.13,1.35,Math.cos(a)*0.13],0.04)}
  },
  b=>{
    b.cone(IRON,0,0.78,0,0.17,1.55,0.17);b.pipe(IRON,[0,0.1,0],[0,1.6,0],0.05);
    const out=[];
    [[0.3,0.4],[0.54,0.34],[0.8,0.28],[1.04,0.23],[1.26,0.18],[1.45,0.14]].forEach(([y,r],i)=>out.push(ring(i%2?COPPERD:COPPER,r,0.052,y)));
    b.ellipsoid(COPPER,0,1.72,0,0.2,0.2,0.2);out.push(ring(GOLD,0.2,0.022,1.72));
    return out;
  },shiny());

// ---- ballista: a great bow on a turntable --------------------------------------------------------------------------------------
export const siegeBallistaModel=()=>{
  let string,cocked,bolt;
  return tower('siege-ballista',{h:0.8,r:0.66,recoil:0.1,extend({top}){
    const curve=[[1.05,0.14],[0.82,0.36],[0.56,0.5],[0.3,0.56]];
    top.children[0].add(part('siege-ballista:bow',b=>{
      for(const s of [-1,1]){
        for(let i=1;i<curve.length;i++){const [x0,z0]=curve[i-1],[x1,z1]=curve[i];b.pipe(i===1?STEEL:0xb07a3c,[s*x0,0.45,z0],[s*x1,0.45,z1],0.04+i*0.017)}
        b.ellipsoid(GOLD,s*1.05,0.45,0.14,0.06,0.06,0.06);b.pipe(IRON,[s*0.55,0.36,0.5],[s*0.55,0.54,0.5],0.09);
      }
    },shiny()));
    const line=(key,z)=>part(key,b=>{for(const s of [-1,1])b.pipe(0xe8e0cc,[s*1.05,0.45,0.14],[0,0.47,z],0.013)});
    string=line('siege-ballista:string',0.14);cocked=line('siege-ballista:cocked',-0.4);
    bolt=part('siege-ballista:bolt',b=>{
      b.pipe(TIMBER,[0,0.52,-0.42],[0,0.52,0.92],0.032);b.cone(STEEL,0,0.52,1.06,0.09,0.3,0.09,turn(TAU/4));
      for(const x of [-1,1])b.box(EMBER,x*0.055,0.52,-0.34,0.09,0.015,0.2,x*0.2);
      b.box(EMBER,0,0.58,-0.34,0.015,0.1,0.2);
    });
    top.children[0].add(string,cocked,bolt);
    return (t,aim,attack)=>{const loose=attack>0.15;string.visible=loose;cocked.visible=!loose;bolt.visible=!loose};
  }},
  b=>{
    towerBase(b,0.66,0.6);b.pipe(TIMBER,[0,0.7,0],[0,0.82,0],0.42);
  },
  b=>{
    b.pipe(TIMBER,[0,0,0],[0,0.34,0],0.14);b.box(TIMBER,0,0.37,0.04,0.22,0.14,1.32);b.box(DARK,0,0.45,0.04,0.07,0.025,1.3);
    b.box(DARK,0,0.4,0.58,0.66,0.12,0.14);
    b.pipe(IRON,[-0.24,0.36,-0.52],[0.24,0.36,-0.52],0.06);
    for(const s of [-1,1]){b.pipe(IRON,[s*0.2,0.36,-0.52],[s*0.26,0.36,-0.52],0.15);for(let i=0;i<4;i++){const a=i/4*TAU;b.pipe(TIMBER,[s*0.28,0.36,-0.52],[s*0.28,0.36+Math.cos(a)*0.2,-0.52+Math.sin(a)*0.2],0.022)}}
  });
};

// ---- traps ---------------------------------------------------------------------------------------------------------------------
function trap(build){
  const root=new THREE.Group(),hook=build(root);
  root.userData.pose=(t,attack=0,spent=0)=>hook(t,attack,spent);
  root.userData.pose(0);
  return adaptPose(root,['attack','spent']);
}
export const siegeTarModel=()=>trap(root=>{
  const pool=pivot(root,0,0,0,part('siege-tar:pool',b=>{
    for(const [x,z,rx,rz,i] of [[0,0,0.68,0.62,0],[0.4,0.3,0.35,0.34,1],[-0.45,-0.25,0.33,0.4,2],[-0.3,0.45,0.3,0.27,3],[0.42,-0.42,0.28,0.3,4]])
      {b.ellipsoid(0x4a3726,x,0.006,z,rx+0.07,0.018+i*0.001,rz+0.07);b.ellipsoid(TAR,x,0.018,z,rx,0.03+i*0.002,rz)}
    // slow glossy swirls on the surface
    for(const [x,z,l,a] of [[-0.12,0.02,0.2,0.5],[0.22,0.2,0.14,-0.4],[-0.4,-0.32,0.11,1.1],[0.34,-0.38,0.1,0.2],[0.02,-0.2,0.09,-1]])b.ellipsoid(0x6a5846,x,0.048,z,l,0.006,0.018,a);
  },painted({roughness:0.2,metalness:0.2})));
  // the barrel it came out of, tipped on its side at the edge
  root.add(part('siege-tar:barrel',b=>{
    b.pipe(TIMBER,[0.3,0.17,-0.66],[0.76,0.17,-0.5],0.17);
    for(const k of [0.14,0.8])b.pipe(IRON,[0.3+0.46*k,0.17,-0.66+0.16*k],[0.3+0.46*(k+0.08),0.17,-0.66+0.16*(k+0.08)],0.182);
    b.pipe(TAR,[0.29,0.17,-0.664],[0.305,0.17,-0.658],0.14);b.ellipsoid(TAR,0.24,0.06,-0.64,0.12,0.09,0.1);
  }));
  const bubbles=[[-0.2,0.15],[0.25,-0.05],[0.05,0.35],[-0.35,-0.25],[0.3,0.3]].map(([x,z],i)=>
    pivot(root,x,0.03,z,part('siege-tar:bubble',b=>{b.ellipsoid(0x2e2620,0,0,0,0.085,0.075,0.085);b.ellipsoid(0x8a7a66,0.025,0.05,0.035,0.018,0.014,0.018)},painted({roughness:0.1,metalness:0.3}))));
  return (t,attack,spent)=>{
    pool.scale.set(1-spent*0.4,1-spent*0.5,1-spent*0.4);
    bubbles.forEach((m,i)=>{const k=(t*(0.55+attack)+i*0.37)%1;m.visible=!spent;m.scale.setScalar(0.25+k*(0.9+attack*0.8))});
  };
});
export const siegeMineModel=()=>trap(root=>{
  const mine=pivot(root,0,0,0,part('siege-mine:shell',b=>{
    const out=[tint(new THREE.CylinderGeometry(0.46,0.54,0.13,12),IRON,{y:0.065}),
      tint(new THREE.SphereGeometry(0.34,12,6,0,TAU,0,TAU/4),0x2e3038,{y:0.12})];
    out.push(ring(GOLD,0.42,0.028,0.135),ring(EMBER,0.27,0.025,0.34));
    for(let i=0;i<8;i++){const a=i/8*TAU,x=Math.sin(a),z=Math.cos(a);b.cone(STEEL,x*0.3,0.34,z*0.3,0.05,0.2,0.05,turn(z*0.75,0,-x*0.75))}
    b.pipe(DARK,[0,0.4,0],[0,0.52,0],0.075);
    return out;
  },shiny()));
  const light=pivot(mine,0,0.57,0,part('siege-mine:light',b=>b.ellipsoid(0xff3018,0,0,0,0.075,0.075,0.075),eyes()));
  const crater=pivot(root,0,0,0,part('siege-mine:crater',b=>{
    const out=[tint(new THREE.CylinderGeometry(0.6,0.66,0.025,11),0x1a1614,{y:0.012}),ring(0x4a3a2c,0.55,0.07,0.02,11)];
    for(let i=0;i<9;i++){const a=i*2.4,d=0.25+(i%4)*0.13;b.box(i%3?SOOT:IRON,Math.sin(a)*d,0.05,Math.cos(a)*d,0.09,0.05,0.13,turn(i*0.3,a,i*0.2))}
    return out;
  }));
  const blast=pivot(root,0,0.25,0,part('siege-mine:blast',b=>{
    b.ellipsoid(FIRE,0,0,0,0.36,0.32,0.36);
    for(let i=0;i<10;i++){const a=i/10*TAU,up=i%2?0.34:0.06;b.cone(HOT,Math.sin(a)*0.45,up,Math.cos(a)*0.45,0.1,0.42,0.1,turn(Math.cos(a)*1.1,0,-Math.sin(a)*1.1))}
    for(let i=0;i<5;i++){const a=i*2.4;b.ellipsoid(i%2?0x4a3a34:0x2e2422,Math.sin(a)*0.5,0.3+(i%3)*0.12,Math.cos(a)*0.5,0.09,0.09,0.09)}
  },glow({vertexColors:true,toneMapped:false,transparent:true,opacity:0.72,depthWrite:false})));
  return (t,attack,spent)=>{
    mine.visible=!spent;crater.visible=!!spent;
    light.scale.setScalar((t*1.6)%1<0.45?1:0.45);
    blast.visible=attack>0;blast.scale.setScalar(0.4+Math.sin(Math.min(1,attack)*Math.PI*0.5)*1.0);
  };
});
export const siegeSnareModel=()=>trap(root=>{
  root.add(part('siege-snare:stakes',b=>{
    for(const [x,z] of [[-0.68,-0.68],[0.68,-0.68],[-0.68,0.68],[0.68,0.68]]){
      b.pipe(TIMBER,[x,0,z],[x*1.04,0.3,z*1.04],0.055);b.cone(TIMBER,x*1.052,0.36,z*1.052,0.055,0.12,0.055);
      b.pipe(ROPE,[x*1.02,0.17,z*1.02],[x*0.6,0.04,z*0.6],0.022);
    }
  }));
  // the net lies flat until it springs, then its rim whips up and in
  const flat=pivot(root,0,0.035,0,part('siege-snare:net',()=>{
    const out=[ring(ROPE,0.62,0.035,0,16),ring(ROPE,0.34,0.02,0,12),ring(LEATHER,0.09,0.035,0,8)];
    for(let i=0;i<4;i++)out.push(tint(new THREE.BoxGeometry(1.24,0.022,0.026),ROPE,{q:turn(0,i/4*Math.PI,0)}));
    return out;
  }));
  const cage=pivot(root,0,0,0,part('siege-snare:cage',b=>{
    const top=[0,0.95,0];
    for(let i=0;i<8;i++){const a=i/8*TAU,x=Math.sin(a),z=Math.cos(a);b.pipe(ROPE,[x*0.55,0.02,z*0.55],[x*0.34,0.62,z*0.34],0.02);b.pipe(ROPE,[x*0.34,0.62,z*0.34],top,0.02)}
    b.ellipsoid(LEATHER,0,0.95,0,0.08,0.08,0.08);b.pipe(ROPE,top,[0,1.2,0],0.025);
    return [ring(ROPE,0.55,0.03,0.03,16),ring(ROPE,0.455,0.018,0.32,16),ring(ROPE,0.34,0.018,0.62,12)];
  }));
  return (t,attack,spent)=>{
    const up=spent?0:Math.min(1,attack*2);
    cage.visible=up>0;cage.scale.set(1.25-up*0.25,Math.max(0.01,up),1.25-up*0.25);
    flat.visible=up===0;flat.scale.set(1-spent*0.35,1,1-spent*0.15);flat.rotation.y=spent*0.6;
  };
});

// ---- props ---------------------------------------------------------------------------------------------------------------------
/** The lobby map table: the catalog's furnishing table with a framed board. userData.top is the board face (1.4 x 0.8 m, texture top toward -z). */
export function siegeMapTableModel(){
  const root=new THREE.Group();
  root.add(furnishing('table',{color:0x5f4128}));
  root.add(part('siege-maptable:frame',b=>{
    for(const z of [-0.43,0.43])b.box(TIMBER,0,0.8,z,1.5,0.07,0.06);
    for(const x of [-0.73,0.73])b.box(TIMBER,x,0.8,0,0.06,0.07,0.8);
    for(const x of [-0.73,0.73])for(const z of [-0.43,0.43])b.ellipsoid(GOLD,x,0.845,z,0.04,0.025,0.04);
    // two little pieces and a marker flag stand on the frame's corners, clear of the map
    b.pipe(STONE,[-0.73,0.84,-0.43],[-0.73,0.98,-0.43],0.045);b.cone(BLUE,-0.73,1.04,-0.43,0.06,0.12,0.06);
    b.pipe(TIMBER,[0.73,0.84,-0.43],[0.73,1.06,-0.43],0.012);b.box(EMBER,0.66,1.01,-0.43,0.13,0.08,0.012);
    b.pipe(HORN,[0.6,0.84,0.45],[0.34,0.845,0.47],0.016);
  }));
  const face=new THREE.PlaneGeometry(1.4,0.8).rotateX(-TAU/4);
  const top=new THREE.Mesh(face,new THREE.MeshStandardMaterial({color:0xd8c494,roughness:0.9}));
  top.position.y=0.79;top.name='map-face';root.add(top);
  root.userData.top=top;
  return root;
}
/** A standing rack with two empty pegs. Parent a weapon model to userData.slot: it stands upright, its grip at the slot. Faces +z. */
export function siegeWeaponRackModel(){
  const root=new THREE.Group();
  root.add(part('siege-rack',b=>{
    for(const x of [-0.52,0.52]){b.box(TIMBER,x,0.85,-0.08,0.11,1.7,0.11);b.box(DARK,x,0.04,0,0.16,0.08,0.66);b.ellipsoid(GOLD,x,1.74,-0.08,0.08,0.07,0.08)}
    for(const y of [0.42,1.3])b.box(TIMBER,0,y,-0.09,1.04,0.1,0.07);
    b.box(0x22345a,0,0.86,-0.14,0.9,0.74,0.03);
    b.box(TIMBER,0,0.14,0.1,1.04,0.06,0.3);
    // the pegs: a fork around the grip, empty until a weapon hangs in it
    for(const y of [0.74,1.14])for(const x of [-0.085,0.085]){b.pipe(IRON,[x,y,-0.08],[x,y,0.1],0.022);b.ellipsoid(GOLD,x,y,0.11,0.03,0.03,0.03)}
    for(const y of [0.74,1.14])b.box(IRON,0,y,-0.08,0.24,0.05,0.06);
  }));
  const slot=new THREE.Object3D();slot.position.set(0,0.9,0.05);root.add(slot);
  root.userData.slot=slot;
  return root;
}
/** The gold banner of Siege Rank 10, on its own pole, about 2.9 m. pose(t) stirs the cloth. */
export function siegeBannerModel(){
  const root=new THREE.Group();
  root.add(part('siege-banner:pole',b=>{
    b.pipe(TIMBER,[0,0,0],[0,2.75,0],0.045);b.pipe(TIMBER,[-0.5,2.55,0],[0.5,2.55,0],0.03);
    b.ellipsoid(GOLD,0,2.8,0,0.08,0.08,0.08);b.cone(GOLD,0,2.98,0,0.055,0.26,0.055);
    for(const x of [-0.52,0.52])b.ellipsoid(GOLD,x,2.55,0,0.055,0.055,0.055);
    b.box(STONED,0,0.07,0,0.46,0.14,0.46);b.box(STONE,0,0.18,0,0.3,0.1,0.3);
  },shiny()));
  const cloth=pivot(root,0,2.53,0.05,part('siege-banner:cloth',b=>{
    const out=[plate(0xf2b92c,[[-0.42,0],[0.42,0],[0.42,-1.5],[0,-1.22],[-0.42,-1.5]],0.025)];
    for(const x of [-0.36,0.36])b.box(0x9a6a14,x,-0.68,0,0.05,1.3,0.04);
    for(const z of [-0.025,0.025]){
      out.push(plate(0xfff0b0,[[-0.22,-0.34],[-0.11,-0.52],[0,-0.28],[0.11,-0.52],[0.22,-0.34],[0.17,-0.74],[-0.17,-0.74]],0.012,{z}));
      b.box(0x9a6a14,0,-0.83,z,0.36,0.07,0.012);
    }
    return out;
  }));
  root.userData.pose=t=>{cloth.rotation.x=sway(t,0.07,1.6);cloth.rotation.y=sway(t,0.12,1.1,1)};
  return adaptPose(root,[]);
}
/** A dark slate with a gold rim for the small card over a target. Centered on the origin, faces +z. userData.face (0.84 x 0.44 m) takes a texture. */
export function siegeCardModel(){
  const root=new THREE.Group();
  root.add(part('siege-card',b=>{
    b.box(DARK,0,0,-0.02,0.9,0.5,0.025);
    for(const y of [-0.25,0.25])b.box(GOLD,0,y,-0.015,0.94,0.028,0.04);
    for(const x of [-0.46,0.46])b.box(GOLD,x,0,-0.015,0.028,0.52,0.04);
  }));
  const face=new THREE.Mesh(new THREE.PlaneGeometry(0.84,0.44),new THREE.MeshBasicMaterial({color:0x1d1a24,toneMapped:false}));
  face.position.z=0.001;root.add(face);
  root.userData.face=face;
  return root;
}
