// The shops and taverns one can walk into (docs/aritor.md "Stores"). Pure: the plan's worker, the walk, the drawing and the tests all read the
// same floor plan here. A store record (made by plan.js) is {lot,kind:'shop'|'tavern',trade,x,z,y,yaw,w,d,floors,style,district,seed,chunk,
// floorY}: front at local -z, y the lot's ground, floorY the floor inside (world height).
//   storePlan(s) -> the floor plan in the store's frame      layoutStores(stores,{heightAt}) -> {solids,decks,spots}
//   storeTop(s)  -> world height where the upper floors start (houses draw the store's house only from here up)
//   storeQueries(P) adds P.storeAt(x,z) -> the store whose footprint holds the point, or null
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

export const TRADES=['baker','butcher','fish','cloth','potter','books','smith','lanterns','apothecary','wine','jewels','armor','rope','secondhand','flowers','barber','general'];   // (barbers are made of other shops after the plan: barbers.js; a general store stands only in the village: country/sites.js)
export const WALL_T=0.24,STOREY=3.3;
export const storeTop=s=>s.y+STOREY*(s.floorY-s.y>0.65?2:1);
export const storeToWorld=(s,lx,lz)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw);return [s.x+lx*c+lz*n,s.z-lx*n+lz*c]};
export const storeLocal=(s,x,z)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;return [dx*c-dz*n,dx*n+dz*c]};
// which of eight "rooms" a store is, so that its lamps light it and not its neighbor through the wall; taverns are 5..8
export const roomId=s=>1+((Math.abs(Math.round(s.x*0.19)+Math.round(s.z*0.23)*2))%4)+(s.kind==='tavern'?4:0);

