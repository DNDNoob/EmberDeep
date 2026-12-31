// Where the town's high ground comes down to a quay in one drop, a built wall holds it: bays between buttresses, a walk along the top behind a
// parapet, and a stair from the quay up to the town. The walk is never lower than the ground behind it and goes down to it over a sloped apron;
// past a free end it runs on as a shoulder until the bank has come up, and where two walls turn a corner the wedge between them is floored.
// One place for its shape: the plan cuts the land back behind it and lays its solids and decks, stonework.js draws the same numbers. Pure.
// Frame: x along the wall, -z out over the quay, y 0 the lake.
import {N,CELL,WORLD} from './config.js';
import {clamp} from '../lib/math.js';

export const FACE=-.6,BACK=6.4,LEAN=.075,APRON=1.3,STAIR={w:2,out:2.5};   // the foot of the face, the back of the walk, how far the face leans back a meter, the slope down behind
const toW=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};

// a packed list less the records that stand where `gone` says
const without=(T,n,gone)=>{const out=new Float32Array(T.length),p={x:0,z:0};let m=0;for(let i=0;i<T.length;i+=n){p.x=T[i];p.z=T[i+2];if(gone(p))continue;for(let k=0;k<n;k++)out[m++]=T[i+k]}return out.slice(0,m)};

// a walker may step up onto a slab: its solid stops short of the top by more than walk.js's STEP less the height it ignores
const UNDER=.35;
const floor=(P,o,x0,x1,z0,z1,top,y1=top)=>{const [x,z]=toW(o,(x0+x1)/2,(z0+z1)/2);P.decks.push({x,z,yaw:o.yaw,w:x1-x0+.02,d:z1-z0,y0:top,y1,rail:false,kind:'quaywalk'})};
const mass=(P,o,x0,x1,z0,z1,top)=>{const [x,z]=toW(o,(x0+x1)/2,(z0+z1)/2);P.solids.push({x,z,yaw:o.yaw,w:x1-x0,d:z1-z0,top:top-UNDER})};
// one length of walk with what carries it; `foot` is the ground the apron comes down to
function slab(P,o,heightAt,B){
  let low=1e9;for(const t of [0,.25,.5,.75,1])for(const z of [BACK+.6,BACK+APRON])low=Math.min(low,heightAt(...toW(o,B.x0+(B.x1-B.x0)*t,z)));
  B.foot=Math.min(B.top,low-.08);
  mass(P,o,B.x0,B.x1,FACE,BACK,B.top);floor(P,o,B.x0,B.x1,FACE,BACK,B.top);floor(P,o,B.x0,B.x1,BACK,BACK+APRON,B.top,B.foot);
}

