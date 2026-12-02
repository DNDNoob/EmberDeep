import * as THREE from 'three';
import {stillwoodProp,stillwoodPlaceholder} from './stillwood.js';
import {createOberaTowers} from './obera-towers.js';

// A fixed seed gives every crew the same streets, façades, and gardens.
export function createOberaCity(parent){
  let seed=17289;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const between=(min,max)=>min+(max-min)*random();
  const basic=color=>new THREE.MeshBasicMaterial({color});
  const metal=(color,roughness=.65)=>new THREE.MeshStandardMaterial({color,roughness,metalness:.22});
  const paving=metal(0x758792),stone=metal(0x88999f),road=metal(0x293e4d),dark=metal(0x233646);
  const white=basic(0xf1e4bf),cyan=basic(0x81edf2),amber=basic(0xffad66),soil=metal(0x38504a);
  const rail=new THREE.MeshStandardMaterial({color:0x8adae7,transparent:true,opacity:.38,depthWrite:false});
  const cube=new THREE.BoxGeometry(),obstacles=[],plantings=new Map();
  const batches=new Map();
  function stamp(geometry,material,x,y,z,w,h,d,turn=0,tilt=0){
    if(!batches.has(geometry))batches.set(geometry,new Map());
    const group=batches.get(geometry);
    if(!group.has(material))group.set(material,[]);
    group.get(material).push([x,y,z,w,h,d,turn,tilt]);
  }
  function box(material,x,y,z,w,h,d,tilt=0){stamp(cube,material,x,y,z,w,h,d,0,tilt)}
  function solid(material,x,z,w,h,d){
    box(material,x,h/2,z,w,h,d);
    obstacles.push({x,z,w:w/2,d:d/2,h});
  }

  const sky=new THREE.Mesh(new THREE.SphereGeometry(8500,28,16),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        vec3 sun=normalize(vec3(-.62,.09,.77));
        float angle=max(dot(sun,d),0.);
        float altitude=max(d.y,0.);
        vec3 horizon=mix(vec3(.28,.48,.58),vec3(.98,.51,.31),pow(angle,4.));
        vec3 color=mix(horizon,vec3(.027,.091,.19),pow(smoothstep(-.02,.79,altitude),.54));
        color+=vec3(1.,.63,.32)*(.53*pow(angle,110.)+2.*smoothstep(.99972,.99983,angle));
        float cloud=sin(d.x*39.+sin(d.z*19.)*2.+d.y*150.)*.5+.5;
        color+=vec3(.25,.15,.12)*pow(cloud,5.)*exp(-abs(d.y-.17)*15.)*.45;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-10;parent.add(sky);
  const sun=new THREE.DirectionalLight(0xffd7ad,2.15);
  sun.position.set(-450,270,850);parent.add(sun);
  parent.add(new THREE.HemisphereLight(0xaedaf7,0x627778,.84));

  function facade(colors){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const c=canvas.getContext('2d');
    c.fillStyle='#253847';c.fillRect(0,0,256,256);
    for(let row=0;row<8;row++)for(let col=0;col<8;col++){
      const x=col*32,y=row*32,window=c.createLinearGradient(x,y,x+27,y+31);
      const lit=random()<.11;
      window.addColorStop(0,lit?'#fbc489':colors[0]);
      window.addColorStop(.55,lit?'#b89166':colors[1]);
      window.addColorStop(1,colors[2]);
      c.fillStyle=window;c.fillRect(x+2,y+2,28,28);
      c.fillStyle='#c8f5ff45';c.fillRect(x+2,y+2,2,28);
    }
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.37,metalness:.13,roughness:.2});
  }
  const glass=[
    facade(['#8fc4d5','#527f95','#244e64']),
    facade(['#78b9bd','#3d8b91','#1b4f62']),
    facade(['#a9b2d7','#686f99','#37456a'])
  ];
  function glazed(x,y,z,w,h,d,material){
    const geometry=new THREE.BoxGeometry(w,h,d);
    const uv=geometry.attributes.uv;
    for(let face=0;face<6;face++)for(let i=face*4;i<face*4+4;i++){
      const span=face<2?d:w;
      uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(span/23)),uv.getY(i)*Math.max(1,Math.round(h/32)));
    }
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y+h/2,z);parent.add(mesh);
  }
  function tower(x,z,w,d,h,index){
    const podium=between(6,15),sections=2+Math.floor(random()*3);
    const material=glass[index%glass.length];
    solid(dark,x,z,w+5,podium,d+5);
    box(stone,x,podium,z,w+7,1.1,d+7);
    let y=podium;
    for(let i=0;i<sections;i++){
      const height=(h-podium)/sections;
      const width=w*(1-i*.13),depth=d*(1-i*.13),shift=i*w*.032*(index%2?1:-1);
      glazed(x+shift,y,z,width,height,depth,material);
      box(dark,x+shift,y+height,z,width+1,1.2,depth+1);
      for(const side of [-1,1]){
        box(stone,x+shift+side*(width/2-.22),y+height/2,z+depth/2,.6,height,.6);
        box(index%3?cyan:amber,x+shift+side*(width/2-.22),y+height/2,z-depth/2,.4,height,.4);
      }
      y+=height;
    }
    const mast=h*.13;
    box(stone,x,h+mast/2,z,Math.max(.8,w*.064),mast,Math.max(.8,d*.064));
    box(amber,x,h+mast,z,1.3,2,1.3);
    return {x,z,w,d,h};
  }

  const tile=document.createElement('canvas');tile.width=tile.height=64;
  const tilePaint=tile.getContext('2d');
  tilePaint.fillStyle='#f4f4f4';tilePaint.fillRect(0,0,64,64);
  tilePaint.strokeStyle='#b9c3c8';tilePaint.strokeRect(.5,.5,63,63);
  const tileMap=new THREE.CanvasTexture(tile);
  tileMap.colorSpace=THREE.SRGBColorSpace;tileMap.wrapS=tileMap.wrapT=THREE.RepeatWrapping;
  tileMap.repeat.set(962,962);tileMap.anisotropy=4;paving.map=tileMap;
  const plaza=new THREE.Mesh(new THREE.PlaneGeometry(3850,3850),paving);
  plaza.rotation.x=-Math.PI/2;plaza.position.z=60;parent.add(plaza);
  box(road,0,.008,390,32,.015,820);
  for(const side of [-1,1])box(road,side*395.5,.008,75,759,.015,11);
  for(const z of [46,62])for(let x=-13;x<=13;x+=2)box(white,x,.038,z,1.1,.015,2.2);
  for(let z=91;z<795;z+=9)box(white,0,.03,z,.21,.025,3.3);
  for(const side of [-1,1]){
    box(stone,side*20,.06,395,7,.12,790);
    box(cyan,side*16,.04,390,.19,.05,775);
    for(let z=33;z<650;z+=23){
      box(dark,side*23,2.8,z,.2,5.6,.2);
      box(white,side*22.1,5.55,z,2.05,.17,.48);
    }
  }

  box(dark,0,.012,1,35,.02,38);
  for(const x of [-16,16]){
    box(cyan,x,.028,1,.2,.03,37);
    for(const z of [-16,18])box(white,x,.065,z,1.2,.1,1.2);
  }
  for(const z of [-17,19])box(cyan,0,.026,z,32,.03,.2);
  for(let i=0;i<7;i++)box(amber,0,.035,23+i*1.45,2.5-i*.21,.03,.2);

  function plant(kind,x,y,z,scale){
    if(!plantings.has(kind))plantings.set(kind,[]);
    plantings.get(kind).push({x,y,z,scale,turn:(x*2.19+z*.17)%6.28});
  }
  const towers=createOberaTowers(parent,{box,glazed,facades:glass,plant});
  for(let row=0;row<8;row++)for(let col=-6;col<=6;col++){
    if(col===0||row===0&&Math.abs(col)===1||row===1&&col>=-2&&col<=1)continue;
    const x=col*72+between(-9,9),z=85+row*70+between(-9,9);
    const h=between(70,180)+random()**2*between(110,530);
    tower(x,z,between(22,42),between(23,43),h,row*13+col+6);
  }
  for(let i=0;i<52;i++){
    const angle=between(-1.47,1.47),r=between(680,1710),h=between(65,435);
    glazed(Math.sin(angle)*r,0,Math.cos(angle)*r,between(20,69),h,between(22,62),glass[i%3]);
  }

  // This pedestrian crossing is reachable from both gardens by gently sloped ramps.
  const deckY=5.2,deckZ=54,rampRun=17,rampSlope=Math.atan(deckY/rampRun);
  box(stone,0,deckY-.3,deckZ,45,.6,5);
  for(const side of [-1,1]){
    box(stone,side*31,deckY/2-.29,deckZ,Math.hypot(rampRun,deckY),.57,5,-side*rampSlope);
    for(const z of [deckZ-2.5,deckZ+2.5]){
      box(rail,0,deckY+.57,z,45,1.15,.12);
      box(cyan,0,deckY+1.15,z,45,.08,.13);
      box(rail,side*31,deckY/2+.57,z,Math.hypot(rampRun,deckY),1.15,.12,-side*rampSlope);
    }
    box(dark,side*20,2.47,deckZ,1.8,4.94,5);
    for(let i=0;i<6;i++){
      const x=side*(26+(i%3)*7),z=33+Math.floor(i/3)*12;
      box(soil,x,.055,z,5.8,.11,7.3);
      for(const edge of [-1,1])box(stone,x+edge*3,.13,z,.25,.26,7.5);
      for(let j=0;j<4;j++){
        const tx=x+between(-2,2),tz=z+between(-2.6,2.6);
        plant(j===0?'oak0':'shrub0',tx,.11,tz,j===0?between(.46,.63):between(.83,1.22));
      }
    }
    for(const z of [28,47])plant('mossrock0',side*51,.03,z,1.26);
    box(dark,side*31,.25,24,10,.5,1.3);
    box(stone,side*31,.53,24,10.2,.15,1.36);
    box(stone,side*53,.16,37,10,.32,15);
    box(metal(0x387b8e,.15),side*53,.33,37,9.4,.035,14.4);
    for(let i=0;i<5;i++)box(cyan,side*53,.357,31+i*3,8.8,.02,.022);
  }

  for(const [geometry,materials] of batches)for(const [material,parts] of materials){
    const mesh=new THREE.InstancedMesh(geometry,material,parts.length),pose=new THREE.Object3D();
    parts.forEach(([x,y,z,w,h,d,turn,tilt],index)=>{
      pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,turn,tilt);
      pose.updateMatrix();mesh.setMatrixAt(index,pose.matrix);
    });
    parent.add(mesh);
  }

  const foliage=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.92});
  for(const [kind,locations] of plantings){
    function grove(geometry){
      const mesh=new THREE.InstancedMesh(geometry,foliage,locations.length),pose=new THREE.Object3D();
      locations.forEach(({x,y,z,scale,turn},i)=>{
        pose.position.set(x,y,z);pose.rotation.y=turn;pose.scale.setScalar(scale);pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);
      });
      mesh.layers.mask=parent.layers.mask;
      mesh.name='Obera garden '+kind;parent.add(mesh);
      return mesh;
    }
    const placeholder=grove(stillwoodPlaceholder(kind.slice(0,-1)));
    stillwoodProp(kind).then(({near,far})=>{
      const mesh=grove(kind==='oak0'?far:near);
      mesh.name='Still Wood SDF '+kind;
      placeholder.removeFromParent();placeholder.dispose();placeholder.geometry.dispose();
    }).catch(error=>console.warn('Obera garden scenery',kind,error));
  }

  function walkHeight(x,z,feet){
    const floor=towers.floorAt(x,z,feet);
    if(floor)return floor.y;
    if(Math.abs(z-deckZ)>2.45)return 0;
    if(Math.abs(x)<=22.5&&feet<deckY-1)return 0;
    return deckY*THREE.MathUtils.clamp((39.5-Math.abs(x))/rampRun,0,1);
  }
  function collide(body,offset,origin){
    const feet=body.y+offset;
    for(const {x,z,w,d,h} of obstacles){
      if(feet>h||Math.abs(body.x-x)>=w+.25||Math.abs(body.z-z)>=d+.25)continue;
      if(Math.abs(origin.x-x)>=w+.25)body.x=origin.x;
      else body.z=origin.z;
    }
    towers.collide(body,offset,origin);
    const oldHeight=walkHeight(origin.x,origin.z,feet),newHeight=walkHeight(body.x,body.z,feet);
    if(newHeight>oldHeight+.2||oldHeight>.22&&newHeight<oldHeight-.2)body.z=origin.z;
  }
  return {shape(){},height:()=>0,walkHeight,collide,
    advance:towers.advance,aim:towers.aim,use:towers.use,snapshot:towers.snapshot,sync:towers.sync,cameraBlocked:towers.cameraBlocked,
    ceilingAt(x,z,feet){
      const floor=towers.floorAt(x,z,feet);
      return floor&&!floor.outdoor?floor.y+floor.h:Infinity;
    }};
}
