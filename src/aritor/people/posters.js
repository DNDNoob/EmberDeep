// WANTED posters on the city's notice boards (P.boards): one sheet a board, one canvas, one texture and one merged mesh. The sheets take the
// city's own sign material (material id SIGN), with the poster in place of the sign atlas, so they are lit and hazed like everything else and
// no new program is compiled. people/society.js says what is on them; the face is drawn by src/art/wanted-poster.js.
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {SIGN} from '../signs.js';
import {drawWanted} from '../../art/wanted-poster.js';

const W=0.6,H=0.8,REACH=2.1,AGAIN=8;
// whoever is within this short walk of a sheet that is up has seen the face on it
export const POSTER_NEAR=12;
// what shows round a torn edge: the board's own timber
const WOOD='#5a3d22';

export function createPosters({P,materials,scene,document:doc=globalThis.document,draw=drawWanted}){
  const boards=P.boards||[],canvas=doc.createElement('canvas'),art=doc.createElement('canvas');canvas.width=art.width=96;canvas.height=art.height=128;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=8;
  const k=new Kit();
  for(const [i,b] of boards.entries()){
    // a slight tilt each, and a little proud of the panel and its scraps; the board looks -z, so u runs from +x (never mirrored)
    const a=((i*37)%11-5)*0.011,c=Math.cos(a),s=Math.sin(a),at=(x,y)=>[x*c-y*s,x*s+y*c,-0.024-(i%3)*0.001];
    k.push({x:b.x,y:b.y-0.03,z:b.z,yaw:b.yaw}).mat(SIGN,{color:[0.1,0.06,0.03],y:0,seed:(i*0.173)%1});
    k.quad(at(W/2,-H/2),at(-W/2,-H/2),at(-W/2,H/2),at(W/2,H/2),{uv:[[0,0],[1,0],[1,1],[0,1]]});k.pop();
  }
  const geo=k.build(),base=materials.solid;
  // the same program and every uniform shared but the one texture
  const mat=new THREE.ShaderMaterial({glslVersion:base.glslVersion,vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,defines:{...base.defines},side:base.side,
    uniforms:{...base.uniforms,uSign:{value:tex}}});
  const mesh=new THREE.Mesh(geo,mat);mesh.name='wanted';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false;scene?.add(mesh);
  const pos=geo.attributes.position,kept=pos.array.slice(),torn=new Set();
  let text='',asked=null,clock=0;
  function mend(){torn.clear();pos.array.set(kept);pos.needsUpdate=true}
  function tear(i){torn.add(i);for(let v=i*4;v<i*4+4;v++)pos.setY(v,-1e5);pos.needsUpdate=true}
  // info: null when nothing should be up, or {face, name, crimes (words), bounty, enemy}
  function show(info){
    asked=null;mend();mesh.visible=!!info;
    if(!info){text='';return}
    text=(info.enemy?'ENEMY OF THE STATE. ':'')+'WANTED: '+info.name+(info.crimes.length?', for '+info.crimes.join(', '):'')+'. Reward: '+info.bounty+' gem'+(info.bounty===1?'':'s')+'.';
    try{
      draw(info,art);const g=canvas.getContext('2d');g.fillStyle=WOOD;g.fillRect(0,0,96,128);g.drawImage(art,0,0);tex.needsUpdate=true;
    }catch(e){console.warn('The wanted poster could not be drawn:',e?.message||e)}
  }
  // which sheet the player stands before and looks at, or -1
  function at(me){
    if(!mesh.visible)return -1;
    for(const [i,b] of boards.entries()){
      const dx=b.x-me.x,dz=b.z-me.z,d=Math.hypot(dx,dz);if(d>REACH||torn.has(i))continue;
      if((dx*me.fx+dz*me.fz)/(d||1)>0.75&&dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw)>0)return i;
    }
    return -1;
  }
  // is a sheet up, and not torn down, within r of (x,z)?
  const near=(x,z,r=POSTER_NEAR)=>mesh.visible&&boards.some((b,i)=>!torn.has(i)&&Math.hypot(b.x-x,b.z-z)<=r);
  // use: read it; use it again soon after to tear it down (until the notice changes). t: seconds
  function use(i,t=clock){
    if(asked&&asked.i===i&&t-asked.t<AGAIN){asked=null;tear(i);return {torn:true,line:'You tear the poster down.'}}
    asked={i,t};return {torn:false,line:text};
  }
  return {mesh,canvas,show,at,near,use,get text(){return text},get torn(){return torn},
    dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();tex.dispose()}};
}
