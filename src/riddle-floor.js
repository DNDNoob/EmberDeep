// The riddle floor: a stone hall split by a bottomless drop. The floor across it is a grid of carved stones, and most of them are loose.
// A lectern on the entrance ledge holds a riddle; its answer is carved on every stone that holds (the honest stones), and only those.
// The riddle, its answer and the path of honest stones come from the visit's seed, so every door asks something new.
// A loose stone cracks under a foot and drops a moment later, sooner if you keep moving on loose stones or come down on one, so the floor
// cannot be outrun or leapt. Cross on the honest stones to the door on the far ledge: it lets you out beside this maze floor's exit.
// Once a stone gives way under you there is no catching the next one: fall, and the floor keeps you.
// The door behind the spawn walks you back to the maze.
// No hints beyond the riddle itself, which is the room's premise (see "No hints" in docs/strange-doors.md).
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {mulberry32} from './lib/rng.js';
import {clamp} from './lib/math.js';
import * as mats from './lib/materials.js';

const EYE=1.6,T=1.3,COLS=5,ROWS=7,HALF=COLS*T/2;
const NEAR_Z=2.6,FAR_Z=NEAR_Z-ROWS*T,BACK_Z=6.2,END_Z=FAR_Z-3.4;   // the entrance ledge is z NEAR_Z..BACK_Z, the far ledge END_Z..FAR_Z
const LECTERN={x:0,z:3.75,r:0.5},EXIT={x:0,z:END_Z},ENTRY={x:0,z:BACK_Z};
const PIT=-80;
// Rooms run about 2.6 times maze speed, so a sprinter covers this 9.1 m floor in under a second: the timer alone cannot catch them.
const CRACK=0.25;    // most seconds a cracked stone lasts
const STRIDE=0.6;    // metres of loose stone you may travel since the last honest stone or ledge before the one underfoot goes: clipping one is forgiven, crossing is not
const JUMP_G=3;      // gravity multiplier for jumps in here, so one leap spans about 2 rows instead of the whole floor

export const GLYPHS=['sun','moon','star','key','eye','fish','tree','crown','bell','candle'];
const GLYPH_RIDDLES={
  sun:['I climb every morning and sink every evening, and no one can look at me for long.','I am the fire that never needs a log. Night is only the time I am away.'],
  moon:['I grow full, then thin, then full again, and I only shine with borrowed light.','I follow the sea up the beach and back, and I wear a new shape every night.'],
  star:['Sailors steered by me. I only come out after dark, and I am far bigger than I look.','Wish on me when I fall. I have five points when children draw me.'],
  key:['I have teeth but never bite. Turn me once and a way opens.','I sleep on a ring in your pocket and wake up in a lock.'],
  eye:['I can see the whole room but never myself. Close me and the world goes dark.','I have a lid but no box, and I cry when I am happy and when I am sad.'],
  fish:['I wear scales but never weigh anything on them. I drown in air.','I swim without arms, I breathe without lungs, and I never close my eyes to sleep.'],
  tree:['I have rings but no fingers, a trunk but no luggage, and bark but no voice.','I drop my coat every fall and grow a new one every spring.'],
  crown:['Only one head may wear me, and many have lost theirs for me.','I am a ring of gold too wide for any finger. Kings and queens keep me on top.'],
  bell:['I have a tongue but cannot taste. Strike me and I speak for the whole town.','I hang in a tower and call everyone to dinner, to church and to the fire.'],
  candle:['The longer I live, the shorter I grow. Breathe on me and I die.','I cry wax tears while I work, and I give my light until there is nothing left of me.'],
};
const COUNTS=[[8,'legs on a spider'],[3,'sides of a triangle'],[7,'days in a week'],[4,'seasons in a year'],[5,'fingers on one hand'],
  [6,'faces on a die'],[9,'lives they say a cat has'],[2,'wings on a bird'],[1,'noses on your face'],[4,'legs on a chair'],[6,'legs on an ant'],
  [8,'arms on an octopus'],[7,'colors in a rainbow'],[3,'wheels on a tricycle'],[2,'hands on a clock'],[1,'moon over the earth']];
const HEAD='ONLY THE HONEST STONES WILL HOLD YOU';

