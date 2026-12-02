import * as THREE from 'three';

const {smoothstep}=THREE.MathUtils;
export const riverCenter=x=>83+5.7*Math.sin(x*.057)+2.8*Math.sin(x*.024+.72);
const lowWater=-.76,riverHalf=6.4;
const peaks=[
  [-172,216,126,125,125],[-83,256,198,132,150],[26,241,244,117,133],
  [127,228,193,130,135],[219,262,222,130,141]
];
function shelves(x,z){
  const face=1-smoothstep(Math.abs(z-riverCenter(x)),18,68);
  return face*(37*smoothstep(x,74,86)+43*smoothstep(x,108,122))*(1-smoothstep(x,178,268));
}
export function extendJungleHeight(x,z,ground){
  const ridge=Math.max(0,...peaks.map(([px,pz,y,w,d])=>{
    const r=Math.hypot((x-px)/w,(z-pz)/d);
    return y*Math.max(0,1-r)**1.24;
  }));
  const crags=(.9+.1*Math.sin(x*.098-z*.067))*ridge+ridge*.048*Math.sin(x*.31+z*.16);
  const banks=Math.abs(z-riverCenter(x));
  const channel=1-smoothstep(banks,riverHalf-1.6,riverHalf+4.5);
  return THREE.MathUtils.lerp(ground,lowWater-1.22,channel)+shelves(x,z)*(1-.11*channel)+crags;
}
export function nearJungleWater(x,z){return Math.abs(z-riverCenter(x))<riverHalf+4}

export function createJungleWater(parent,height){
  const time={value:0};
  const material=fall=>new THREE.ShaderMaterial({
    fog:true,side:THREE.DoubleSide,
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),time,fall:{value:fall?1:0}},
    vertexShader:`
      varying vec2 flowUV;
      #include <fog_pars_vertex>
      void main(){
        flowUV=uv;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec2 flowUV;
      uniform float time;
      uniform float fall;
      #include <fog_pars_fragment>
      void main(){
        float u=flowUV.x, v=flowUV.y;
        float wave=sin(u*24.+time*2.1+sin(v*17.+u*4.)*1.4)*.5+.5;
        float fine=sin(v*67.+sin(u*15.+time*2.8)*1.35)*.5+.5;
        float shore=pow(abs(v*2.-1.),7.);
        vec3 river=mix(vec3(.019,.145,.155),vec3(.13,.45,.40),wave*.38+fine*.23);
        river=mix(river,vec3(.56,.77,.66),shore*wave*.57);
        float run=sin(v*59.+sin(u*13.-time*5.)*.35)*.5+.5;
        float streak=sin(u*34.-time*9.1+v*9.)*.5+.5;
        vec3 whitewater=mix(vec3(.17,.46,.48),vec3(.78,.92,.88),.36+run*.48+streak*.13);
        gl_FragColor=vec4(mix(river,whitewater,fall),1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  });
  const river=material(false),cascade=material(true);
  function strip(name,count,sample,mat){
    const pos=[],uv=[],indices=[];
    for(let i=0;i<=count;i++){
      const [x,y,z,w]=sample(i/count);
      for(const edge of [-1,1]){
        pos.push(x,y,z+edge*w);uv.push(i/count*(mat===cascade?1:count*.12),edge*.5+.5);
      }
      if(i<count){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2)}
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    const water=new THREE.Mesh(geometry,mat);water.name=name;parent.add(water);
  }
  strip('Obera II river',171,t=>{
    const x=THREE.MathUtils.lerp(-340,75,t);
    return [x,lowWater,riverCenter(x),riverHalf];
  },river);
  const shelfWater=x=>height(x,riverCenter(x))+.54;
  strip('Obera II upper river',26,t=>{
    const x=THREE.MathUtils.lerp(85,108,t);
    return [x,shelfWater(x),riverCenter(x),3.45];
  },river);

  function waterfall(name,lip,end,wide,offset){
    const z=riverCenter(lip)+offset,y=shelfWater(lip)+.24;
    const bottom=lip<100?lowWater-.05:shelfWater(end);
    strip(name,28,t=>[
      THREE.MathUtils.lerp(lip,end,t),THREE.MathUtils.lerp(y,bottom,t**1.55),
      THREE.MathUtils.lerp(z,riverCenter(end)+offset,t),wide*(.77+.32*t+.025*Math.sin(t*18))
    ],cascade);
  }
  waterfall('Obera II main waterfall',85,71,4.4,0);
  waterfall('Obera II upper waterfall',122,104,3.25,-.55);
  const fleck=new THREE.SphereGeometry(1,8,5),spray=new THREE.MeshBasicMaterial({
    color:0xc1ebcf,transparent:true,opacity:.55,depthWrite:false
  });
  const foam=new THREE.InstancedMesh(fleck,spray,65),pose=new THREE.Object3D();
  foam.name='Obera II waterfall spray';foam.frustumCulled=false;parent.add(foam);
  const upperPool=shelfWater(104);
  return seconds=>{
    time.value=seconds;
    for(let i=0;i<foam.count;i++){
      const phase=(i*.618033+seconds*(.32+i%4*.13))%1;
      const high=i>=40,x=high?104:71,z=riverCenter(x);
      pose.position.set(x-5.3*phase+(i%5)*.3,(high?upperPool:lowWater)+Math.sin(phase*Math.PI)*1.2,
        z+Math.sin(i*3.37)*4.1*(.43+phase));
      const size=.13+(i%7)*.062;
      pose.scale.set(size*(1+phase*1.8),size*.46,size);
      pose.updateMatrix();foam.setMatrixAt(i,pose.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  };
}
