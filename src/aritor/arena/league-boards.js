// What of the league hangs in the arena (docs/aritor.md "The league"): the ten banners against the wall round the sand, each with the fighter it is for, his
// school and what his patron carries; and in every gate's porch the window with its slate of the day, and the season's two boards. Most of the city does not read,
// so all of it is pictures first.
//   createBoards({arena,light,solid,group}) -> {ten([{id,name,school,ink,mark,color}]), slate({title,rows:[{school,rate}],foot}), table({rows:[{school,points}],ten:[{name,school,points}],head}), update(eye), dispose()}
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {islandLit} from '../../island/standard.js';
import {GATES,MOUTHS,SAND,WALL,WINDOW,PORCH,windowSide} from './shape.js';
import {SCHOOLS} from './league.js';
import {TAU} from '../../lib/math.js';

const N=10,CELL=[204,640],W=1024,H=1536,SLATE=[0,0,1024,700],TABLE=[0,700,512,836],TENS=[512,700,512,836];
export const BANNER_AT=MOUTHS.map(m=>m.a+0.128);

/* ---------- drawing ---------- */
const poly=(g,L)=>{g.beginPath();L.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()},disc=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
// a school's sign, r its half width, in the color g has
const SIGNS={
  flame:(g,r)=>{g.beginPath();g.moveTo(0,-r);g.bezierCurveTo(r*0.2,-r*0.4,r*0.9,-r*0.1,r*0.62,r*0.55);g.bezierCurveTo(r*0.45,r,-r*0.45,r,-r*0.62,r*0.55);g.bezierCurveTo(-r*0.85,0,-r*0.35,-r*0.1,-r*0.3,-r*0.5);g.bezierCurveTo(-r*0.1,-r*0.3,-r*0.05,-r*0.7,0,-r);g.fill()},
  eye:(g,r)=>{g.beginPath();g.moveTo(-r,0);g.quadraticCurveTo(0,-r*1.05,r,0);g.quadraticCurveTo(0,r*1.05,-r,0);g.fill();g.globalCompositeOperation='destination-out';disc(g,0,0,r*0.36);g.globalCompositeOperation='source-over';disc(g,0,0,r*0.2)},
  tower:(g,r)=>{poly(g,[[-r*0.55,r],[-r*0.42,-r*0.45],[-r*0.62,-r*0.45],[-r*0.62,-r],[-r*0.32,-r],[-r*0.32,-r*0.72],[-r*0.14,-r*0.72],[-r*0.14,-r],[r*0.14,-r],[r*0.14,-r*0.72],[r*0.32,-r*0.72],[r*0.32,-r],[r*0.62,-r],[r*0.62,-r*0.45],[r*0.42,-r*0.45],[r*0.55,r]])},
  wing:(g,r)=>{for(let i=0;i<4;i++){g.beginPath();g.moveTo(-r*0.8,r*0.6);g.quadraticCurveTo(-r*0.2+i*r*0.08,-r*(1.0-i*0.34),r*(0.95-i*0.16),-r*(0.85-i*0.42));g.quadraticCurveTo(r*0.2,-r*(0.2-i*0.26),-r*0.8,r*0.6);g.fill()}},
  hammer:(g,r)=>{g.fillRect(-r*0.11,-r*0.5,r*0.22,r*1.5);g.fillRect(-r*0.75,-r*0.95,r*1.5,r*0.62)},
  ring:(g,r)=>{g.lineWidth=r*0.24;g.strokeStyle=g.fillStyle;g.beginPath();g.arc(0,0,r*0.78,0,TAU);g.stroke();disc(g,0,0,r*0.26)},
  mask:(g,r)=>{g.beginPath();g.moveTo(-r*0.8,-r*0.75);g.quadraticCurveTo(0,-r*1.05,r*0.8,-r*0.75);g.quadraticCurveTo(r*0.9,r*0.4,0,r);g.quadraticCurveTo(-r*0.9,r*0.4,-r*0.8,-r*0.75);g.fill();g.globalCompositeOperation='destination-out';for(const s of [-1,1]){g.beginPath();g.ellipse(s*r*0.36,-r*0.2,r*0.24,r*0.12,s*0.35,0,TAU);g.fill()}g.globalCompositeOperation='source-over'},
  horn:(g,r)=>{for(const s of [-1,1]){g.beginPath();g.moveTo(s*r*0.1,r*0.7);g.quadraticCurveTo(s*r*1.15,r*0.5,s*r*0.85,-r*0.95);g.quadraticCurveTo(s*r*0.62,r*0.05,s*r*0.1,r*0.15);g.fill()}disc(g,0,r*0.45,r*0.28)},
  // what the patrons carry
  sheaf:(g,r)=>{for(let i=-2;i<=2;i++){g.save();g.rotate(i*0.26);g.fillRect(-r*0.05,-r*0.6,r*0.1,r*1.5);g.beginPath();g.ellipse(0,-r*0.7,r*0.13,r*0.32,0,0,TAU);g.fill();g.restore()}g.fillRect(-r*0.35,r*0.12,r*0.7,r*0.16)},
  heron:(g,r)=>{g.beginPath();g.ellipse(r*0.05,r*0.1,r*0.5,r*0.26,-0.4,0,TAU);g.fill();g.lineWidth=r*0.12;g.strokeStyle=g.fillStyle;g.beginPath();g.moveTo(-r*0.35,r*0.0);g.quadraticCurveTo(-r*0.75,-r*0.4,-r*0.35,-r*0.8);g.lineTo(-r*0.95,-r*0.7);g.moveTo(r*0.05,r*0.3);g.lineTo(r*0.0,r);g.stroke()},
  shuttle:(g,r)=>{poly(g,[[-r,0],[-r*0.3,-r*0.34],[r*0.3,-r*0.34],[r,0],[r*0.3,r*0.34],[-r*0.3,r*0.34]]);g.globalCompositeOperation='destination-out';g.fillRect(-r*0.34,-r*0.13,r*0.68,r*0.26);g.globalCompositeOperation='source-over'},
  cup:(g,r)=>{g.beginPath();g.moveTo(-r*0.65,-r*0.8);g.lineTo(r*0.65,-r*0.8);g.quadraticCurveTo(r*0.6,r*0.2,r*0.12,r*0.25);g.lineTo(r*0.12,r*0.7);g.lineTo(r*0.5,r*0.9);g.lineTo(-r*0.5,r*0.9);g.lineTo(-r*0.12,r*0.7);g.lineTo(-r*0.12,r*0.25);g.quadraticCurveTo(-r*0.6,r*0.2,-r*0.65,-r*0.8);g.fill()},
  boar:(g,r)=>{g.beginPath();g.ellipse(r*0.12,0,r*0.7,r*0.42,0,0,TAU);g.fill();poly(g,[[-r*0.4,-r*0.35],[-r,r*0.12],[-r*0.75,r*0.36],[-r*0.3,r*0.3]]);for(const x of [-0.25,0.05,0.4,0.62])g.fillRect(r*x,r*0.2,r*0.15,r*0.6);poly(g,[[-r*0.45,-r*0.3],[-r*0.35,-r*0.75],[-r*0.15,-r*0.35]])},
  anchor:(g,r)=>{g.lineWidth=r*0.2;g.strokeStyle=g.fillStyle;g.beginPath();g.moveTo(0,-r*0.5);g.lineTo(0,r*0.85);g.moveTo(-r*0.45,-r*0.3);g.lineTo(r*0.45,-r*0.3);g.moveTo(-r*0.8,r*0.2);g.quadraticCurveTo(-r*0.6,r*0.85,0,r*0.85);g.quadraticCurveTo(r*0.6,r*0.85,r*0.8,r*0.2);g.stroke();g.beginPath();g.arc(0,-r*0.72,r*0.2,0,TAU);g.stroke()},
  coin:(g,r)=>{disc(g,0,0,r*0.9);g.globalCompositeOperation='destination-out';g.fillRect(-r*0.3,-r*0.3,r*0.6,r*0.6);g.globalCompositeOperation='source-over'},
  stag:(g,r)=>{g.lineWidth=r*0.13;g.strokeStyle=g.fillStyle;g.beginPath();for(const s of [-1,1]){g.moveTo(s*r*0.12,0);g.quadraticCurveTo(s*r*0.7,-r*0.3,s*r*0.6,-r*0.95);g.moveTo(s*r*0.5,-r*0.35);g.lineTo(s*r*0.95,-r*0.6);g.moveTo(s*r*0.3,-r*0.18);g.lineTo(s*r*0.25,-r*0.7)}g.stroke();poly(g,[[-r*0.34,0],[r*0.34,0],[r*0.14,r*0.95],[-r*0.14,r*0.95]])},
  keel:(g,r)=>{g.beginPath();g.moveTo(-r,r*0.2);g.quadraticCurveTo(0,r*1.1,r,r*0.2);g.lineTo(-r,r*0.2);g.fill();g.fillRect(-r*0.05,-r,r*0.1,r*1.2);poly(g,[[r*0.1,-r*0.9],[r*0.8,0],[r*0.1,0]])},
  lily:(g,r)=>{for(const a of [-0.75,0,0.75]){g.save();g.translate(0,r*0.4);g.rotate(a);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(r*0.42,-r*0.7,0,-r*1.3);g.quadraticCurveTo(-r*0.42,-r*0.7,0,0);g.fill();g.restore()}g.fillRect(-r*0.07,r*0.3,r*0.14,r*0.7)},
  wave:(g,r)=>{g.lineWidth=r*0.2;g.strokeStyle=g.fillStyle;for(const y of [-0.45,0.05,0.55]){g.beginPath();g.moveTo(-r,r*y);g.bezierCurveTo(-r*0.6,r*(y-0.5),-r*0.4,r*(y-0.5),0,r*y);g.bezierCurveTo(r*0.4,r*(y+0.5),r*0.6,r*(y+0.5),r,r*y);g.stroke()}},
};
// (signs with a hole in them are cut out on a sheet of their own first, so that the cloth under them is not)
let scrap=null;
export function sign(g,mark,x,y,r,color){
  const d=g.canvas.ownerDocument||globalThis.document;scrap??=d.createElement('canvas');const n=Math.ceil(r*2.6);if(scrap.width!==n){scrap.width=scrap.height=n}const q=scrap.getContext('2d');q.setTransform(1,0,0,1,0,0);q.clearRect(0,0,n,n);q.translate(n/2,n/2);q.fillStyle=color;SIGNS[mark]?.(q,r);g.drawImage(scrap,x-n/2,y-n/2)}
