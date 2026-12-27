// The game show at the foot of the stairs (src/show/): the wheel that lies on the floor and has another side to it, the letter board, the host, the three
// robots and everybody's stands, the audience and what is plugged into it, and the hammer. Feet at y=0, meters, fronts face +z (robots face -z, like the one in the lab).
import * as THREE from 'three';
import {adaptPose,sway,blink} from '../lib/anim.js';
import {clamp,ease,smoothstep} from '../lib/math.js';
import {glow,painted} from '../lib/materials.js';
import {hash2} from '../lib/rng.js';
import {pivot} from './siege-kit.js';
import {shape,rot,canvasArt,showText,bulbs} from './carnival-kit.js';
import {labRobotModel} from './below.js';

const GOLD=0xe8b23a,INK=0x14101a,PLUM=0x3a1450,WINE=0x7a1626,CREAM=0xf6ead0,STEEL=0x8a949c,TAU=Math.PI*2,Q90=Math.PI/2;
const Y=new THREE.Vector3(0,1,0);

// ---- the wheel. Wedge i covers i..i+1 twentieths of the way round, clockwise from above; at spin a, what is under the pointer (-z) is wedge -a
export const WHEEL={r:3,y:0.52};
const HUES=['#c8322e','#2466b0','#e0a020','#2f8a55','#7a3fa6'],DOOM=['#3a0a12','#120a16','#4a1020','#1c0c24'];
function wheelFace(list,bad){
  const S=1536,c=S/2,step=TAU/20;
  return canvasArt(S,S,g=>{
    g.translate(c,c);list.forEach((q,i)=>{const a0=i*step-Q90,heart=q==='heart';g.beginPath();g.moveTo(0,0);g.arc(0,0,c,a0,a0+step);g.closePath();g.fillStyle=bad?DOOM[i%4]:heart?'#f6ead0':HUES[i%5];g.fill();g.strokeStyle=bad?'#ff3a2a':'#f8e0a0';g.lineWidth=bad?5:7;g.stroke();
      g.save();g.rotate((i+0.5)*step);
      if(bad){g.rotate(Q90);g.translate(-c*0.93,0);g.textAlign='left';g.textBaseline='middle';let s=60;const T=q.name.toUpperCase();do g.font='900 '+(s-=2)+'px Georgia, serif';while(g.measureText(T).width>c*0.62);g.lineWidth=s*0.18;g.strokeStyle='#000';g.strokeText(T,0,0);g.fillStyle=q.kind==='boss'?'#ff5a3a':'#ffd23f';g.fillText(T,0,0)}
      else if(heart){g.fillStyle='#d8203a';const y=-c*0.8,w=74;g.beginPath();g.moveTo(0,y+w*0.95);g.bezierCurveTo(-w*1.5,y-w*0.1,-w*0.7,y-w*1.1,0,y-w*0.3);g.bezierCurveTo(w*0.7,y-w*1.1,w*1.5,y-w*0.1,0,y+w*0.95);g.fill();showText(g,'+1',0,-c*0.6,64,'#d8203a',{edge:'#fff'})}
      else{const T=String(q);showText(g,T,0,-c*0.82,q>=50?128:112,q>=50?'#fff2a0':'#ffffff',{edge:'#1a0a10',max:c*0.29});g.font='700 30px Georgia, serif';g.fillStyle='rgba(255,255,255,.85)';g.fillText('TICKETS',0,-c*0.685)}
      g.restore()});
    const q=g.createRadialGradient(0,0,c*0.1,0,0,c);q.addColorStop(0,'rgba(255,255,255,.12)');q.addColorStop(0.75,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.32)');g.fillStyle=q;g.beginPath();g.arc(0,0,c,0,TAU);g.fill();
  }).tex;
}
/** wedges: numbers of tickets or 'heart'; fates: [{name, kind}], on the other side. pose(t,{spin, flip 0..1 (over it goes), rise, bad 0..1 (how angry the lights are), kick 0..1 (the pointer)}). */
export function misfortuneWheelModel({wedges=[5,10,'heart',20],fates=[]}={}){
  const g=new THREE.Group(),{r,y}=WHEEL,fill=(a,n)=>Array.from({length:n},(_,i)=>a[i%a.length]);
  g.add(shape('show-wheel-drum',b=>{b.cyl(PLUM,0,0.19,0,r+0.42,r+0.3,0.38,undefined,60);b.cyl(GOLD,0,0.03,0,r+0.5,r+0.5,0.06,undefined,60);b.ring(GOLD,0,0.38,0,r+0.29,0.045,rot(Q90));for(let i=0;i<20;i++){const a=i*TAU/20;b.box(i%2?GOLD:WINE,Math.sin(a)*(r+0.37),0.2,Math.cos(a)*(r+0.37),0.62,0.2,0.05,rot(-0.3,a,0))}},true));
  g.add(bulbs(Array.from({length:48},(_,i)=>{const a=i*TAU/48;return [Math.sin(a)*(r+0.29),0.44,Math.cos(a)*(r+0.29)]}),0.045));
  const lift=pivot(g,0,0,0),tilt=pivot(lift,0,0,0),face=(list,bad)=>{const d=new THREE.Group(),m=new THREE.Mesh(new THREE.CircleGeometry(r,80).rotateX(-Q90),new THREE.MeshStandardMaterial({map:wheelFace(list,bad),roughness:0.35,metalness:0.05,emissive:0xffffff,emissiveMap:null,emissiveIntensity:0}));m.material.emissiveMap=m.material.map;m.material.emissiveIntensity=0.34;m.position.y=0.07;d.add(m);
    d.add(shape(bad?'show-wheel-under':'show-wheel-top',b=>{b.ring(bad?0x2a0a10:GOLD,0,0.05,0,r,0.06,rot(Q90));b.ball(bad?0x1a1014:GOLD,0,0.06,0,0.46,0.24,0.46,26);if(bad){b.ball(CREAM,0,0.26,0,0.26,0.2,0.24,18);b.ball(CREAM,0,0.24,0.17,0.17,0.1,0.13,14);for(const s of [-1,1])b.ball(0x050305,s*0.1,0.37,0.13,0.06,0.05,0.07,12);for(let i=0;i<5;i++)b.box(0x050305,-0.08+i*0.04,0.24,0.29,0.012,0.07,0.02)}else b.ball(WINE,0,0.24,0,0.17,0.12,0.17,18);
      for(let i=0;i<20;i++){const a=i*TAU/20;b.cyl(bad?0xb01c1c:CREAM,Math.sin(a)*(r-0.07),0.13,-Math.cos(a)*(r-0.07),0.035,0.025,0.14,undefined,8)}},true));return d};
  tilt.add(shape('show-wheel-slab',b=>b.cyl(INK,0,0,0,r,r,0.12,undefined,64)));
  const top=face(fill(wedges,20),false);tilt.add(top);const back=pivot(tilt,0,0,0),under=face(fill(fates.length?fates:[{name:'Misfortune',kind:'boss'}],20),true);back.rotation.x=Math.PI;back.add(under);
  const ram=pivot(g,0,0,0,shape('show-wheel-ram',b=>{b.cyl(STEEL,0,-0.55,0,0.3,0.3,1,undefined,24);b.cyl(0x50585e,0,-1.6,0,0.42,0.42,1.4,undefined,24)},true));
  const hand=pivot(g,0,y+0.13,-(r+0.3));hand.add(shape('show-pointer',b=>{b.cyl(GOLD,0,-0.2,0,0.1,0.08,0.6,undefined,16);b.ball(GOLD,0,0.12,0,0.12,0.1,0.12,16);b.add(new THREE.ConeGeometry(0.11,0.62,4).rotateX(Q90).scale(1.2,0.6,1),0xf83a2a,0,0.1,0.34)},true));
  const red=glow({color:new THREE.Color(2.6,0.2,0.1),unique:true}),halo=new THREE.Mesh(new THREE.TorusGeometry(r+0.52,0.03,6,72).rotateX(Q90),red);halo.position.y=0.1;g.add(halo);
  g.userData.pose=(t,spin=0,flip=0,rise=0,bad=0,kick=0)=>{lift.position.y=y+rise;ram.position.y=y+rise;ram.visible=rise>0.05;tilt.rotation.x=flip*Math.PI;top.rotation.y=under.rotation.y=-spin;hand.rotation.x=-0.5*kick;hand.visible=rise<0.05;const k=0.5+0.5*Math.sin(t*11);red.color.setRGB(0.25+2.6*bad*k,0.18-0.1*bad,0.35-0.3*bad)};
  g.userData.pose(0);return adaptPose(g,['spin','flip','rise','bad','kick']);
}

