import {head,hand} from '../src/npc_kit.js';
import {smoothstep,smin} from '../src/sculpt.js';

const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const humanWords=/\b(person|people|human|man|woman|character|humanoid|cartographer|explorer|guard|travell?er|statue of (?:a|an|the))\b/i;

function measure(silhouette){
  const {width,mask,bounds:[left,top,right,bottom]}=silhouette;
  const size=bottom-top+1,cx=(left+right)/2;
  function runs(row){
    const spans=[];
    let start=-1;
    for(let x=left;x<=right+1;x++){
      const filled=x<=right&&mask[row*width+x];
      if(filled&&start<0)start=x;
      if(!filled&&start>=0){spans.push([start,x-1]);start=-1}
    }
    return spans;
  }
  function range(p,q){
    let l=0,r=0,count=0;
    for(let row=Math.round(top+p*(size-1));row<=Math.round(top+q*(size-1));row++){
      const spans=runs(row);
      if(!spans.length)continue;
      l+=spans[0][0];r+=spans.at(-1)[1];count++;
    }
    return count?[l/count,r/count]:[cx,cx];
  }
  return {size,cx,top,left,right,range,runs,x:pixel=>(pixel-cx)/size,y:row=>.5-(row-top+.5)/size};
}

function flip(view){
  const {silhouette,rgba}=view,{width,height,mask,bounds:[left,top,right,bottom]}=silhouette;
  const pixels=new Uint8Array(rgba.length),mirrored=new Uint8Array(mask.length);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const from=y*width+x,to=y*width+width-x-1;
    mirrored[to]=mask[from];
    for(let channel=0;channel<4;channel++)pixels[4*to+channel]=rgba[4*from+channel];
  }
  return {...view,rgba:pixels,silhouette:{...silhouette,mask:mirrored,bounds:[width-1-right,top,width-1-left,bottom]}};
}

function silhouetteAlignment(views){
  const frames=views.map(view=>measure(view.silhouette));
  const slices=Array.from({length:24},(_,i)=>.10+.80*i/23);
  const rows=frames.map(frame=>slices.map(y=>frame.range(y,y).map(frame.x)));
  const direction=(p,mirrored)=>mirrored?[-p[1],-p[0]]:p;
  const candidates=[[false,false],[true,false],[false,true],[true,true]].map(([side,diagonal])=>{
    let cost=0;
    for(let row=0;row<slices.length;row++){
      const [a,b]=rows[0][row],[c,d]=direction(rows[1][row],side),[e,f]=direction(rows[2][row],diagonal);
      const lower=(a+c)*Math.SQRT1_2,upper=(b+d)*Math.SQRT1_2;
      const crossA=(a+d)*Math.SQRT1_2,crossB=(b+c)*Math.SQRT1_2;
      // Each visible row edge should still project into the other silhouettes.
      cost+=Math.max(0,lower-e)+Math.max(0,f-upper)+Math.max(0,e-Math.min(crossA,crossB))+
        Math.max(0,Math.max(crossA,crossB)-f);
    }
    return {side,diagonal,error:cost/slices.length};
  });
  const nominal=candidates[0];
  candidates.sort((a,b)=>a.error-b.error);
  const [best,next]=candidates;
  const confident=nominal.error-best.error>.006&&next.error-best.error>.002;
  if(!confident)return {views,figure:false,mirrored:[]};
  const reversed=[false,best.side,best.diagonal];
  return {views:views.map((view,i)=>reversed[i]?flip(view):view),figure:false,
    mirrored:views.filter((_,i)=>reversed[i]).map(view=>view.yaw)};
}

export function alignFabricationViews(views,prompt=''){
  if(!humanWords.test(prompt))return silhouetteAlignment(views);
  const front=measure(views[0].silhouette),[hl,hr]=front.range(.04,.11);
  const legs=front.runs(Math.round(front.top+front.size*.8));
  const width=front.right-front.left+1;
  // Require a narrow head and visible split legs before assuming an upright human pose.
  if(width/front.size>.68||hr-hl>width*.40||legs.length<2)return silhouetteAlignment(views);
  const mirrored=[];
  const aligned=views.map(view=>{
    if(view.yaw===0)return view;
    const frame=measure(view.silhouette);
    const [ankleL,ankleR]=frame.range(.84,.885),[shoeL,shoeR]=frame.range(.944,.977);
    // A +Z toe projects toward the left at both positive camera yaws.
    const toeDirection=(shoeL+shoeR-ankleL-ankleR)/frame.size;
    if(toeDirection<=.018)return view;
    mirrored.push(view.yaw);
    return flip(view);
  });
  return {views:aligned,figure:true,mirrored};
}

