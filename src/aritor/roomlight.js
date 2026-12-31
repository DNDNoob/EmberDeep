// What the indoor part of material.js needs to know about the rooms round the player (docs/aritor.md "Indoor light"): the inner rooms'
// boxes, the windows and doors the day comes through, what furniture stands on the floor, who stands about, and which lamps are fires.
//   createRoomLight({P,materials,life,homes}) -> {update(dt,eye)}    call it after the stores and houses have set their lamps
import {storePlan,roomId,WALL_T} from './stores.js';
import {homePlan} from './homes.js';
import {homeRoom} from './home-stream.js';
import {PANES} from './sacred.js';

const FLAT=/rug|carpet|banner|hanging|tack/;
export function createRoomLight({P,materials,life,homes}){
  const U=materials.U,floors=[];let wait=0,when=0,seen=[];
  // one building as the shader wants it: origin, frame, rooms, openings, footprints
  const store=s=>{
    const p=storePlan(s),front=-p.iz,head=Math.min(2.5,p.H-0.55);
    return {x:s.x,y:s.floorY,z:s.z,yaw:s.yaw,base:roomId(s),door:p.doorX,front,rooms:p.rooms||[{x0:-p.ix,x1:p.ix,z0:-p.iz,z1:p.iz,h:p.H}],H:p.H,
      open:[[p.doorX,front,p.doorW/2,0,head],...p.windows.map(([a,b])=>[(a+b)/2,front,(b-a)/2,p.sill,p.head])],
      foot:p.items.filter(q=>q.solid&&!q.out&&!FLAT.test(q.k)).map(q=>[q.x,q.z,q.w/2,q.d/2])};
  };
  const home=h=>{
    const p=homePlan(h);
    return {x:h.x,y:h.floorY,z:h.z,yaw:h.yaw,base:homeRoom(h),door:h.doorX,front:p.z0,rooms:p.rooms||[{x0:p.x0,x1:p.x1,z0:p.z0,z1:p.z1,h:p.C}],H:p.C,
      open:[[h.doorX,p.z0,(homes.doors.get(h.i)?.a??0)>0.25?h.open/2:0.001,0,h.oh],...p.windows.map(w=>[w.x,p.z0,w.half,w.y0,w.y1])],
      foot:p.solids.filter(r=>r.top>0).map(r=>[r.x,r.z,r.w/2,r.d/2])};
  };
  // a civic building (civic/layout.js), one entry a floor level
  const civic=([b,y])=>{
    const def=b.def,rooms=def.rooms.map((r,i)=>({...r,k:i+1})).filter(r=>(r.y||0)===y&&!r.air),front=Math.min(...rooms.map(r=>r.z0))-0.6,open=[];
    for(const [list,door] of [[def.doors,true],[def.windows,false]])for(const d of list)if(d.out&&(d.y||0)===y){const [nx,nz]=d.out,t=d.pane?0.28-(d.t??0.6)/2:(d.t??0.6)/2;open.push([d.x+nx*t,d.z+nz*t,d.w/2,door?0:d.sill,door?d.h:d.head,-nx,-nz,PANES[d.pane]])}
    for(const r of rooms)for(const q of r.open||[])open.push([(q.x0+q.x1)/2,(q.z0+q.z1)/2,(q.x1-q.x0)/2,r.h-(q.z1-q.z0)/2,r.h+(q.z1-q.z0)/2,0,0]);   // open to the sky
    if(!y)for(const s of def.skylights||[])open.push([s.x,s.z,s.r,s.y-s.r,s.y+s.r,0,0,PANES[s.pane]]);   // glass overhead
    return {deep:def.deep,x:b.x,y:b.F+y,z:b.z,yaw:b.yaw,base:b.base,door:0,front,rooms:rooms.map(r=>r.cave?{...r,x0:r.x0-0.9,x1:r.x1+0.9,z0:r.z0-0.9,z1:r.z1+0.9,h:r.h+(r.vault||0)+0.9}:({...r,h:r.h+(r.vault||r.dome||0)})),H:3.6,open,
      foot:b.items.filter(q=>q.h&&!q.out&&q.k!=='bars'&&q.k!=='partition'&&Math.abs(q.y-y)<0.1).map(q=>[q.x,q.z,q.w/2,q.d/2])};
  };
  const set=(name,i,a,b,c,d)=>U[name].value[i].set(a,b,c,d);
  const look=eye=>{
    const L=[];
    for(const e of homes?.made.values()||[])if(e.mesh.visible)L.push([Math.hypot(e.h.x-eye.x,e.h.z-eye.z)-(P.homeIn===e.h?100:0),e.h,home]);
    for(const s of P.stores||[]){if(Math.abs(s.x-eye.x)>40||Math.abs(s.z-eye.z)>40)continue;const d=Math.hypot(s.x-eye.x,s.z-eye.z)-Math.max(s.w,s.d)/2;if(d<24)L.push([d-(P.storeAt?.(eye.x,eye.z)===s?100:0),s,store])}
    for(const b of P.civic||[]){const d=Math.hypot(b.x-eye.x,b.z-eye.z)-Math.max(b.w,b.d)/2;if(d>15)continue;
      for(const y of new Set(b.def.rooms.filter(r=>!r.air).map(r=>r.y||0)))L.push([d-(P.civicAt(eye.x,eye.z,eye.y)===b?100-Math.abs(eye.y-b.F-1.6-y):0),[b,y],civic])}
    L.sort((a,b)=>a[0]-b[0]);
    let nc=0,no=0,nf=0;seen=L.slice(0,3).map(([,o,as])=>as(o));floors.length=0;
    for(let i=seen.length;i<3;i++)set('uBld',i,0,0,0,0);
    seen.forEach((B,i)=>{
      const c=Math.cos(B.yaw),n=Math.sin(B.yaw),world=(x,z)=>[B.x+x*c+z*n,B.z-x*n+z*c];floors.push(B);
      set('uBld',i,B.x,B.y,B.z,B.deep?1:0);set('uBldR',i,c,n,B.door,B.front);
      B.rooms.forEach((r,k)=>{if(nc<16){set('uCell',nc,r.x0,r.x1,r.z0,r.z1);set('uCellI',nc++,B.base+8*(r.k??k),i,r.h??B.H,r.light??(r.still?2:r.z0<B.front+0.5?1:0))}});
      // openings look into the house: the front faces local -z, so inward is local +z
      for(const [x,z,half,y0,y1,ix=0,iz=1,pane=-1] of B.open){if(no>=14)break;if(half<0.05)continue;const [wx,wz]=world(x,z);set('uOpen',no,wx,B.y+(y0+y1)/2,wz,B.base+(pane+1)*0.04);set('uOpenB',no++,ix*c+iz*n,-ix*n+iz*c,half,(y1-y0)/2)}
      for(const [x,z,hx,hz] of B.foot){if(nf>=20)break;set('uFoot',nf++,x,z,i*16+Math.min(15,hx),hz)}
    });
    U.uCellN.value=nc;U.uOpenN.value=no;U.uFootN.value=nf;
  };
  return {update(dt,eye){
    if((wait-=dt)<=0||dt===0){wait=0.25;look(eye)}
    // each lamp goes to the inner room it hangs in (base+8k), so it lights no other through the wall; a lamp down by the floor is a
    // fire: it flickers, burns redder and blacks the wall above it
    for(const v of U.uRoomLamp.value){if(v.y<-900)continue;const id=Math.floor(v.w/16);
      for(const B of floors){
        if((id-B.base)%8||Math.abs(v.y-B.y-1.6)>2.2)continue;const dx=v.x-B.x,dz=v.z-B.z,c=Math.cos(B.yaw),s=Math.sin(B.yaw),x=dx*c-dz*s,z=dx*s+dz*c;
        const k=B.rooms.findIndex(r=>x>r.x0-0.02&&x<r.x1+0.02&&z>r.z0-0.02&&z<r.z1+0.02);if(k<0)continue;
        if(id===B.base)v.w+=128*k;if(v.y-B.y<1.35&&v.w%16<8&&B.rooms[k].light!==3)v.w+=8;break;
      }}
    // soft shade under whoever stands indoors
    if((when-=dt)>0&&dt)return;when=0.1;let n=0;
    if(seen.length)for(const q of life?.near(eye.x,eye.z,10)||[]){if(n>=8)break;
      const B=seen.find(B=>{const dx=q.x-B.x,dz=q.z-B.z,c=Math.cos(B.yaw),s=Math.sin(B.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;return B.rooms.some(r=>lx>r.x0&&lx<r.x1&&lz>r.z0&&lz<r.z1)});
      if(B)set('uFeet',n++,q.x,B.y,q.z,0.30)}
    U.uFeetN.value=n;
  }};
}
