// node tools/stillwood_cabin_shot.mjs [dir] [seed] [views...]  -- in-game frames of the still wood cabin and its chase (needs a built index.html)
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {harness} from './stillwood_cabin_bot.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const out=process.argv[2]||'shots/stillwood-cabin',seed=+(process.argv[3]||7),want=process.argv.slice(4);
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!/fabrication\/status/.test(m.text()))errors.push(m.text())});
await page.addInitScript(q=>{window.__norender=true;localStorage.setItem('emberdeep.quality',JSON.stringify(q))},process.env.STILLWOOD_QUALITY||'high');
await page.goto(new URL('../index.html',import.meta.url).href);
await page.waitForFunction(()=>window.__game?.previewRoom);
await page.evaluate(()=>window.__game.startRun('CABIN',1,true));
await page.evaluate('('+harness+')()');
await page.evaluate(seed=>{
  const T=window.cabin,R=T.R;
  // only this script moves time on
  const step=R.update.bind(R);R.update=()=>{};
  // healed back to a fresh run's three hearts every frame, so the player lives through the chase and the HUD looks like play
  T.tick=(n=1,input={})=>{for(let i=0;i<n&&R.active;i++){T.G.P.hp=3;step(1/60,{mx:0,my:0,lx:0,ly:0,...input});T.G.P.stam=100;T.G.P.hp=3}};
  T.enter(seed);
},seed);
await page.waitForFunction(()=>window.cabin.S.ready,{},{timeout:240000});
await page.evaluate(()=>{
  const T=window.cabin;
  const world=(x,z)=>{const c=T.C.spec,cs=Math.cos(c.face),sn=Math.sin(c.face);return {x:c.x+x*cs+z*sn,z:c.z-x*sn+z*cs}};
  T.world=world;
  // a camera anywhere (cabin-local, y from the floor)
  T.freecam=(p,t,fov=72)=>{
    const c=T.S.cam,a=world(p[0],p[2]),b=world(t[0],t[2]);
    c.position.set(a.x,T.C.spec.y+p[1],a.z);c.lookAt(b.x,T.C.spec.y+t[1],b.z);c.fov=fov;c.updateProjectionMatrix();
  };
  // put the player somewhere and let the lamps settle, then look
  T.stand=(x,y,z,tx,ty,tz,n=20)=>{
    const q=world(x,z);Object.assign(T.b,{x:q.x,z:q.z,y:T.C.spec.y+y,vx:0,vy:0,vz:0});
    T.aim(tx,ty,tz);T.tick(n);T.aim(tx,ty,tz);T.tick(1);
  };
  T.monster=(mode,x,y,z,yaw,age=0,link=-1)=>{Object.assign(T.C.hunt,{mode,x,y,z,yaw,age,link,speed:mode==='hunt'?4:0,path:null,mark:null})};
});
let n=0;
async function shot(name,fn,arg){
  const r=await page.evaluate(fn,arg);
  if(!want.length||want.includes(name)){
    const info=await page.evaluate(()=>{const T=window.cabin,I=T.G.renderer.info;I.autoReset=false;I.reset();T.R.render();const r={calls:I.render.calls,tris:I.render.triangles};I.autoReset=true;return r});
    await page.screenshot({path:out+'/'+String(++n).padStart(2,'0')+'-'+name+'.png'});
    console.log(name,JSON.stringify(info),r===undefined?'':JSON.stringify(r));
  }
}
await shot('far',()=>{
  const T=window.cabin;T.tick(100);T.cabinUp();
  const d=T.world(-1.3,25);Object.assign(T.b,{x:d.x,z:d.z,y:T.S.H(d.x,d.z)});T.aim(-1.3,2,0);T.tick(30);
  Object.assign(T.C,{summoned:true});T.aim(-1.3,1.6,0);T.tick(2);
});
await shot('chase',()=>{
  const T=window.cabin;
  const d=T.world(-1.3,15);Object.assign(T.b,{x:d.x,z:d.z,y:T.S.H(d.x,d.z)});T.aim(-1.3,1.6,0);T.tick(20);
  // bring it up the path behind the player for the picture
  const m=T.S.rootwalker(),c=T.C.spec,w=T.world(-2.6,21.5);Object.assign(m,{x:w.x,z:w.z});T.tick(2);
  T.freecam([0,T.S.H(w.x,w.z)-c.y+3.4,27.5],[-1.6,1.6,4],66);
  return {mode:m.mode};
});
await shot('porch',()=>{const T=window.cabin;T.stand(0.4,-0.6,6.6,-1.4,1.4,0,30)});
await shot('door',()=>{const T=window.cabin;T.stand(-1.4,0,1.7,-0.6,1.1,-4,30)});
await shot('parlor',()=>{const T=window.cabin;T.walkIn();T.tick(70);T.C.hunt.age=2;T.stand(-2.4,0,-1.2,0.8,1.0,-5,20)});
await shot('parlor-back',()=>{const T=window.cabin;T.C.hunt.age=2;T.stand(2.6,0,-6,-1.2,1.3,-0.3,20)});
await shot('breach',()=>{
  const T=window.cabin;T.stand(1.5,0,-4.6,-1.3,1.3,-0.5,5);T.C.hunt.age=10.9;T.tick(48);
  return T.C.hunt.mode;
});
await shot('monster-parlor',()=>{
  const T=window.cabin;T.tick(20);T.stand(1.4,0,-5.6,-1.3,1.4,-2,1);T.monster('recoil',-1.2,0,-2.4,0.5,0.1);T.tick(12);T.aim(-1.2,1.4,-2.4);T.tick(1);
});
await shot('monster-near',()=>{const T=window.cabin;T.monster('strike',-0.4,0,-3.6,0.9,0.36);T.tick(1);T.freecam([2.4,1.6,-2.8],[-0.4,1.3,-3.6],70)});
// every other room, seen from two corners
const rooms=await page.evaluate(()=>{const T=window.cabin;return T.C.plan.rooms.map(r=>({id:r.id,kind:r.kind,x0:r.x0,x1:r.x1,z0:r.z0,z1:r.z1,y:r.y}))});
for(const r of rooms.slice(1)){
  await shot('room-'+r.kind,r=>{
    const T=window.cabin;T.C.hunt.age=2;T.monster('recoil',0,0,-1,0,0);
    T.stand(r.x0+1.1,r.y,r.z1-1.1,r.x1-2,r.y+0.9,r.z0+1,25);T.freecam([r.x0+(r.kind==='trophy'?1.8:0.5),r.y+1.75,r.z1-0.5],[r.x1-1.8,r.y+0.8,r.z0+1.5],80);
  },r);
}
const links=await page.evaluate(()=>{const T=window.cabin;return T.C.plan.links.map(l=>({id:l.id,type:l.type,a:l.a,b:l.b,x:l.x,z:l.z,ry:l.ry,len:l.len}))});
for(const l of links){
  await shot('passage-'+l.type,l=>{
    const T=window.cabin,y=T.C.plan.rooms[l.a].y,ix=Math.sin(l.ry),iz=Math.cos(l.ry);
    T.C.state.open.clear();T.C.state.broken.clear();T.monster('recoil',0,-9,0,0,0);
    const x=l.x+ix*3+iz*1.1,z=l.z+iz*3-ix*1.1;
    T.stand(x,y,z,l.x,y+1,l.z,45);T.C.state.open.add(l.id);T.C.state.idle[l.id]=0;T.tick(40);
    T.freecam([x,y+1.65,z],[l.x,y+1,l.z],72);
  },l);
  await shot('inside-'+l.type,l=>{
    const T=window.cabin,y=T.C.plan.rooms[l.a].y,ix=Math.sin(l.ry),iz=Math.cos(l.ry),low=l.type==='fireplace'?0.85:1.6;
    const stairs=l.type==='trapdoor';
    const x=l.x+ix*(stairs?1.6:-0.15),z=l.z+iz*(stairs?1.6:-0.15);
    T.stand(x,stairs?-0.6:y,z,l.x-ix*l.len,y+(stairs?-2.2:low*0.8),l.z-iz*l.len,10);
    T.C.state.open.add(l.id);T.C.state.idle[l.id]=0;T.tick(30);
    T.freecam([x,y+(stairs?0.9:low),z],[l.x-ix*(l.len+1),y+(stairs?-2.4:low*0.7),l.z-iz*(l.len+1)],78);
  },l);
}
const first=links.find(l=>l.type!=='trapdoor'&&l.type!=='fireplace');
await shot('smash',l=>{
  const T=window.cabin,y=T.C.plan.rooms[l.a].y,ix=Math.sin(l.ry),iz=Math.cos(l.ry);
  T.C.state.open.clear();T.C.state.broken.clear();T.C.seen.broken=0;
  T.stand(l.x+ix*4+iz*1.3,y,l.z+iz*4-ix*1.3,l.x,y+1.2,l.z,30);
  T.monster('smash',l.x-ix*(l.len+0.7),y,l.z-iz*(l.len+0.7),Math.atan2(ix,iz),3.38,l.id);T.tick(8);
  T.monster('hunt',l.x+ix*0.5,y,l.z+iz*0.5,Math.atan2(ix,iz));T.tick(2);T.freecam([l.x+ix*3.8+iz*1.3,y+1.65,l.z+iz*3.8-ix*1.3],[l.x,y+1.1,l.z],74);
},first);
await shot('monster-room',l=>{
  const T=window.cabin,r=T.C.plan.rooms[l.b],cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2;
  T.stand(r.x0+1,r.y,r.z1-1,cx,r.y+1.2,cz,25);T.monster('strike',cx,r.y,cz,Math.atan2(r.x0+1-cx,r.z1-1-cz),0.4);T.tick(1);
  T.freecam([r.x0+0.6,r.y+1.6,r.z1-0.6],[cx,r.y+1.2,cz],72);
},first);
await shot('hatch',()=>{
  const T=window.cabin,e=T.C.plan.exit,r=T.C.plan.rooms[e.room],ix=Math.sin(e.ry),iz=Math.cos(e.ry);
  T.monster('recoil',0,-9,0,0,0);
  T.stand(e.x+ix*3.4+iz*0.8,r.y,e.z+iz*3.4-ix*0.8,e.x+ix,r.y+1.5,e.z+iz,35);
});
await shot('hatch-open',()=>{
  const T=window.cabin,e=T.C.plan.exit,r=T.C.plan.rooms[e.room],ix=Math.sin(e.ry),iz=Math.cos(e.ry);
  const me=T.S.cabins.peek().me;me.bar=3;T.monster('recoil',0,-9,0,0,0);
  T.stand(e.x+ix*3.4+iz*0.8,r.y,e.z+iz*3.4-ix*0.8,e.x+ix,r.y+1.7,e.z+iz,80);
});
await shot('escaped',()=>{
  const T=window.cabin,e=T.C.plan.exit,r=T.C.plan.rooms[e.room],ix=Math.sin(e.ry),iz=Math.cos(e.ry);
  T.stand(e.x+ix*2.6,r.y,e.z+iz*2.6,e.x,r.y+1.6,e.z,2);
  for(let i=0;i<200&&T.S.cabins.locked();i++){T.aim(e.x,r.y+1.6,e.z);T.tick(1,{my:-1})}
  T.tick(90);
  T.aim(-1,1.8,-4);T.tick(40);T.aim(-1,1.8,-4);T.tick(1);
});
await shot('escaped-front',()=>{const T=window.cabin;const d=T.world(-0.6,17);Object.assign(T.b,{x:d.x,z:d.z,y:T.S.H(d.x,d.z)});T.aim(-1,1.8,0);T.tick(60);T.aim(-1,1.8,0);T.tick(1)});
if(errors.length)console.log('ERRORS',errors.slice(0,5));
await browser.close();