// ---- the board: four rows of fourteen cards in a shell of bulbs, 9.6 by 4.4, its foot at y=0
export const BOARD={w:9.6,h:3.5,y:2.62};
/** userData.show({rows:[{row,col,text}], used, lit (a letter to light up), title, left, right, all}) paints it. */
export function letterBoardModel(){
  const g=new THREE.Group(),{w,h,y}=BOARD;
  g.add(shape('show-board',b=>{b.box(INK,0,y,-0.18,w+0.9,h+1.35,0.3);b.box(PLUM,0,y,-0.05,w+0.5,h+0.95,0.12);for(const s of [-1,1]){b.box(GOLD,s*(w/2+0.36),y,0.02,0.16,h+1.1,0.16);b.cyl(WINE,s*(w/2+0.95),y-0.2,-0.1,0.36,0.3,2*y-0.4,undefined,20);b.ball(GOLD,s*(w/2+0.95),2*y-0.1,-0.1,0.42,0.42,0.42,20);b.cyl(GOLD,s*(w/2+0.95),0.14,-0.1,0.5,0.44,0.28,undefined,20)}b.box(GOLD,0,y+h/2+0.5,0.02,w+0.88,0.16,0.16);b.box(GOLD,0,y-h/2-0.5,0.02,w+0.88,0.16,0.16);b.box(INK,0,0.2,-0.2,w,0.5,0.4)},true));
  const dots=[];for(let i=0;i<=30;i++)for(const s of [-1,1])dots.push([-w/2-0.36+(w+0.72)*i/30,y+s*(h/2+0.5),0.12]);for(let i=1;i<13;i++)for(const s of [-1,1])dots.push([s*(w/2+0.36),y-h/2-0.5+(h+1)*i/13,0.12]);g.add(bulbs(dots,0.05));
  const W=1960,H=714,art=canvasArt(W,H,()=>{}),m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:art.tex,color:new THREE.Color(1.12,1.12,1.12)}));m.position.set(0,y,0.03);g.add(m);
  let was='';
  g.userData.show=(q={})=>{const key=JSON.stringify(q);if(key===was)return;was=key;const {rows=[],used='',lit='',title='',left='',right='',all=false,big=''}=q;
    art.redraw(c=>{c.fillStyle='#1a0a26';c.fillRect(0,0,W,H);const cw=128,ch=136,x0=(W-14*cw)/2,y0=12,at={};for(const r of rows)[...r.text].forEach((k,i)=>{if(k!==' ')at[r.row+','+(r.col+i)]=k});c.textAlign='center';c.textBaseline='middle';
      if(big){showText(c,big,W/2,H*0.42,190,'#ffd866',{max:W*0.92,edge:'#7a1626'})}
      else for(let j=0;j<4;j++)for(let i=0;i<14;i++){const k=at[j+','+i],x=x0+i*cw+5,yy=y0+j*ch+5;if(!k){c.fillStyle='#2c1440';c.fillRect(x,yy,cw-10,ch-10);c.fillStyle='#ffffff0a';c.beginPath();c.arc(x+cw/2-5,yy+ch/2-5,22,0,7);c.fill();continue}
        const letter=/[A-Z]/.test(k),open=!letter||all||used.includes(k),hot=letter&&k===lit;c.fillStyle=hot?'#ffd23f':open?'#fbf2dc':'#c8b48a';c.fillRect(x,yy,cw-10,ch-10);c.strokeStyle=hot?'#ff5a2a':'#7a1626';c.lineWidth=6;c.strokeRect(x+3,yy+3,cw-16,ch-16);if(open){c.fillStyle='#1a0a14';c.font='900 104px Georgia, serif';c.fillText(k,x+cw/2-5,yy+ch/2+2)}else{c.fillStyle='#a08a5c';c.font='900 78px Georgia, serif';c.fillText('?',x+cw/2-5,yy+ch/2)}}
      c.fillStyle='#7a1626';c.fillRect(0,H-146,W,146);c.fillStyle='#e8b23a';c.fillRect(0,H-150,W,6);showText(c,title,W/2,H-70,82,'#ffe9b0',{max:W*0.5});c.textAlign='center';for(const [s,x] of [[left,W*0.13],[right,W*0.87]])if(s)showText(c,s,x,H-70,66,'#ffffff',{max:W*0.23,edge:'#1a0a26'});
    })};
  g.userData.show({title:'WHEEL OF MISFORTUNE'});return g;
}

