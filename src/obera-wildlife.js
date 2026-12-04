// Obera II's jungle wildlife (prismwings and lanternback/sailback grazers). Each animal is a closure that builds its mesh and also flies or walks its own
// loop (position, heading and limbs from one clock), so the model and its path are one thing: they stay here, with no pose(t,{...}) of their own, until
// a second scene needs one of them (then split the model into src/assets/creatures.js with adaptPose and keep the path here). Not a Mob Archive exhibit.
import * as THREE from 'three';

export function createJungleWildlife(parent,height){
  const shell=new THREE.IcosahedronGeometry(1,2),orb=new THREE.SphereGeometry(1,14,9);
  const horn=new THREE.ConeGeometry(1,1,8),bone=new THREE.CylinderGeometry(.62,1,1,8);
  const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
  const skin=(color,emissive=0)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:.64,roughness:.67});
  const ink=skin(0x231d31),blue=skin(0x327790),cream=skin(0xffca82),orange=skin(0xf28358),plum=skin(0x67446f);
  const glow=skin(0x70f9d8,0x42dcb7),gold=skin(0xffd8a0,0xde7438),eye=skin(0x12141e);
  const segment=(group,mat,a,b,radius,geometry=bone)=>{
    const limb=new THREE.Mesh(geometry,mat);group.add(limb);
    poseSegment(limb,a,b,radius);return limb;
  };
  function poseSegment(mesh,a,b,radius){
    axis.subVectors(b,a);mesh.position.copy(a).lerp(b,.5);
    mesh.scale.set(radius,axis.length(),radius);mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  const vector=(x,y,z)=>new THREE.Vector3(x,y,z);
  function oval(group,mat,x,y,z,w,h,d,geometry=shell){
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh);return mesh;
  }

  function bird(index){
    const root=new THREE.Group();root.name='Obera II prismwing';parent.add(root);
    oval(root,blue,0,0,0,.23,.26,.73,orb);
    oval(root,glow,0,-.2,.24,.159,.11,.37);
    oval(root,orange,0,.09,.54,.195,.20,.25);
    segment(root,cream,vector(0,.06,.61),vector(0,-.005,1.11),.125,horn);
    for(const side of [-1,1]){
      oval(root,eye,side*.161,.124,.67,.042,.06,.049,orb);
      segment(root,plum,vector(side*.08,.205,.51),vector(side*.15,.46,.12),.073,horn);
      segment(root,blue,vector(side*.09,.03,-.52),vector(side*.33,.04,-1.52),.105,horn);
    }
    const membrane=new THREE.MeshStandardMaterial({color:index%2?0xf29064:0x63d1c6,side:THREE.DoubleSide,roughness:.58,
      emissive:index%2?0x9b352b:0x237977,emissiveIntensity:.36});
    const wingShape=new THREE.BufferGeometry();
    wingShape.setAttribute('position',new THREE.Float32BufferAttribute([
      0,0,.38, .84,.035,.42, 1.87,.035,.17,
      0,0,.38, 1.87,.035,.17, 2.72,0,-.71,
      0,0,.38, 2.72,0,-.71, 1.43,-.02,-.37,
      0,0,.38, 1.43,-.02,-.37, .84,-.02,-.75,
      0,0,.38, .84,-.02,-.75, 0,0,-.52
    ],3));wingShape.computeVertexNormals();
    const wings=[-1,1].map(side=>{
      const pivot=new THREE.Group();pivot.position.x=side*.15;pivot.scale.x=side;root.add(pivot);
      pivot.add(new THREE.Mesh(wingShape,membrane));
      segment(pivot,ink,vector(0,.005,.38),vector(1.87,.045,.17),.073);
      segment(pivot,cream,vector(1.87,.045,.17),vector(2.72,.01,-.71),.051);
      segment(pivot,plum,vector(.58,.02,.34),vector(.84,.008,-.75),.047);
      segment(pivot,glow,vector(1.15,.044,.29),vector(1.56,.02,-.38),.033);
      return pivot;
    });
    root.scale.setScalar(index===0?1.19:.72+index*.07);
    return time=>{
      const a=time*(.43+index*.022)+index*1.93+4.3;
      const x=2+Math.cos(a)*(11+index*1.9),z=44+Math.sin(a)*(15+index*2);
      root.position.set(x,6.7+index*2.6+1.5*Math.sin(a*2+index),z);
      root.rotation.set(.09*Math.sin(a*2+index),Math.atan2(-Math.sin(a)*(11+index*1.9),Math.cos(a)*(15+index*2)),.16);
      const flap=Math.sin(time*(7.3+index*.3)+index)*(.34+.19*Math.cos(a));
      wings.forEach((wing,i)=>{wing.rotation.z=(i===0?-1:1)*flap});
    };
  }

  function grazer(index){
    const root=new THREE.Group();root.name=index===2?'Obera II lanternback':'Obera II sailback';parent.add(root);
    const teal=index===2?plum:blue,armor=index===2?orange:cream;
    oval(root,teal,0,1.04,0,.57,.53,1.24,orb);
    oval(root,ink,0,.92,-.42,.48,.38,.94);
    oval(root,armor,0,1.32,-.23,.62,.37,.9);
    oval(root,teal,0,1.24,1,.34,.51,.53,orb).rotation.x=-.34;
    oval(root,armor,0,1.31,1.43,.41,.26,.36);
    oval(root,ink,0,1.06,1.62,.32,.146,.27);
    for(let i=0;i<5;i++){
      const z=-.73+i*.33;
      if(index===2)oval(root,gold,0,1.68+.1*Math.sin(i),z,.17,.22,.18,orb);
      else segment(root,plum,vector(0,1.48,z),vector(0,2.25-Math.abs(i-2)*.24,z-.27),.15,horn);
    }
    for(const side of [-1,1]){
      for(let i=0;i<2;i++){
        oval(root,eye,side*(.306+i*.019),1.41-i*.13,1.54-i*.04,.059,.049,.046,orb);
        oval(root,glow,side*(.35+i*.015),1.42-i*.13,1.563-i*.04,.016,.016,.02,orb);
      }
      segment(root,armor,vector(side*.25,1.5,1.32),vector(side*.62,2.11,1.38),.087,horn);
      for(let i=0;i<4;i++)oval(root,index===2?gold:glow,side*(.59-i*.009),1.32-i*.012,.57-i*.37,.047,.067,.126);
    }
    const tail=new THREE.Group();tail.position.set(0,1.01,-1.11);root.add(tail);
    segment(tail,teal,vector(0,0,0),vector(0,.23,-1.07),.22);
    segment(tail,armor,vector(0,.23,-1.03),vector(0,.61,-1.76),.13,horn);
    const legs=[];
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const hip=vector(side*.38,.97,.73-i*.66);
      const upper=oval(root,teal,0,0,0,1,1,1,bone),lower=oval(root,armor,0,0,0,1,1,1,bone);
      const ankle=oval(root,ink,0,0,0,.13,.082,.22);
      legs.push({side,i,hip,upper,lower,ankle});
    }
    root.scale.setScalar([1.12,.86,.72][index]);
    const knee=vector(0,0,0),foot=vector(0,0,0);
    return time=>{
      const phase=time*.33+index*2.13+.7;
      const x=3+Math.cos(phase)*(7+index*1.2),z=51+Math.sin(phase)*(9+index*3)+index*5;
      root.position.set(x,height(x,z)+.025*Math.cos(time*8+index),z);
      root.rotation.y=Math.atan2(-Math.sin(phase)*(7+index*1.2),Math.cos(phase)*(9+index*3));
      tail.rotation.y=Math.sin(time*3.8+index)*.26;
      for(const {side,i,hip,upper,lower,ankle} of legs){
        const step=time*6.3+i*Math.PI+Number(side>0)*Math.PI+index*1.4;
        const shift=Math.sin(step)*.35,raise=Math.max(0,Math.cos(step))*.29;
        knee.set(side*.77,.57+raise,hip.z+.23+shift*.44);
        foot.set(side*.70,.085+raise,hip.z+.07+shift);
        poseSegment(upper,hip,knee,.125);poseSegment(lower,knee,foot,.095);
        ankle.position.copy(foot);
      }
    };
  }

  const animals=[...Array.from({length:4},(_,i)=>bird(i)),...Array.from({length:3},(_,i)=>grazer(i))];
  const animate=time=>{for(const animal of animals)animal(time)};
  animate(0);
  return animate;
}