export function dropSmallFigurePieces({P,T}){
  const parent=Int32Array.from({length:P.length/3},(_,i)=>i);
  function root(vertex){
    while(parent[vertex]!==vertex){parent[vertex]=parent[parent[vertex]];vertex=parent[vertex]}
    return vertex;
  }
  for(let i=0;i<T.length;i+=3){
    const first=root(T[i]);
    parent[root(T[i+1])]=first;parent[root(T[i+2])]=first;
  }
  const triangleCount=new Uint32Array(parent.length);
  for(let i=0;i<T.length;i+=3)triangleCount[root(T[i])]++;
  const threshold=Math.max(12,T.length/3*.008);
  if(!triangleCount.some(count=>count>0&&count<threshold))return {P,T};
  const map=new Int32Array(parent.length).fill(-1),positions=[],triangles=[];
  for(let i=0;i<T.length;i+=3){
    if(triangleCount[root(T[i])]<threshold)continue;
    for(let j=0;j<3;j++){
      const vertex=T[i+j];
      if(map[vertex]<0){
        map[vertex]=positions.length/3;
        positions.push(P[3*vertex],P[3*vertex+1],P[3*vertex+2]);
      }
      triangles.push(map[vertex]);
    }
  }
  return triangles.length?{P:Float32Array.from(positions),T:Int32Array.from(triangles)}:{P,T};
}

// Remove grid stair-steps from broad areas with paired Laplacian passes.
// Keep displacement small and leave the fitted head and hands at full detail.
export function relaxFigureSurface({P,T},scale,cell,keepDetail){
  const weights=new Float32Array(P.length/3);
  for(let i=0;i<P.length;i+=3){
    const y=P[i+1]/scale;
    weights[i/3]=keepDetail(P[i],P[i+1],P[i+2])?0:
      smoothstep(-.48,-.43,y)*smoothstep(.36,.28,y);
  }
  const sums=new Float32Array(P.length),counts=new Uint16Array(weights.length);
  for(const strength of [.36,-.38]){
    sums.fill(0);
    counts.fill(0);
    for(let i=0;i<T.length;i+=3){
      const a=T[i],b=T[i+1],c=T[i+2];
      const u=3*a,v=3*b,w=3*c;
      counts[a]+=2;counts[b]+=2;counts[c]+=2;
      for(let axis=0;axis<3;axis++){
        sums[u+axis]+=P[v+axis]+P[w+axis];
        sums[v+axis]+=P[u+axis]+P[w+axis];
        sums[w+axis]+=P[u+axis]+P[v+axis];
      }
    }
    for(let i=0;i<P.length;i++){
      const vertex=Math.floor(i/3);
      if(counts[vertex]&&weights[vertex]){
        const delta=sums[i]/counts[vertex]-P[i];
        P[i]+=strength*weights[vertex]*clamp(delta,-cell*.85,cell*.85);
      }
    }
  }
}

function findWrists(front,view){
  const {rgba,silhouette:{width}}=view;
  const patches=[];
  const handRowColor=(row,left,right)=>{
    let count=0;
    for(let x=left;x<=right;x++){
      const i=4*(row*width+x),r=rgba[i],g=rgba[i+1],b=rgba[i+2];
      if(r>=80&&r-g>=15&&g-b>=8&&g/r>.55)count++;
    }
    return count/(right-left+1);
  };
  for(const side of [-1,1]){
    let run=[],best=[];
    for(let p=.43;p<=.66;p+=1/front.size){
      const row=Math.round(front.top+p*(front.size-1)),spans=front.runs(row);
      const span=side<0?spans[0]:spans.at(-1);
      const wrist=spans.length>=2&&span&&side*(span[0]+span[1]-2*front.cx)>front.size*.19
        &&span[1]-span[0]>=2&&handRowColor(row,...span)>=.43;
      if(wrist){
        run.push({row,x:(span[0]+span[1])/2});
        if(run.length>best.length)best=run.slice();
      }else run=[];
    }
    if(best.length<front.size*.027||best.length>front.size*.135)continue;
    const first=best.slice(0,Math.max(2,Math.floor(best.length*.2)));
    const last=best.slice(-Math.max(2,Math.floor(best.length*.18)));
    const x=group=>front.x(group.reduce((sum,item)=>sum+item.x,0)/group.length);
    patches.push({side,x:x(first),y:front.y(best[0].row)+.006,endX:x(last),endY:front.y(best.at(-1).row)-.003});
  }
  return patches;
}