// ---- the host. Chip Gallows: he has been doing this a long time and has enjoyed all of it. Only the head moves when he talks, never the smile
const TAN=0xc8722e,SUIT=0xc8952a,LAPEL=0x1a0c14;
/** pose(t,{walk (how far he has walked), go 0..1 (walking), act: '' | 'open' | 'point' | 'mic' | 'clap' | 'bow' | 'shrug' | 'aim', k 0..1 (how far into it), talk 0..1, look [turn,tilt]}). */
export function showHostModel(){
  const g=new THREE.Group(),all=new THREE.Group();g.add(all);const gem=glow({color:0xffffff});
  const legs=[-1,1].map(s=>{const l=pivot(all,s*0.1,0.9,0,shape('host-thigh',b=>{b.limb(SUIT,[0,-0.02,0],[0,-0.42,0],0.082)},true)),k=pivot(l,0,-0.44,0,shape('host-shin',b=>{b.limb(SUIT,[0,0,0],[0,-0.34,0],0.066);b.box(0xf4e2b0,0.066,-0.17,0,0.008,0.4,0.03);b.box(0xf4e2b0,-0.066,-0.17,0,0.008,0.4,0.03);b.ball(0xf8f4ea,0,-0.42,0.045,0.06,0.045,0.13,14);b.box(INK,0,-0.45,0.045,0.11,0.02,0.24)},true));return {l,k,s}});
  const body=pivot(all,0,0.92,0,shape('host-body',b=>{
    b.ball(SUIT,0,0.02,0,0.17,0.12,0.115,18);b.add(new THREE.CylinderGeometry(0.21,0.155,0.44,26).scale(1,1,0.66),SUIT,0,0.24,0);b.ball(SUIT,0,0.45,0,0.215,0.075,0.12,20);b.add(new THREE.CylinderGeometry(0.158,0.195,0.2,26).scale(1,1,0.74),SUIT,0,-0.03,0);
    b.box(0xfbf6ec,0,0.3,0.085,0.13,0.34,0.11);for(const s of [-1,1]){b.box(LAPEL,s*0.09,0.3,0.118,0.068,0.36,0.035,rot(0,s*0.4,s*0.16));b.ball(0xff3a5a,s*0.055,0.525,0.1,0.052,0.034,0.026,12)}   // a wide bow tie, and frills down the front
    b.ball(0xff3a5a,0,0.525,0.115,0.021,0.022,0.021,10);for(let i=0;i<5;i++)for(const s of [-1,1])b.ball(0xfbf6ec,s*0.026,0.17+i*0.065,0.145,0.026,0.022,0.012,8);b.cyl(TAN,0,0.57,0,0.055,0.055,0.1,undefined,14);b.ball(0xd8203a,-0.13,0.4,0.115,0.03,0.03,0.022,10)},true));
  const spots=new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0085,0),gem,150),M=new THREE.Matrix4();for(let i=0;i<150;i++){const a=hash2(i,1,3)*TAU,y=-0.08+0.52*hash2(i,2,3),r=(y<0.05?0.178:0.168+0.1*(y-0.05))*1.02;M.makeRotationY(i).setPosition(Math.sin(a)*r,y,Math.cos(a)*r*0.7);spots.setMatrixAt(i,M);spots.setColorAt(i,new THREE.Color(i%3?0xffe9a0:0xffffff).multiplyScalar(i%3?0.9:1.6))}body.add(spots);   // sequins
  const head=pivot(body,0,0.625,0,shape('host-head',b=>{
    b.ball(TAN,0,0.12,0,0.112,0.14,0.115,24);b.ball(TAN,0,0.03,0.022,0.088,0.078,0.09,22);b.ball(TAN,0,-0.026,0.075,0.03,0.022,0.024,12);b.limb(0xbc6828,[0,0.15,0.112],[0,0.106,0.124],0.012);b.ball(0xbc6828,0,0.1,0.124,0.019,0.015,0.017,12);for(const s of [-1,1]){b.ball(TAN,s*0.112,0.11,0,0.02,0.036,0.024,10);b.ball(0xd07c38,s*0.066,0.086,0.071,0.03,0.024,0.027,14)}
    // the smile: far too wide and far too white
    const mouth=(u,v)=>{const x=0.071*u;return [x,0.036+0.024*u*u+v,0.1125-0.044*u*u]};for(let i=0;i<=12;i++){const u=(i-6)/6,p=mouth(u,0);b.ball(0x3a0a10,p[0],p[1],p[2]-0.006,0.012,0.0235*(1-0.62*u*u),0.008,8)}for(let i=0;i<10;i++){const u=(i-4.5)/5.4,k=1-0.6*u*u,q=rot(0,u*0.95,u*0.32),a=mouth(u,0.0085*k),c=mouth(u,-0.0085*k);b.box(0xffffff,...a,0.0128,0.0165*k,0.008,q);b.box(0xf2f4ff,...c,0.0128,0.0145*k,0.008,q)}for(const s of [-1,1])b.limb(0x9a4a1e,[s*0.076,0.05,0.07],[s*0.081,0.078,0.066],0.005);
    // the hair: one solid black wave
    b.ball(0x0c0a10,0,0.225,-0.02,0.122,0.07,0.118,22);b.ball(0x0c0a10,0,0.15,-0.05,0.121,0.11,0.09,20);b.ball(0x14121c,0.01,0.285,0.055,0.108,0.062,0.085,22);b.ball(0x0c0a10,0.02,0.27,0.12,0.085,0.045,0.045,18);for(const s of [-1,1])b.box(0x0c0a10,s*0.108,0.1,0.02,0.014,0.09,0.034);
  },true));
  const eyes=pivot(head,0,0.138,0.092,shape('host-eyes',b=>{for(const s of [-1,1]){b.ball(0xffffff,s*0.042,0,0,0.027,0.023,0.016,14);b.ball(0x2a8ac8,s*0.042,0,0.012,0.0135,0.0145,0.007,12);b.ball(0x060406,s*0.042,0,0.0165,0.006,0.007,0.004,8)}})),brows=pivot(head,0,0.178,0.1,shape('host-brows',b=>{for(const s of [-1,1]){b.limb(0x0c0a10,[s*0.02,0.002,0.006],[s*0.045,0.014,0.0],0.0075);b.limb(0x0c0a10,[s*0.045,0.014,0.0],[s*0.07,0.002,-0.016],0.006)}}));
  const lids=pivot(head,0,0.138,0.094,shape('host-lids',b=>{for(const s of [-1,1])b.ball(TAN,s*0.042,0.001,0,0.029,0.025,0.019,12)}));
  const arms=[-1,1].map(s=>{const a=pivot(body,s*0.235,0.45,0,shape('host-upper',b=>{b.ball(SUIT,-0.0,-0.012,0,0.066,0.066,0.07,14);b.limb(SUIT,[0,-0.02,0],[0,-0.25,0],0.056)},true)),e=pivot(a,0,-0.275,0,shape('host-fore',b=>{b.limb(SUIT,[0,0,0],[0,-0.2,0],0.049);b.cyl(0xfbf6ec,0,-0.225,0,0.05,0.05,0.04,undefined,14)},true)),h=pivot(e,0,-0.275,0,shape('host-hand',b=>{b.ball(TAN,0,-0.01,0,0.034,0.044,0.024,12);for(let i=0;i<4;i++)b.limb(TAN,[-0.022+i*0.015,-0.04,0],[-0.026+i*0.017,-0.095,0.006],0.0085);b.limb(TAN,[0.03,-0.01,0.008],[0.052,-0.05,0.02],0.0095);b.ring(GOLD,-0.007,-0.062,0,0.011,0.004,rot(Q90))}));return {a,e,h,s}});
  const mic=pivot(arms[1].h,0,-0.06,0.02,shape('host-mic',b=>{b.cyl(0x202028,0,-0.02,0.05,0.013,0.018,0.2,rot(Q90),12);b.ball(0xb8c0c8,0,-0.02,0.17,0.034,0.034,0.036,12);b.ring(GOLD,0,-0.02,0.14,0.026,0.006)},true));
  g.userData.head=head;
  // arms: [upper forward, upper out, twist, elbow]
  const REST=[[0.1,0.1,0,-0.25],[0.55,0.12,-0.5,-2.0]],ACT={open:[[0.35,1.25,0.2,-0.35],[0.35,1.25,-0.2,-0.35]],point:[[0.1,0.1,0,-0.25],[1.5,0.25,0,-0.05]],aim:[[1.5,0.3,0,-0.05],[0.55,0.12,-0.5,-2.0]],mic:REST,clap:[[1.05,-0.1,0.4,-0.9],[1.05,-0.1,-0.4,-0.9]],bow:[[0.1,0.9,0,-0.3],[0.7,-0.25,-0.3,-1.35]],shrug:[[0.3,0.55,0.9,-1.5],[0.3,0.55,-0.9,-1.5]],up:[[2.7,0.3,0,-0.15],[2.7,0.3,0,-0.15]]};
  g.userData.pose=(t,walk=0,go=0,act='',k=1,talk=0,look=[0,0])=>{
    const u=ease(clamp(k,0,1)),to=ACT[act]||REST,w=walk*3.1,sw=Math.sin(w)*0.5*go;all.position.y=0.02*Math.abs(Math.cos(w))*go+0.004*Math.sin(t*2);
    legs.forEach(({l,k:n,s})=>{const v=Math.sin(w*1)*s;l.rotation.x=-v*0.52*go;n.rotation.x=(0.12+0.75*Math.max(0,-Math.cos(w)*s))*go});
    const bow=act==='bow'?0.75*u:0,beat=talk*(0.5+0.5*Math.sin(t*7.3))*Math.max(0,Math.sin(t*2.1));body.rotation.set(bow+0.03*go,0.1*Math.sin(w)*go+0.05*Math.sin(t*0.9),0.03*Math.sin(t*1.3));
    arms.forEach(({a,e,s},i)=>{const p=REST[i],q=to[i],m=j=>p[j]+(q[j]-p[j])*u,clap=act==='clap'?0.18*Math.sin(t*22)*u:0;a.rotation.set(-m(0)+(i?0:sw)-0.12*beat*(i?0:1),m(2)*1,s*(m(1)+clap),'YXZ');e.rotation.set(m(3)-0.18*beat*(i?0:1),0,0)});mic.visible=act!=='clap'&&act!=='shrug'&&act!=='up'&&act!=='open';
    head.rotation.set(look[1]-bow*0.6+talk*(0.055*Math.sin(t*13)+0.03*Math.sin(t*21)),look[0]+0.08*Math.sin(t*0.7),0.05*Math.sin(t*1.1)+0.05*talk*Math.sin(t*5));eyes.position.x=0.003*Math.sin(t*0.83);
    lids.visible=blink(t,0.08,0.4,0.022,0)<0.5;brows.position.y=0.178+0.012*talk*Math.max(0,Math.sin(t*6.1))+0.004;
  };
  g.userData.pose(0);return adaptPose(g,['walk','go','act','k','talk','look']);
}