// The visit's riddle, answer and floor. Pure (no three), so it can be tested: same seed, same floor.
//   {kind:'glyph'|'number', answer, lines:[...], grid:[ROWS][COLS] symbols, safe:Set of row*COLS+col}
export function riddlePlan(seed){
  const rng=mulberry32((seed>>>0)^0x5eed1e);
  const pick=a=>a[(rng()*a.length)|0];
  let kind,answer,lines,decoys;
  if(rng()<0.55){
    kind='glyph';answer=pick(GLYPHS);decoys=GLYPHS.filter(g=>g!==answer);
    lines=[pick(GLYPH_RIDDLES[answer]),'Walk only where my answer is carved.'];
  }else{
    kind='number';
    const [a,what]=pick(COUNTS);
    let riddle='Count the '+what+'.';answer=a;
    if(rng()<0.45){
      const fits=COUNTS.filter(([b])=>b!==a&&(a-b>=1||a+b<=9));
      if(fits.length){
        const [b,other]=pick(fits);
        if(a-b>=1&&(a+b>9||rng()<0.5)){answer=a-b;riddle='Count the '+what+', then take away the '+other+'.'}
        else{answer=a+b;riddle='Count the '+what+', then add the '+other+'.'}
      }
    }
    decoys=[1,2,3,4,5,6,7,8,9].filter(n=>n!==answer);
    lines=[riddle,'Walk only on that number.'];
  }
  // the honest path: one stone per row, wandering sideways along a row now and then, edge to edge so it can be walked
  const safe=new Set();let c=(rng()*COLS)|0;
  for(let r=0;r<ROWS;r++){
    safe.add(r*COLS+c);
    if(r<ROWS-1&&rng()<0.55){
      let to=c;while(to===c)to=clamp(c+((rng()*5)|0)-2,0,COLS-1);
      while(c!==to){c+=Math.sign(to-c);safe.add(r*COLS+c)}
    }
  }
  const grid=[];
  for(let r=0;r<ROWS;r++){const row=[];for(let k=0;k<COLS;k++)row.push(safe.has(r*COLS+k)?answer:pick(decoys));grid.push(row)}
  return {kind,answer,lines,grid,safe};
}

