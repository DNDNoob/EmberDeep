// What the events put on the street that is not a person: props and two animals in the city's own material, and the bard's lights.
// Everything made here has x,y,z,yaw,visible and remove(); update() writes them into the scene.
import * as THREE from 'three';
import {EVENT_MODELS} from '../../assets/aritor-events.js';
import * as PROPS from '../../assets/aritor-props.js';
import {ordusBasket} from '../../assets/aritor-isles.js';
import {lifeParts,poseParts,partMatrices} from '../../assets/aritor-life.js';

const MADE={...EVENT_MODELS,ordus:()=>ordusBasket({seed:2}),crate:()=>PROPS.crate({seed:2}),cart:()=>PROPS.cart({seed:3,load:3}),carriage:()=>PROPS.carriage({seed:2})};
const SMALL=new Set(['coin','gobum','loaf','lamp','purse','hearth','padorakCake']);   // too small for a shadow to be worth its draw
export function createStage({scene,shadowScene,materials}){
  const geo=new Map(),things=new Set(),own=[];
  const plain=materials?null:new THREE.MeshBasicMaterial({vertexColors:true});if(plain)own.push(plain);
  const geometry=name=>{let g=geo.get(name);if(!g)geo.set(name,g=MADE[name]());return g};
  const mesh=(g,parent,shade)=>{const m=new THREE.Mesh(g,materials?.solid||plain);parent.add(m);
    if(shade&&materials?.shadow&&shadowScene){const s=new THREE.Mesh(g,materials.shadow);s.layers.set(3);s.matrixAutoUpdate=false;shadowScene.add(s);(parent.userData.shadows||=[]).push([m,s])}return m};
  function thing(node,extra={}){
    const o={x:0,y:0,z:0,yaw:0,pitch:0,roll:0,scale:1,visible:true,node,...extra,
      remove(){things.delete(o);node.removeFromParent();for(const [,s] of node.userData.shadows||[])s.removeFromParent()}};
    node.rotation.order='YXZ';scene?.add(node);things.add(o);return o;
  }
  const prop=name=>{const node=new THREE.Group(),spin=new THREE.Group();node.add(spin);mesh(geometry(name),spin,!SMALL.has(name));node.userData.shadows=spin.userData.shadows;
    // a ball turns as it rolls
    return thing(node,{name,spin(dx,dz){const a=Math.hypot(dx,dz);if(a>1e-5)spin.rotateOnWorldAxis(AXIS.set(dz/a,0,-dx/a),a)}})};
  const AXIS=new THREE.Vector3();
  function creature(kind,x,z,ground){
    let K=geo.get(kind);
    if(!K){const parts=lifeParts(kind,{seed:2,lod:0});K={parts,dispose(){for(const q of this.geos)q.dispose()}};
      K.geos=parts.map(q=>{const g=q.geometry.clone();if(!g.attributes.fc)g.setAttribute('fc',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*4),4));return g});geo.set(kind,K)}
    const node=new THREE.Group(),meshes=K.geos.map(g=>{const m=mesh(g,node,true);m.matrixAutoUpdate=false;return m}),M=[];
    const o=thing(node,{x,z,y:ground(x,z),lift:0,state:'walk',
      pose(t){o.y=ground(o.x,o.z)+o.lift;partMatrices(K.parts,poseParts(K.parts,t,{speed:o.state==='walk'?1:0,state:o.state==='stand'?'idle':o.state}),M);meshes.forEach((m,i)=>m.matrix.copy(M[i]))}});
    o.pose(0);return o;
  }
  // a ball of light: a bright core in a soft halo
  const ballGeo=new THREE.SphereGeometry(1,12,8);own.push(ballGeo);const glows=new Map();
  function light(color){
    let M=glows.get(color);
    if(!M){M=[new THREE.MeshBasicMaterial({color}),new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.24,blending:THREE.AdditiveBlending,depthWrite:false})];own.push(...M);glows.set(color,M)}
    const node=new THREE.Group(),core=new THREE.Mesh(ballGeo,M[0]),halo=new THREE.Mesh(ballGeo,M[1]);core.scale.setScalar(0.085);halo.scale.setScalar(0.22);node.add(core,halo);return thing(node);
  }
  // a ripple on water, and a small page that is drawn on while it is looked at
  const ringGeo=new THREE.RingGeometry(0.82,1,32).rotateX(-Math.PI/2),ringMat=new THREE.MeshBasicMaterial({color:0xbfe4ee,transparent:true,opacity:0.6,depthWrite:false});own.push(ringGeo,ringMat);
  const ring=()=>thing(new THREE.Group().add(new THREE.Mesh(ringGeo,ringMat)));
  function card(w,h,paint){
    const c=globalThis.document?.createElement('canvas');let tex=null,g=null;if(c){c.width=w;c.height=h;g=c.getContext('2d');tex=new THREE.CanvasTexture(c);tex.magFilter=THREE.NearestFilter;tex.colorSpace=THREE.SRGBColorSpace}
    const geo=new THREE.PlaneGeometry(w/200,h/200),mat=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});
    const o=thing(new THREE.Group().add(new THREE.Mesh(geo,mat)),{draw(t){if(g){paint(g,t);tex.needsUpdate=true}}}),gone=o.remove;o.remove=()=>{gone();geo.dispose();mat.dispose();tex?.dispose()};o.draw(0);return o;
  }
  return {
    prop,creature,light,ring,card,count:()=>things.size,
    update(dt,t){
      for(const o of things){const n=o.node;o.pose?.(t);n.visible=o.visible;n.position.set(o.x,o.y,o.z);n.rotation.set(o.pitch,o.yaw,o.roll);n.scale.setScalar(o.scale);
        const S=n.userData.shadows;if(S){n.updateMatrixWorld(true);for(const [m,s] of S){s.matrix.copy(m.matrixWorld);s.matrixWorldNeedsUpdate=true;s.visible=o.visible}}}
    },
    dispose(){for(const o of [...things])o.remove();for(const g of geo.values())g.dispose();for(const o of own)o.dispose()},
  };
}
