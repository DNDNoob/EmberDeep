// The job board in the Public Square and the bookstalls' placards: papers in the world, read where one stands. The camera and the feet stay
// free; walking off or looking away puts a paper back. Faces take the city's own sign material with their canvas in place of the sign atlas,
// as the posters do (people/posters.js), so nothing new is compiled. Where a look lands is pure (hitPanel, layout); visit.js works the press.
//   createPanel({materials,scene,document,b,px,py}) -> {canvas,draw(paint),move(b),show(on),dispose}   b: {x,y,z,yaw,w,h} (face looks -z turned by yaw)
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {SIGN} from '../signs.js';

export const EYE=1.6,BOARD_PX={w:1080,h:768},SHEET={w:0.82,h:1.04},SHEET_PX={w:512,h:648},READ=3.6,LEAVE=4.6,COLS=6,ROWS=4,SLOTS=COLS*ROWS;
export const TIER_COLOR={Dirt:'#7a5a3a',Copper:'#c0682c',Silver:'#9aa6b4',Gold:'#e0ac1c'};

// the papers' places on the board's canvas
export function layout(n){
  const W=BOARD_PX.w,H=BOARD_PX.h,top=70,w=(W-24)/COLS,h=(H-top-10)/ROWS;
  return Array.from({length:Math.min(n,SLOTS)},(_,i)=>({x:12+(i%COLS)*w+5,y:top+Math.floor(i/COLS)*h+5,w:w-10,h:h-10}));
}
// where the eye's look meets a panel: {u,v} from its top left as read, 0..1, and how far; or null
export function hitPanel(b,me,reach=READ){
  const cp=Math.cos(me.pitch),d=[Math.sin(me.yaw)*cp,Math.sin(me.pitch),-Math.cos(me.yaw)*cp],c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  // the panel's frame: x along it, z into it
  const ex=me.x-b.x,ez=me.z-b.z,lx=ex*c-ez*s,lz=ex*s+ez*c,dx=d[0]*c-d[2]*s,dz=d[0]*s+d[2]*c;
  if(lz>=0||dz<=1e-4)return null;
  const t=-lz/dz;if(t>reach)return null;
  const x=lx+dx*t,y=me.y+EYE+d[1]*t-b.y;
  if(Math.abs(x)>b.w/2||Math.abs(y)>b.h/2)return null;
  // the face looks -z, so its left as read is at +x
  return {u:0.5-x/b.w,v:0.5-y/b.h,t};
}
export const paperAt=(hit,n)=>{if(!hit)return -1;const px=hit.u*BOARD_PX.w,py=hit.v*BOARD_PX.h;return layout(n).findIndex(q=>px>=q.x&&px<q.x+q.w&&py>=q.y&&py<q.y+q.h)};