// ---- carved symbols, drawn on a canvas at load time (no bitmaps) ----
function glyphPath(x,id,s){
  x.beginPath();
  const circle=(cx,cy,r)=>{x.moveTo(cx+r,cy);x.arc(cx,cy,r,0,Math.PI*2)};
  switch(id){
    case 'sun':circle(0,0,s*0.26);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;x.moveTo(Math.cos(a)*s*0.36,Math.sin(a)*s*0.36);x.lineTo(Math.cos(a)*s*0.48,Math.sin(a)*s*0.48)}break;
    case 'moon':{const R=s*0.4,cx=R*0.55,r=Math.hypot(cx,R);x.arc(0,0,R,-Math.PI/2,Math.PI/2,true);x.arc(cx,0,r,Math.atan2(R,-cx),Math.atan2(-R,-cx)+Math.PI*2,false);x.closePath();break}
    case 'star':for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?s*0.19:s*0.46;i?x.lineTo(Math.cos(a)*r,Math.sin(a)*r):x.moveTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();break;
    case 'key':circle(-s*0.24,0,s*0.17);circle(-s*0.24,0,s*0.07);x.moveTo(-s*0.07,0);x.lineTo(s*0.44,0);x.moveTo(s*0.3,0);x.lineTo(s*0.3,s*0.16);x.moveTo(s*0.42,0);x.lineTo(s*0.42,s*0.2);break;
    case 'eye':x.moveTo(-s*0.46,0);x.quadraticCurveTo(0,-s*0.42,s*0.46,0);x.quadraticCurveTo(0,s*0.42,-s*0.46,0);circle(0,0,s*0.15);break;
    case 'fish':x.moveTo(-s*0.36,0);x.quadraticCurveTo(0,-s*0.32,s*0.26,0);x.quadraticCurveTo(0,s*0.32,-s*0.36,0);x.moveTo(s*0.2,0);x.lineTo(s*0.46,-s*0.2);x.lineTo(s*0.46,s*0.2);x.closePath();circle(-s*0.18,-s*0.04,s*0.04);break;
    case 'tree':x.moveTo(0,-s*0.46);x.lineTo(s*0.3,-s*0.06);x.lineTo(s*0.14,-s*0.06);x.lineTo(s*0.38,s*0.24);x.lineTo(-s*0.38,s*0.24);x.lineTo(-s*0.14,-s*0.06);x.lineTo(-s*0.3,-s*0.06);x.closePath();x.moveTo(-s*0.06,s*0.24);x.lineTo(-s*0.06,s*0.46);x.lineTo(s*0.06,s*0.46);x.lineTo(s*0.06,s*0.24);break;
    case 'crown':x.moveTo(-s*0.42,s*0.3);x.lineTo(-s*0.42,-s*0.22);x.lineTo(-s*0.2,s*0.02);x.lineTo(0,-s*0.34);x.lineTo(s*0.2,s*0.02);x.lineTo(s*0.42,-s*0.22);x.lineTo(s*0.42,s*0.3);x.closePath();break;
    case 'bell':x.moveTo(-s*0.36,s*0.26);x.quadraticCurveTo(-s*0.3,-s*0.4,0,-s*0.4);x.quadraticCurveTo(s*0.3,-s*0.4,s*0.36,s*0.26);x.closePath();circle(0,s*0.36,s*0.08);x.moveTo(0,-s*0.4);x.lineTo(0,-s*0.48);break;
    case 'candle':x.rect(-s*0.13,-s*0.12,s*0.26,s*0.56);x.moveTo(0,-s*0.16);x.quadraticCurveTo(s*0.14,-s*0.3,0,-s*0.48);x.quadraticCurveTo(-s*0.14,-s*0.3,0,-s*0.16);break;
  }
}
function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function speckle(x,w,h,rng,base,n){
  x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let i=0;i<n;i++){const v=rng();x.fillStyle=v<0.5?'rgba(0,0,0,'+(0.05+rng()*0.08)+')':'rgba(255,240,220,'+(0.03+rng()*0.05)+')';x.fillRect(rng()*w,rng()*h,1+rng()*3,1+rng()*3)}
}
// one stone top per symbol: the base map (carving shadow and lip) and an emissive map (the faint ember glow in the cut)
function symbolTextures(sym,seed){
  const rng=mulberry32(seed);
  const carve=(x,w,glow)=>{
    x.save();x.translate(w/2,w/2);
    if(typeof sym==='number'){
      x.font='bold '+(w*0.62)+'px Georgia, "Times New Roman", serif';x.textAlign='center';x.textBaseline='middle';
      if(glow){x.fillStyle='#ffb45a';x.fillText(String(sym),0,w*0.03)}
      else{x.fillStyle='rgba(255,236,210,0.28)';x.fillText(String(sym),3,w*0.03+3);x.fillStyle='#19130e';x.fillText(String(sym),0,w*0.03)}
    }else{
      x.lineWidth=w*0.05;x.lineJoin='round';x.lineCap='round';
      glyphPath(x,sym,w*0.78);
      if(glow){x.strokeStyle='#ffb45a';x.stroke()}
      else{x.save();x.translate(3,3);glyphPath(x,sym,w*0.78);x.strokeStyle='rgba(255,236,210,0.28)';x.stroke();x.restore();glyphPath(x,sym,w*0.78);x.strokeStyle='#19130e';x.stroke()}
    }
    x.restore();
  };
  const map=canvasTex(256,256,(x,w,h)=>{
    speckle(x,w,h,rng,'#6f665a',900);
    x.strokeStyle='rgba(20,15,10,0.6)';x.lineWidth=6;x.strokeRect(5,5,w-10,h-10);
    x.strokeStyle='rgba(255,240,220,0.1)';x.lineWidth=2;x.strokeRect(12,12,w-24,h-24);
    carve(x,w,false);
  });
  const glow=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);carve(x,w,true)});
  return {map,glow};
}
// the riddle, lettered onto the lectern's top
function riddleTexture(plan){
  return canvasTex(1024,720,(x,w,h)=>{
    speckle(x,w,h,mulberry32(77),'#5d5446',1800);
    x.strokeStyle='rgba(20,14,8,0.7)';x.lineWidth=10;x.strokeRect(14,14,w-28,h-28);
    x.textAlign='center';x.textBaseline='top';x.fillStyle='#1a120a';
    x.font='bold 40px Georgia, "Times New Roman", serif';x.fillText(HEAD,w/2,56);
    x.fillRect(w*0.2,118,w*0.6,3);
    const wrap=(text,font,y,lh)=>{
      x.font=font;const words=text.split(' ');let line='';
      for(const wd of words){const t=line?line+' '+wd:wd;if(x.measureText(t).width>w-150&&line){x.fillText(line,w/2,y);y+=lh;line=wd}else line=t}
      if(line){x.fillText(line,w/2,y);y+=lh}
      return y;
    };
    let y=wrap(plan.lines[0],'italic 46px Georgia, "Times New Roman", serif',170,62);
    wrap(plan.lines[1],'bold 44px Georgia, "Times New Roman", serif',Math.max(y+40,440),58);
  });
}