// A store is a few rooms of human size behind real inner walls, not one hall: front = the shop floor or common room, back = workroom or kitchen,
// side = office, bed corner or snug, store = behind the side room. What the lot has over is closed off as the neighbor's part.
export const INNER_T=0.16,DOOR_W=1.15;
const cache=new WeakMap();
const hit=(a,b,g=0)=>a.x0<b.x1-g&&a.x1>b.x0+g&&a.z0<b.z1-g&&a.z1>b.z0+g;
const rect=(x0,z0,x1,z1)=>({x0,z0,x1,z1});
export function storePlan(s){
  let p=cache.get(s);if(p)return p;
  const R=mulberry32(((s.seed*4294967296)>>>0)^0x57a11),tav=s.kind==='tavern',ra=(a,b)=>a+(b-a)*R();
  const hw=s.w/2,hd=s.d/2,ix=hw-WALL_T,iz=hd-WALL_T,H=Math.min(3.25,storeTop(s)-s.floorY);   // the ceiling over the floor
  const trade=tav?'tavern':s.trade,arr=((s.seed*3137)|0)%3,T=INNER_T;
  const doorW=tav?1.8:1.55,dr=R();
  const doorX=tav||dr<0.45||ix<3?0:(dr<0.72?-1:1)*(ix-doorW/2-0.55);
  // ---- the rooms ----
  const Wf=Math.min(2*ix,tav?ra(8.8,9.8):ra(5.8,7.6));
  let Df=Math.min(2*iz,tav?ra(7.6,8.8):ra(5.4,6.6));
  if(2*iz-Df-T<2.4)Df=2*iz-2.6-T>=(tav?5.4:4.8)?2*iz-2.6-T:Math.min(2*iz,tav?9:7);
  const x0=clamp(doorX-Wf*[0.5,0.38,0.62][arr],Math.max(-ix,doorX+doorW/2+0.3-Wf),Math.min(ix-Wf,doorX-doorW/2-0.3)),x1=x0+Wf;
  const sx=R()<0.5?-1:1;   // the end of the front room the counter stands at; the way to the back is at the other
  const zA=-iz+Df,zB=iz-zA-T>=2.2?Math.min(iz,zA+T+(tav?4.4:ra(3.2,4.2))):zA,Wb=Math.min(Wf,tav?7.2:5.4),bx0=sx>0?x0:x1-Wb,bx1=bx0+Wb;
  const roomL=x0+ix-T,roomR=ix-x1-T,cs=roomR>=roomL?1:-1,free=Math.max(roomL,roomR),Ws=free>=2.4?Math.min(free,tav?4.2:ra(2.8,3.8)):0;
  const rooms=[{id:'front',use:tav?'common':'shop',...rect(x0,-iz,x1,zA)}],doors=[];
  const room=(id,use,r)=>{const o={id,use,...r};rooms.push(o);return o};
  const bdx=sx>0?x0+0.85:x1-0.85,cdz=clamp(-iz+Df*0.44,-iz+2.0,zA-2.3);
  // a doorway in a wall running along x (at z) or along z (at x)
  const doorZ=(x,z,from,to)=>doors.push({from,to,axis:'x',x,z:z+T/2,w:DOOR_W,...rect(x-DOOR_W/2,z-0.01,x+DOOR_W/2,z+T+0.01)});
  const doorS=(x,z,from,to)=>doors.push({from,to,axis:'z',x:x+T/2,z,w:DOOR_W,...rect(x-0.01,z-DOOR_W/2,x+T+0.01,z+DOOR_W/2)});
  const back=zB>zA,sxm=cs>0?x1:x0-T,side=Ws>0;
  let split=false;
  if(back){
    // with no room beside, a wide back is two: the workroom behind the way in from the shop, the store beyond it
    split=!side&&Wf>=6.4;
    if(split){const mid=(x0+x1)/2,wk=sx>0?rect(x0,zA+T,mid+0.3,zB):rect(mid-0.3,zA+T,x1,zB);room('back',tav?'kitchen':'work',wk);
      room('store',tav?'barrels':'storeroom',sx>0?rect(wk.x1+T,zA+T,x1,zB):rect(x0,zA+T,wk.x0-T,zB));
      doorS(sx>0?wk.x1:wk.x0-T,(zA+T+zB)/2-0.2,'back','store')}
    else room('back',tav?'kitchen':'work',rect(bx0,zA+T,bx1,zB));
    doorZ(bdx,zA,'front','back');
  }
  if(side){
    const c=cs>0?rect(x1+T,-iz,x1+T+Ws,zA):rect(x0-T-Ws,-iz,x0-T,zA);
    // (a clothier's side room is where one tries things on)
    room('side',tav?'snug':trade==='cloth'?'dressing':['office','bed','storeroom'][(arr+((s.seed*59)|0))%3],c);doorS(sxm,cdz,'front','side');
    if(back){room('store',tav?'barrels':'storeroom',rect(c.x0,zA+T,c.x1,zB));
      doorZ(cs>0?c.x0+Math.min(0.8,Ws/2):c.x1-Math.min(0.8,Ws/2),zA,'side','store')}
  }
  const front=rooms[0],R2=id=>rooms.find(r=>r.id===id);
  // ---- openings in the front: only where a room is behind them; the rest of the front is the neighbor's, shuttered ----
  const windows=[],blind=[];
  const spans=[[x0,x1],...(side?[[R2('side').x0,R2('side').x1]]:[])];
  for(const [l,r] of spans)for(const [a,b] of l===x0?[[l,doorX-doorW/2],[doorX+doorW/2,r]]:[[l,r]])if(b-a>1.35){
    const n=b-a>4.6?2:1,L=(b-a)/n;for(let i=0;i<n;i++)windows.push([a+i*L+0.3,a+(i+1)*L-0.3])}
  {let at=-ix;for(const [l,r] of [...spans].sort((a,b)=>a[0]-b[0])){if(l-at>1.6)blind.push([at+0.3,l-0.3]);at=r}if(ix-at>1.6)blind.push([at+0.3,ix-0.3])}
  // ---- what stands where ----
  const items=[],spots=[],lamps=[],wares=[],keep=[];
  const clearway=(a,b,c,d)=>keep.push(rect(Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)));
  const spot=(act,x,z,yaw=0,y=0,who,carry)=>spots.push({act,x,z,yaw,y,who,carry});
  // k at (x,z), L long and D deep, its face turned to local -z by yaw; refused when it would stand in a way or in something else
  // (most tries are refused, so nothing is made for them)
  const R_=rect(0,0,0,0),taken=r=>{for(const o of keep)if(hit(o,r,0.01))return true;
    for(const o of items)if(o.solid&&!o.out&&o.x-o.w/2<r.x1-0.01&&o.x+o.w/2>r.x0+0.01&&o.z-o.d/2<r.z1-0.01&&o.z+o.d/2>r.z0+0.01)return true;
    for(const o of rooms)if(r.x0>=o.x0-0.01&&r.x1<=o.x1+0.01&&r.z0>=o.z0-0.01&&r.z1<=o.z1+0.01)return false;return true};
  const put=(k,x,z,L,D,o={})=>{const q=Math.abs(Math.sin(o.yaw||0))>0.7,w=q?D:L,d=q?L:D;
    if((o.solid??true)&&!o.anyway){R_.x0=x-w/2;R_.z0=z-d/2;R_.x1=x+w/2;R_.z1=z+d/2;if(taken(R_))return null}
    const it={k,x,z,w,d,L,D,yaw:0,solid:true,arr,...o};
    items.push(it);return it};
  // against wall 'w','e','n'(front),'s'(back) of a room: the free stretch nearest `at` (0..1 along it), L long at most and `min` at least
  const wall=(k,r,side,D,L,min=L,o={})=>{
    const along=side==='w'||side==='e',a=along?r.z0:r.x0,b=along?r.z1:r.x1,c=side==='w'?r.x0+D/2:side==='e'?r.x1-D/2:side==='n'?r.z0+D/2:r.z1-D/2;
    const yaw=side==='w'?-Math.PI/2:side==='e'?Math.PI/2:side==='n'?Math.PI:0,o_={...o,yaw,side};
    for(let len=L;len>=min-1e-6;len-=0.3){const at=o.at??0.5,want=a+0.06+len/2+(b-a-0.12-len)*at,n=Math.ceil((b-a-len)/0.2);if(b-a-0.12<len)continue;
      for(let i=0;i<=2*n+1;i++){const q=want+(i&1?-1:1)*Math.ceil(i/2)*0.2;if(q-len/2<a+0.05||q+len/2>b-0.05)continue;
        const it=put(k,along?c:q,along?q:c,len,D,o_);if(it)return it}}
    return null};
  // out on the floor of a room, near (x,z); shifts a little if something is there
  const floor=(k,x,z,L,D,o={})=>{for(const [dx,dz] of [[0,0],[0.3,0],[-0.3,0],[0,0.3],[0,-0.3],[0.6,0],[-0.6,0],[0,0.6],[0,-0.6],[0.9,0.3],[-0.9,-0.3]]){const it=put(k,x+dx,z+dz,L,D,o);if(it)return it}return null};
  const lamp=(x,y,z,k=1)=>lamps.push([x,y,z,k]);
  // ---- the ways, kept clear ----
  // (a barber sells nothing over a counter: theirs is a short dresser)
  const barber=trade==='barber',zc=zA-1.35,cl=barber?1.5:clamp(Wf-2.3,2.2,tav?4.6:3.4),cx=sx>0?x1-cl/2:x0+cl/2;
  let fit=null;
  clearway(doorX-0.6,-iz,doorX+0.6,zc-0.35);   // in from the door
  clearway(Math.min(doorX,bdx,cx)-0.4,zc-1.15,Math.max(doorX,bdx,cx)+0.4,zc-0.36);   // along the counter
  if(back)clearway(bdx-0.55,zc-1.15,bdx+0.55,zA+T+1.0);
  for(const d of doors){if(d.from==='front'&&d.to==='back')continue;
    if(d.from==='back'){clearway(bdx-0.55,zA,bdx+0.55,d.z);clearway(Math.min(bdx,d.x)-0.55,d.z-0.55,Math.max(bdx,d.x)+0.55,d.z+0.55)}
    if(d.axis==='z'){clearway(d.x-1.0,d.z-0.55,d.x+1.0,d.z+0.55);if(d.from==='front')clearway(doorX,d.z-0.55,d.x,d.z+0.55)}
    else{clearway(d.x-0.55,d.z-1.0,d.x+0.55,d.z+1.0);if(d.from==='side'){const c=doors.find(q=>q.to==='side');clearway(c.x,c.z-0.55,d.x,c.z+0.55);clearway(d.x-0.55,c.z,d.x+0.55,d.z)}}}
  put(tav?'bar':'counter',cx,zc,cl,0.62,{anyway:true});
  const other=sx>0?'w':'e',same=sx>0?'e':'w';
  if(tav)put('kegs',cx,zA-0.34,cl-0.2,0.66,{anyway:true});else put('backshelf',cx,zA-0.2,cl,0.4,{anyway:true});
  spot('keep',cx,zc+0.66);
  spot('browse',cx+(tav?-0.6*sx:sx*0.3),zc-0.72,Math.PI);
  const mid=(x0+x1)/2,midZ=(-iz+zc-1.15)/2,halfL=doorX-x0,halfR=x1-doorX;
  const backR=R2('back'),sideR=R2('side'),storeR=R2('store');
  // the tall glass of a dressing room, against wall 'w' or 'e' of room r with its middle at z, the slate beside it toward the back
  const dressingGlass=(r,ws,z)=>{const into=ws==='w'?1:-1,wx=ws==='w'?r.x0:r.x1;
    fit=put('pier',wx+into*0.15,z,2.1,0.3,{yaw:ws==='w'?-Math.PI/2:Math.PI/2,side:ws,solid:false,glass:'long',panel:ws==='w'?1.05:-1.05,drape:true,room:r.id==='front'?undefined:r.id});
    put('dressrug',wx+into*1.05,z+0.35,1.5,1.7,{solid:false});lamp(wx+into*0.95,H-0.62,z+0.5,1.15);
    keep.push(rect(Math.min(wx,wx+into*1.5),z-0.6,Math.max(wx,wx+into*1.5),z+1.5));return into};
  // a clothier with no room beside: a curtained corner at the front of the shop, on whichever side is clear of the way in
  if(trade==='cloth'&&!sideR)for(const ws of [sx>0?'w':'e',sx>0?'e':'w']){
    const wx=ws==='w'?x0:x1,into=ws==='w'?1:-1;if(Math.abs(doorX-wx)<2.1||zc-1.3+iz<2.6)continue;
    dressingGlass(front,ws,-iz+0.75);put('cornercurtain',wx+into*0.75,-iz+2.38,1.5,0.1,{solid:false,yaw:into>0?0:Math.PI});break}
  if(tav){
    // the fire, the musician's corner, and tables either side of the way in
    const hs=sx>0?'e':'w',hz=wall('hearth',front,hs,0.68,2.2,1.6,{at:0.45,side:hs});
    const stx=sx>0?x0+1.05:x1-1.05,stz=-iz+1.05;
    if(Math.abs(stx-doorX)>1.7){put('stage',stx,stz,1.9,1.9,{solid:false,h:0.2,side:-sx});keep.push(rect(stx-0.95,-iz,stx+0.95,stz+0.95));spot('perform',stx,stz,Math.atan2(stx-doorX,stz)||0.001,0.2);
      spot('watch',stx+sx*1.5,stz+0.2,sx>0?Math.PI/2:-Math.PI/2)}
    let seats=0;const sit=(x,z,yaw,p=0.7)=>{if(R()<p&&seats<12){seats++;spot('drink',x,z,yaw)}};
    const round=(x,z)=>{if(!floor('round',x,z,0.8,0.8))return;const it=items[items.length-1];
      for(let k=0;k<4;k++){const a=k*Math.PI/2+(arr===2?0.6:0),px=it.x+Math.sin(a)*0.68,pz=it.z+Math.cos(a)*0.68;if((k%2&&R()<0.4)||!put('stool',px,pz,0.36,0.36))continue;sit(px,pz,a,0.55)}};
    const long=(x,z,len)=>{const it=floor('table',x,z,0.82,len);if(!it)return false;for(const b of [-1,1])if(put('bench',it.x+b*0.66,it.z,0.34,len))for(const q of len>2.2?[-0.3,0.3]:[0])sit(it.x+b*0.66,it.z+q*len,b*Math.PI/2,0.6);return true};
    const booth=(z)=>{const it=put('booth',sx>0?x0+0.78:x1-0.78,z,1.5,1.9);if(it)for(const q of [-1,1])sit(it.x,it.z+q*0.66,q>0?0:Math.PI,0.6)};
    if(arr===0){booth(-iz+3.3);booth(-iz+5.4)}
    const cols=[[x0+halfL/2-0.2,halfL],[x1-halfR/2+0.2,halfR]];
    cols.forEach(([tx,room],i)=>{if(room<1.9)return;const a=-iz+1.9,b=zc-1.55;
      if((i+arr)%3===0){if(!long(tx,(a+b)/2,Math.min(2.6,b-a)))round(tx,(a+b)/2)}
      else if((i+arr)%3===1){round(tx,a);round(tx,Math.max(a+1.7,b-0.2))}
      else{long(tx,a+0.7,1.6);round(tx,b)}});
    round((x0+x1)/2+(doorX>(x0+x1)/2?-1.55:1.55),-iz+Df*0.52);
    wall('casks',front,sx>0?'w':'e',0.7,1.3,1.1,{at:0.85});wall('woodpile',front,hs,0.45,1.0,0.7,{at:0.75});
    wall('pegs',front,'n',0.12,1.2,0.6,{solid:false,at:doorX>mid?0:1});wall('lute',front,sx>0?'w':'e',0.1,0.7,0.5,{solid:false,at:0.3});
    wall('trophies',front,'w',0.1,2.2,1.2,{solid:false,at:0.6});wall('trophies',front,'e',0.1,2.2,1.2,{solid:false,at:0.6,second:true});
    spot('keep',clamp(mid-halfL*0.3,x0+0.8,x1-0.8),zc-1.4,0.6,0,'servant','tray');
    if(hz)lamp(hz.x-sx*0.55,0.8,hz.z,2.0);
    lamp(mid,H-0.75,-iz+Df*0.3,1.2);lamp(mid,H-0.75,-iz+Df*0.66,1.0);lamp(cx,H-0.8,zA-0.9,0.7);
    for(const b of [-1,1]){const x=b*(doorW/2+1.05);if(Math.abs(x)+0.8<hw)put('outseat',x,-hd-0.48,1.5,0.62,{out:true,solid:true,anyway:true})}
  }else if(barber){
    // the chairs stand along the side wall that has no door, each facing its own glass; the customer of the house is nearer the windows,
    // and the other chair, with the slate beside its glass, is for whoever walks in (self/fitting.js hangs the live glass there)
    for(const [a,b] of windows)if(b<=x1+0.01&&a>=x0-0.01)put('window',(a+b)/2,-iz+0.2,b-a,0.3,{solid:false});
    const west=sideR?cs>0:other==='w',ws=west?'w':'e',wx=west?x0:x1,into=west?1:-1,face=west?Math.PI/2:-Math.PI/2,yaw=west?-Math.PI/2:Math.PI/2;
    const zc_=-iz+0.82,zp=-iz+2.22,end=zc-1.2;
    clearway(sx>0?x1:x0,zc-1.15,cx,zc-0.36);   // to the end of the short dresser
    // (the way in from the door must pass the chairs)
    if(Wf>=6&&Math.abs(doorX-wx)>=1.95&&zp+0.45<=end){
      const unit=(z,o)=>put('pier',wx+into*0.15,z,o.panel?2.1:1.3,0.3,{yaw,side:ws,solid:false,...o});
      // the panel is toward the back of the room: along the unit's own x, which runs to the back on the west wall
      unit(zc_,{panel:null});fit=unit(zp,{panel:west?1.05:-1.05,glass:'face'});
      const chair=z=>put('barberchair',wx+into*0.92,z,0.66,0.66,{yaw:face===Math.PI/2?Math.PI/2:-Math.PI/2,anyway:true});
      chair(zc_);chair(zp);
      spot('sit',wx+into*0.92,zc_,face,0.04);
      spot('keep',wx+into*1.5,zc_+0.34,Math.atan2(into*0.58,0.34),0,'keeper');
      lamp(wx+into*1.0,H-0.72,(zc_+zp)/2,1.25);
      put('clippings',wx+into*1.15,zc_+0.1,1.2,1.2,{solid:false});put('clippings',wx+into*1.1,zp+0.15,0.9,0.9,{solid:false,small:true});
    }
    // across the room: where one waits, the wash stand and the towels
    const os=west?'e':'w',bench=wall('waitbench',front,os,0.42,1.6,1.0,{at:0.35});
    if(bench)spot('browse',bench.x+(os==='w'?0.75:-0.75),bench.z,bench.yaw+Math.PI);
    wall('washstand',front,os,0.46,0.66,0.66,{at:0.95})||wall('washstand',front,'n',0.46,0.66,0.66,{at:os==='w'?0:1});
    wall('towelrail',front,os,0.36,0.95,0.95,{at:0.75})||wall('towelrail',front,'s',0.36,0.95,0.95,{at:0.5});
    for(const [s_,at] of [[os,0.2],[os,0.8],['s',0.5]])wall('highshelf',front,s_,0.26,1.3,0.7,{at});
    put('broom',bdx+(sx>0?-0.68:0.68),zA-0.12,0.3,0.2,{solid:false});
    lamp(cx,H-0.8,zc-0.2,0.9);lamp(mid,H-0.8,-iz+Df*0.3,0.8);
  }else{
    // shelves down the walls, a display in the window, something low and something tall out on the floor
    for(const [ws,side] of [[other,-sx],[same,sx]]){
      const style=(arr===1||trade==='cloth')&&ws===same?'rack':'shelf';   // (a clothier always has a rail of made clothes)
      const a=wall(style,front,ws,0.42,arr===2?2.4:3.6,1.0,{at:arr===2?0.15:0.4});
      if(a){spot('browse',a.x+(ws==='w'?0.75:-0.75),a.z,a.yaw+Math.PI);if(a.L>1.5)put('ladder',a.x+(ws==='w'?0.3:-0.3),a.z+a.L*0.28,0.5,0.5,{solid:false,yaw:a.yaw})}
      wall(arr===ws.length%3?'sacks':'crates',front,ws,0.6,1.1,0.6,{at:0.95});
    }
    for(const [a,b] of windows)if(b<=x1+0.01&&a>=x0-0.01)put('window',(a+b)/2,-iz+0.2,b-a,0.3,{solid:false});
    // the islands: by the arrangement
    for(const [room,c,dir] of [[halfL,x0+halfL/2-0.1,-1],[halfR,x1-halfR/2+0.1,1]]){if(room<1.6)continue;
      const wide=Math.min(1.0,room-1.5),span=zc-1.3+iz;
      if(arr===0){floor('island',c,midZ,Math.min(2.2,span-1.6),Math.max(0.6,wide),{yaw:Math.PI/2})||floor('island',c,midZ,1.1,0.65)}
      else if(arr===1){floor(dir===sx?'rack':'island',c,-iz+1.6,1.1,0.55);if(span>3.4)floor('island',c,midZ+1.0,1.0,0.6)}
      else{floor('barrels',c+dir*0.1,-iz+1.3,0.9,0.8);if(span>3.0)floor('island',c,midZ+0.8,1.3,0.7,{yaw:dir<0?0.0:Math.PI/2})}
    }
    // the trade's own thing, on the floor when there is no room behind
    if(!backR)wall('feature',front,other,0.9,1.6,1.1,{at:0.2});
    for(const [ws,at] of [['s',0],['s',1],[other,1],[same,1]])wall('highshelf',front,ws,0.26,1.4,0.7,{at});
    put('broom',bdx+(sx>0?-0.68:0.68),zA-0.12,0.3,0.2,{solid:false});put('basket',cx-sx*(cl/2-0.1),zc+0.9,0.55,0.45,{solid:false});
    spot('sweep',doorX+(doorX>0?-1:1)*(doorW/2+0.25),-hd-0.75,R()*0.8-0.4,0);
    lamp(cx,H-0.8,zc-0.2,1.0);lamp(mid,H-0.8,-iz+Df*0.33,0.9);
  }
  // ---- the rooms behind ----
  if(backR){const r=backR,w=r.x1-r.x0,m=(r.x0+r.x1)/2,mz=(r.z0+r.z1)/2,far=r.x1-bdx>bdx-r.x0?'e':'w',near=far==='e'?'w':'e',fx=far==='e'?1:-1;
    if(w>4.2&&r.z1-r.z0>=3.0&&!tav)put('stairs',r.x0+(far==='w'?0.48:w-0.48),r.z1-1.15,0.9,2.1);
    if(tav){
      const h=wall('hearth',r,'s',0.68,2.2,1.4,{at:far==='e'?0.8:0.2,big:true,side:'s'});
      const t=floor('dough',m+fx*0.3,mz-0.1,Math.min(1.7,w-2.4),0.8);
      wall('washtub',r,far,0.7,1.1,0.8,{at:0.3});wall('pantry',r,near,0.45,1.6,0.9,{at:0.9});wall('sacks',r,far,0.6,1.0,0.6,{at:0.95});
      put('beamhams',m,mz+0.4,w-1,0.3,{solid:false});
      if(h)spot('keep',h.x-fx*0.2,h.z-0.85,Math.PI,0,'townswoman');
      if(t)spot('keep',t.x,t.z-0.75,Math.PI,0,'keeper');
      if(h)lamp(h.x,0.9,h.z-0.8,1.6);
    }else{
      const wk=WORK[trade];
      let main=null;
      for(const [j,[k,L,D,where,o]] of wk.entries()){
        const it=where==='floor'?floor(k,m+fx*(arr===1?0.5:-0.1)*(j?-1:1),mz+(arr===2?0.3:-0.1)+(j>1?0.5:0),Math.min(L,w-1.9),D,o)||wall(k,r,far,D,L,L*0.6,o)
          :wall(k,r,where==='far'?far:where==='near'?near:'s',D,Math.min(L,w-1.4),Math.min(L,w-1.4)*0.55,{at:where==='back'?(arr===1?0.15:0.85):arr*0.35+j*0.1,...o});
        if(it&&!main&&o?.act)main=[it,o.act,o.who];
      }
      wall('crates',r,near,0.6,1.1,0.6,{at:1});
      if(main){const [it,act,who]=main,fz=-Math.cos(it.yaw),fxx=-Math.sin(it.yaw),off=it.D/2+0.42;spot(act,it.x+fxx*off,it.z+fz*off,it.yaw+Math.PI,0,who)}
      if(trade==='baker'||trade==='smith'||trade==='potter')lamp(m+fx*(w/2-1),1.0,r.z1-0.9,1.0);
    }
    wall('cupboard',r,near,0.45,1.3,0.8,{at:0.3})||wall('cupboard',r,'s',0.45,1.1,0.8,{at:0.5});
    for(const [ws,at] of [[near,0.6],[far,0.1],['s',0.55]])wall('wallshelf',r,ws,0.2,1.15,0.8,{solid:false,at});
    lamp(m,H-0.7,mz,0.9);
    put('backdoor',m-fx*0.2,r.z1-0.04,1.0,0.08,{solid:false});
    // what gathers round any workplace: shelves up the walls, things set down in the corners and by the work
    for(const [j,ws] of [far,near,'s','s'].entries())wall('highshelf',r,ws,0.26,1.5,0.7,{at:j*0.3});
    wall(tav?'barrels':'barrels',r,near,0.6,0.9,0.7,{at:0.6});wall('sacks',r,far,0.55,0.9,0.6,{at:0});
    if(tav){const t=floor('round',m-fx*1.6,mz+0.3,0.8,0.8);if(t)put('stool',t.x,t.z+0.68,0.36,0.36)}
    else floor('stool',m-fx*0.9,mz-0.5,0.36,0.36);
    put('litter',m+fx*0.2,mz,Math.min(2.4,w-1),Math.min(1.8,r.z1-r.z0-1),{solid:false});
  }
  if(storeR){const r=storeR,m=(r.x0+r.x1)/2,mz=(r.z0+r.z1)/2;
    for(const [j,ws] of ['s','e','w'].entries()){wall(tav?(j===2?'casks':'caskrack'):(j+arr)%2?'crates':'shelf',r,ws,tav?0.7:0.5,2.4,0.9,{at:0.7});if(!tav)wall('sacks',r,ws,0.55,0.9,0.6,{at:0})}
    if(tav)put('hatch',m,mz,1.0,1.0,{solid:false});else floor('heap',m,mz+0.3,0.9,0.8);
    lamp(m,H-0.7,mz,0.6);
  }
  if(sideR){const r=sideR,m=(r.x0+r.x1)/2,out=r.x0>x1?'e':'w',mz=(r.z0+r.z1)/2;
    if(tav){
      const t=floor('round',m+(out==='e'?0.3:-0.3),mz-0.4,0.8,0.8);
      if(t)for(let k=0;k<4;k++){const a=k*Math.PI/2,px=t.x+Math.sin(a)*0.68,pz=t.z+Math.cos(a)*0.68;if(put('stool',px,pz,0.36,0.36)&&R()<0.5)spot('drink',px,pz,a)}
      wall('settle',r,'s',0.55,2.0,1.1);wall('settle',r,out,0.55,1.8,1.1,{at:0.8});wall('trophies',r,out,0.1,1.6,1.0,{solid:false,at:0.2});
      wall('cupboard',r,'n',0.45,1.3,0.8,{at:out==='e'?1:0})||wall('casks',r,'n',0.7,1.3,1.1,{at:0.5});
      for(const [ws,at,what] of [['s',0.1,'painting'],['s',0.9,'mirror'],['n',0.5,'pegs'],[out,0.5,'shelf']])wall('hangings',r,ws,0.1,1.1,0.8,{solid:false,at,what});
      {const t2=floor('round',m-(out==='e'?0.5:-0.5),mz+1.0,0.8,0.8);if(t2){put('stool',t2.x,t2.z-0.66,0.36,0.36);put('stool',t2.x+0.66,t2.z,0.36,0.36)}}
      put('rug',m,mz-0.4,1.9,2.2,{solid:false});
      const d=doors.find(q=>q.to==='side');put('curtain',d.x,d.z,0.2,DOOR_W,{solid:false});
    }else if(r.use==='dressing'){
      const into=dressingGlass(r,out,clamp(cdz-0.35,r.z0+0.85,r.z1-1.75)),inner=out==='e'?'w':'e',d=doors.find(q=>q.to==='side');
      put('dresscurtain',d.x-into*(T/2+0.07),d.z,0.2,DOOR_W+0.4,{solid:false});
      for(const [a,b] of windows)if(a>=r.x0-0.01&&b<=r.x1+0.01)put('winshade',(a+b)/2,r.z0+0.09,b-a+0.3,0.16,{solid:false,yaw:Math.PI});
      wall('hooks',r,inner,0.2,1.3,0.7,{solid:false,at:0.95});
      wall('waitbench',r,'s',0.4,1.1,0.8,{at:out==='e'?1:0});
      wall('folded',r,out,0.45,0.9,0.6,{at:1})||wall('folded',r,'s',0.45,0.8,0.6,{at:out==='e'?0:1});
      put('stool',(r.x0+r.x1)/2-into*(Ws/2-0.35),r.z0+0.42,0.36,0.36);
    }else if(r.use==='office'){
      const desk=wall('desk',r,out,0.7,1.4,1.0,{at:0.7});wall('shelf',r,'s',0.4,1.8,0.9);wall('chest',r,'n',0.5,1.0,0.7,{at:out==='e'?1:0});
      if(desk)spot('read',desk.x+(out==='e'?-0.75:0.75),desk.z,out==='e'?-Math.PI/2:Math.PI/2,0,'keeper');
    }else if(r.use==='bed'){
      wall('bed',r,out,1.0,2.0,1.6,{at:0.9});wall('chest',r,'s',0.5,1.0,0.6,{at:out==='e'?0:1});wall('washtub',r,'n',0.5,0.8,0.6,{at:out==='e'?1:0});put('rug',m,mz,1.4,1.8,{solid:false});
    }else{wall('shelf',r,out,0.45,2.4,0.9);wall('cupboard',r,'n',0.45,1.3,0.8,{at:0.5});wall('wallshelf',r,'s',0.2,1.15,0.8,{solid:false,at:0.3});wall('barrels',r,out,0.6,0.9,0.7,{at:1});wall('crates',r,'s',0.6,1.4,0.7);wall('sacks',r,'n',0.55,1.0,0.6,{at:out==='e'?1:0})}
    if(trade==='books'){wall('nook',r,'n',0.8,1.2,0.9,{at:out==='e'?1:0})}
    lamp(m,H-0.75,mz,0.7);
  }
  // a clothier shows made clothes on two dressed forms, set down last round everything else: by the windows if there is room, clear of where people stand
  if(trade==='cloth'){
    const want=[];for(let x=x0+0.32;x<=x1-0.32;x+=0.2)for(let z=-iz+0.4;z<=zc-1.45;z+=0.2)want.push([x,z,(z+iz)*1.3+Math.abs(Math.abs(x-doorX)-1.25)]);
    const got=[];for(const [x,z] of want.sort((a,b)=>a[2]-b[2])){if(got.length>=2)break;
      if(spots.some(q=>Math.hypot(q.x-x,q.z-z)<0.7)||got.some(q=>Math.hypot(q.x-x,q.z-z)<0.9))continue;
      const it=put('mannequin',x,z,0.46,0.46,{yaw:Math.PI+(x<doorX?0.4:-0.4),variant:got.length});if(it)got.push(it)}
  }
  if(trade==='books'&&!sideR){const n=wall('nook',front,other,0.8,1.2,0.9,{at:1});if(n)spot('read',n.x+(other==='w'?0.6:-0.6),n.z,other==='w'?Math.PI/2:-Math.PI/2)}
  p={s,tav,arr,hw,hd,ix,iz,H,sx,doorW,doorX,windows,blind,sill:tav?0.82:0.92,head:Math.min(2.45,H-0.55),rooms,doors,items,spots,lamps,wares,keep,zc,cx,cl,zA,bdx,fit};
  cache.set(s,p);return p;
}
// what each trade's workroom holds: [kind, length, depth, against 'back'|'far'|'near' wall or out on the 'floor', options]
const WORK={
  baker:[['oven',1.6,0.75,'back'],['trough',1.5,0.65,'floor',{act:'keep',who:'keeper'}],['cooling',1.6,0.55,'far'],['sacks',1.3,0.6,'near']],
  butcher:[['coldrack',2.2,0.55,'back'],['block',0.9,0.7,'floor',{act:'hammer',who:'keeper'}],['coldrack',1.6,0.55,'far'],['barrels',1.0,0.8,'near']],
  fish:[['smokerack',1.8,0.6,'back'],['icetubs',1.6,0.75,'floor',{act:'mend',who:'townswoman'}],['barrels',1.2,0.7,'far'],['nets',1.4,0.3,'near',{solid:false}]],
  cloth:[['loom',1.6,1.0,'far',{act:'mend',who:'townswoman'}],['cutting',1.8,0.9,'floor'],['dyetubs',1.7,0.75,'back'],['shelf',1.6,0.42,'near']],
  potter:[['kiln',1.5,0.9,'back'],['wheel',0.9,0.9,'floor',{act:'mend',who:'keeper'}],['drying',1.8,0.45,'far'],['clay',1.0,0.7,'near']],
  books:[['press',1.1,0.9,'far',{act:'keep',who:'keeper'}],['binding',1.7,0.8,'floor'],['shelf',2.0,0.42,'back'],['drylines',1.8,0.3,'near',{solid:false}]],
  smith:[['forge',1.6,0.75,'back'],['anvil',0.8,0.5,'floor',{act:'hammer',who:'smith'}],['quench',0.9,0.7,'far'],['weapons',1.8,0.4,'near']],
  lanterns:[['glassbench',1.8,0.75,'far',{act:'mend',who:'keeper'}],['faddras',1.3,0.8,'back'],['binding',1.4,0.8,'floor'],['shelf',1.6,0.42,'near']],
  apothecary:[['still',1.6,0.75,'back'],['mortar',1.3,0.75,'floor',{act:'keep',who:'townswoman'}],['herbrack',1.8,0.4,'far'],['shelf',1.8,0.42,'near']],
  wine:[['caskrack',2.4,0.75,'back'],['caskrack',2.0,0.75,'far'],['barrels',0.9,0.8,'floor',{act:'mend',who:'keeper'}],['hatch',1.0,1.0,'floor',{solid:false}]],
  jewels:[['jewelbench',1.4,0.7,'back',{act:'mend',who:'keeper'}],['strongbox',0.9,0.6,'far'],['desk',1.2,0.6,'near']],
  armor:[['polisher',0.9,0.7,'far',{act:'mend',who:'smith'}],['stands',2.2,0.6,'back'],['anvil',0.8,0.5,'floor'],['weapons',1.6,0.4,'near']],
  rope:[['spinwheel',0.9,0.8,'far',{act:'mend',who:'townswoman'}],['ropewalk',2.8,0.45,'back'],['coils',1.0,0.8,'floor'],['coils',1.2,0.7,'near']],
  secondhand:[['heap',1.8,1.0,'back'],['heap',1.0,0.9,'floor',{act:'mend',who:'keeper'}],['heap',1.6,0.8,'far'],['shelf',1.6,0.42,'near']],
  general:[['heap',1.8,1.0,'back'],['heap',1.0,0.9,'floor',{act:'mend',who:'keeper'}],['caskrack',1.8,0.75,'far'],['shelf',1.6,0.42,'near']],
  barber:[['washtub',1.1,0.8,'far',{act:'mend',who:'townswoman'}],['towelrail',1.0,0.36,'back'],['shelf',1.6,0.42,'near'],['washstand',0.66,0.46,'near']],
  flowers:[['potting',1.8,0.75,'back',{act:'mend',who:'townswoman'}],['buckets',1.6,0.7,'far'],['potting',1.0,0.65,'floor'],['herbrack',1.4,0.4,'near']],
};