// ---- the other team: the lab's robots, dressed up
const TIES=[0xd8203a,0x2466b0,0xe0a020];
/** pose(t,{act: '' | 'press' | 'win' | 'slump' | 'think' | 'dead' | 'plug', k, look [turn,tilt], roll}). userData.eye: its lens; userData.hold: between its hands. */
export function showRobotModel({n=0}={}){
  const g=new THREE.Group(),bot=labRobotModel();g.add(bot);const waist=bot.userData.hold.parent,head=bot.userData.eye.parent;
  waist.add(shape('show-tie'+n,b=>{for(const s of [-1,1])b.add(new THREE.ConeGeometry(0.075,0.14,4).rotateZ(s*Q90).scale(1,0.85,0.4),TIES[n%3],s*0.07,0.545,-0.13);b.ball(GOLD,0,0.545,-0.14,0.03,0.03,0.025,12);b.box(TIES[n%3],0,0.2,-0.21,0.16,0.09,0.02);b.box(CREAM,0,0.2,-0.222,0.13,0.06,0.006)},true));
  head.add(shape('show-hat'+n,b=>{if(n%3===0){b.cyl(INK,0,0.185,0,0.2,0.2,0.016,undefined,24);b.cyl(INK,0,0.3,0,0.12,0.135,0.22,undefined,22);b.cyl(TIES[0],0,0.225,0,0.123,0.124,0.045,undefined,22)}else if(n%3===1){for(let i=0;i<9;i++){const a=i*0.7;b.ball(0xf2c230,Math.sin(a)*0.1,0.2+0.03*Math.sin(i*2.1),Math.cos(a)*0.08+0.02,0.066,0.07,0.066,10)}b.ball(0xf2c230,0,0.26,0.02,0.1,0.07,0.09,12)}else{b.cyl(0xe8d6a0,0,0.18,0,0.21,0.21,0.016,undefined,24);b.cyl(0xe8d6a0,0,0.225,0,0.125,0.12,0.08,undefined,20);b.cyl(TIES[2],0,0.205,0,0.1275,0.127,0.03,undefined,20)}},true));
  const eye=glow({color:new THREE.Color(3,0.3,0.15),unique:true}),x=new THREE.Group();for(const s of [-1,1]){const m=new THREE.Mesh(new THREE.BoxGeometry(0.11,0.016,0.01),eye);m.rotation.z=s*0.785;x.add(m)}x.position.set(0,0.05,-0.15);head.add(x);
  g.userData.hold=bot.userData.hold;g.userData.eye=bot.userData.eye;
  const REST=[[-0.34,0.96,-0.34],[0.34,0.96,-0.34]];
  g.userData.pose=(t,act='',k=1,look=[0,0],roll=0)=>{
    const u=smoothstep(0,1,k),b=t*7,mix=(p,q)=>p.map((v,i)=>v+(q[i]-v)*u);let L=REST[0],R=REST[1],lean=0.06,grip=0.3,busy=0,tilt=0,sink=0,down=look[1];
    if(act==='press'){R=mix(R,[0.1,1.02,-0.72]);lean=0.16*u;busy=1}
    else if(act==='think'){R=mix(R,[0.1,1.42,-0.3]);busy=2;tilt=0.05*Math.sin(t*3)}
    else if(act==='win'){const s=Math.sin(b);L=mix(L,[-0.42,1.75+0.16*s,-0.1]);R=mix(R,[0.42,1.75-0.16*s,-0.1]);lean=-0.06;busy=2;tilt=0.12*Math.sin(b/2)}
    else if(act==='slump'){L=mix(L,[-0.4,0.42,-0.24]);R=mix(R,[0.4,0.42,-0.24]);lean=0.55*u;down=-0.5*u}
    else if(act==='dead'){L=mix(L,[-0.44,0.38,-0.15]);R=mix(R,[0.44,0.38,-0.15]);lean=0.8*u;down=-0.6*u;grip=0;tilt=0.16*u}
    else if(act==='plug'){L=mix(L,[-0.2,1.32,-0.72]);R=mix(R,[0.2,1.32,-0.72]);lean=0.3*u;grip=0.8;busy=1}
    else if(act==='run'){const s=Math.sin(t*9);L=[-0.42,1.2+0.2*s,-0.4];R=[0.42,1.2-0.2*s,-0.4];lean=0.22;busy=2}
    bot.rotation.z=tilt;bot.position.y=-sink;bot.userData.pose(t,{L,R,grip,look:[look[0],down],lean,probe:act==='plug'?1:0,roll,busy});x.visible=act==='dead'&&k>0.4;bot.userData.eye.visible=!x.visible;
  };
  g.userData.pose(0);return adaptPose(g,['act','k','look','roll']);
}
/** Somebody's stand: a name, what they have won, and three hearts. userData.show({name,n,hearts,on}). Its front is +z; whoever plays stands behind it. */
export function showStandModel({color=0x2466b0}={}){
  const g=new THREE.Group();g.add(shape('show-stand'+color,b=>{b.cyl(INK,0,0.05,0,0.5,0.46,0.1,undefined,28);b.cyl(color,0,0.5,0,0.3,0.44,0.86,undefined,28);b.cyl(GOLD,0,0.94,0,0.5,0.5,0.06,undefined,28);for(let i=0;i<9;i++){const a=(i-4)*0.32;b.box(GOLD,Math.sin(a)*0.375,0.5,Math.cos(a)*0.375,0.03,0.84,0.03,rot(-0.16,a,0))}b.ball(0xd8203a,0,0.99,0.1,0.11,0.07,0.11,18)},true));
  const art=canvasArt(512,256,()=>{}),m=new THREE.Mesh(new THREE.CylinderGeometry(0.53,0.42,0.52,24,1,true,-0.78,1.56),new THREE.MeshBasicMaterial({map:art.tex}));m.position.y=0.62;g.add(m);let was='';
  g.userData.show=(q={})=>{const key=JSON.stringify(q);if(key===was)return;was=key;const {name='',n=null,hearts=3,on=false}=q;art.redraw((c,w,h)=>{c.fillStyle=on?'#5a1a10':'#160c20';c.fillRect(0,0,w,h);c.strokeStyle=on?'#ffd23f':'#8a6a2a';c.lineWidth=12;c.strokeRect(6,6,w-12,h-12);showText(c,name.toUpperCase(),w/2,52,54,'#ffe9b0',{max:w*0.86});if(n!==null)showText(c,String(n),w/2,124,74,on?'#ffffff':'#ffd23f',{max:w*0.8});
    for(let i=0;i<3;i++){const x=w/2+(i-1)*94,y=208,s=30;c.fillStyle=i<hearts?'#ff3148':'#3a2630';c.beginPath();c.moveTo(x,y+s*0.9);c.bezierCurveTo(x-s*1.5,y-s*0.1,x-s*0.7,y-s*1.1,x,y-s*0.35);c.bezierCurveTo(x+s*0.7,y-s*1.1,x+s*1.5,y-s*0.1,x,y+s*0.9);c.fill()}})};
  g.userData.show({name:'PLAYER',n:0});return g;
}