const pale=h=>{const v=parseInt(h.slice(1),16),l=((v>>16)*0.3+(v>>8&255)*0.59+(v&255)*0.11);return l>120?'#2a1c10':'#ecdcb4'};
// a fighter as a sign painter sees him: legs apart, one arm up with what he carries
function figure(g,x,y,s,seed,arm,cloth){
  const flip=seed%2?-1:1,skin='#b98a62',dark='#33261a';g.save();g.translate(x,y);g.scale(flip*s,s);
  g.strokeStyle=skin;g.lineCap='round';g.lineJoin='round';g.lineWidth=17;const line=(...L)=>{g.beginPath();L.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.stroke()};
  const bend=(seed*7)%5*3;line([-8,42],[-26,84],[-34,130]);line([10,42],[30,82+bend*0.4],[34,130]);g.strokeStyle=dark;g.lineWidth=19;line([-32,112],[-35,132]);line([33,112],[35,132]);
  g.fillStyle=cloth;poly(g,[[-27,-28],[27,-28],[22,20],[30,62],[-30,62],[-22,20]]);g.fillStyle=dark;g.fillRect(-25,14,50,10);
  g.strokeStyle=skin;g.lineWidth=14;line([-25,-22],[-50,4],[-34,26]);line([24,-22],[48,-46-bend],[40,-84-bend]);g.fillStyle=skin;disc(g,0,-50,17);g.fillStyle=(seed*3)%4?'#2a1b12':'#7a5a34';g.beginPath();g.arc(0,-55,18,Math.PI*0.95,TAU*1.02);g.fill();if(seed%3===0){g.beginPath();g.arc(0,-41,11,0,Math.PI);g.fill()}
  const hx=40,hy=-84-bend;g.strokeStyle='#5a3c22';g.fillStyle='#8d9096';g.lineWidth=6;
  if(arm==='warhammer'){line([hx+2,hy+34],[hx-6,hy-52]);g.fillRect(hx-30,hy-76,48,28)}else if(arm==='axe'){line([hx+2,hy+30],[hx-6,hy-54]);g.beginPath();g.moveTo(hx-8,hy-58);g.quadraticCurveTo(hx+34,hy-70,hx+32,hy-26);g.lineTo(hx-4,hy-34);g.fill()}
  else if(arm==='battlespear'||arm==='quarterstaff'){line([hx+10,hy+120],[hx-10,hy-60]);poly(g,[[hx-18,hy-58],[hx-3,hy-58],[hx-13,hy-92]])}
  else if(arm==='bow'){g.beginPath();g.arc(hx-24,hy+8,52,-1.15,1.15);g.stroke();g.lineWidth=2;line([hx-3,hy-39],[hx-3,hy+55])}
  else{g.strokeStyle='#5a3c22';line([hx-9,hy-6],[hx+10,hy-10]);poly(g,arm==='scimitar'?[[hx-5,hy-8],[hx+5,hy-9],[hx+14,hy-50],[hx-2,hy-84],[hx-1,hy-48]]:[[hx-5,hy-8],[hx+5,hy-9],[hx+4,hy-78],[hx-3,hy-88],[hx-7,hy-76]]);if(arm==='firesteel'){g.fillStyle='rgba(255,120,30,0.5)';disc(g,hx,hy-62,20)}}
  g.restore()}

