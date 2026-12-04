function prepareView({yaw,silhouette,rgba},mesh,scale){
  const {width,height,mask,bounds:[left,top,right,bottom]}=silhouette;
  const size=(bottom-top+1)/scale,cx=(left+right)/2,cy=(top+bottom)/2;
  const c=Math.cos(yaw*Math.PI/180),s=Math.sin(yaw*Math.PI/180);
  const {P,T}=mesh;
  const points=new Float32Array(P.length);
  for(let i=0;i<P.length;i+=3){
    points[i]=cx+size*(c*P[i]-s*P[i+2]);
    points[i+1]=cy-size*P[i+1];
    points[i+2]=s*P[i]+c*P[i+2];
  }
  const depths=new Float32Array(mask.length).fill(-Infinity);
  for(let i=0;i<T.length;i+=3){
    const a=3*T[i],b=3*T[i+1],d=3*T[i+2];
    const ax=points[a],ay=points[a+1],bx=points[b],by=points[b+1],dx=points[d],dy=points[d+1];
    const divisor=(by-dy)*(ax-dx)+(dx-bx)*(ay-dy);
    if(Math.abs(divisor)<1e-7)continue;
    const l=Math.max(0,Math.ceil(Math.min(ax,bx,dx))),r=Math.min(width-1,Math.floor(Math.max(ax,bx,dx)));
    const t=Math.max(0,Math.ceil(Math.min(ay,by,dy))),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,dy)));
    for(let y=t;y<=bottom;y++)for(let x=l;x<=r;x++){
      const u=((by-dy)*(x-dx)+(dx-bx)*(y-dy))/divisor;
      const v=((dy-ay)*(x-dx)+(ax-dx)*(y-dy))/divisor;
      const w=1-u-v;
      if(Math.min(u,v,w)<-1e-5)continue;
      const pixel=y*width+x,z=u*points[a+2]+v*points[b+2]+w*points[d+2];
      depths[pixel]=Math.max(depths[pixel],z);
    }
  }
  return {width,height,mask,rgba,c,s,points,depths};
}

function rearPalette({width,height,mask,rgba}){
  const palette=new Float32Array(height*4);
  for(let y=0;y<height;y++){
    let first=0,last=width-1;
    while(first<width&&!mask[y*width+first])first++;
    if(first===width)continue;
    while(last>first&&!mask[y*width+last])last--;
    for(let x=Math.ceil(first+.64*(last-first));x<=Math.floor(first+.94*(last-first));x++){
      const i=y*width+x;
      if(!mask[i])continue;
      for(let c=0;c<3;c++)palette[y*4+c]+=rgba[i*4+c];
      palette[y*4+3]++;
    }
  }
  return palette;
}

export function measureFabricationCoverage(mesh,views,scale){
  return views.map(view=>{
    const {mask,depths}=prepareView(view,mesh,scale);
    let intersection=0,union=0,foreground=0;
    for(let i=0;i<mask.length;i++){
      const drawn=depths[i]!==-Infinity;
      intersection+=Number(drawn&&mask[i]);
      union+=Number(drawn||mask[i]);
      foreground+=mask[i];
    }
    return {yaw:view.yaw,overlap:intersection/union,recall:intersection/foreground};
  });
}

export function fabricationCoverageRegressions(baseline,candidate){
  return baseline.results.flatMap((result,index)=>(result.coverage??[]).flatMap((view,panel)=>{
    const actual=candidate.results[index].coverage[panel];
    return actual.recall<view.recall-.03||actual.overlap<view.overlap-.03
      ?[{prompt:result.prompt,yaw:view.yaw,baseline:view,candidate:actual}]:[];
  }));
}

export function bakeFabricationColors(mesh,sdf,views,scale,cell,facePriority){
  const sources=views.map(view=>prepareView(view,mesh,scale));
  const profile=facePriority?sources[1]:null;
  // A person can turn after placement. Sample colors from the rear half of the
  // profile for back-facing surfaces so the front face stays on the front.
  const rear=profile?rearPalette(profile):null;
  const colors=new Uint8Array(mesh.P.length);
  const e=cell*.42;
  for(let i=0;i<mesh.P.length;i+=3){
    const x=mesh.P[i],y=mesh.P[i+1],z=mesh.P[i+2];
    const nx=sdf(x+e,y,z)-sdf(x-e,y,z),nz=sdf(x,y,z+e)-sdf(x,y,z-e);
    const ny=sdf(x,y+e,z)-sdf(x,y-e,z),norm=Math.hypot(nx,ny,nz)||1;
    const faceDetail=facePriority?.(x,y,z);
    let red=0,green=0,blue=0,total=0;
    for(const view of sources){
      const face=(nx*view.s+nz*view.c)/norm;
      const px=view.points[i],py=view.points[i+1],depth=view.points[i+2];
      const left=Math.floor(px),top=Math.floor(py);
      for(let row=top;row<=top+1;row++)for(let col=left;col<=left+1;col++){
        if(row<0||row>=view.height||col<0||col>=view.width)continue;
        const k=row*view.width+col;
        if(!view.mask[k])continue;
        const visible=depth>=view.depths[k]-cell*1.25;
        // Borrow projected colors at low weight for surfaces facing away from all three cameras.
        const priority=faceDetail?(view.s===0?5:.35):1;
        const weight=priority*(1-Math.abs(px-col))*(1-Math.abs(py-row))*(.035+(visible?Math.max(0,face)**3:0));
        red+=weight*view.rgba[k*4];green+=weight*view.rgba[k*4+1];blue+=weight*view.rgba[k*4+2];
        total+=weight;
      }
    }
    if(total<1e-6){
      // A voxel surface can land slightly beyond a raster edge; use nearby foreground pixels.
      for(const view of sources){
        const cx=Math.round(view.points[i]),cy=Math.round(view.points[i+1]);
        for(let row=Math.max(0,cy-4);row<=Math.min(view.height-1,cy+4);row++){
          for(let col=Math.max(0,cx-4);col<=Math.min(view.width-1,cx+4);col++){
            const k=row*view.width+col;
            if(!view.mask[k])continue;
            const weight=1/(1+(col-cx)**2+(row-cy)**2);
            red+=weight*view.rgba[k*4];green+=weight*view.rgba[k*4+1];blue+=weight*view.rgba[k*4+2];
            total+=weight;
          }
        }
      }
    }
    let r=total?red/total:145,g=total?green/total:135,b=total?blue/total:115;
    if(rear&&nz<-.20*norm){
      const row=Math.round(profile.points[i+1]);
      let a=0,c=0,d=0,coverage=0;
      for(let y=Math.max(0,row-2);y<=Math.min(profile.height-1,row+2);y++){
        const n=y*4;
        a+=rear[n];c+=rear[n+1];d+=rear[n+2];coverage+=rear[n+3];
      }
      if(coverage){
        const mix=Math.min(1,(-nz/norm-.20)/.6);
        r+=(a/coverage-r)*mix;g+=(c/coverage-g)*mix;b+=(d/coverage-b)*mix;
      }
    }
    colors[i]=Math.round(r);colors[i+1]=Math.round(g);colors[i+2]=Math.round(b);
  }
  return colors;
}