// ---- the audience. They were Delvers. Each is one still picture of somebody asleep and one of the same person being made to clap, and the two are swapped
const tube=(pts,r,seg=20,round=8)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),seg,r,round);
const capPaint=b=>{b.ball(STEEL,0,0.02,0,0.165,0.12,0.165,20);b.cyl(0x2a2e34,0,-0.03,0,0.172,0.17,0.045,undefined,22);for(let i=0;i<6;i++){const a=i*TAU/6;b.ball(0xc8a22a,Math.sin(a)*0.14,0.07,Math.cos(a)*0.14,0.024,0.024,0.024,8);b.add(tube([[Math.sin(a)*0.14,0.09,Math.cos(a)*0.14],[Math.sin(a)*0.13,0.22,Math.cos(a)*0.13],[0,0.27,0]],0.013,8,5),i%2?0xa8322a:0x23282c)}b.cyl(STEEL,0,0.17,0,0.08,0.06,0.12,undefined,14)};
/** A still of a posed avatar, made lighter for a crowd: everything inside one small cube of space with one color becomes one corner. cell: how small. */
export function stillOf(avatar,cell=0.027){
  const s=avatar.geometry,n=Math.min(s.drawRange.count,s.attributes.position.count),P=s.attributes.position,N=s.attributes.normal,K=s.attributes.color,at=new Map(),key=i=>[P.getX(i)/cell,P.getY(i)/cell,P.getZ(i)/cell,K.getX(i)*8,K.getY(i)*8,K.getZ(i)*8].map(Math.round).join(),of=[];
  for(let i=0;i<n;i++){const k=key(i);let c=at.get(k);if(!c)at.set(k,c={v:[0,0,0,0,0,0,0,0,0],n:0});for(const [j,a] of [[0,P],[3,N],[6,K]]){c.v[j]+=a.getX(i);c.v[j+1]+=a.getY(i);c.v[j+2]+=a.getZ(i)}c.n++;of.push(c)}
  const out=[[],[],[]];for(let i=0;i+2<n;i+=3){const t=[of[i],of[i+1],of[i+2]];if(t[0]===t[1]||t[1]===t[2]||t[0]===t[2])continue;for(const c of t){const l=Math.hypot(c.v[3],c.v[4],c.v[5])||1;out[0].push(c.v[0]/c.n,c.v[1]/c.n,c.v[2]/c.n);out[1].push(c.v[3]/l,c.v[4]/l,c.v[5]/l);out[2].push(c.v[6]/c.n,c.v[7]/c.n,c.v[8]/c.n)}}
  const g=new THREE.BufferGeometry();['position','normal','color'].forEach((k,i)=>g.setAttribute(k,new THREE.Float32BufferAttribute(out[i],3)));return g;
}
/** seats: [{x,y,z,ry,k (which face)}], each looking along +z of its own; stills: [{out, up}] geometries facing +x, like the avatars they are of (their heads end up at `head`); to: how the wires run off, [dy, dz].
 *  pose(t,{mood -1..1 (boo..cheer), k 0..1 (how switched on they are), spark}). userData.free: 0..1, the caps come off. */
