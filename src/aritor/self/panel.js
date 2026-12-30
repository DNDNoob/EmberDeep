// What the written surfaces of one's own self share (docs/aritor.md "Who the crawler is", "Barbers and the fitting mirror"): the slab of the
// threshold (slab.js) and the slate beside a fitting mirror (fitting.js). A canvas of buttons pressed by aim or touch: the pen that draws it
// and remembers where each control is, and where a look or a finger meets a face that stands in the world. No THREE and no page: node
// drives it with a stand-in 2D context.
import {clamp} from '../../lib/math.js';

export const INK='#f2e8d5',SOFT='#b9aecb',GOLD='#e2bc79',DARK='#17121f',ROW='#241d31',KEY='#43365c';

/** The lines a text takes at this width, with the context's current font. */
export function wrap(ctx,text,width){
  const out=[];let line='';
  for(const word of String(text??'').split(/\s+/).filter(Boolean)){
    const next=line?line+' '+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue}
    if(line)out.push(line);line=word;
    while(ctx.measureText(line).width>width&&line.length>1){let n=line.length-1;while(n>1&&ctx.measureText(line.slice(0,n)).width>width)n--;out.push(line.slice(0,n));line=line.slice(n)}
  }
  if(line)out.push(line);return out;
}

// whether two hits are on the same control (what is under the eye has not changed, so nothing need be drawn again)
export const sameHit=(a,b)=>a?.id===b?.id&&a?.field===b?.field&&a?.direction===b?.direction&&a?.page===b?.page;

/** Draws rows and buttons and remembers them: begin(ctx,hot) at the start of each drawing, hit(px,py) -> {id,label,act,px,py}|null. */
export function createPen(){
  let ctx=null,hot=null,regions=[];
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  const text=(s,x,y,{size=20,color=INK,bold=false,align='center',max}={})=>{
    ctx.fillStyle=color;ctx.font=(bold?'700 ':'')+size+'px monospace';ctx.textAlign=align;ctx.textBaseline='middle';
    max?ctx.fillText(s,x,y,max):ctx.fillText(s,x,y);
  };
  const region=(id,label,x,y,w,h,act)=>{regions.push({id,label,x,y,w,h,act});return hot?.id===id};
  const button=(id,label,x,y,w,h,act,{size=20,say=label,on=false,face}={})=>{
    const lit=region(id,say,x,y,w,h,act);
    rect(x,y,w,h,lit?GOLD:on?'#6a558c':face||KEY);text(label,x+w/2,y+h/2+1,{size,bold:true,color:lit?DARK:INK,max:w-10});
  };
  const arrows=(id,y,h,fn,what)=>{button(id+'<','‹',14,y,44,h,()=>fn(-1),{size:28,say:'Previous '+what});button(id+'>','›',442,y,44,h,()=>fn(1),{size:28,say:'Next '+what})};
  // a paragraph, shrunk until it fits the room it has; returns where it ended
  function para(s,x,y,width,height,{size=18,color=INK,align='left'}={}){
    let lines,lh;
    for(;;size--){ctx.font=size+'px monospace';lines=wrap(ctx,s,width);lh=Math.round(size*1.25);if(lines.length*lh<=height||size<=11)break}
    lines.forEach((l,i)=>text(l,align==='center'?x+width/2:x,y+lh/2+i*lh,{size,color,align}));
    return y+lines.length*lh;
  }
  return {
    begin(context,highlight=null){ctx=context;hot=highlight;regions=[]},
    get regions(){return regions},rect,text,region,button,arrows,para,
    hit(px,py){for(let i=regions.length-1;i>=0;i--){const r=regions[i];if(px>=r.x&&px<=r.x+r.w&&py>=r.y&&py<=r.y+r.h)return {id:r.id,label:r.label,act:r.act,px,py}}return null},
  };
}

/** Where a ray from the eye meets a flat face in the world: face {x,y,z (its middle),yaw (it looks -z turned by yaw),w,h}, size its canvas
 *  [w,h]. -> {px,py,t} on the canvas, or null (missed, from behind, or farther than reach). */
export function hitFace(face,eye,dir,size,reach){
  const c=Math.cos(face.yaw),n=Math.sin(face.yaw),den=-dir[0]*n-dir[2]*c;if(den>-0.05)return null;
  const t=(-(face.x-eye[0])*n-(face.z-eye[2])*c)/den;if(!(t>0)||t>reach)return null;
  // the viewer's right is the face's own -x
  const u=0.5-((eye[0]+dir[0]*t-face.x)*c-(eye[2]+dir[2]*t-face.z)*n)/face.w,v=0.5-(eye[1]+dir[1]*t-face.y)/face.h;
  return u<0||u>1||v<0||v>1?null:{px:clamp(u,0,1)*size[0],py:clamp(v,0,1)*size[1],t};
}
