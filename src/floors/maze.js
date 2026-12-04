// Floor type 'maze' (the Stone Maze) and the default layout every maze-based floor starts from (dark, forest, archive and castle too).
// Layout hook: a braided recursive-backtracker maze with a few open chambers. Returns {g,stx,sty,cells}.
export function mazeLayout({W,H,cw,ch,depth,rng,ri,idx,DIRS}){
  let g=null,stx=1,sty=1,cells=[];
  g=new Uint8Array(W*H).fill(1);
  const vis=new Uint8Array(cw*ch);
  const sx=ri(cw), sy=ri(ch);
  const st=[[sx,sy]]; vis[sy*cw+sx]=1; g[idx(sx*2+1,sy*2+1)]=0;
  while(st.length){
    const cx=st[st.length-1][0], cy=st[st.length-1][1], opts=[];
    for(const d of DIRS){const nx=cx+d[0],ny=cy+d[1];if(nx>=0&&ny>=0&&nx<cw&&ny<ch&&!vis[ny*cw+nx])opts.push(d)}
    if(!opts.length){st.pop();continue}
    const d=opts[ri(opts.length)];
    g[idx(cx*2+1+d[0],cy*2+1+d[1])]=0; g[idx((cx+d[0])*2+1,(cy+d[1])*2+1)]=0;
    vis[(cy+d[1])*cw+cx+d[0]]=1; st.push([cx+d[0],cy+d[1]]);
  }
  // braid: open up most of the dead ends so there are loops to escape through
  for(let cy=0;cy<ch;cy++)for(let cx=0;cx<cw;cx++){
    const tx=cx*2+1,ty=cy*2+1,closed=[];let open=0;
    for(const d of DIRS){
      if(g[idx(tx+d[0],ty+d[1])]===0)open++;
      else{const nx=cx+d[0],ny=cy+d[1];if(nx>=0&&ny>=0&&nx<cw&&ny<ch)closed.push(d)}
    }
    if(open===1&&closed.length&&rng()<0.82){const d=closed[ri(closed.length)];g[idx(tx+d[0],ty+d[1])]=0}
  }
  // a few open chambers
  const nRooms=Math.min(1+(depth>>1),5);
  for(let i=0;i<nRooms;i++){
    const rw=2+ri(2),rh=2+ri(2),rx=ri(cw-rw+1),ry=ri(ch-rh+1);
    for(let y=ry*2+1;y<=(ry+rh-1)*2+1;y++)for(let x=rx*2+1;x<=(rx+rw-1)*2+1;x++)g[idx(x,y)]=0;
  }
  stx=sx*2+1; sty=sy*2+1;
  for(let cy=0;cy<ch;cy++)for(let cx=0;cx<cw;cx++)cells.push([cx*2+1,cy*2+1]);
  return {g,stx,sty,cells};
}

export default {kind:'maze',label:'Stone Maze',previewDepth:1};