export function wiredAudienceModel({seats=[{x:0,y:0,z:0,ry:0,k:0}],stills=[],head=1.32}={}){
  const g=new THREE.Group(),N=seats.length,M=new THREE.Matrix4(),R=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1);
  const base=seats.map(q=>new THREE.Matrix4().compose(V.set(q.x,q.y,q.z),Q.setFromAxisAngle(Y,q.ry||0),ONE)),many=(geo,mat,list=seats.map((_,i)=>i))=>{const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((i,j)=>m.setMatrixAt(j,base[i]));m.frustumCulled=false;g.add(m);return m};
  const chair=shape('show-chair',b=>{b.box(WINE,0,0.42,0.02,0.56,0.12,0.5);b.box(WINE,0,0.86,-0.26,0.56,0.86,0.1,rot(-0.12));for(const s of [-1,1]){b.box(INK,s*0.31,0.4,0,0.07,0.62,0.5);b.box(0x3a3036,s*0.31,0.72,0.04,0.09,0.05,0.5);b.ring(STEEL,s*0.31,0.76,0.18,0.07,0.014,rot(0,Q90))}b.box(INK,0,0.18,0,0.5,0.36,0.4)});many(chair.geometry,chair.material);
  // a steel cap, the clamps, and a cable as thick as an arm going up and away over the stage
  const cap=shape('show-cap',capPaint,true),caps=many(cap.geometry,cap.material);
  const wire=shape('show-wire'+head,b=>{b.add(tube([[0,head+0.2,0],[0,head+0.95,-0.1],[0,head+2.0,0.25],[0,head+3.3,1.7],[0,head+4.3,4.6]],0.075,30,8),0x1b1f24);for(let i=1;i<7;i++)b.ring(i%2?0xa8322a:0x3a4046,0,head+0.35+i*0.24,-0.02-0.03*Math.sin(i)+0.003*i*i,0.085,0.016,rot(Q90));b.add(tube([[0.1,head+0.2,0],[0.3,head+0.7,-0.25],[0.26,0.9,-0.42],[0.24,0.2,-0.3]],0.03,18,6),0x23282c)});many(wire.geometry,wire.material);
  const lampM=glow({color:0xffffff}),lamp=many(new THREE.BoxGeometry(0.09,0.03,0.02).translate(0,0.6,0.33),lampM),C=new THREE.Color();for(let i=0;i<N;i++)lamp.setColorAt(i,C.setRGB(0.2,1.6,1));
  const skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.76,side:THREE.DoubleSide}),flip=new THREE.Matrix4().makeRotationY(-Q90),kinds=stills.map((s,k)=>{const list=seats.map((_,i)=>i).filter(i=>(seats[i].k||0)%stills.length===k);for(const w of [s.out,s.up])w.applyMatrix4(flip);for(const w of [s.out,s.up]){w.computeBoundingBox();w.translate(0,head+(w===s.up?0.1:0.0)-w.boundingBox.max.y,-0.04);const p=w.attributes.position;let z=0,c=0;for(let i=0;i<p.count;i++)if(p.getY(i)>head+(w===s.up?0.1:0)-0.09){z+=p.getZ(i);c++}w.userData.z=z/Math.max(1,c)}return {list,out:many(s.out,skin,list),up:many(s.up,skin,list),z:[s.out.userData.z,s.up.userData.z]}});
  let last=-1;
  g.userData.pose=(t,mood=0,k=0,free=0)=>{
    const n=Math.floor(t*20);if(n===last)return;last=n;
    for(const q of kinds){q.a=q.b=0;q.list.forEach(i=>{const h=hash2(i,3,7),p=hash2(i,5,1),on=k>0.02&&h<k*1.15&&Math.sin(t*(mood<0?5:8)+p*9)>-0.55,jerk=on?0:k>0.02&&k<1&&hash2(n,i,9)>0.93?0.1:0,rock=on?(mood<0?0.1*Math.sin(t*5+p*6):0):0.012*Math.sin(t*0.8+p*9);
      E.set(rock*0.4+jerk,0,rock);M.multiplyMatrices(base[i],R.compose(V.set(0,on?0.04+0.05*Math.abs(Math.sin(t*8+p*9)):0,0.02),Q.setFromEuler(E),ONE));if(on)q.up.setMatrixAt(q.b++,M);else q.out.setMatrixAt(q.a++,M);
      M.multiplyMatrices(base[i],R.compose(V.set(0,(on?head+0.09:head-0.02)+free*(0.9+0.4*h),(on?q.z[1]:q.z[0]+0.02)*(1-free)+0.02),Q.setFromEuler(E.set(on?0:0.5*(1-free),0,rock)),ONE));caps.setMatrixAt(i,M);
      const a=on?1:0.25;lamp.setColorAt(i,free>0.5?C.setRGB(0.2,0.2,0.2):k>0.02?mood<0?C.setRGB(2.6*a,0.15,0.1):C.setRGB(0.2,2.4*a,0.9*a):C.setRGB(0.05,0.5,0.35))});q.out.count=q.a;q.up.count=q.b}
    for(const m of [caps,lamp,...kinds.flatMap(q=>[q.out,q.up])]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  };
  g.userData.pose(0);return adaptPose(g,['mood','k','free']);
}
/** The cap by itself, on its cable, for somebody who is about to wear one. pose(t,{on 0..1}). */
export function headCapModel(){
  const g=new THREE.Group();g.add(shape('show-cap',capPaint,true),shape('show-cap-wire',b=>{b.add(tube([[0,0.2,0],[0,0.7,0.05],[0.1,1.4,0.3],[0.2,2.6,1.2]],0.075,24,8),0x1b1f24)}));
  const m=glow({color:new THREE.Color(0.3,1.8,2.4),unique:true}),tips=new THREE.InstancedMesh(new THREE.ConeGeometry(0.008,0.1,6).rotateX(Math.PI),m,8),M=new THREE.Matrix4();for(let i=0;i<8;i++){const a=i*TAU/8;tips.setMatrixAt(i,M.makeTranslation(Math.sin(a)*0.1,-0.07,Math.cos(a)*0.1))}g.add(tips);
  g.userData.pose=(t,on=0)=>{const k=0.5+0.5*Math.sin(t*(8+30*on));m.color.setRGB(0.3+2*on*k,1.8*k+0.3,2.4*k+0.4)};g.userData.pose(0);return adaptPose(g,['on']);
}

