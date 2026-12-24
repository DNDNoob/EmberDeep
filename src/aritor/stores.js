// The shops and taverns one can walk into (docs/aritor.md "Stores"). Pure: the plan's worker, the walk, the drawing and the tests all read the
// same floor plan here. A store record (made by plan.js) is {lot,kind:'shop'|'tavern',trade,x,z,y,yaw,w,d,floors,style,district,seed,chunk,
// floorY}: front at local -z, y the lot's ground, floorY the floor inside (world height).
//   storePlan(s) -> the floor plan in the store's frame      layoutStores(stores,{heightAt}) -> {solids,decks,spots}
//   storeTop(s)  -> world height where the upper floors start (houses draw the store's house only from here up)
//   storeQueries(P) adds P.storeAt(x,z) -> the store whose footprint holds the point, or null
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

export const TRADES=['baker','butcher','fish','cloth','potter','books','smith','lanterns','apothecary','wine','jewels','armor','rope','secondhand','flowers'];
export const WALL_T=0.24,STOREY=3.3;
export const storeTop=s=>s.y+STOREY*(s.floorY-s.y>0.65?2:1);
export const storeToWorld=(s,lx,lz)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw);return [s.x+lx*c+lz*n,s.z-lx*n+lz*c]};
export const storeLocal=(s,x,z)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;return [dx*c-dz*n,dx*n+dz*c]};
// which of eight "rooms" a store is, so that its lamps light it and not its neighbor through the wall; taverns are 5..8
export const roomId=s=>1+((Math.abs(Math.round(s.x*0.19)+Math.round(s.z*0.23)*2))%4)+(s.kind==='tavern'?4:0);

