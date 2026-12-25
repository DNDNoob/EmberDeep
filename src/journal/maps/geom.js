// The arithmetic under every map in the journal: world meters to screen pixels and back, a sheet's bounds, and labels that never lie
// on one another. Pure: no page. A view is {cx,cz,s,w,h}: the world point in the middle, pixels per meter, and the view's size.
export const toScreen=(v,x,z)=>[(x-v.cx)*v.s+v.w/2,(z-v.cz)*v.s+v.h/2];
export const toWorld=(v,px,py)=>[(px-v.w/2)/v.s+v.cx,(py-v.h/2)/v.s+v.cz];
// the sheet: a box {x0,z0,x1,z1} grown about its middle until it has the aspect (width over height)
export function fitAspect(box,aspect){
  let w=box.x1-box.x0,h=box.z1-box.z0;const cx=(box.x0+box.x1)/2,cz=(box.z0+box.z1)/2;
  if(w/h<aspect)w=h*aspect;else h=w/aspect;
  return {x0:cx-w/2,z0:cz-h/2,x1:cx+w/2,z1:cz+h/2};
}
export const fitScale=(b,w,h)=>Math.min(w/(b.x1-b.x0),h/(b.z1-b.z0));
export const inside=(b,x,z)=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1;
// keep the view's middle where the sheet still fills the view (a sheet smaller than the view is centered)
export function clampView(v,b){
  const one=(c,lo,hi,size)=>{const half=size/2/v.s;return hi-lo<=half*2?(lo+hi)/2:Math.max(lo+half,Math.min(hi-half,c))};
  v.cx=one(v.cx,b.x0,b.x1,v.w);v.cz=one(v.cz,b.z0,b.z1,v.h);return v;
}
// zoom by a factor about a screen point, which stays put
export function zoomAt(v,factor,px,py,min,max){
  const [x,z]=toWorld(v,px,py);v.s=Math.max(min,Math.min(max,v.s*factor));
  v.cx=x-(px-v.w/2)/v.s;v.cz=z-(py-v.h/2)/v.s;return v;
}
export const overlaps=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
// Labels in the order given (most important first): each is {boxes:[[x0,y0,x1,y1],...]}; one that would touch a label already set, or
// a reserved box, is left out. `within` [x0,y0,x1,y1]: a label must lie wholly inside it.
export function placeLabels(list,{reserved=[],within=null}={}){
  const taken=reserved.slice(),out=[];
  for(const l of list){
    if(within&&!l.boxes.every(b=>b[0]>=within[0]&&b[1]>=within[1]&&b[2]<=within[2]&&b[3]<=within[3]))continue;
    if(l.boxes.some(b=>taken.some(t=>overlaps(b,t))))continue;
    taken.push(...l.boxes);out.push(l);
  }
  return out;
}

// is the box [x0,z0,x1,z1] wholly off the land, a closed line of [x,z]: no corner of it inside, and no edge of the land crossing it
export function onWater(land,[x0,z0,x1,z1]){
  const inLand=(x,z)=>{let in_=false;for(let i=0,j=land.length-1;i<land.length;j=i++){const [ax,az]=land[i],[bx,bz]=land[j];if(az>z!==bz>z&&x<ax+(z-az)/(bz-az)*(bx-ax))in_=!in_}return in_};
  // the part of an edge within the box's span each way (Liang-Barsky)
  const crosses=([ax,az],[bx,bz])=>{let a=0,b=1;for(const [p,q] of [[ax-bx,ax-x0],[bx-ax,x1-ax],[az-bz,az-z0],[bz-az,z1-az]]){if(!p){if(q<0)return false}else if(p<0)a=Math.max(a,q/p);else b=Math.min(b,q/p)}return a<=b};
  return ![[x0,z0],[x1,z0],[x0,z1],[x1,z1]].some(([x,z])=>inLand(x,z))&&!land.some((p,i)=>crosses(p,land[(i+1)%land.length]));
}