// ---- mallets
/** The hammer you take home: heavy enough for anything made of glass. Its grip is at the origin, its head up at y 0.75. */
export const showHammerModel=()=>{const g=new THREE.Group();g.add(shape('show-hammer',b=>{b.cyl(0x6a3a1e,0,0.32,0,0.022,0.019,0.78,undefined,12);for(let i=0;i<5;i++)b.ring(INK,0,0.0+i*0.035,0,0.0215,0.006,rot(Q90));b.box(0x9aa4ad,0,0.75,0,0.12,0.13,0.2);for(const s of [-1,1]){b.cyl(0xc8d0d6,0,0.75,s*0.14,0.075,0.062,0.09,rot(s*Q90),20);b.ring(GOLD,0,0.75,s*0.1,0.068,0.009)}b.box(GOLD,0.062,0.75,0,0.008,0.05,0.11);b.box(GOLD,-0.062,0.75,0,0.008,0.05,0.11);b.ball(GOLD,0,0.83,0,0.022,0.02,0.022,10)},true));return g};
/** The one they lend you during the show: striped, padded, and it squeaks. */
export const showMalletModel=()=>{const g=new THREE.Group();g.add(shape('show-mallet',b=>{b.cyl(0xe8d6a0,0,0.3,0,0.022,0.02,0.72,undefined,12);b.cyl(0xc8282e,0,0.7,0,0.125,0.125,0.3,rot(Q90),24);for(const s of [-1,1]){b.cyl(CREAM,0,0.7,s*0.12,0.128,0.128,0.045,rot(Q90),24);b.ball(0xc8282e,0,0.7,s*0.15,0.115,0.115,0.03,18)}}));return g};
