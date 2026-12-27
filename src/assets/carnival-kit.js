// Shared pieces of the carnival models (carnival-people.js, carnival-booths.js, carnival-rides.js): a small painter that collects smooth,
// vertex-colored shapes into one merged mesh, canvas signs, and the bulbs that chase round every sign. Feet at y=0, meters, fronts face +z.
import * as THREE from 'three';
import {part,tint} from './siege-kit.js';
import {painted,glow} from '../lib/materials.js';

export const RED=0xc8282e,CREAM=0xf6ead0,GOLD=0xe8b23a,BLUE=0x2b62a8,GREEN=0x2f8a55,PURPLE=0x6a3f9a,PINK=0xf08fb0,WOOD=0x9a6a3e,DARK=0x3a2a20,STEEL=0x9aa4ad;
export const STRIPES=[[RED,CREAM],[BLUE,CREAM],[GOLD,RED],[GREEN,CREAM],[PURPLE,GOLD],[0xe06a2a,CREAM]];

const matte=()=>painted({roughness:0.78}),satin=()=>painted({roughness:0.42,metalness:0.12});
const up=new THREE.Vector3(0,1,0);
/** A brush whose strokes are smooth primitives; every stroke is (color, center, size...). */
function brush(){
  const out=[],put=(g,c,x,y,z,q)=>{out.push(tint(g,c,{x,y,z,q}))};
  return {out,
    ball:(c,x,y,z,sx,sy=sx,sz=sx,seg=14)=>put(new THREE.SphereGeometry(1,Math.max(6,Math.round(seg*0.66)),Math.max(4,Math.round(seg*0.46))).scale(sx,sy,sz),c,x,y,z),
    box:(c,x,y,z,w,h,d,q)=>put(new THREE.BoxGeometry(w,h,d),c,x,y,z,q),
    cyl:(c,x,y,z,r0,r1,h,q,seg=16)=>put(new THREE.CylinderGeometry(r1,r0,h,seg),c,x,y,z,q),   // r0 at the bottom, r1 at the top
    ring:(c,x,y,z,r,tube,q,arc=Math.PI*2)=>put(new THREE.TorusGeometry(r,tube,8,22,arc),c,x,y,z,q),
    // a rounded limb from a to b
    limb(c,a,b,r){
      const p=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(p),l=v.length();
      put(new THREE.CapsuleGeometry(r,l,2,8),c,p.x+v.x/2,p.y+v.y/2,p.z+v.z/2,new THREE.Quaternion().setFromUnitVectors(up,v.normalize()));
    },
    bar(c,a,b,r,seg=6){
      const p=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(p),l=v.length();
      if(l>1e-4)put(new THREE.CylinderGeometry(r,r,l,seg),c,p.x+v.x/2,p.y+v.y/2,p.z+v.z/2,new THREE.Quaternion().setFromUnitVectors(up,v.normalize()));
    },
    add:(g,c,x=0,y=0,z=0,q)=>put(g,c,x,y,z,q)};
}
/** One merged mesh for `key`, painted once per page and shared by every copy. */
export const shape=(key,paint,shiny=false)=>part('carnival:'+key,()=>{const b=brush();paint(b);return b.out},shiny?satin():matte());
/** The same without the shared cache, for one-off scenery. */
export const lone=(paint,shiny=false)=>{
  const b=brush();paint(b);
  return part('carnival:lone'+(lone.n=(lone.n||0)+1),()=>b.out,shiny?satin():matte());
};
export const rot=(x=0,y=0,z=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));