export function wrap(g,text,w){const out=[];let line='';for(const word of String(text).split(' ')){const next=line?line+' '+word:word;if(line&&g.measureText(next).width>w){out.push(line);line=word}else line=next}if(line)out.push(line);return out}
const ink=(g,text,x,y,size,color='#2a1a0c',{align='center',bold=false,max}={})=>{g.font=(bold?'bold ':'')+size+'px Georgia,serif';g.textAlign=align;g.textBaseline='alphabetic';g.fillStyle=color;g.fillText(text,x,y,max)};
function paper(g,x,y,w,h){g.fillStyle='rgba(0,0,0,0.4)';g.fillRect(x+4,y+5,w,h);g.fillStyle='#eadfc0';g.fillRect(x,y,w,h);g.fillStyle='rgba(120,90,40,0.12)';for(let i=0;i<14;i++)g.fillRect(x+(i*47)%(w-6),y+(i*31)%(h-6),5,3)}
function seal(g,x,y,r,tier){g.fillStyle=TIER_COLOR[tier];g.beginPath();for(let i=0;i<=16;i++){const a=i/16*Math.PI*2,q=i%2?r*0.86:r;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.fill();
  g.fillStyle='rgba(255,255,255,0.35)';g.beginPath();g.arc(x-r*0.2,y-r*0.2,r*0.4,0,Math.PI*2);g.fill()}
// rows: [{title,tier,taken}]
export function drawBoard(g,rows,hot=-1){
  const {w:W,h:H}=BOARD_PX;g.fillStyle='#4a2f1a';g.fillRect(0,0,W,H);g.fillStyle='rgba(0,0,0,0.25)';for(let y=66;y<H;y+=78)g.fillRect(0,y,W,3);
  ink(g,'WORK WANTED',W/2,52,48,'#f0d9a0',{bold:true});
  layout(rows.length).forEach((q,i)=>{
    const r=rows[i];paper(g,q.x,q.y,q.w,q.h);
    g.fillStyle=TIER_COLOR[r.tier];g.fillRect(q.x,q.y,q.w,34);ink(g,r.tier.toUpperCase(),q.x+q.w/2,q.y+27,26,'#fff8e8',{bold:true});
    g.font='bold 25px Georgia,serif';wrap(g,r.title,q.w-10).slice(0,3).forEach((t,k)=>ink(g,t,q.x+q.w/2,q.y+64+k*28,25,'#2a1a0c',{bold:true,max:q.w-8}));
    if(r.taken){g.strokeStyle='#8a1212';g.lineWidth=5;g.strokeRect(q.x+8,q.y+q.h-40,q.w-16,34);ink(g,'TAKEN',q.x+q.w/2,q.y+q.h-13,28,'#8a1212',{bold:true})}
    else seal(g,q.x+q.w/2,q.y+q.h-20,15,r.tier);
    if(hot===i){g.strokeStyle='#fff4b0';g.lineWidth=7;g.strokeRect(q.x-2,q.y-2,q.w+4,q.h+4)}
  });
}
// view: {title,tier?,body,note?,foot:[...],prize?,action}
export function drawSheet(g,view){
  const {w:W,h:H}=SHEET_PX;g.fillStyle='#4a2f1a';g.fillRect(0,0,W,H);paper(g,12,12,W-28,H-28);
  let y=62;
  if(view.tier){g.fillStyle=TIER_COLOR[view.tier];g.fillRect(12,12,W-28,44);ink(g,view.tier.toUpperCase()+' WORK',W/2-2,44,28,'#fff8e8',{bold:true});y=98}
  g.font='bold 36px Georgia,serif';for(const t of wrap(g,view.title,W-70).slice(0,2)){ink(g,t,W/2,y,36,'#2a1a0c',{bold:true});y+=42}
  y+=8;g.font='28px Georgia,serif';for(const t of wrap(g,view.body,W-76).slice(0,9)){ink(g,t,40,y,28,'#2a1a0c',{align:'left'});y+=34}
  if(view.note){y+=6;g.font='24px Georgia,serif';for(const t of wrap(g,view.note,W-76).slice(0,4)){ink(g,t,40,y,24,'#5a4020',{align:'left'});y+=29}}
  let f=H-44-view.foot.length*30-(view.prize?40:0);for(const t of view.foot){ink(g,t,W/2,f,24,'#3a2a14');f+=30}
  if(view.prize)ink(g,view.prize,W/2,f+6,31,'#2a1a0c',{bold:true,max:W-60});
  ink(g,view.action,W/2,H-36,26,'#8a1212',{bold:true,max:W-60});
}

export function createPanel({materials,scene,document:doc=globalThis.document,b,px,py}){
  const canvas=doc.createElement('canvas');canvas.width=px;canvas.height=py;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  const k=new Kit();k.mat(SIGN,{color:[0.1,0.06,0.03],y:2,seed:0.4});
  k.quad([b.w/2,-b.h/2,0],[-b.w/2,-b.h/2,0],[-b.w/2,b.h/2,0],[b.w/2,b.h/2,0],{uv:[[0,0],[1,0],[1,1],[0,1]]});
  const geo=k.build(),base=materials.solid;
  const mat=new THREE.ShaderMaterial({glslVersion:base.glslVersion,vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,defines:{...base.defines},side:base.side,uniforms:{...base.uniforms,uSign:{value:tex}}});
  const mesh=new THREE.Mesh(geo,mat);mesh.name='job-paper';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;scene?.add(mesh);
  const move=q=>{mesh.position.set(q.x-Math.sin(q.yaw)*(q.lift??0.03),q.y,q.z-Math.cos(q.yaw)*(q.lift??0.03));mesh.rotation.set(0,q.yaw,0);mesh.updateMatrix()};
  move(b);
  return {canvas,mesh,move,
    draw(paint){const g=canvas.getContext('2d');paint(g);tex.needsUpdate=true},
    show(on){mesh.visible=on},
    dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();tex.dispose()}};
}
