// Floor type 'cave' (The Hollow). See src/floors/index.js for the hook list.
// Layout hook: returns {g,stx,sty,cells}, or null when no cavern big enough came out (the floor then falls back to the maze).
export function caveLayout({W,H,cw,ch,rng,ri,idx,DIRS}){
  let g=null,stx=1,sty=1,cells=[];
  // cellular-automata cavern: keep the largest connected pocket
  for(let attempt=0;attempt<12&&!g;attempt++){
    let a=new Uint8Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)a[idx(x,y)]=(x===0||y===0||x===W-1||y===H-1||rng()<0.42)?1:0;
    for(let it=0;it<4;it++){
      const b=new Uint8Array(W*H);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        if(x===0||y===0||x===W-1||y===H-1){b[idx(x,y)]=1;continue}
        let n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)n+=a[idx(x+dx,y+dy)];
        b[idx(x,y)]=n>=5?1:0;
      }
      a=b;
    }
    const lab=new Int32Array(W*H);let bestL=0,bestN=0,L=0;
    for(let i=0;i<W*H;i++){
      if(a[i]||lab[i])continue;
      L++;let n=0;const q=[i];lab[i]=L;
      while(q.length){const c=q.pop();n++;const cx=c%W,cy=(c/W)|0;
        for(const d of DIRS){const ni=idx(cx+d[0],cy+d[1]);if(!a[ni]&&!lab[ni]){lab[ni]=L;q.push(ni)}}}
      if(n>bestN){bestN=n;bestL=L}
    }
    if(bestN<W*H*0.3)continue;
    for(let i=0;i<W*H;i++)if(lab[i]!==bestL)a[i]=1;
    g=a;
  }
  if(g){
    const open=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)])open.push([x,y]);
    const st=open[ri(open.length)];stx=st[0];sty=st[1];
    cells=open.filter(c=>(c[0]+c[1])%2===0);
  }
  return g?{g,stx,sty,cells}:null;
}

export default {
  kind:'cave',label:'The Hollow',previewDepth:3,title:'The Hollow',
  at:depth=>depth>=3&&depth%4===3,
  wet:1,                       // the wall textures are always dripping
  gate:false,                  // no locked gate on a cavern floor
  sconceDiv:30,noBanners:true,stal:true,
  layout:caveLayout,
  safe:'free',
  pillars(c){   // stalagmites in the open, from the floor's own rng
    const {g,W,H,stx,sty,idx,rng,pillars}=c;
    for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
      if(g[idx(x,y)]||(x+y)%2===0||(x===stx&&y===sty))continue;
      let ok=true;for(let dy=-1;dy<=1&&ok;dy++)for(let dx=-1;dx<=1;dx++)if(g[idx(x+dx,y+dy)]){ok=false;break}
      if(ok&&rng()<0.07){g[idx(x,y)]=3;pillars.push([x+0.5,y+0.5])}
    }
  },
  trapCells({g,W,H,safeMask,d0,idx}){   // spike traps may sit on any checkerboard tile of a cavern, not just corridors
    const tc=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)]&&!safeMask[idx(x,y)]&&(x+y)%2===1&&d0[idx(x,y)]>4)tc.push([x,y]);
    return tc;
  },
  propTypes:special=>['bones','bones','sack',special,special,special,'urn'],
};
