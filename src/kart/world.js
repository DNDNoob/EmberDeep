// The go-kart course as it stands: the land, the road and its kerbs, the hay along it, and everything the carnival left lying about beside it. Placement
// only; the models are in src/assets/kart.js and the shape of the road is src/kart/track.js.
import * as THREE from 'three';
import {TAU,smoothstep} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';
import {glow,painted} from '../lib/materials.js';
import {lone,bulbs,CREAM,RED,DARK} from '../assets/carnival-kit.js';
import {startGantryModel,clownTunnelModel,driveTentModel,lollipopModel,candyCaneModel,bigTeacupModel,bigPopcornModel,jackBoxModel,hotAirBalloonModel,giantDuckModel,chevronModel,balloonArchModel,grandstandModel} from '../assets/kart.js';
import {MOUTH} from './deep.js';
import {buildUnder} from './under.js';
import {matrixSkin} from './matrix.js';
import {TRACK,ROAD,PADS,PAD,RAMPS,TUNNEL,road,roadY,wrapS,nearRoad,landY,vergeAt} from './track.js';

const {N}=TRACK;
export function buildCourse({low}){
  const g=new THREE.Group(),movers=[],r=mulberry32(90210),put=(m,x,y,z,ry=0,move=false)=>{m.position.set(x,y,z);m.rotation.y=ry;g.add(m);if(move||m.userData.pose)movers.push(m);return m};
  // beside the road: s along it, d to the right. It faces the road (across: 0), or the karts coming at it (across: 1)
  const beside=(m,s,d,{across=0,turn=0,sink=0.1}={})=>{const q=road(wrapS(s*N),d),rx=-q.tz,rz=q.tx,sg=-Math.sign(d||1),ry=across?Math.atan2(-q.tx,-q.tz):Math.atan2(rx*sg,rz*sg);return put(m,q.x,(Math.abs(d)>vergeAt(s*N)?landY(q.x,q.z):q.y)-sink,q.z,ry+turn)};
  // ---- the land
  const nx=low?72:104,nz=low?60:88,X0=-204,X1=204,Z0=99,Z1=434,land=new THREE.PlaneGeometry(X1-X0,Z1-Z0,nx,nz).rotateX(-Math.PI/2).translate(0,0,(Z0+Z1)/2),lp=land.attributes.position,col=[],c=new THREE.Color(),grass=new THREE.Color(0x4f7038),light=new THREE.Color(0x6f9444),straw=new THREE.Color(0x9a9a58);
  for(let i=0;i<lp.count;i++){const x=lp.getX(i),z=lp.getZ(i),n=valueNoise2(x*0.05,z*0.05,8);lp.setY(i,landY(x,z,0.55));c.copy(grass).lerp(light,n*0.75).lerp(straw,smoothstep(0.62,0.85,valueNoise2(x*0.021+4,z*0.021,31))*0.5);col.push(c.r,c.g,c.b)}
  land.setAttribute('color',new THREE.Float32BufferAttribute(col,3));land.computeVertexNormals();g.add(new THREE.Mesh(land,painted({roughness:1})));
  // ---- the road: strips side by side, each with its own colors
  const pos=[],rc=[],idx=[],STEP=2,rows=Math.floor(N/STEP),tar=new THREE.Color(0x4a4852),tar2=new THREE.Color(0x3f3d47),white=new THREE.Color(0xd6d0c2),red=new THREE.Color(0xc8282e),mow=[new THREE.Color(0x5a8238),new THREE.Color(0x6b9645)],deep=new THREE.Color(0x4a6e34);
  const strip=(from,to,dy0,dy1,color)=>{const base=pos.length/3;for(let j=0;j<=rows;j++){const i=wrapS(j===rows?0:j*STEP),q=road(i,0),a=typeof from==='function'?from(i):from,b=typeof to==='function'?to(i):to;for(const [d,dy] of [[a,dy0],[b,dy1]]){pos.push(q.x-q.tz*d,roadY(i,d)+dy,q.z+q.tx*d);c.copy(color(j,d,i));rc.push(c.r,c.g,c.b)}}for(let j=0;j<rows;j++){const k=base+j*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}};
  // the same with a hard edge between one color and the next
  const blocks=(from,to,dy0,dy1,color,every=1,fill=1)=>{for(let j=0;j<rows;j++){if(j%every>=fill)continue;const base=pos.length/3;for(const e of [j,j+1]){const i=wrapS(e===rows?0:e*STEP),q=road(i,0);for(const [d,dy] of [[from,dy0],[to,dy1]]){pos.push(q.x-q.tz*d,roadY(i,d)+dy,q.z+q.tx*d);c.copy(color(j,d,wrapS(j*STEP)));rc.push(c.r,c.g,c.b)}}idx.push(base,base+1,base+2,base+1,base+3,base+2)}};
  const turf=j=>mow[Math.floor(j/5)%2],bend=i=>Math.abs(TRACK.k[Math.floor(i)])>0.016;
  strip(i=>-vergeAt(i)-6,i=>-vergeAt(i),-1.5,-0.02,()=>deep);strip(i=>-vergeAt(i),-ROAD-0.5,-0.02,-0.01,turf);strip(ROAD+0.5,i=>vergeAt(i),-0.01,-0.02,turf);strip(i=>vergeAt(i),i=>vergeAt(i)+6,-0.02,-1.5,()=>deep);
  for(const s of [-1,1]){const kerb=(j,d,i)=>bend(i)?(Math.floor(j/1)%2?red:white):white;const lo=Math.min(s*ROAD,s*(ROAD+0.5)),hi=Math.max(s*ROAD,s*(ROAD+0.5));blocks(lo,hi,s<0?0.0:0.05,s<0?0.05:0.0,kerb)}
  strip(-ROAD,0,0,0,j=>(j*7%5<2)?tar2:tar);strip(0,ROAD,0,0,j=>(j*3%5<2)?tar2:tar);blocks(-0.08,0.08,0.012,0.012,()=>white,5,2);
  const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));rg.setAttribute('color',new THREE.Float32BufferAttribute(rc,3));rg.setIndex(idx);rg.computeVertexNormals();const tarmac=new THREE.Mesh(rg,painted({roughness:0.93,side:THREE.DoubleSide}));tarmac.userData.pool=true;g.add(tarmac);
  // the line, the arrows, the stripes on the hops
  const flat=(s,d,w,l,color,lift=0.02)=>{const a=road(wrapS(s*N-l/2/TRACK.ds),d),b=road(wrapS(s*N+l/2/TRACK.ds),d),P=[[a,-w/2],[a,w/2],[b,-w/2],[b,w/2]].map(([q,o])=>[q.x-q.tz*o,q.y-0+lift,q.z+q.tx*o]);return {P,color}},quads=[];
  for(let k=0;k<3;k++)for(let i=0;i<20;i++)quads.push(flat((0.4+k*0.55)/N,-ROAD+(i+0.5)*ROAD/10,ROAD/10,0.55,(i+k)%2?0x16141a:0xffffff));
  for(const q of RAMPS)for(let k=0;k<5;k++)quads.push(flat(q.s-(1.2+k*1.7)/N,0,ROAD*2-0.4,0.8,k%2?0xf2ede0:0xe8a020,0.035));
  for(let i=0;i<8;i++){const at=-(5+i*3.4)/TRACK.ds/N,d=i%2?1.9:-1.9;quads.push(flat(at+1.35/N,d,1.7,0.1,0xffffff),flat(at+0.5/N,d-0.85,0.1,1.6,0xffffff),flat(at+0.5/N,d+0.85,0.1,1.6,0xffffff))}
  const qp=[],qc=[];for(const q of quads){c.setHex(q.color);for(const k of [0,1,2,1,3,2]){qp.push(...q.P[k]);qc.push(c.r,c.g,c.b)}}const qg=new THREE.BufferGeometry();qg.setAttribute('position',new THREE.Float32BufferAttribute(qp,3));qg.setAttribute('color',new THREE.Float32BufferAttribute(qc,3));qg.computeVertexNormals();g.add(new THREE.Mesh(qg,painted({roughness:0.9,side:THREE.DoubleSide})));
  const ap=[];for(const p of PADS)for(let k=0;k<3;k++)for(const s of [-1,1]){const at=o=>road(wrapS(p.s*N+(-PAD.len/2+0.4+k*1.6+o)/TRACK.ds),0),spot=(o,d)=>{const q=at(o),e=p.d+d;return [q.x-q.tz*e,roadY(wrapS(p.s*N+(-PAD.len/2+0.4+k*1.6+o)/TRACK.ds),e)+0.03,q.z+q.tx*e]},A=spot(0,s*PAD.half),B=spot(0.75,s*PAD.half),C=spot(1.2,0),D=spot(0.45,0);ap.push(...A,...B,...C,...A,...C,...D)}
  const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.Float32BufferAttribute(ap,3));const arrows=new THREE.Mesh(ag,glow({color:new THREE.Color(1.6,1.0,0.2),side:THREE.DoubleSide,unique:true}));g.add(arrows);
  // ---- hay bales, and tires where it bends hardest
  const hay=[],tires=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),V=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
  for(const s of [-1,1])for(let i=0;i<N;i+=2.5){const v=vergeAt(i),q=road(i,s*(v+0.45)),k=TRACK.k[Math.floor(i)],a=Math.atan2(q.tx,q.tz)+(r()-0.5)*0.16;if(Math.abs(k)>0.034&&Math.sign(k)!==s)tires.push([q.x,q.y,q.z,a]);else if(v>8)hay.push([q.x,q.y-0.06,q.z,a])}
  const many=(geo,mat,list,tint)=>{const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach(([x,y,z,a],i)=>{m.setMatrixAt(i,M.compose(V.set(x,y,z),Q.setFromAxisAngle(UP,a),one));if(tint)m.setColorAt(i,tint(i))});m.computeBoundingSphere();g.add(m);return m};
  const bale=lone(b=>{b.box(0xd8b04a,0,0.36,0,0.82,0.72,2.1);for(const z of [-0.6,0.6])b.box(0xa8342a,0,0.36,z,0.85,0.75,0.09)}),stack=lone(b=>{for(let k=0;k<3;k++)for(const z of [-0.62,0.62])b.cyl([0xc8282e,0xf2ede0,0xc8282e][k],0,0.14+k*0.28,z,0.52,0.52,0.27,undefined,12)});
  const shades=[0xffffff,0xf0e6d0,0xfff2dc].map(k=>new THREE.Color(k));const bales=many(bale.geometry,bale.material,hay,i=>shades[i%3]);many(stack.geometry,stack.material,tires);
  // ---- lamp posts, a string of lights along the start
  const lamps=[],posts=[],glowAt=[];for(let i=20,k=0;i<N-10;i+=54,k++){const s=k%2?1:-1,q=road(i,s*(vergeAt(i)+1.5)),y=Math.min(q.y,landY(q.x,q.z)+0.4)-0.3;posts.push([q.x,y,q.z,s,q.tx,q.tz]);const x=q.x+q.tz*s*2.4,z=q.z-q.tx*s*2.4;glowAt.push([x,q.y+5.35,z]);lamps.push([q.x+q.tz*s*4.5,q.z-q.tx*s*4.5,q.y+4.9])}
  g.add(lone(b=>{for(const [x,y,z,s,tx,tz] of posts){b.bar(CREAM,[x,y,z],[x,y+5.7,z],0.09,8);b.bar(CREAM,[x,y+5.7,z],[x+tz*s*2.4,y+5.9,z-tx*s*2.4],0.06,6);b.ball(RED,x,y+5.78,z,0.14);b.cyl(DARK,x,y+0.3,z,0.2,0.15,0.6)}}));g.add(bulbs(glowAt,0.26));
  // ---- what stands beside it
  const gantry=beside(startGantryModel(),0,0,{across:1,sink:0});beside(balloonArchModel({w:16.5}),0.078,0,{across:1,sink:0});
  {const m=clownTunnelModel({len:TUNNEL.len});const a=road(wrapS((TUNNEL.s*N)-TUNNEL.len/2/TRACK.ds),0),b=road(wrapS((TUNNEL.s*N)+TUNNEL.len/2/TRACK.ds),0);put(m,a.x,a.y-0.35,a.z,0);m.rotation.set(0,Math.atan2(a.x-b.x,a.z-b.z),0,'YXZ');m.rotation.x=Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))}
  beside(driveTentModel(),0.612,0,{across:1,sink:0.5});
  const people=[],CARDS=['.##.','#..#','.##.','#..#','#..#','.##.'];for(const [s,d] of [[0.012,19],[0.985,19.5],[0.345,-19],[0.655,20]]){const m=beside(grandstandModel(),s,d,{sink:0.25});m.updateMatrix();m.userData.seats.forEach((p,n)=>{const row=Math.floor(n/33),card=s===0.345?CARDS[5-row]?.[Math.floor((n%33-12.5)/2)]==='#'?8:9:-1;if(card>0||r()<(low?0.4:0.72))people.push([...V.set(...p).applyMatrix4(m.matrix).toArray(),m.rotation.y+(card>0?0:(r()-0.5)*0.6),card])})}
  const folk=lone(b=>{b.ball(0xffffff,0,0.3,0,0.2,0.32,0.16,8);for(const s of [-1,1])b.limb(0xffffff,[s*0.16,0.44,0],[s*0.26,0.8,0.08],0.045)}),faces=lone(b=>{b.ball(0xe0a880,0,0.76,0,0.13,0.15,0.13,8);b.ball(0x3a2418,0,0.83,-0.03,0.135,0.11,0.13,7)}),shirts=[0xd8493c,0x3d7fc0,0xe6b645,0x52a06a,0xf2f0ea,0x8c5fb4,0xf08a3c,0xf08fb0,0xfff6dc,0x9a2030].map(k=>new THREE.Color(k));
  const card=lone(b=>b.box(0xffffff,0,0.86,0.2,0.75,0.6,0.02));   // one stand holds up colored cards, as crowds do
  const crowd=[0,1].map(k=>{const mine=people.filter((_,i)=>i%2===k),h=new THREE.Group();h.add(many(folk.geometry,folk.material,mine,i=>shirts[(i*5+k)%8]),many(faces.geometry,faces.material,mine));const held=mine.filter(p=>p[4]>0);h.add(many(card.geometry,card.material,held,i=>shirts[held[i][4]]));g.add(h);return h});
  for(let i=0;i<14;i++)beside(candyCaneModel(),0.13+i*0.0062,(i%2?1:-1)*11.4,{turn:i%2?Math.PI/2:-Math.PI/2,sink:0.3});
  for(const [s,d] of [[0.24,-19],[0.252,-25],[0.262,-18],[0.275,-26]])beside(bigTeacupModel({c:Math.round(s*400)}),s,d,{sink:0.15});
  const POP=[[0.488,-19],[0.503,22]];for(const [s,d] of POP)beside(bigPopcornModel(),s,d,{turn:0.4,sink:0.4});
  for(const [s,d] of [[0.367,17],[0.70,17.5],[0.895,-18]])beside(jackBoxModel({at:s*3.1}),s,d,{sink:0.2});
  for(let i=0;i<(low?14:30);i++){const s=[0.17,0.20,0.47,0.515,0.80,0.83,0.86,0.93][i%8]+(r()-0.5)*0.03,d=(r()<0.5?-1:1)*(14+r()*15),q=road(wrapS(s*N),d),near=nearRoad(q.x,q.z);if(near&&near.r<12.5)continue;const m=put(lollipopModel(i),q.x,landY(q.x,q.z)-0.3,q.z,r()*TAU);m.scale.setScalar(0.8+r()*0.7)}
  for(const [s,dir] of [[0.146,1],[0.196,1],[0.243,-1],[0.335,1],[0.357,1],[0.522,-1],[0.55,-1],[0.735,1],[0.768,1],[0.812,-1],[0.862,-1],[0.955,1]]){for(const k of [-0.0042,0.0042])beside(chevronModel(dir),s+k,-dir*(vergeAt(s*N)+2.1),{across:1,turn:dir*0.5,sink:0.1});}
  {const x=112,z=342,y=landY(x,z)+0.45;const w=new THREE.Mesh(new THREE.CircleGeometry(13,40).rotateX(-Math.PI/2),painted({color:0x4ab8d8,vertexColors:false,roughness:0.12,metalness:0.1}));w.position.set(x,y+0.25,z);g.add(w);g.add(lone(b=>{for(let i=0;i<40;i++){const a=i*TAU/40;b.ball(i%2?0xc8beb0:0xa8a094,x+Math.cos(a)*13.1,y+0.1,z+Math.sin(a)*13.1,1.15,0.75,1.0,8)}}));for(const [a,q,k] of [[0.5,4,1.35],[2.6,7,0.8],[4.4,7.5,0.7]]){put(giantDuckModel({at:a}),x+Math.cos(a)*q,y+0.25,z+Math.sin(a)*q,a*2).scale.setScalar(k)}}
  for(const [i,x,y,z] of [[0,-20,46,160],[1,150,58,250],[2,-170,52,290],[3,60,64,420],[1,-90,70,420]])put(hotAirBalloonModel({c:i}),x,y,z).scale.setScalar(1.5);
  // trees, out of the way
  g.add(lone(b=>{let made=0;for(let i=0;i<900&&made<(low?70:150);i++){const x=-215+r()*430,z=104+r()*330,q=nearRoad(x,z);if(q&&q.r<17||Math.hypot(x-112,z-342)<18||Math.abs(x)<60&&z<116)continue;made++;const y=landY(x,z)-0.3,h=5+r()*6,k=[0x4a6a38,0x587a40,0x3f5e3a,0x6a8a3c][made%4];b.bar(0x5a4030,[x,y,z],[x,y+h*0.6,z],0.34,5);b.ball(k,x,y+h,z,h*0.4,h*0.48,h*0.4,9);b.ball(k,x+h*0.24,y+h*0.8,z+h*0.1,h*0.29,h*0.31,h*0.29,8)}}));
  g.traverse(m=>{if(m.isMesh){m.castShadow=false}});
  // ---- what is different while it is glitched: a gap in the hay, and what is behind it. Built the first time it is wanted
  let under=null,open=false;const skin=matrixSkin(g),away=hay.map(([x,,z],i)=>{const q=road(MOUTH.i,vergeAt(MOUTH.i)+0.45);return Math.hypot(q.x-x,q.z-z)<MOUTH.half+0.6?i:-1}).filter(i=>i>=0);
  function glitch(on){
    if(on===open)return under;open=on;if(on&&!under){under=buildUnder();g.add(under.gate);g.parent?.add(under.group)}
    under.gate.visible=on;for(const i of away){const [x,y,z,a]=hay[i];bales.setMatrixAt(i,on?M.makeScale(0,0,0):M.compose(V.set(x,y,z),Q.setFromAxisAngle(UP,a),one))}bales.instanceMatrix.needsUpdate=true;return under;
  }
  return {group:g,gantry,lamps,glitch,skin,under:()=>under,
    /** t: the visit's clock. near: somebody is racing or close enough to look. cheer: seconds of cheering left. */
    update(t,near,cheer=0){for(const m of movers)if(near)m.userData.pose?.(t);if(!near)return;arrows.material.color.setRGB(1.5+0.8*Math.sin(t*7),0.95+0.5*Math.sin(t*7),0.2);crowd.forEach((h,i)=>{h.position.y=Math.abs(Math.sin(t*(cheer>0?7:2.2)+i*1.6))*(cheer>0?0.34:0.07)})}};
}
