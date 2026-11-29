// ---- every stone is standable: its real top is sampled from the baked mesh into a small height grid (per variant) ----
// pos: Float32Array of xyz triples (triangle list, or indexed when `index` is given). Returns {x0,z0,cw,cd,N,h,top,w,d}.
export function heightGrid(pos,index,N=0){
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(let i=0;i<pos.length;i+=3){x0=Math.min(x0,pos[i]);x1=Math.max(x1,pos[i]);z0=Math.min(z0,pos[i+2]);z1=Math.max(z1,pos[i+2])}
  const w=x1-x0,d=z1-z0;if(!N)N=Math.max(12,Math.min(40,Math.ceil(Math.max(w,d)/0.12)));
  const cw=w/N||1,cd=d/N||1,h=new Float32Array(N*N);let top=0;
  const tri=(ax,ay,az,bx,by,bz,cx,cy,cz)=>{
    const i0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/cw)),i1=Math.min(N-1,Math.floor((Math.max(ax,bx,cx)-x0)/cw));
    const j0=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)/cd)),j1=Math.min(N-1,Math.floor((Math.max(az,bz,cz)-z0)/cd));
    const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const px=x0+(i+0.5)*cw,pz=z0+(j+0.5)*cd;
      let y=-1e9;
      if(Math.abs(den)>1e-12){
        const l1=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/den,l2=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/den,l3=1-l1-l2;
        if(l1>=-1e-6&&l2>=-1e-6&&l3>=-1e-6)y=l1*ay+l2*by+l3*cy;
      }
      if(y>h[j*N+i])h[j*N+i]=y;
    }
  };
  const n=index?index.length:pos.length/3;
  for(let t=0;t<n;t+=3){
    const a=index?index[t]*3:t*3,b=index?index[t+1]*3:(t+1)*3,c=index?index[t+2]*3:(t+2)*3;
    tri(pos[a],pos[a+1],pos[a+2],pos[b],pos[b+1],pos[b+2],pos[c],pos[c+1],pos[c+2]);
  }
  for(let i=0;i<pos.length;i+=3){   // slivers that miss every cell centre still count in the cell they sit in
    const ci=Math.min(N-1,Math.max(0,Math.floor((pos[i]-x0)/cw))),cj=Math.min(N-1,Math.max(0,Math.floor((pos[i+2]-z0)/cd)));
    if(pos[i+1]>h[cj*N+ci])h[cj*N+ci]=pos[i+1];
  }
  for(let i=0;i<h.length;i++)if(h[i]>top)top=h[i];
  return {x0,z0,cw,cd,N,h,top,w,d};
}
// an ellipsoid dome (half-width w/2, depth d/2, height hgt) as a grid: for tests
export function domeGrid(w,d,hgt,N=24){
  const h=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=((i+0.5)/N-0.5)*2,v=((j+0.5)/N-0.5)*2,q=u*u+v*v;h[j*N+i]=q<1?hgt*Math.sqrt(1-q):0}
  return {x0:-w/2,z0:-d/2,cw:w/N,cd:d/N,N,h,top:hgt,w,d};
}
// a placed stone: grid + pose. y0 = ground height at its foot, yo = vertical offset (negative when sunk), rot about Y, sxz/sy scale.
export function makeRock(grid,{x,z,rot=0,sxz=1,sy=1,y0=0,yo=0}){
  const c=Math.cos(rot),s=Math.sin(rot),lcx=grid.x0+grid.w/2,lcz=grid.z0+grid.d/2;
  const cx=x+(lcx*c+lcz*s)*sxz,cz=z+(-lcx*s+lcz*c)*sxz;
  return {x,z,rot,sxz,sy,y0,yo,grid,cx,cz,rb:0.5*Math.hypot(grid.w,grid.d)*sxz+0.3,top:yo+grid.top*sy,c,s};
}
// absolute height of the stone's top surface at (x,z), or -Infinity beyond its footprint (bilinear between grid cells)
export function rockSurface(r,x,z){
  const dx=x-r.x,dz=z-r.z,g=r.grid;
  const lx=(dx*r.c-dz*r.s)/r.sxz,lz=(dx*r.s+dz*r.c)/r.sxz;
  const u=(lx-g.x0)/g.cw-0.5,v=(lz-g.z0)/g.cd-0.5;
  if(u<-1||v<-1||u>g.N||v>g.N)return -Infinity;
  const i=Math.floor(u),j=Math.floor(v),fu=u-i,fv=v-j,N=g.N;
  const at=(a,b)=>a<0||b<0||a>=N||b>=N?0:g.h[b*N+a];
  const hl=(at(i,j)*(1-fu)+at(i+1,j)*fu)*(1-fv)+(at(i,j+1)*(1-fu)+at(i+1,j+1)*fu)*fv;
  return r.y0+r.yo+hl*r.sy;
}
// A body with feet at `y` cannot walk up more than `tol` onto a stone: if the surface under it is higher, push it outward
// (away from the stone's middle) to the nearest spot where it is not. Airborne bodies above the surface are not touched.
export function rockPush(r,bx,bz,y,tol=0.12){
  if((bx-r.cx)**2+(bz-r.cz)**2>r.rb*r.rb)return null;
  if(rockSurface(r,bx,bz)-y<=tol)return null;
  let dx=bx-r.cx,dz=bz-r.cz;const d0=Math.hypot(dx,dz);
  if(d0<1e-4){dx=1;dz=0}else{dx/=d0;dz/=d0}
  for(let t=d0;t<r.rb+0.6;t+=0.06){
    const px=r.cx+dx*t,pz=r.cz+dz*t;
    if(rockSurface(r,px,pz)-y<=tol)return [px,pz];
  }
  return [r.cx+dx*(r.rb+0.6),r.cz+dz*(r.rb+0.6)];
}
