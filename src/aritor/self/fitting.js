// The fitting mirrors of Aritor (docs/aritor.md "Barbers and the fitting mirror"): a glass that shows the crawler and a slate beside it, on a
// shop's wall, worked like everything else in the city: look and press (or tap), walk off to leave. Never a page over the screen. The wall
// unit itself is drawn with the shop's furniture (assets/aritor-barber.js); this hangs the live glass and slate on the nearest one as one
// comes near its shop, a piece at a time in idle moments, and takes them down again far from it. Only one is alive at a time.
// What a mirror offers is its mode, one a trade:
//   mode = {id, glass:'face'|'long', title, open(ctx) -> session}
//     ctx: {renderer, glass (a Group at the middle of the live glass, its local -z out of the wall: add what it shows), size:{w,h},
//           changed() (the slate is to be drawn again)}
//     session = {size:[w,h] (the slate's canvas), draw(ctx2d,hot), hit(px,py) -> a control|null, use(hit), prepare(), ready,
//                update(dt,{on,near,side,hot}), leave() (walked away: drop whatever was only tried on), dispose()}
// A shop takes part when its trade has a mode and its floor plan has a unit (stores.js storePlan(s).fit). A unit in a room of its own
// (fit.room) works only for somebody in that room.
//   createFitting({P,modes,renderer,materials,scene,compile,document,idle}) ->
//     {update(dt,me), press() -> took it, tap(origin,dir) -> took it, aimed, label, site, session, ready, dispose()}
//     me: {x,z (the body),eye:[x,y,z],dir:[x,y,z],watching,busy (the press is wanted by something else),aloft}
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {FIT} from '../../assets/aritor-barber.js';
import {SIGN} from '../signs.js';
import {storePlan,storeToWorld,storeLocal,roomId} from '../stores.js';
import {hitFace} from './panel.js';

export const NEAR=16,FAR=26,AWAY=3.6,REACH=3.2,SHOWN=11;

/** Where a shop's unit and its two live surfaces stand, in the world; null where the shop has none. */
export function fitSite(store){
  const p=storePlan(store),it=p.fit;if(!it)return null;
  const [x,z]=storeToWorld(store,it.x,it.z),yaw=store.yaw+it.yaw,y=store.floorY,unit={x,z,yaw};
  const at=(lx,ly)=>{const [wx,wz]=storeToWorld(unit,lx,FIT.front);return {x:wx,y:y+ly,z:wz,yaw}};
  const G=FIT.glass[it.glass||'face'],P=FIT.panel;
  return {store,x,y,z,yaw,dx:it.panel,room:p.rooms.find(r=>r.id===it.room)||null,glass:{...at(0,G.y),w:G.w,h:G.h},panel:{...at(it.panel,P.y),w:P.w,h:P.h}};
}

