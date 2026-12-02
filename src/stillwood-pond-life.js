import {fishModel,frogModel} from './stillwood-detail.js';
import {spotted} from './room-mobs.js';

export function createPondLife(group,low){
  const frogs=Array.from({length:low?2:3},frogModel),fish=Array.from({length:low?2:4},fishModel);
  const fishMaterials=fish.map(root=>{
    const mats=new Set();
    root.traverse(m=>{
      if(!m.isMesh)return;
      m.renderOrder=3; // the reflective surface draws first
      m.material.transparent=true;
      m.material.color.multiplyScalar(0.85);
      mats.add(m.material);
    });
    return mats;
  });
  group.add(...frogs,...fish);
  return {
    frogs,fish,
    step(p,t,ground,near,eye,dir,seen,report){
      const arrival=Math.atan2(p.fz-p.z,p.fx-p.x);
      for(let i=0;i<frogs.length;i++){
        const m=frogs[i],phase=t*(0.48+0.036*i)+p.i*0.29+i*0.71;
        const hop=Math.max(0,Math.sin(phase*6.28-0.28))**2;
        const a=arrival+(i-0.85)*0.42+0.036*Math.sin(phase*5.4);
        const r=(p.r+0.42+i*0.32)+0.24*Math.sin(phase*2);
        const x=Math.cos(a)*r,z=Math.sin(a)*r;
        const y=Math.max(ground(x+p.x,z+p.z)-p.wy,0.028)+hop*0.15;
        m.visible=near;
        m.position.set(x,y,z);m.rotation.y=Math.PI/2-a+0.4*Math.sin(phase*2.2);
        m.userData.pose(phase*2.8,hop);
      }
      for(let i=0;i<fish.length;i++){
        const m=fish[i],a=arrival+t*(0.42+i*0.035)+i*1.75;
        const ph=arrival+i*1.86,rad=p.r*(0.23+i*0.055),a2=a+i;
        const x=Math.cos(ph)*p.r*0.27+Math.cos(a2)*rad;
        const z=Math.sin(ph)*p.r*0.27+Math.sin(a2)*rad;
        const y=-0.152-0.027*Math.sin(a*3+i);
        const view=Math.hypot(eye[0]-p.x-x,eye[1]-p.wy-y,eye[2]-p.z-z);
        const cosine=(eye[1]-p.wy-y)/Math.max(0.001,view);
        const clear=Math.max(0,Math.min(1,(cosine-0.22)/0.54));
        const opacity=clear*clear*Math.max(0,Math.min(1,(18-view)/10))*0.88;
        m.visible=near&&opacity>0.025&&ground(p.x+x,p.z+z)<p.wy+y-0.06;
        m.position.set(x,y,z);m.rotation.y=-a2;
        m.userData.pose(t+i);
        for(const mat of fishMaterials[i])mat.opacity=opacity;
      }
      if(!near||!report)return;
      for(const [id,models,range,dy] of [['pond-frog',frogs,4.2,0.10],['pond-fish',fish,5.3,0]]){
        if(seen.has(id))continue;
        if(id==='pond-fish'&&dir[1]>-0.29)continue;
        if(models.some(({visible,position:m})=>visible&&spotted(eye,dir,[p.x+m.x,p.wy+m.y+dy,p.z+m.z],range))){
          seen.add(id);report(id);
        }
      }
    },
    dispose(){
      const geometry=new Set(),materials=new Set();
      for(const model of [...frogs,...fish]){
        model.traverse(m=>{if(m.isMesh){geometry.add(m.geometry);materials.add(m.material)}});
        model.removeFromParent();
      }
      for(const g of geometry)g.dispose();
      for(const m of materials)m.dispose();
    }
  };
}