export function createBoards({arena:A,light=null,solid,group}){
  const own=[],keep=g=>{own.push(g);return g},root=new THREE.Group();root.name='league-boards';group.add(root);const doc=globalThis.document;
  const sheet=(w,h)=>{const c=doc?.createElement('canvas');if(!c)return null;c.width=w;c.height=h;const g=c.getContext('2d'),t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=keep(new THREE.MeshStandardMaterial({map:t,roughness:0.95,side:THREE.DoubleSide}));if(light)islandLit(m,light.U,{taps:4});return {c,g,t,m}};
  // rows of [x,y,z] corners (left top, right top, right bottom, left bottom, as read) with a piece of the sheet, all in one mesh
  const quads=(L,cw,ch,m,lean=1)=>{const p=[],u=[],n=[],ix=[];for(const {P,r} of L){const o=p.length/3,a=new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])),b=new THREE.Vector3(...P[3]).sub(new THREE.Vector3(...P[0])),v=b.cross(a).normalize();for(const c of P){p.push(...c);n.push(v.x,v.y,v.z)}const [x,y,w,h]=r;u.push(x/cw,1-y/ch,(x+w)/cw,1-y/ch,(x+w)/cw,1-(y+h)/ch,x/cw,1-(y+h)/ch);ix.push(o,o+2,o+1,o,o+3,o+2)}void lean;
    const g=keep(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);const q=new THREE.Mesh(g,m);root.add(q);return q};
  const mesh=k=>{const g=keep(k.build()),q=new THREE.Mesh(g,solid);q.castShadow=true;root.add(q);return q};

  /* ---------- the ten, leaning against the wall round the sand ---------- */
  const cloth=sheet(CELL[0]*N,CELL[1]),w=0.62,TOP_=3.35;
  {const k=new Kit(),L=[];for(const [i,a] of BANNER_AT.entries()){
      const c=Math.cos(a),s=Math.sin(a),at=(u,v,y)=>{const [x,z]=A.at(c*v-s*u,s*v+c*u);return [x,A.y+y,z]},out=SAND-0.16,foot=SAND-0.52;
      // (seen from the sand, left is where the angle falls)
      const v=y=>foot+(out-foot)*(y/3.6);L.push({P:[at(-w,v(TOP_)-0.05,TOP_),at(w,v(TOP_)-0.05,TOP_),at(w,v(0.42)-0.05,0.42),at(-w,v(0.42)-0.05,0.42)],r:[i*CELL[0],0,CELL[0],CELL[1]]});
      k.mat(4,{color:[0.20,0.13,0.07]});k.tube([at(0,v(0),0.05),at(0,v(3.62),3.62)],0.032,{seg:6});k.tube([at(-w-0.10,v(TOP_)-0.02,TOP_+0.02),at(w+0.10,v(TOP_)-0.02,TOP_+0.02)],0.024,{seg:6});k.mat(5,{color:[0.55,0.42,0.10]});const p=at(0,v(3.66),3.68);k.sphere(...p,0.06,0.075,0.06,{seg:8,rings:6})}
    mesh(k);if(cloth)quads(L,CELL[0]*N,CELL[1],cloth.m)}

  /* ---------- the windows, their slates and the two boards ---------- */
  const paper=sheet(W,H);
  {const k=new Kit(),L=[];for(const [i,a] of GATES.entries()){
      const c=Math.cos(a),s=Math.sin(a),S=windowSide(i),at=(u,v,y)=>{const [x,z]=A.at(c*v-s*u*S,s*v+c*u*S);return [x,A.y+y,z]},V=WINDOW.v,U=WINDOW.u,h=WINDOW.len/2,yaw=A.face(a);
      const [mx,mz]=A.at(c*V-s*U*S,s*V+c*U*S);k.push().move(mx,A.y,mz).turn(yaw);   // (local z along the radius, x along the wall round)
      k.mat(4,{color:[0.17,0.105,0.055]});k.box(-0.17,0,-h,0.17,0.98,h);k.mat(4,{color:[0.27,0.17,0.09]});k.box(-0.27,0.98,-h-0.06,0.27,1.05,h+0.06);for(let j=0;j<4;j++){k.mat(4,{color:[0.22,0.14,0.075]});for(const q of [-1,1])k.box(q*0.17,0.12,-h+0.08+j*0.55,q*0.19,0.86,-h+0.52+j*0.55)}
      // a grille over it with a hole to pass the money through
      k.mat(5,{color:[0.35,0.25,0.07]});for(let j=0;j<=16;j++){const z=-h+0.04+j*(2*h-0.08)/16;if(Math.abs(z)<0.30)continue;k.box(-0.008,1.05,z-0.008,0.008,2.02,z+0.008)}for(const z of [-0.30,0.30])k.box(-0.014,1.05,z-0.014,0.014,2.02,z+0.014);k.mat(4,{color:[0.17,0.105,0.055]});k.box(-0.05,2.02,-h-0.02,0.05,2.12,h+0.02);for(const z of [-h,h])k.box(-0.05,1.05,z-0.04,0.05,2.06,z+0.04);
      // coins, a book and a lamp
      k.mat(13,{color:[0.45,0.17,0.07]});for(const [z,n] of [[0.62,5],[0.72,3],[0.55,2],[-0.5,4]])k.cyl(0.08,1.05,z,0.02,0.02,0.007*n,9);k.mat(6,{color:[0.62,0.55,0.40],y:0});k.box(-0.18,1.05,-0.85,0.06,1.08,-0.60);k.pop();
      const face=(u,v0,v1,y0,y1,r,flip)=>{const P=[at(u,v0,y1),at(u,v1,y1),at(u,v1,y0),at(u,v0,y0)];L.push({P:flip?[P[1],P[0],P[3],P[2]]:P,r})};
      // (on the wall behind him, over his head)
      face(PORCH.half-0.09,V-1.02,V+1.02,2.28,3.66,SLATE,S>0);const fr=(u,v0,v1,y0,y1)=>{k.mat(4,{color:[0.13,0.08,0.045]});for(const [p,q,b,t] of [[v0-0.07,v1+0.07,y1,y1+0.07],[v0-0.07,v1+0.07,y0-0.07,y0],[v0-0.07,v0,y0,y1],[v1,v1+0.07,y0,y1]]){k.quadUp?.();const A0=at(u-0.015,p,b),B0=at(u-0.015,q,b),C0=at(u-0.015,q,t),D0=at(u-0.015,p,t);k.quad(A0,B0,C0,D0);k.quad(B0,A0,D0,C0)}};fr(PORCH.half-0.09,V-1.02,V+1.02,2.28,3.66);
      // on either side of the way up: the season, and the ten
      const back=(sgn,r)=>{const u0=sgn*2.72,u1=sgn*4.22,v=PORCH.from+0.09,y0=1.15,y1=3.6,q=(u,y)=>at(u*S,v,y),l=Math.min(u0,u1),m=Math.max(u0,u1);L.push({P:[q(m,y1),q(l,y1),q(l,y0),q(m,y0)],r});k.mat(4,{color:[0.13,0.08,0.045]});for(const [x0,x1,b,t] of [[l-0.07,m+0.07,y1,y1+0.07],[l-0.07,m+0.07,y0-0.07,y0],[l-0.07,l,y0,y1],[m,m+0.07,y0,y1]]){const e=(x,y)=>at(x*S,v+0.012,y);k.quad(e(x0,b),e(x1,b),e(x1,t),e(x0,t));k.quad(e(x1,b),e(x0,b),e(x0,t),e(x1,t))}};
      back(1,TABLE);back(-1,TENS)}
    mesh(k);if(paper)quads(L,W,H,paper.m)}

  const said={},once=(k,v)=>{const s=JSON.stringify(v);if(said[k]===s)return false;said[k]=s;return true};
  const chalk=(g,t,x,y,size,color='#e8e2d0',{align='left',bold=true,max}={})=>{g.font=(bold?'bold ':'')+size+'px Georgia,serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(t,x,y,max)};
  const api={
    group:root,
    ten(L){if(!cloth||!once('ten',L))return;const {g,t}=cloth;for(let i=0;i<N;i++){const q=L[i],x=i*CELL[0];g.save();g.beginPath();g.rect(x,0,CELL[0],CELL[1]);g.clip();if(!q){g.fillStyle='#5a4c38';g.fillRect(x,0,CELL[0],CELL[1]);g.restore();continue}
        const S=SCHOOLS[q.school],ink=pale(q.color);g.fillStyle=q.color;g.fillRect(x,0,CELL[0],CELL[1]);g.fillStyle='rgba(0,0,0,0.10)';for(let y=0;y<CELL[1];y+=7)g.fillRect(x,y,CELL[0],2);g.strokeStyle='#c8a24a';g.lineWidth=7;g.strokeRect(x+11,11,CELL[0]-22,CELL[1]-22);
        g.fillStyle='#e6d6ad';g.fillRect(x+24,150,CELL[0]-48,322);figure(g,x+102,322,1.02,q.id==='me'?6:q.id,S.arms[(q.id==='me'?0:q.id)%4],S.ink);
        sign(g,q.mark,x+102,80,46,ink);disc_(g,x+102,535,44,S.ink);sign(g,S.mark,x+102,535,27,pale(S.ink));chalk(g,q.name,x+102,604,29,ink,{align:'center',max:CELL[0]-44});g.restore()}t.needsUpdate=true},
    slate(v){if(!paper||!once('slate',v))return;const {g,t}=paper,[X,Y,w_,h_]=SLATE;g.save();g.translate(X,Y);g.fillStyle='#1d211f';g.fillRect(0,0,w_,h_);g.fillStyle='rgba(255,255,255,0.03)';for(let i=0;i<40;i++)g.fillRect((i*197)%w_,(i*83)%h_,130,3);chalk(g,v.title,w_/2,56,58,'#f0e6c8',{align:'center',max:w_-60});
      v.rows.forEach((r,i)=>{const S=SCHOOLS[r.school],y=150+i*100;disc_(g,86,y,41,S.ink);sign(g,S.mark,86,y,26,pale(S.ink));chalk(g,S.name.replace(' School',''),152,y,54);
        // what comes back for one coin, as coins
        const n=Math.floor(r.rate);for(let j=0;j<Math.min(n,12);j++){g.fillStyle='#c79a3a';disc(g,470+j*34,y,14);g.fillStyle='#8d6a20';disc(g,470+j*34,y,5)}chalk(g,r.rate.toFixed(1),w_-40,y,56,'#f3cf78',{align:'right'})});chalk(g,v.foot,w_/2,h_-38,38,'#b9b39f',{align:'center',bold:false,max:w_-60});g.restore();t.needsUpdate=true},
    table(v){if(!paper||!once('table',v))return;const {g,t}=paper;for(const [R,head,rows] of [[TABLE,v.head,v.rows.map(q=>({s:q.school,name:SCHOOLS[q.school].name.replace(' School',''),n:q.points}))],[TENS,'The ten',v.ten.map(q=>({s:q.school,name:q.name,n:q.points}))]]){const [X,Y,w_,h_]=R;g.save();g.translate(X,Y);g.fillStyle='#cbb98f';g.fillRect(0,0,w_,h_);g.strokeStyle='#7a6238';g.lineWidth=8;g.strokeRect(9,9,w_-18,h_-18);chalk(g,head,w_/2,58,50,'#2a1c10',{align:'center',max:w_-50});g.fillStyle='#7a6238';g.fillRect(40,96,w_-80,4);
        const st=(h_-130)/Math.max(8,rows.length);rows.forEach((r,i)=>{const S=SCHOOLS[r.s],y=112+st*(i+0.5),q=Math.min(33,st*0.44);chalk(g,String(i+1),34,y,34,'#6a5430',{align:'center'});disc_(g,96,y,q,S.ink);sign(g,S.mark,96,y,q*0.62,pale(S.ink));chalk(g,r.name,144,y,42,'#2a1c10',{max:250});chalk(g,String(r.n),w_-34,y,42,'#2a1c10',{align:'right'})});g.restore()}t.needsUpdate=true},
    update(eye){const d=Math.hypot(eye.x-A.x,eye.z-A.z);root.visible=d<190},
    dispose(){root.removeFromParent();for(const o of own)o.dispose?.()},
  };
  const disc_=(g,x,y,r,c)=>{g.fillStyle='#c8a24a';disc(g,x,y,r+4);g.fillStyle=c;disc(g,x,y,r)};
  void WALL;return api;
}