export function createFitting({P,modes,renderer,materials,scene,compile=()=>Promise.resolve(),document:doc=globalThis.document,
  idle=globalThis.requestIdleCallback?fn=>globalThis.requestIdleCallback(fn,{timeout:300}):fn=>setTimeout(fn,30)}){
  const shops=(P.stores||[]).filter(s=>modes[s.trade]);
  let live=null,hot=null,hotPoint=null,aimed=false,away=true;

  // the slate's face takes the city's own sign material with its canvas in place of the sign atlas, as the price slates do
  function slate(site,size){
    const canvas=doc.createElement('canvas');[canvas.width,canvas.height]=size;
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=8;
    const base=materials.solid,mat=new THREE.ShaderMaterial({glslVersion:base.glslVersion,vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,defines:{...base.defines},side:base.side,uniforms:{...base.uniforms,uSign:{value:tex}}});
    const k=new Kit(),w=site.panel.w,h=site.panel.h;
    k.mat(SIGN,{color:[0.05,0.05,0.07],y:0,seed:0.4,ao:2*roomId(site.store)+0.99});
    k.quad([w/2,-h/2,0],[-w/2,-h/2,0],[-w/2,h/2,0],[w/2,h/2,0],{uv:[[0,0],[1,0],[1,1],[0,1]]});
    const geo=k.build(),mesh=new THREE.Mesh(geo,mat);mesh.name='fitting-slate';mesh.position.set(site.panel.x,site.panel.y,site.panel.z);mesh.rotation.y=site.panel.yaw;
    return {canvas,tex,mat,geo,mesh};
  }
  function build(job){
    const {site,mode}=job,glass=new THREE.Group();glass.name='fitting-glass';glass.position.set(site.glass.x,site.glass.y,site.glass.z);glass.rotation.y=site.glass.yaw;
    const changed=()=>{job.dirty=true};
    job.session=mode.open({renderer,glass,size:{w:site.glass.w,h:site.glass.h},changed});
    job.slate=slate(site,job.session.size);job.glass=glass;glass.visible=job.slate.mesh.visible=false;scene.add(glass,job.slate.mesh);
    job.dirty=true;job.session.prepare?.();
  }
  function paint(job){
    job.dirty=false;
    try{job.session.draw(job.slate.canvas.getContext('2d'),hot);job.slate.tex.needsUpdate=true}catch(e){console.warn('A fitting slate could not be drawn:',e?.message||e)}
  }
  function drop(){
    const job=live;if(!job)return;live=null;hot=hotPoint=null;aimed=false;away=true;job.gone=true;
    if(!job.session)return;
    job.session.leave();job.session.dispose();job.glass.removeFromParent();job.slate.mesh.removeFromParent();
    for(const v of [job.slate.tex,job.slate.mat,job.slate.geo])v.dispose();
  }
  const dist=(a,me)=>Math.hypot(a.x-me.x,a.z-me.z);
  function choose(me){
    let best=null,bd=NEAR;for(const s of shops){const d=dist(s,me);if(d<bd){bd=d;best=s}}
    if(live&&(dist(live.site.store,me)>FAR||best&&best!==live.site.store&&bd+3<dist(live.site.store,me)))drop();
    if(live||!best)return;
    const site=fitSite(best);if(!site)return;
    const job=live={site,mode:modes[best.trade],stage:'wait',session:null};
    idle(()=>{if(job.gone)return;build(job);job.stage='loading'});
  }
  function update(dt,me){
    choose(me);aimed=false;
    const job=live;if(!job?.session){hot=null;return}
    const {site,session}=job,inside=P.storeAt?.(me.x,me.z)===site.store;
    // once what the glass shows is in, its shaders are compiled where they will be drawn, and only then is it shown
    if(job.stage==='loading'&&session.ready){job.stage='compiling';Promise.all([compile(job.glass),compile(job.slate.mesh)]).catch(e=>console.warn('A fitting mirror was not compiled ahead:',e?.message||e)).then(()=>{if(!job.gone){job.stage='ready';job.dirty=true}})}
    const near=inside||dist(site.glass,me)<SHOWN,ready=job.stage==='ready';
    job.slate.mesh.visible=true;job.glass.visible=ready&&near;
    // walked away from the glass: what was only tried on is put back
    // (a dressing room is behind a wall: from the shop floor its slate is out of reach)
    let out=false;if(site.room&&inside){const [lx,lz]=storeLocal(site.store,me.x,me.z),r=site.room;out=lx<r.x0||lx>r.x1||lz<r.z0||lz>r.z1}
    const gone=!inside||out||dist(site.glass,me)>AWAY;if(gone&&!away)session.leave();away=gone;
    let point=null;
    if(!gone&&!me.watching&&!me.busy&&!me.aloft)point=hitFace(site.panel,me.eye,me.dir,session.size,REACH);
    aimed=!!point;hotPoint=point;
    const next=point?session.hit(point.px,point.py):null;
    if(next?.id!==hot?.id||next?.field!==hot?.field||next?.direction!==hot?.direction||next?.page!==hot?.page)job.dirty=true;
    hot=next;
    // (which side of the glass one stands on: the face in it turns a little to follow)
    const side=((me.eye[0]-site.glass.x)*Math.cos(site.glass.yaw)-(me.eye[2]-site.glass.z)*Math.sin(site.glass.yaw));
    session.update(dt,{on:ready,near:near&&ready,side,hot});
    if(job.drawnReady!==session.ready){job.drawnReady=session.ready;job.dirty=true}
    if(job.dirty||(job.tick=(job.tick||0)+dt)>0.5){job.tick=0;paint(job)}
  }
  const use=h=>{if(!h||!live?.session)return false;live.session.use(h);live.dirty=true;return true};
  return {
    update,
    /** A press: taken whenever the look is on the slate, so nothing else acts on it. */
    press(){if(!aimed)return false;use(hot);return true},
    /** A finger on the screen: the ray it makes. */
    tap(origin,dir){
      const job=live;if(!job?.session||away)return false;
      const q=hitFace(job.site.panel,origin,dir,job.session.size,REACH+1);if(!q)return false;use(job.session.hit(q.px,q.py));return true;
    },
    get aimed(){return aimed},get label(){return hot?.label||''},get site(){return live?.site||null},get session(){return live?.session||null},
    get ready(){return live?.stage==='ready'},get hot(){return hot},get point(){return hotPoint},shops,
    dispose:drop,
  };
}