// P.quayWalls [{x,z,yaw,w,y,bays:[{x0,x1,top,foot}],ends:[shoulder {x0,x1,top,foot,side}],stair:{x0,x1,dir,top}|null,corner?}]; only after
// everything that reads the land with dice in hand
export function quayWalls(P,{heightAt,height,occupied}){
  const out=P.quayWalls=[];
  for(const q of P.places){if(q.id!=='quay'||q.pier)continue;
    const o={x:q.x,z:q.z,yaw:q.yaw+Math.PI,y:q.y},n=Math.max(1,Math.round(q.w/5.6)),bays=[];
    for(let i=0;i<n;i++){const x0=-q.w/2+q.w*i/n,x1=x0+q.w/n;let top=0,lo=1e9,busy=false;
      for(const t of [.1,.5,.9])for(const z of [3.4,4.8,BACK-.1]){const [x,w]=toW(o,x0+(x1-x0)*t,z),h=heightAt(x,w);if(z>4)top+=h/6;lo=Math.min(lo,h);if(occupied(x,w))busy=true}
      if(!busy&&top>q.y+2.2&&lo>q.y+1.4)bays.push({x0,x1,top})}
    if(!bays.length)continue;
    // the walk clears the highest ground under its back, so none of it comes through
    for(const B of bays)for(const t of [0,.25,.5,.75,1])for(const z of [4.8,BACK])B.top=Math.max(B.top,heightAt(...toW(o,B.x0+(B.x1-B.x0)*t,z))+.08);
    // one step between bays at most (only ever raised, to stay clear of the ground)
    for(let i=1;i<bays.length;i++)bays[i].top=Math.max(bays[i].top,bays[i-1].top-.4);
    for(let i=bays.length-1;i--;)bays[i].top=Math.max(bays[i].top,bays[i+1].top-.4);
    // a stair along the face where there are bays enough for it, up toward the higher end
    let stair=null;const a=bays[0],b=bays.at(-1);
    if(bays.length>3&&b.x1-a.x0>18){const dir=b.top>=a.top?1:-1,end=dir>0?bays.length-2:1,top=bays[end].top,mid=(bays[end].x0+bays[end].x1)/2,run=Math.min((top-q.y)*1.55,dir>0?mid-1.2-a.x0-1:b.x1-mid-2.2);
      if((top-q.y)/run<.95)stair={dir,top,at:mid,x0:mid-dir*(1.1+run),x1:mid-dir*1.1}}
    const wings=[];for(const side of [-1,1]){const e=side<0?a:b,X=side<0?e.x0:e.x1;if(Math.abs(X)<q.w/2-.5)continue;const segs=[];
      for(let z1=FACE+.1;z1>-6;z1-=2){let h=0;for(const u of [1.2,2.2])for(const v of [.3,1,1.7])h=Math.max(h,heightAt(...toW(o,X+side*u,z1-v)));if(h<q.y+.5)break;segs.push({z0:z1-2,z1,top:Math.min(h+.25,(segs.at(-1)?.top??e.top+.9)-.15)})}
      if(segs.length)wings.push({x:X,side,segs})}
    const wall={...o,w:q.w,bays,ends:[],stair,wings};out.push(wall);q.wall=true;
    // the land is cut back to the wall's own back
    const R=q.w/2+BACK+4,i0=Math.max(0,(q.x-R-WORLD.x0)/CELL|0),i1=Math.min(N-1,(q.x+R-WORLD.x0)/CELL|0),j0=Math.max(0,(q.z-R-WORLD.z0)/CELL|0),j1=Math.min(N-1,(q.z+R-WORLD.z0)/CELL|0),c=Math.cos(o.yaw),s=Math.sin(o.yaw);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=WORLD.x0+(i+.5)*CELL-o.x,dz=WORLD.z0+(j+.5)*CELL-o.z,lx=dx*c-dz*s,lz=dx*s+dz*c,k=j*N+i;
      if(lz<1.4&&lz>-7&&lx>a.x0-1&&lx<b.x1+1&&height[k]>1)height[k]=1}
  }
  corners(P,out);
  for(const W of out){const {bays,ends,stair,wings}=W,o={x:W.x,z:W.z,yaw:W.yaw,y:W.y},a=bays[0],b=bays.at(-1),c=Math.cos(o.yaw),s=Math.sin(o.yaw);
    // past a free end the walk runs on, a meter at a time, until the bank stands nearly as high as it does
    for(const side of [-1,1]){if(W.shut?.includes(side))continue;const e=side<0?a:b,X=side<0?e.x0:e.x1,at=d=>toW(o,X+side*d,1);
      let d=0;while(d<6&&heightAt(...at(d))<e.top-.8&&!occupied(...at(d+1)))d++;
      if(!d)continue;
      // (a step up where the bank under the shoulder stands higher than the bay, so that it does not come through)
      let top=e.top;for(let u=0;u<=d;u++)for(const z of [2,3,4.8,BACK])top=Math.max(top,heightAt(...toW(o,X+side*u,z))+.08);
      ends.push({x0:Math.min(X,X+side*d),x1:Math.max(X,X+side*d),top:Math.min(top,e.top+.45),side})}
    for(const B of [...bays,...ends]){slab(P,o,heightAt,B);
      const gap=stair&&stair.at>B.x0&&stair.at<B.x1,rail=(x0,x1)=>{if(x1-x0<.1)return;const [u,v]=toW(o,(x0+x1)/2,FACE+(B.top-o.y)*LEAN+.25);P.solids.push({x:u,z:v,yaw:o.yaw,w:x1-x0,d:.5,top:B.top+1.05,bot:B.top-.3})};
      if(gap){rail(B.x0,stair.at-1.05);rail(stair.at+1.05,B.x1)}else rail(B.x0,B.x1);
    }
    for(const g of wings)for(const e of g.segs){const [x,z]=toW(o,g.x+g.side*.5,(e.z0+e.z1)/2);P.solids.push({x,z,yaw:o.yaw,w:1.1,d:e.z1-e.z0,top:e.top+.2})}
    if(stair){const zc=FACE-STAIR.w/2-.1+.45,m=(stair.x0+stair.x1)/2,[x,z]=toW(o,m,zc),run=Math.abs(stair.x1-stair.x0);
      P.decks.push({x,z,yaw:o.yaw+stair.dir*Math.PI/2,w:STAIR.w+.9,d:run,y0:o.y,y1:stair.top,rail:false,kind:'quaystair'});
      const [u,v]=toW(o,stair.at,zc);P.decks.push({x:u,z:v,yaw:o.yaw,w:2.24,d:STAIR.w+.9,y0:stair.top,y1:stair.top,rail:false,kind:'quaystair'})}
    // whatever stood on the bank that was
    const x0=Math.min(a.x0,...ends.map(e=>e.x0)),x1=Math.max(b.x1,...ends.map(e=>e.x1));
    clear(P,p=>{const dx=p.x-o.x,dz=p.z-o.z,lx=dx*c-dz*s,lz=dx*s+dz*c;return lx>x0-.6&&lx<x1+.6&&lz>FACE-(stair?3.2:.8)&&lz<BACK+APRON});
  }
  // and nobody waits or works on a slope they would slide down
  const steep=(x,z)=>Math.hypot(heightAt(x+.8,z)-heightAt(x-.8,z),heightAt(x,z+.8)-heightAt(x,z-.8))>1.6;
  for(const list of P.props)for(let i=list.length;i--;){const p=list[i];if(p.kind==='spot'&&!p.home&&!p.civic&&p.y===undefined&&steep(p.x,p.z))list.splice(i,1)}
  return out;
}

