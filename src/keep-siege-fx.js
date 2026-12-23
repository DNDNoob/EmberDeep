// Keep Siege effects: health bars and status marks (three instanced meshes for the whole field) and pooled bursts, rings, bolts and
// lightning. Nothing here reads or changes the match; src/keep-siege.js says what happens where.
import * as THREE from 'three';
import {TAU} from './lib/math.js';

/** begin(camera), then bar()/mark() for everything that has one, then end(). */
export function makeBars(group,max=96){
  const plane=new THREE.PlaneGeometry(1,1),gem=new THREE.OctahedronGeometry(1,0);
  const mesh=(geo,n,order)=>{
    const m=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,toneMapped:false}),n);
    m.frustumCulled=false;m.renderOrder=order;m.setColorAt(0,new THREE.Color(1,1,1));m.count=0;group.add(m);return m;
  };
  const back=mesh(plane,max,20),fill=mesh(plane,max,21),marks=mesh(gem,max*2,22);
  const m=new THREE.Matrix4(),p=new THREE.Vector3(),s=new THREE.Vector3(),q=new THREE.Quaternion(),face=new THREE.Quaternion(),right=new THREE.Vector3(),c=new THREE.Color(),eye=new THREE.Vector3();
  // close up, a bar or mark shrinks so it never fills the view
  const close=(x,z)=>Math.max(0.45,Math.min(1,Math.hypot(x-eye.x,z-eye.z)/6));
  const put=(into,x,y,z,sx,sy,sz,rot,hex)=>{
    const i=into.count;if(i>=into.instanceMatrix.count)return;
    into.setMatrixAt(i,m.compose(p.set(x,y,z),rot,s.set(sx,sy,sz)));into.setColorAt(i,c.setHex(hex));into.count=i+1;
  };
  return {
    begin(camera){face.copy(camera.quaternion);eye.copy(camera.position);right.set(1,0,0).applyQuaternion(face);back.count=fill.count=marks.count=0},
    bar(x,y,z,w,k,hex){
      if(k>=0.999)return;
      const near=close(x,z),f=Math.max(0.02,k),wide=w*near,shift=-wide*(1-f)/2;
      put(back,x,y,z,wide+0.05*near,0.12*near,1,face,0x1a0f0c);put(fill,x+right.x*shift,y,z+right.z*shift,wide*f,0.075*near,1,face,hex);
    },
    mark(x,y,z,size,hex,spin){size*=close(x,z);put(marks,x,y,z,size,size*1.35,size,q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,spin),hex)},
    end(){for(const i of [back,fill,marks]){i.instanceMatrix.needsUpdate=true;if(i.instanceColor)i.instanceColor.needsUpdate=true}},
    get count(){return back.count},
  };
}

export function makeFx(group){
  const geo={puff:new THREE.IcosahedronGeometry(1,1),ring:new THREE.RingGeometry(0.86,1,36).rotateX(-Math.PI/2),
    streak:new THREE.BoxGeometry(1,1,1),ball:new THREE.SphereGeometry(1,8,6),shard:new THREE.OctahedronGeometry(1,0)};
  const pools=Object.fromEntries(Object.keys(geo).map(k=>[k,[]])),live=[];
  const make=kind=>{
    const m=new THREE.Mesh(geo[kind],new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,side:kind==='ring'?THREE.DoubleSide:THREE.FrontSide}));
    m.visible=false;m.frustumCulled=false;group.add(m);pools[kind].push(m);return m;
  };
  for(const k of Object.keys(geo))make(k);
  function take(kind,color,life,tick,delay=0){
    let m=pools[kind].find(v=>!v.userData.busy);
    if(!m){
      if(pools[kind].length<90)m=make(kind);
      else{const i=live.findIndex(e=>e.m.geometry===geo[kind]);if(i<0)return null;m=live[i].m;live.splice(i,1)}
    }
    m.userData.busy=true;m.material.color.setHex(color);m.material.opacity=1;m.rotation.set(0,0,0);m.scale.setScalar(1);m.visible=false;
    live.push({m,life,age:-delay,tick});
    return m;
  }
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  const api={
    puff(x,y,z,color,size,life=0.35,rise=0,delay=0){
      take('puff',color,life,(m,k)=>{m.position.set(x,y+rise*k,z);m.scale.setScalar(size*(0.25+0.75*k));m.material.opacity=0.8*(1-k)},delay);
    },
    ring(x,z,color,radius,life=0.4,y=0.12){
      take('ring',color,life,(m,k)=>{m.position.set(x,y,z);const r=radius*(0.3+0.7*Math.sqrt(k));m.scale.set(r,1,r);m.material.opacity=1-k*k});
    },
    shards(x,y,z,color,radius,n=6,size=1,delay=0){
      for(let i=0;i<n;i++){
        const t=i/n*TAU+x,dx=Math.cos(t)*radius,dz=Math.sin(t)*radius;
        take('shard',color,0.45,(m,k)=>{m.position.set(x+dx*k,y+Math.sin(k*Math.PI)*0.7,z+dz*k);m.scale.set(0.08*size,0.2*size,0.08*size);m.rotation.set(k*5,t,k*3);m.material.opacity=1-k*k},delay);
      }
    },
    // a straight stroke from one point to another that fades
    line(from,to,color,thick,life){
      const mid=[(from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2],len=Math.hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2]);
      take('streak',color,life,(m,k)=>{m.position.set(...mid);m.lookAt(b.set(...to));m.scale.set(thick*(1-k*0.6),thick*(1-k*0.6),len);m.material.opacity=1-k*k});
    },
    // something that flies: a shaft (arrow, bolt) or a ball, with an arc; end() on arrival
    fly(kind,from,to,color,size,life,{arc=0,end}={}){
      take(kind==='ball'?'ball':'streak',color,life,(m,k)=>{
        a.set(...from).lerp(b.set(...to),k);a.y+=Math.sin(k*Math.PI)*arc;m.position.copy(a);
        if(kind==='ball')m.scale.setScalar(size);else{m.lookAt(b);m.scale.set(size,size,kind==='bolt'?0.95:0.65)}
        if(k>=1)end?.();
      });
    },
    // jagged lightning through a list of points
    zap(points,color=0xbfeaff){
      for(let i=1;i<points.length;i++){
        let from=points[i-1];const to=points[i];
        for(let s=1;s<=4;s++){
          const k=s/4,j=s<4?0.5:0;
          const next=[from[0]+(to[0]-from[0])/(5-s)+(Math.random()-0.5)*j,from[1]+(to[1]-from[1])/(5-s)+(Math.random()-0.5)*j,from[2]+(to[2]-from[2])/(5-s)+(Math.random()-0.5)*j];
          api.line(from,s<4?next:to,color,0.075,0.2);api.line(from,s<4?next:to,0xffffff,0.03,0.2);
          from=next;
        }
        api.puff(to[0],to[1],to[2],color,0.45,0.22);
      }
    },
    update(dt){
      for(let i=live.length-1;i>=0;i--){
        const e=live[i];e.age+=dt;
        if(e.age<0)continue;
        e.m.visible=true;e.tick(e.m,Math.min(1,e.age/e.life));
        if(e.age>=e.life){e.m.visible=false;e.m.userData.busy=false;live.splice(i,1)}
      }
    },
    clear(){for(const e of live){e.m.visible=false;e.m.userData.busy=false}live.length=0},
    get active(){return live.length},
  };
  return api;
}