export function riddleFloorRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  const plan=riddlePlan(seed);
  cam.fov=72;cam.near=0.05;cam.far=90;
  const prevBg=scene.background;scene.background=new THREE.Color(0x050403);
  scene.fog=new THREE.FogExp2(0x050403,0.045);
  const owned=[];   // textures this room made; the manager disposes maps, but not emissive maps
  onClear(()=>{scene.background=prevBg;for(const t of owned)t.dispose()});

  // ---- the hall: two ledges, high walls that run down into the dark, a vault overhead ----
  const wallTex=canvasTex(512,512,(x,w,h)=>{
    const rng=mulberry32(seed^91);speckle(x,w,h,rng,'#4a443b',2400);
    x.strokeStyle='rgba(10,8,6,0.55)';x.lineWidth=4;
    for(let r=0;r<8;r++){const y=r*64;x.beginPath();x.moveTo(0,y);x.lineTo(w,y);x.stroke();for(let c=0;c<5;c++){const xx=(c*110+(r%2)*55)%w;x.beginPath();x.moveTo(xx,y);x.lineTo(xx,y+64);x.stroke()}}
  });
  wallTex.wrapS=wallTex.wrapT=THREE.RepeatWrapping;wallTex.repeat.set(4,6);
  const wallMat=mats.stone({map:wallTex,roughness:0.95});
  const ledgeMat=mats.stone({color:0x5b5348,roughness:0.92}),edgeMat=mats.stone({color:0x3b352d,roughness:0.95});
  const len=BACK_Z-END_Z,midZ=(BACK_Z+END_Z)/2;
  for(const s of [-1,1]){
    const w=new THREE.Mesh(new THREE.PlaneGeometry(len,40),wallMat);w.position.set(s*HALF,-12,midZ);w.rotation.y=-s*Math.PI/2;group.add(w);
  }
  for(const [z,ry] of [[BACK_Z,Math.PI],[END_Z,0]]){const w=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,40),wallMat);w.position.set(0,-12,z);w.rotation.y=ry;group.add(w)}
  const vault=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,len),mats.stone({color:0x14110e,roughness:1}));vault.position.set(0,7.5,midZ);vault.rotation.x=Math.PI/2;group.add(vault);
  for(const [z0,z1] of [[NEAR_Z,BACK_Z],[END_Z,FAR_Z]]){
    const d=z1-z0,slab=new THREE.Mesh(new THREE.BoxGeometry(HALF*2,1.2,d),ledgeMat);slab.position.set(0,-0.6,(z0+z1)/2);group.add(slab);
    const lip=new THREE.Mesh(new THREE.BoxGeometry(HALF*2,0.08,0.2),edgeMat);lip.position.set(0,0.02,z0===NEAR_Z?NEAR_Z+0.1:FAR_Z-0.1);group.add(lip);
    // the cliff face under each ledge, so the drop reads as a drop
    const cliff=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,30),wallMat);cliff.position.set(0,-15.6,z0===NEAR_Z?NEAR_Z:FAR_Z);cliff.rotation.y=z0===NEAR_Z?0:Math.PI;group.add(cliff);
  }
  // a faint cold mist far below
  const mist=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,ROWS*T),mats.glow({color:0x1a2228,transparent:true,opacity:0.5,depthWrite:false}));
  mist.position.set(0,-16,(NEAR_Z+FAR_Z)/2);mist.rotation.x=-Math.PI/2;group.add(mist);

  // ---- the stones ----
  const symMats=new Map();
  const matFor=sym=>{
    if(!symMats.has(sym)){const {map,glow}=symbolTextures(sym,(seed^(typeof sym==='number'?sym*977:GLYPHS.indexOf(sym)*7919))>>>0);owned.push(glow);
      symMats.set(sym,new THREE.MeshStandardMaterial({color:0xffffff,map,emissive:0xff8a3a,emissiveMap:glow,emissiveIntensity:0.55,roughness:0.88}))}
    return symMats.get(sym);
  };
  const sideMat=mats.stone({color:0x5a5247,roughness:0.95}),pillarMat=mats.stone({color:0x2e2923,roughness:1});
  const stoneGeo=new THREE.BoxGeometry(T-0.08,0.34,T-0.08),pillarGeo=new THREE.BoxGeometry(0.5,10,0.5);
  const tiles=[];
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    const i=r*COLS+c,g=new THREE.Group(),x=-HALF+T/2+c*T,z=NEAR_Z-T/2-r*T;
    const top=matFor(plan.grid[r][c]);
    const stone=new THREE.Mesh(stoneGeo,[sideMat,sideMat,top,sideMat,sideMat,sideMat]);stone.position.y=-0.17;g.add(stone);
    // the stones turn so their carvings face the entrance ledge; a little jitter keeps the floor from looking printed
    stone.rotation.y=((i*37)%5-2)*0.004;
    const pillar=new THREE.Mesh(pillarGeo,pillarMat);pillar.position.y=-5.34;g.add(pillar);
    g.position.set(x,0,z);group.add(g);
    tiles.push({i,r,c,x,z,g,safe:plan.safe.has(i),state:0,t:0,vy:0,touched:false});
  }
  const tileAt=(x,z)=>{
    if(z>NEAR_Z||z<FAR_Z||x<-HALF||x>HALF)return null;
    const c=clamp(Math.floor((x+HALF)/T),0,COLS-1),r=clamp(Math.floor((NEAR_Z-z)/T),0,ROWS-1);
    return tiles[r*COLS+c];
  };
  const groundAt=(x,z)=>{if(S.doomed)return PIT;const t=tileAt(x,z);return !t||t.state<2?0:PIT};   // once doomed, nothing catches you

  // ---- the lectern with the riddle ----
  const lectern=new THREE.Group();lectern.position.set(LECTERN.x,0,LECTERN.z);group.add(lectern);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.34,0.95,10),ledgeMat);post.position.y=0.47;lectern.add(post);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.46,0.12,12),edgeMat);base.position.y=0.06;lectern.add(base);
  const riddleTex=riddleTexture(plan);
  const board=new THREE.Mesh(new THREE.BoxGeometry(1.24,0.08,0.88),[ledgeMat,ledgeMat,mats.stone({map:riddleTex,roughness:0.9}),ledgeMat,ledgeMat,ledgeMat]);
  board.position.set(0,1.02,0);board.rotation.x=0.55;lectern.add(board);
  const readLamp=new THREE.PointLight(0xffc27a,3.2,4,2);readLamp.position.set(0,1.9,0.9);lectern.add(readLamp);

  // ---- braziers, the doors ----
  const fireMat=mats.glow({color:0xff9a3c}),bowlMat=mats.metal({color:0x3a2e22,roughness:0.6});
  const flames=[];
  const brazier=(x,z)=>{
    const g=new THREE.Group();g.position.set(x,0,z);group.add(g);
    const legs=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.12,0.9,6),bowlMat);legs.position.y=0.45;g.add(legs);
    const bowl=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.18,0.22,12),bowlMat);bowl.position.y=1.0;g.add(bowl);
    const flame=new THREE.Mesh(new THREE.ConeGeometry(0.2,0.5,8),fireMat);flame.position.y=1.32;g.add(flame);
    const light=new THREE.PointLight(0xff9a48,9,13,1.6);light.position.y=1.6;g.add(light);
    flames.push({flame,light,ph:x*3+z});
  };
  brazier(-HALF+0.5,BACK_Z-0.7);brazier(HALF-0.5,BACK_Z-0.7);brazier(-HALF+0.5,END_Z+0.8);brazier(HALF-0.5,END_Z+0.8);
  const frameMat=mats.stone({color:0x2a251f,roughness:0.95}),leafMat=mats.wood({color:0x3a2416,roughness:0.8}),brassMat=mats.metal({color:0xb08a3a,roughness:0.35});
  const door=(z,face,prize)=>{
    const g=new THREE.Group();g.position.set(0,0,z);g.rotation.y=face;group.add(g);
    for(const s of [-1,1]){const jamb=new THREE.Mesh(new THREE.BoxGeometry(0.3,2.6,0.3),frameMat);jamb.position.set(s*0.7,1.3,0.1);g.add(jamb)}
    const lintel=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.34,0.32),frameMat);lintel.position.set(0,2.75,0.1);g.add(lintel);
    const hinge=new THREE.Group();hinge.position.set(-0.55,0,0.05);g.add(hinge);
    const leaf=new THREE.Mesh(new THREE.BoxGeometry(1.1,2.4,0.08),prize?mats.metal({color:0x6b5528,roughness:0.45}):leafMat);leaf.position.set(0.55,1.2,0);hinge.add(leaf);
    const knob=new THREE.Mesh(new THREE.SphereGeometry(0.05,10,8),brassMat);knob.position.set(0.95,1.1,0.08);hinge.add(knob);
    if(prize){
      // the prize door is set with the same carved answer, so it reads as the far end of the honest path
      const plate=new THREE.Mesh(new THREE.PlaneGeometry(0.6,0.6),matFor(plan.answer));plate.position.set(0.55,1.75,0.045);hinge.add(plate);
      const glow=new THREE.PointLight(0xffd08a,5,6,2);glow.position.set(0,2.2,1.2);g.add(glow);
    }
    return hinge;
  };
  const entryHinge=door(BACK_Z-0.05,Math.PI,false),prizeHinge=door(END_Z+0.05,0,true);
  group.add(new THREE.HemisphereLight(0x2a3240,0x0a0806,0.5));

  // ---- the walker ----
  const S={yaw:0,pitch:-0.12,t:0,in:0,fade:0,seed,bloom:0.32,wasPress:false,dropped:0,falling:0,ending:null,endT:0,stepped:new Set(),
    doomed:false,air:false,loose:0,px:0,pz:BACK_Z-1.0};
  const drop=tile=>{if(tile.state>=2)return;tile.state=2;tile.vy=0;S.dropped++;o.snd('riddleDrop');o.rumble(220,0.5,0.4)};
  // the stone underfoot is gone: hold the fall inside the pit, clear of both ledges
  const intoPit=z=>clamp(z,FAR_Z+0.3,NEAR_Z-0.3),doom=b=>{S.doomed=true;b.z=intoPit(b.z)};
  // what is underfoot, checked on every movement slice so a fast or long frame cannot skip over a stone
  const footing=b=>{
    const moved=Math.hypot(b.x-S.px,b.z-S.pz);S.px=b.x;S.pz=b.z;
    if(S.doomed)return;
    if(b.y>0.001){S.air=true;return}
    const tile=tileAt(b.x,b.z);
    if(tile&&tile.state>=2){if(b.y<-0.02)doom(b);return}
    b.y=0;b.vy=0;   // a touchdown that dipped a hair while crossing a gap still counts, before a held jump can leave again
    const landed=S.air;S.air=false;
    if(!tile||tile.safe){
      S.loose=0;
      if(tile&&!S.stepped.has(tile.i)){S.stepped.add(tile.i);o.snd('riddleSolid')}
      return;
    }
    if(tile.state===0){tile.state=1;tile.t=0;o.snd('riddleCrack');o.rumble(90,0.35,0.25)}
    S.loose+=moved;
    if(landed||S.loose>=STRIDE){drop(tile);doom(b)}
  };
  const walker=createRoomWalker({o,eye:EYE,x:0,z:BACK_Z-1.0,groundAt,gravityMul:()=>S.doomed||S.falling?1:JUMP_G,collide:b=>{
    b.x=clamp(b.x,-HALF+0.3,HALF-0.3);
    // a falling player stays inside the pit, never passing through a ledge
    if(S.doomed)b.z=intoPit(b.z);
    else{
      b.z=clamp(b.z,END_Z+0.35,BACK_Z-0.35);
      const dx=b.x-LECTERN.x,dz=b.z-LECTERN.z,d=Math.hypot(dx,dz),lim=LECTERN.r+0.3;
      if(d<lim&&d>1e-4){b.x=LECTERN.x+dx*lim/d;b.z=LECTERN.z+dz*lim/d}
    }
    footing(b);
  }});
  S.walker=walker;
  const end=res=>{if(S.ending)return;S.ending=res;S.endT=S.t};

  S.update=(dt,input)=>{
    S.t+=dt;
    const b=walker.b;
    // the stones: cracking ones shake, then fall away into the dark
    for(const tile of tiles){
      if(tile.state===1){tile.t+=dt;tile.g.position.x=tile.x+Math.sin(S.t*70)*0.02;if(tile.t>=CRACK&&!A.watching){if(tileAt(b.x,b.z)===tile&&b.y<=0.001)doom(b);drop(tile)}}
      else if(tile.state===2&&tile.g.visible){tile.vy-=14*dt;tile.g.position.y+=tile.vy*dt;tile.g.rotation.x+=dt*0.3;tile.g.rotation.z+=dt*0.2;tile.g.position.x=tile.x;if(tile.g.position.y<-45)tile.g.visible=false}
    }
    for(const f of flames){const k=0.85+0.15*Math.sin(S.t*11+f.ph)*Math.sin(S.t*7.3+f.ph*2);f.light.intensity=9*k;f.flame.scale.set(1,0.9+0.25*k,1)}
    if(!A.watching){
      const press=!!input.press&&!S.wasPress;S.wasPress=!!input.press;
      lookStep(S,dt,input.lx||0,input.ly||0,MOVE.roomPitch);
      const free=!S.ending&&!S.falling&&!S.doomed;
      walker.step(dt,free?input:{mx:0,my:0},S.yaw);
      if(!S.falling&&b.y<-0.6){S.falling=S.t;o.snd('riddleFall');o.hurtFx?.()}
      if(S.falling){S.fade=clamp((S.t-S.falling-0.35)/1.0,0,1);if(S.t-S.falling>1.4)end({k:'dead',why:'riddleFloor'})}
      if(press&&!S.ending&&!S.falling&&!S.doomed){
        if(Math.hypot(b.x-EXIT.x,b.z-EXIT.z)<1.5){o.snd('riddleOpen');end({k:'win',why:'riddleFloor',clean:tiles.every(t=>t.state===0)})}
        else if(Math.hypot(b.x-ENTRY.x,b.z-ENTRY.z)<1.5){o.sfx?.('door');end({k:'leave',why:'riddleFloor'})}
      }
      if(S.ending&&S.ending.k!=='dead'){
        const k=clamp((S.t-S.endT)/0.6,0,1);(S.ending.k==='win'?prizeHinge:entryHinge).rotation.y=-k*1.3;S.fade=Math.max(S.fade,clamp((S.t-S.endT-0.25)/0.45,0,1));
      }
      if(S.ending&&S.t-S.endT>(S.ending.k==='dead'?0:0.75)){const r=S.ending;S.ending={k:'done'};finish(r);return}
    }
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');   // no hints: the riddle on the lectern is the only clue
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
  };
  // spectating: where the visitor stands and which stones have gone
  S.snap=()=>({x:+walker.b.x.toFixed(2),z:+walker.b.z.toFixed(2),y:+walker.b.y.toFixed(2),yw:+S.yaw.toFixed(3),sd:seed,dr:tiles.filter(t=>t.state>=2).map(t=>t.i)});
  S.apply=q=>{
    if(!q||typeof q!=='object')return;
    if(Array.isArray(q.dr))for(const i of q.dr)if(Number.isInteger(i)&&tiles[i])drop(tiles[i]);
    if(Number.isFinite(q.yw))S.yaw=q.yw;
    if(Number.isFinite(q.x)&&Number.isFinite(q.z))walker.watch(0.1,q.x,q.z,clamp(Number.isFinite(q.y)?q.y:0,-60,3));
  };
  S.update(0,{mx:0,my:0,lx:0,ly:0,press:0});
  return S;
}