function clear(P,gone){
  for(const list of P.props)for(let i=list.length;i--;)if(gone(list[i])&&list[i].kind!=='mark')list.splice(i,1);
  P.trees=without(P.trees,6,gone);
  P.lanterns=without(P.lanterns,4,gone);
}

// Two walls whose ends nearly meet at the back stand apart at the face: a floor, a face and a parapet close the wedge. It is kept by the wall
// on its left, in that wall's frame; level with the lower of the two ends. Its floor is strips of rectangles, whose corners lie under the walls
function corners(P,walls){
  for(const A of walls)for(const B of walls){if(A===B)continue;
    const a=A.bays.at(-1),b=B.bays[0],local=([x,z])=>{const c=Math.cos(A.yaw),s=Math.sin(A.yaw),dx=x-A.x,dz=z-A.z;return [dx*c-dz*s,dx*s+dz*c]};
    const back=[[a.x1,BACK],local(toW(B,b.x0,BACK))];if(Math.hypot(back[1][0]-back[0][0],back[1][1]-back[0][1])>2)continue;
    const top=Math.min(a.top,b.top),face=y=>{const [u,v]=local(toW(B,b.x0,FACE+(y-B.y)*LEAN));return [[a.x1,y,FACE+(y-A.y)*LEAN],[u,y,v]]};
    const low=face(A.y-.9),high=face(top),span=Math.hypot(high[1][0]-high[0][0],high[1][2]-high[0][2]);if(span<.6)continue;
    A.corner={top,low,high,back};(A.shut||=[]).push(1);(B.shut||=[]).push(-1);   // no shoulder there
    // strips along the chord's own frame, from the narrow back to the face
    const [p,q]=[high[0],high[1]],ux=(q[0]-p[0])/span,uz=(q[2]-p[2])/span,mid=[(p[0]+q[0])/2,(p[2]+q[2])/2],bm=[(back[0][0]+back[1][0])/2,(back[0][1]+back[1][1])/2];
    const deep=(bm[0]-mid[0])*-uz+(bm[1]-mid[1])*ux,neck=Math.hypot(back[1][0]-back[0][0],back[1][1]-back[0][1]);
    const [ox,oz]=toW(A,...mid),f={x:ox,z:oz,yaw:A.yaw+Math.atan2(-uz,ux)},n=6;
    for(let i=0;i<n;i++){const z0=deep*i/n,z1=deep*(i+1)/n,hw=(span+(neck-span)*i/n)/2;floor(P,f,-hw,hw,z0,z1,top);mass(P,f,-hw,hw,z0,z1,top)}
    P.solids.push({x:toW(f,0,.25)[0],z:toW(f,0,.25)[1],yaw:f.yaw,w:span,d:.5,top:top+1.05,bot:top-.3});
    clear(P,o=>{const c=Math.cos(f.yaw),s=Math.sin(f.yaw),dx=o.x-f.x,dz=o.z-f.z,lx=dx*c-dz*s,lz=dx*s+dz*c;return lz>-.8&&lz<deep&&Math.abs(lx)<span/2});
  }
}

// where a street runs along a bank too steep to stand on, a dry-stone terrace holds it, as behind the houses (P.walls: land.js `retaining`)
export function streetBanks(P,{lines,heightAt,built,street,stream}){
  const out=[],taken=new Set(),D=2.4,L=7.4;
  for(const l of lines){const pts=l.pts;let carry=L/2;
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;let s=carry;const hw=typeof l.hw==='number'?l.hw:l.hw[i];
      for(;s<len;s+=L){const x=a[0]+dx*s/len,z=a[1]+dz*s/len,y=heightAt(x,z);
        for(const side of [1,-1]){const nx=-dz/len*side,nz=dx/len*side,e=hw+1.3,far=heightAt(x+nx*(e+D+1.4),z+nz*(e+D+1.4)),near=heightAt(x+nx*(e-.5),z+nz*(e-.5));
          if(far-near<2.1||near-y>1.2||near<2.6)continue;
          let ok=true,lo=1e9;
          for(const t of [-.5,-.25,0,.25,.5]){const px=x+dx/len*t*L,pz=z+dz/len*t*L;lo=Math.min(lo,heightAt(px+nx*(e+D+.9),pz+nz*(e+D+.9)));
            for(const r of [e-.2,e+D/2,e+D]){const u=px+nx*r,v=pz+nz*r;if(built(u,v)||street(u,v)||stream(u,v)){ok=false;break}}if(!ok)break}
          if(!ok||lo<near+1.3)continue;
          const cx=x+nx*(e+D/2),cz=z+nz*(e+D/2),k=Math.round(cx/5)*65536+Math.round(cz/5);if(taken.has(k))continue;for(const u of [-1,0,1])for(const v of [-1,0,1])taken.add(k+u*65536+v);
          out.push({x:cx,z:cz,yaw:Math.atan2(nx,nz),w:L+.3,d:D,y0:near-.1,y1:Math.min(lo,near+4.6)+.12})}}
      carry=s-len}}
  return out;
}