function attachHand(wrist,body,scale,bounds){
  let depth=0,closest=Infinity;
  for(let z=bounds[2]+.01;z<bounds[5];z+=.004){
    const d=body(wrist.x*scale,(wrist.y+.008)*scale,z);
    if(d<closest){closest=d;depth=z/scale}
  }
  if(closest>.011*scale)return null;
  const dx=wrist.endX-wrist.x,dy=wrist.endY-wrist.y,length=Math.hypot(dx,dy);
  if(length<.025)return null;
  const ux=dx/length,uy=dy/length;
  const kit=hand({side:wrist.side,curl:.54,spread:1.1,age:.35});
  const tip=Math.max(...kit.joints.fingers.map(f=>f[3][0]))+.004;
  const fit=clamp(length/tip,.27,.61);
  return {wrist,depth,ux,uy,fit,sdf:kit.sdf};
}

export function figureDetail(body,scale,bounds,views){
  const front=measure(views[0].silhouette),profile=measure(views[1].silhouette);
  const [left,right]=front.range(.035,.101),[nose,back]=profile.range(.042,.112);
  const centerX=front.x((left+right)/2),centerZ=-profile.x((nose+back)/2);
  const lateral=clamp((right-left)/front.size/.148,.38,.95);
  const depth=clamp((back-nose)/profile.size/.193,.41,.86);
  const anatomy=head({age:.28,brow:.88,jaw:1,neck:.87});
  const wrists=findWrists(front,views[0]).map(wrist=>attachHand(wrist,body,scale,bounds)).filter(Boolean);
  return {hands:wrists.length,sdf(x,y,z){
    let result=body(x,y,z);
    const px=x/scale,py=y/scale,pz=z/scale,side=Math.abs(px-centerX);
    if(py>.353&&py<.486&&side<.07&&pz>centerZ-.015&&pz<centerZ+.11){
      const weight=.82*smoothstep(.353,.372,py)*smoothstep(.486,.451,py)*
        smoothstep(.07,.039,side)*smoothstep(centerZ-.015,centerZ+.026,pz);
      const fit=anatomy.sdf((pz-centerZ)/depth+.007,(py-.356)/.72,(px-centerX)/lateral);
      result+=(fit*Math.min(lateral,depth,.72)*scale-result)*weight;
    }
    for(const {wrist,depth,ux,uy,fit,sdf} of wrists){
      const u=px-wrist.x,v=py-wrist.y,w=pz-depth;
      if(Math.abs(u)>.065||Math.abs(v)>.12||Math.abs(w)>.052)continue;
      const length=u*ux+v*uy,width=u*uy-v*ux;
      const skin=sdf(length/fit,w/fit,width/fit)*fit*scale;
      const zone=smoothstep(.06,.032,Math.hypot(width,w));
      const weight=zone*smoothstep(.003,.026,length)*smoothstep(.12,.095,length);
      const attached=smin(result,skin,.004*scale);
      result+=zone*(attached-result)*(1-weight);
      result+=(skin-result)*weight;
    }
    return result;
  },facePriority(x,y,z){
    return y/scale>.366&&y/scale<.476&&Math.abs(x/scale-centerX)<.062&&z/scale>centerZ+.018;
  },keepDetail(x,y,z){
    return wrists.some(({wrist,depth})=>Math.abs(x/scale-wrist.x)<.07&&
      Math.abs(y/scale-wrist.y)<.125&&Math.abs(z/scale-depth)<.055);
  }};
}