// ---- signs -------------------------------------------------------------------------------------------------------------------
/** A canvas texture: draw(g,w,h). redraw(fn) paints it again. */
export function canvasArt(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const redraw=fn=>{const g=c.getContext('2d');g.clearRect(0,0,w,h);fn(g,w,h);tex.needsUpdate=true};
  redraw(draw);
  return {tex,redraw};
}
const css=n=>'#'+n.toString(16).padStart(6,'0');
/** Fat painted show lettering: a dark edge, a drop shadow and a fill, shrunk to fit. */
export function showText(g,text,x,y,size,fill,{edge='#2a0d0a',max=1e9,font='Georgia, serif',weight=900}={}){
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  g.font=weight+' '+size+'px '+font;const w=g.measureText(text).width;
  if(w>max){size*=max/w;g.font=weight+' '+size+'px '+font}
  g.lineWidth=size*0.2;g.strokeStyle=edge;g.strokeText(text,x+size*0.03,y+size*0.06);
  g.fillStyle=fill;g.fillText(text,x,y);
}
/** A show board: colored panel, cream rule, corner stars and up to two lines of lettering. */
export function signArt(lines,{bg=RED,ink=CREAM,trim=GOLD,w=1024,h=256}={}){
  return canvasArt(w,h,g=>{
    g.fillStyle=css(bg);g.fillRect(0,0,w,h);
    const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'rgba(255,255,255,.16)');s.addColorStop(0.5,'rgba(255,255,255,0)');s.addColorStop(1,'rgba(0,0,0,.22)');g.fillStyle=s;g.fillRect(0,0,w,h);
    g.strokeStyle=css(trim);g.lineWidth=h*0.035;g.strokeRect(h*0.08,h*0.08,w-h*0.16,h-h*0.16);
    const L=[].concat(lines),big=L.length>1?h*0.4:h*0.52;
    showText(g,L[0],w/2,L.length>1?h*0.4:h*0.52,big,css(ink),{max:w-h*0.5});
    if(L[1])showText(g,L[1],w/2,h*0.74,h*0.17,css(trim),{max:w-h*0.6});
  });
}
/** A lit panel wearing canvas art, facing +z. */
export function board(art,w,h){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:art.tex}));m.userData.art=art;return m;
}

// ---- bulbs -------------------------------------------------------------------------------------------------------------------
// Two shared materials take turns being bright, so every string in the carnival chases together for the price of two colors a frame.
const WARM=[new THREE.Color(2.3,1.5,0.62),new THREE.Color(0.75,0.4,0.13)];
let pair=null;
const lights=()=>pair??=[0,1].map(i=>glow({color:WARM[i].clone(),toneMapped:true,unique:true}));
/** Step the chase; call once a frame. k: how bright they burn (1 at dusk, less by day). */
export function chaseBulbs(t,k=1){const on=Math.floor(t*2.6)%2;lights().forEach((m,i)=>m.color.copy(WARM[i===on?0:1]).multiplyScalar(k))}
const bulbGeo=new THREE.IcosahedronGeometry(1,0);
/** Bulbs at a list of [x,y,z], alternating between the two materials. */
export function bulbs(points,r=0.045){
  const g=new THREE.Group(),m=new THREE.Matrix4();
  for(let k=0;k<2;k++){
    const mine=points.filter((_,i)=>i%2===k);if(!mine.length)continue;
    const inst=new THREE.InstancedMesh(bulbGeo.clone(),lights()[k],mine.length);
    mine.forEach((p,i)=>inst.setMatrixAt(i,m.makeScale(r,r,r).setPosition(...p)));
    inst.computeBoundingSphere();g.add(inst);
  }
  return g;
}
/** Points round a rectangle, evenly spaced. */
export function frameDots(w,h,step,z=0){
  const out=[],n=Math.round(w/step),k=Math.round(h/step);
  for(let i=0;i<=n;i++)out.push([-w/2+w*i/n,h/2,z]);
  for(let i=1;i<k;i++)out.push([w/2,h/2-h*i/k,z]);
  for(let i=n;i>=0;i--)out.push([-w/2+w*i/n,-h/2,z]);
  for(let i=k-1;i>0;i--)out.push([-w/2,h/2-h*i/k,z]);
  return out;
}