const cache=new WeakMap();
export function storePlan(s){
  let p=cache.get(s);if(p)return p;
  const R=mulberry32(((s.seed*4294967296)>>>0)^0x57a11),tav=s.kind==='tavern';
  const hw=s.w/2,hd=s.d/2,ix=hw-WALL_T,iz=hd-WALL_T,H=Math.min(3.25,storeTop(s)-s.floorY);   // the ceiling over the floor
  const sx=R()<0.5?-1:1;   // the side the counter stands against; the stair is on the other
  const doorW=tav?1.8:1.55,dr=R();
  // a shop's door is in the middle or well to one side (away from the counter's middle does not matter: the way in runs straight back)
  const doorX=tav||dr<0.45||ix<3?0:(dr<0.72?-1:1)*(ix-doorW/2-0.55);
  const windows=[];
  for(const [a,b] of [[-ix,doorX-doorW/2],[doorX+doorW/2,ix]])if(b-a>1.35){
    const n=b-a>4.6?2:1,L=(b-a)/n;for(let i=0;i<n;i++)windows.push([a+i*L+0.3,a+(i+1)*L-0.3])}
  const items=[],spots=[],lamps=[],wares=[];
  const item=(k,x,z,w,d,o={})=>{const it={k,x,z,w,d,yaw:0,solid:true,...o};items.push(it);return it};
  const spot=(act,x,z,yaw=0,y=0,who)=>spots.push({act,x,z,yaw,y,who});
  const zc=iz-1.65,cl=clamp(2*ix-2.6,2.4,tav?4.6:3.6),cx=sx*(ix-cl/2);
  item(tav?'bar':'counter',cx,zc,cl,0.62);
  // the stair to a shut door upstairs, and the back door beside it
  item('stairs',-sx*(ix-0.48),iz-1.3,0.96,2.6,{side:-sx});
  item('backdoor',-sx*Math.max(0,ix-1.75),iz-0.04,1.0,0.08,{solid:false});
  const forge=s.trade==='smith'&&!tav,oven=s.trade==='baker'&&!tav;
  if(tav){
    item('kegs',cx,iz-0.34,cl-0.2,0.66);
    spot('keep',cx,zc+0.66);spot('browse',cx-0.6*sx,zc-0.72,Math.PI);
    const hz=clamp(-0.4,-iz+2.2,zc-1.7);
    item('hearth',sx*(ix-0.34),hz,0.68,2.2,{side:sx});
    // the musician's corner, a hand's height up, by the front window away from the fire
    const stx=-sx*(ix-1.0),stz=-iz+1.0;item('stage',stx,stz,2.0,2.0,{solid:false,h:0.2,side:-sx});
    spot('perform',stx,stz,Math.atan2(stx,stz+0.0)||0.001,0.2);
    // the floor between the door and the bar stays clear; each house fills the rest its own way
    const z0=-iz+2.35,z1=zc-1.05,mix=(R()*3)|0;
    let seats=0;const sit=(x,z,yaw,p=0.75)=>{if(R()<p&&seats<14){seats++;spot('drink',x,z,yaw)}};
    // round tables keep their stools well off the bar
    const round=(x,z)=>{z=Math.max(-iz+1.5,Math.min(z,zc-2.15));item('round',x,z,0.8,0.8);for(let k=0;k<4;k++){const a=k*Math.PI/2;if(k%2&&R()<0.45)continue;const px=x+Math.sin(a)*0.68,pz=z+Math.cos(a)*0.68;item('stool',px,pz,0.36,0.36);sit(px,pz,a,0.55)}};
    // high-backed booths down the wall away from the fire
    const booths=[];if(ix>=3.6){for(let z=-iz+3.15;z+0.95<=iz-2.8&&booths.length<3;z+=2.05){booths.push(z);const x=-sx*(ix-0.78);item('booth',x,z,1.5,1.9);for(const q of [-1,1])sit(x,z+q*0.66,q>0?0:Math.PI,0.6)}}
    const long=(tx,tz,tl)=>{item('table',tx,tz,0.82,tl);
      for(const b of [-1,1]){item('bench',tx+b*0.66,tz,0.34,tl);for(const q of tl>2.2?[-0.3,0.3]:[0])sit(tx+b*0.66,tz+q*tl,b*Math.PI/2)}};
    // columns of tables both sides of the way in: [x, what stands there]
    const cols=[];
    for(const q of [-sx,sx]){const lim=q===sx?ix-1.55:booths.length?ix-2.45:ix-0.95;for(let x=1.65;x<=lim+0.05;x+=2.25)cols.push(q*x)}
    if(!cols.length)cols.push(-sx*clamp(ix-1.15,1.55,2.6));
    const span=z1-z0,two=span>5.2;
    cols.forEach((tx,i)=>{const kind=(i+mix)%3;
      if(two){const mid=(z0+z1)/2,a=(mid-0.55)-z0,b=z1-(mid+0.55);
        if(kind===0){long(tx,z0+a/2,Math.min(a,2.6));round(tx,mid+0.55+b/2)}else{round(tx,z0+0.7);long(tx,z1-Math.min(b,2.6)/2,Math.min(b,2.6))}
        if(i%2===0)item('screen',tx,mid,1.7,0.14)}
      else if(kind===2&&cols.length>1){round(tx,z0+0.55);if(span>3.3)round(tx,z1-0.6)}
      else{const tl=clamp(span,1.6,3.0);long(tx,(z0+z1)/2,tl)}
    });
    if(ix<3.9)round(sx*(ix-0.75),-iz+1.15);
    else{item('casks',sx*(ix-0.75),-iz+0.5,1.3,0.7);const h2=hz>-iz+4.4?hz-3.0:hz+3.0;
      // a big room has a second fire
      if(iz>=5.2&&h2>-iz+2.1&&h2<iz-2.0)item('hearth',sx*(ix-0.34),h2,0.68,2.2,{side:sx})}
    spot('watch',stx+sx*1.7,stz+0.3,sx>0?Math.PI/2:-Math.PI/2);spot('watch',stx+sx*1.5,stz+1.1,sx>0?1.2:-1.2);
    if(!booths.length)item('game',-sx*(ix-0.04),clamp(0.6,-iz+2,iz-3.2),0.08,0.9,{solid:false,side:-sx});
    lamps.push([sx*(ix-0.9),0.8,hz,2.2],...items.filter(q=>q.k==='hearth').slice(1).map(q=>[sx*(ix-0.9),0.8,q.z,1.6]),[0,H-0.75,-iz*0.35,1.3],[0,H-0.75,iz*0.25,1.1],[cx,H-0.8,iz-0.9,0.8]);
    // benches and a barrel table outside by the door
    for(const b of [-1,1]){const x=b*(doorW/2+1.05);if(Math.abs(x)+0.8<hw)item('outseat',x,-hd-0.48,1.5,0.62,{out:true})}
  }else{
    spot('keep',cx,zc+0.66);
    spot('browse',cx+sx*0.3,zc-0.75,Math.PI);
    if(oven)item('oven',sx*(ix-0.8),iz-0.36,1.6,0.72,{side:sx});
    else if(forge)item('forge',sx*(ix-0.8),iz-0.36,1.6,0.72,{side:sx});
    else item('backshelf',cx,iz-0.2,cl,0.4);
    // goods along both side walls
    for(const q of [-1,1]){const a=-iz+0.45,b=q===sx?zc-0.75:Math.min(zc-0.3,iz-2.85);
      if(b-a>1.2){item('shelf',q*(ix-0.21),(a+b)/2,0.42,b-a,{side:q});if(R()<0.6)spot('browse',q*(ix-0.95),a+(b-a)*(0.3+R()*0.4),q>0?-Math.PI/2:Math.PI/2)}}
    // the thing that is this trade's own, on the floor
    const away=doorX?-Math.sign(doorX):-sx,fx=away*(ix-1.12),fz=clamp(-iz+2.0,-iz+1.4,zc-1.8);
    if(Math.abs(fx-doorX)>=1.2){
      item('feature',fx,fz,1.2,0.82,{side:away});
      if(forge)spot('hammer',fx-away*0.0,fz+0.75,0);
    }
    if(forge&&Math.abs(fx-doorX)<1.2)spot('hammer',sx*(ix-1.0),zc+0.66,Math.PI);
    // a wide shop has more out on the floor, clear of the way in and of its own thing
    for(let x=-ix+2.3;x<=ix-2.3;x+=2.5)for(let z=-iz+2.0;z<=zc-2.0;z+=2.4){
      if(items.filter(q=>q.k==='stand').length>=4||Math.abs(x-doorX)<1.4||items.some(q=>q.k==='feature'&&Math.hypot(q.x-x,q.z-z)<2))continue;item('stand',x,z,1.2,0.75)}
    spot('sweep',doorX+(doorX>0?-1:1)*(doorW/2+0.25),-hd-0.75,R()*0.8-0.4,0);
    lamps.push([cx,H-0.8,zc-0.2,1.0],[0,H-0.8,-iz*0.4,0.7]);
    if(ix>4.8)for(const q of [-1,1])lamps.push([q*ix*0.6,H-0.8,iz*0.2,0.9]);
    if(oven||forge)lamps.push([sx*(ix-0.8),1.0,iz-1.0,1.1]);
  }
  p={s,tav,hw,hd,ix,iz,H,sx,doorW,doorX,windows,sill:tav?0.82:0.92,head:Math.min(2.45,H-0.55),items,spots,lamps,wares,zc,cx,cl};
  cache.set(s,p);return p;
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
    for(const it of p.items)if(it.solid)solid(it.x,it.z,it.w,it.d,F+(it.out?0.9:2.2));
    const deck=(lx,lz,w,d,y0,y1)=>{const [x,z]=storeToWorld(s,lx,lz);decks.push({kind:'storefloor',x,z,yaw:s.yaw,w,d,y0,y1,rail:false})};
    deck(0,0,s.w,s.d,F,F);
    const [ax,az]=storeToWorld(s,doorX,-hd-0.7),low=Math.min(F,heightAt(ax,az));
    deck(doorX,-hd-0.35,doorW+0.3,0.7,low,F);
    for(const it of p.items)if(it.k==='stage')deck(it.x,it.z,it.w,it.d,F+it.h,F+it.h);
    p.spots.forEach((q,i)=>{const [x,z]=storeToWorld(s,q.x,q.z),out=Math.abs(q.z)>hd;
      spots.push({kind:'spot',act:q.act,x,y:out?heightAt(x,z):F+q.y,z,yaw:s.yaw+q.yaw,seed:(s.seed*13.7+i*0.37)%1,who:q.who,store:true})});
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