// the walls and closed-off parts inside, as boxes: everything that is neither a room nor a doorway
export function storeBlocks(p){
  const open=[...p.rooms,...p.doors],cut=(k,lim)=>[...new Set([-lim,lim,...open.flatMap(r=>[r[k+'0'],r[k+'1']]).map(v=>+clamp(v,-lim,lim).toFixed(3))])].sort((a,b)=>a-b);
  const X=cut('x',p.ix),Z=cut('z',p.iz),out=[];
  for(let j=0;j<Z.length-1;j++){let run=null;const z=(Z[j]+Z[j+1])/2;
    for(let i=0;i<X.length-1;i++){const x=(X[i]+X[i+1])/2;
      if(Z[j+1]-Z[j]<0.03||open.some(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)){run=null;continue}
      if(run)run.x1=X[i+1];else out.push(run=rect(X[i],Z[j],X[i+1],Z[j+1]))}}
  return out;
}

// what the plan needs: walls and furniture to bump into, the floor and the doorstep to stand on, and where the people are
export function layoutStores(stores,{heightAt}){
  const solids=[],decks=[],spots=[];
  for(const s of stores){
    const p=storePlan(s),{hw,hd,doorX,doorW}=p,F=s.floorY,top=F+3;
    const solid=(lx,lz,w,d,t=top)=>{const [x,z]=storeToWorld(s,lx,lz);solids.push({x,z,yaw:s.yaw,w,d,top:t})};
    for(const q of [-1,1])solid(q*(hw-WALL_T/2),0,WALL_T,s.d);
    solid(0,hd-WALL_T/2,s.w,WALL_T);
    // the front, either side of the door, with its ledges
    for(const [a,b] of [[-hw,doorX-doorW/2],[doorX+doorW/2,hw]])if(b-a>0.05)solid((a+b)/2,-hd+(WALL_T-0.14)/2,b-a,WALL_T+0.14);
    for(const b of storeBlocks(p))if(b.x1-b.x0>0.02)solid((b.x0+b.x1)/2,(b.z0+b.z1)/2,b.x1-b.x0,b.z1-b.z0);
    for(const it of p.items)if(it.solid)solid(it.x,it.z,it.w,it.d,F+(it.out?0.9:2.2));
    const deck=(lx,lz,w,d,y0,y1)=>{const [x,z]=storeToWorld(s,lx,lz);decks.push({kind:'storefloor',x,z,yaw:s.yaw,w,d,y0,y1,rail:false})};
    deck(0,0,s.w,s.d,F,F);
    const [ax,az]=storeToWorld(s,doorX,-hd-0.7),low=Math.min(F,heightAt(ax,az));
    deck(doorX,-hd-0.35,doorW+0.3,0.7,low,F);
    for(const it of p.items)if(it.k==='stage')deck(it.x,it.z,it.w,it.d,F+it.h,F+it.h);
    p.spots.forEach((q,i)=>{const [x,z]=storeToWorld(s,q.x,q.z),out=Math.abs(q.z)>hd;
      spots.push({kind:'spot',act:q.act,x,y:out?heightAt(x,z):F+q.y,z,yaw:s.yaw+q.yaw,seed:(s.seed*13.7+i*0.37)%1,who:q.who,carry:q.carry,store:true})});
  }
  return {solids,decks,spots};
}

export function storeQueries(P){
  const by=new Map();
  for(const s of P.stores||[]){const r=Math.hypot(s.w,s.d)/2;
    for(let i=Math.floor((s.x-r)/32);i<=Math.floor((s.x+r)/32);i++)for(let j=Math.floor((s.z-r)/32);j<=Math.floor((s.z+r)/32);j++){const k=i*4096+j;(by.get(k)||by.set(k,[]).get(k)).push(s)}}
  P.storeAt=(x,z)=>{for(const s of by.get(Math.floor(x/32)*4096+Math.floor(z/32))||[]){const [lx,lz]=storeLocal(s,x,z);if(Math.abs(lx)<s.w/2&&Math.abs(lz)<s.d/2)return s}return null};
  return P;
}
