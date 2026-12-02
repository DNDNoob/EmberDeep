import * as THREE from 'three';

export function createJunglePlatforms(parent,height){
  const surfaces=[],parts=[];
  const boxGeo=new THREE.BoxGeometry(),poleGeo=new THREE.CylinderGeometry(.85,1,1,7);
  const wood=[0x79543c,0x947050,0x665344].map(color=>new THREE.MeshStandardMaterial({color,roughness:.94}));
  const rope=new THREE.MeshStandardMaterial({color:0xc1a67b,roughness:1});
  const cloth=new THREE.MeshStandardMaterial({color:0x9a6346,roughness:.93,side:THREE.DoubleSide});
  const post=new THREE.MeshStandardMaterial({color:0x403b30,roughness:1});
  const up=new THREE.Vector3(0,1,0),direction=new THREE.Vector3();
  const point=(x,y,z)=>new THREE.Vector3(x,y,z);
  function part(geo,mat,x,y,z,w,h,d,angle=0){
    const mesh=new THREE.Object3D();mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.y=angle;parts.push({geo,mat,mesh});
    return mesh;
  }
  function line(a,b,r,mat=rope){
    const mesh=part(poleGeo,mat,0,0,0,1,1,1);
    direction.subVectors(b,a);mesh.position.copy(a).lerp(b,.5);
    mesh.scale.set(r,direction.length(),r);mesh.quaternion.setFromUnitVectors(up,direction.normalize());
  }
  function walkway(a,b,width,plankSpacing=.51){
    const dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz),ux=dx/span,uz=dz/span;
    const pointAt=(t,cross=0,dy=0)=>point(a.x+dx*t+uz*cross,THREE.MathUtils.lerp(a.y,b.y,t)+dy,a.z+dz*t-ux*cross);
    surfaces.push((x,z,margin)=>{
      const t=((x-a.x)*ux+(z-a.z)*uz)/span,side=(x-a.x)*uz-(z-a.z)*ux;
      if(t<-.12/span||t>1+.12/span||Math.abs(side)>width/2-margin)return null;
      return THREE.MathUtils.lerp(a.y,b.y,THREE.MathUtils.clamp(t,0,1));
    });
    const count=Math.ceil(span/plankSpacing),yaw=Math.atan2(dx,dz);
    for(let i=0;i<count;i++){
      const p=pointAt((i+.5)/count,0,-.085);
      part(boxGeo,wood[i%3],p.x,p.y,p.z,width,.17,span/count*.974,yaw);
    }
    const posts=Math.ceil(span/3.2);
    for(const side of [-1,1]){
      const edge=side*(width/2-.065);
      for(let i=0;i<=posts;i++){
        const t=i/posts;
        line(pointAt(t,edge,-.23),pointAt(t,edge,1.12),.065,post);
        if(i<posts)for(const y of [.55,1.06]){
          line(pointAt(t,edge,y),pointAt((i+.5)/posts,edge,y-.15),.036);
          line(pointAt((i+.5)/posts,edge,y-.15),pointAt((i+1)/posts,edge,y),.036);
        }
      }
      line(pointAt(0,edge,-.31),pointAt(1,edge,-.31),.12,post);
    }
  }
  function deck(x,y,z,half,exitSides){
    surfaces.push((px,pz,margin)=>Math.max(Math.abs(px-x),Math.abs(pz-z))<=half-margin?y:null);
    for(let i=0;i<Math.ceil(half*4);i++)part(boxGeo,wood[i%3],x-half+(i+.5)*(half*2/Math.ceil(half*4)),y-.17,z,.48,.34,half*2);
    for(const side of [-1,1]){
      for(const alongX of [true,false]){
        const sideName=alongX?(side<0?'south':'north'):(side<0?'west':'east');
        const pieces=exitSides.includes(sideName)?[[-half,-1.65],[1.65,half]]:[[-half,half]];
        const edge=side*(half-.16);
        const at=(along,dy)=>point(x+(alongX?along:edge),y+dy,z+(alongX?edge:along));
        for(const [a,b] of pieces){
          for(const dy of [.58,1.07])line(at(a,dy),at(b,dy),.047);
          for(let v=a;v<=b+.001;v+=Math.min(2.3,(b-a)/Math.ceil((b-a)/2.3)))line(at(v,-.12),at(v,1.17),.08,post);
        }
      }
      line(point(x+side*half*.84,y-.38,z-3.5),point(x+side*1.6,y-5.5,z-.4),.26,post);
      line(point(x+side*half*.84,y-.38,z+3.5),point(x+side*1.6,y-5.5,z+.4),.26,post);
    }
  }
  function shelter(x,y,z){
    for(const side of [-1,1]){
      for(const dz of [-1.5,1.5])line(point(x+side*1.48,y,z+dz),point(x+side*1.48,y+2.8,z+dz),.1,post);
      const cover=part(boxGeo,cloth,x+side*.75,y+3.04,z,1.68,.11,3.5);
      cover.rotation.z=-side*.36;
      part(boxGeo,wood[1],x+side*.92,y+.43,z+.8,.74,.17,1.3);
    }
  }

  const first={x:-16,y:7.8,z:42},second={x:-22,y:12,z:74},half=6.6;
  deck(first.x,first.y,first.z,half,['south','north']);
  deck(second.x,second.y,second.z,half,['south']);
  walkway(point(-16,height(-16,16),16),point(-16,first.y,first.z-half+.46),2.9);
  walkway(point(first.x,first.y,first.z+half-.46),point(second.x,second.y,second.z-half+.46),2.9);
  shelter(second.x+3.95,second.y,second.z+3.05);
  shelter(first.x-4,first.y,first.z-3.3);

  function walkHeight(x,z,feet,margin=0){
    let level=null;
    for(const surface of surfaces){
      const y=surface(x,z,margin);
      if(y!==null&&feet>=y-.48&&feet<=y+3.7&&(level===null||Math.abs(y-feet)<Math.abs(level-feet)))level=y;
    }
    return level;
  }
  function blocks(x,z,feet,ox,oz){
    return walkHeight(ox,oz,feet,.08)!==null&&walkHeight(x,z,feet,.13)===null&&
      feet-height(ox,oz)>.38;
  }
  function flush(){
    for(const geo of [boxGeo,poleGeo])for(const mat of [...wood,rope,cloth,post]){
      const matches=parts.filter(part=>part.geo===geo&&part.mat===mat);
      if(!matches.length)continue;
      const batch=new THREE.InstancedMesh(geo,mat,matches.length);
      matches.forEach(({mesh},i)=>{mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix)});
      parent.add(batch);
    }
  }
  return {walkHeight,blocks,addWalkway:walkway,flush};
}
