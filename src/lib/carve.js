// Shared by floor layouts that are not mazes (src/floors/cavern.js, src/floors/glass.js). `g` is the tile grid (1 wall, 0 open).

// wall off everything but the largest 4-connected open part; returns how many tiles that part has
export function keepLargest(g,W,H){
  const lab=new Int32Array(W*H);let bestL=0,bestN=0,L=0;
  for(let i=0;i<W*H;i++){
    if(g[i]||lab[i])continue;
    L++;let n=0;const q=[i];lab[i]=L;
    while(q.length){const c=q.pop();n++;
      for(const ni of [c-1,c+1,c-W,c+W])if(ni>=0&&ni<W*H&&!g[ni]&&!lab[ni]){lab[ni]=L;q.push(ni)}}
    if(n>bestN){bestN=n;bestL=L}
  }
  for(let i=0;i<W*H;i++)if(lab[i]!==bestL)g[i]=1;
  return bestN;
}
