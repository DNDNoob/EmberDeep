// Floor type 'back' (the Humming Rooms).
// Layout hook: a liminal office. Returns {g,stx,sty,cells}.
export function backLayout({W,H,cw,ch,depth,rng,ri,idx,DIRS}){
  let g=null,stx=1,sty=1,cells=[];
  // liminal office: a lattice of partitions, wide halls with square columns, and dead-straight corridors
  g=new Uint8Array(W*H);
  for(let x=0;x<W;x++){g[idx(x,0)]=1;g[idx(x,H-1)]=1}
  for(let y=0;y<H;y++){g[idx(0,y)]=1;g[idx(W-1,y)]=1}
  for(let y=2;y<H-2;y+=2)for(let x=2;x<W-2;x+=2){
    if(rng()<0.62){g[idx(x,y)]=1;for(const d of DIRS)if(rng()<0.44)g[idx(x+d[0],y+d[1])]=1}
  }
  const halls=3+(depth>>2);
  for(let n=0;n<halls;n++){
    const rw=3+ri(3),rh=3+ri(2),rx=ri(cw-rw+1),ry=ri(ch-rh+1);
    for(let y=ry*2+1;y<=(ry+rh-1)*2+1;y++)for(let x=rx*2+1;x<=(rx+rw-1)*2+1;x++)g[idx(x,y)]=((x&1)===0&&(y&1)===0&&((x>>1)&1)===0&&((y>>1)&1)===0)?1:0;
  }
  for(let n=0;n<2;n++){const r=ri(ch)*2+1;for(let x=1;x<W-1;x++)g[idx(x,r)]=0;const c=ri(cw)*2+1;for(let y=1;y<H-1;y++)g[idx(c,y)]=0}
  {const lab=new Int32Array(W*H);let bestL=0,bestN=0,Ln=0;
    for(let i=0;i<W*H;i++){
      if(g[i]||lab[i])continue;
      Ln++;let n=0;const q=[i];lab[i]=Ln;
      while(q.length){const c=q.pop();n++;const cx=c%W,cy=(c/W)|0;
        for(const d of DIRS){const ni=idx(cx+d[0],cy+d[1]);if(!g[ni]&&!lab[ni]){lab[ni]=Ln;q.push(ni)}}}
      if(n>bestN){bestN=n;bestL=Ln}
    }
    for(let i=0;i<W*H;i++)if(lab[i]!==bestL)g[i]=1;}
  for(let cy=0;cy<ch;cy++)for(let cx=0;cx<cw;cx++)if(!g[idx(cx*2+1,cy*2+1)])cells.push([cx*2+1,cy*2+1]);
  const stc=cells[ri(cells.length)];stx=stc[0];sty=stc[1];
  return {g,stx,sty,cells};
}

export default {
  kind:'back',label:'The Humming Rooms',previewDepth:4,back:true,bi:4,
  at:depth=>depth>=4&&depth%4===0,
  layout:backLayout,
  safe:'free',pillars:false,gate:false,pockets:false,rubble:false,sconces:false,wallProps:false,litter:false,
  torchK:.45,env:pl=>.3*pl,    // the torch reaches less than half as far; the panels set the ambient level
  panels:true,                 // fluorescent panels over the cells
  noPlace:{fizz:1,troll:1,granny:1},    // the Fizzler and the troll stay out of the Backrooms
  spawn({spawn,depth}){spawn(0,Math.max(1,Math.min(Math.floor(depth*0.3),4)));spawn(3,1+(depth>=12?1:0))},
  propTypes:()=>['boxes','boxes','cabinet','cabinet','plant','chair','chair'],
};
