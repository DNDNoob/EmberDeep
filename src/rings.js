// The Turning Rings: a round maze. Ten rings of corridor around a middle room, where the way down is (it opens as usual once you
// hold all three shards). Each ring is a corridor cut into arcs by radial walls ("spokes"), with doorways ("gaps") in the wall on its
// inner side. Every RINGS.period seconds two of the rings turn a quarter turn, in opposite directions, carrying everything in them.
//
// Everything sits on the ordinary tile grid (so creatures, the map, items and the network all work as on any floor). A ring is the
// set of tiles whose centres lie at a distance from the middle in its band. A quarter turn of the grid about the middle tile maps that
// set onto itself exactly, so a turned ring is the same tiles, permuted: each ring is drawn ("rasterised") once, and its other three
// positions are read through the permutation. That keeps the walls, the map, the creatures and the drawn mesh in exact agreement.
//
// This file is pure: the layout, the rasterising, turning, and the checks. game.js draws it, turns it, and carries things round.
export const RINGS={n:10,core:2.6,wall:1,lane:1.6,period:30,turn:3,warn:3,gap:1.05,spoke:0.75,clear:0.22};
// how far the rings reach: half the grid's width
export const ringsHalf=()=>Math.ceil(RINGS.core+RINGS.n*(RINGS.wall+RINGS.lane))+1;

const arc=(a,b)=>{let d=(a-b)%(Math.PI*2);if(d<-Math.PI)d+=Math.PI*2;if(d>Math.PI)d-=Math.PI*2;return Math.abs(d)};
// a quarter turn of tile (x,y) about the middle tile c, q times (+1 turns (dx,dy) into (-dy,dx))
export function ringsTurn(x,y,c,q){q=((q%4)+4)%4;let dx=x-c,dy=y-c;for(let i=0;i<q;i++){const t=dx;dx=-dy;dy=t}return [c+dx,c+dy]}

// the layout: which ring every tile is in (0 the middle room, -1 outside), and each ring's first ("base") raster
export function ringsLayout(rng,W){
  const c=(W-1)/2,N=W*W,layer=new Int8Array(N),wallBand=new Uint8Array(N),ang=new Float32Array(N),dist=new Float32Array(N);
  const step=RINGS.wall+RINGS.lane;
  for(let y=0;y<W;y++)for(let x=0;x<W;x++){const i=y*W+x,d=Math.hypot(x-c,y-c);dist[i]=d;ang[i]=Math.atan2(y-c,x-c);
    if(d<RINGS.core)layer[i]=0;
    else{const k=Math.floor((d-RINGS.core)/step)+1;if(k>RINGS.n){layer[i]=-1;continue}layer[i]=k;wallBand[i]=d-RINGS.core-(k-1)*step<RINGS.wall?1:0}}
  const tiles=[];for(let k=0;k<=RINGS.n;k++)tiles.push([]);for(let i=0;i<N;i++)if(layer[i]>=0)tiles[layer[i]].push(i);
  // the plan: spokes (never within RINGS.clear of the four straight-out directions, so the way in from the lift is never blocked) and gaps
  const plan=[],spokesN=[];
  for(let k=1;k<=RINGS.n;k++){const r=RINGS.core+(k-1)*step+RINGS.wall+RINGS.lane/2,n=2+Math.floor(k/2),minA=Math.max(0.55,3.2/r),sp=[];
    for(let t=0;t<200&&sp.length<n;t++){const a=rng()*Math.PI*2;const m=k===RINGS.n?Math.PI/4:Math.PI/2,q2=a%m;if(q2<RINGS.clear||q2>m-RINGS.clear)continue;if(sp.every(b=>arc(a,b)>minA))sp.push(a)}   // (the outer ring also keeps clear of the diagonals, where its lamps hang)
    spokesN.push(sp.length);
    const ri=RINGS.core+(k-1)*step+RINGS.wall/2,ng=k===1?2:Math.max(2,spokesN[k-2]+1),minG=Math.max(0.5,3/ri),gp=[];
    for(let t=0;t<200&&gp.length<ng;t++){const a=rng()*Math.PI*2;if(gp.every(b=>arc(a,b)>minG))gp.push(a)}
    plan.push({k,spokes:sp,gaps:gp})}
  // rasterise each ring once
  const base=new Uint8Array(N).fill(1);
  for(let i=0;i<N;i++){const k=layer[i];if(k===0){base[i]=0;continue}if(k<0)continue;
    const P=plan[k-1],d=dist[i],a=ang[i];
    if(wallBand[i])base[i]=P.gaps.some(g=>arc(a,g)*d<RINGS.gap)?0:1;
    else base[i]=P.spokes.some(s=>arc(a,s)*d<RINGS.spoke)?1:0}
  const L={c,W,layer,tiles,base,plan,q:new Array(RINGS.n+1).fill(0)};
  // join up anything cut off: a doorway through a wall tile that has the main part of the maze on one side and a cut-off part on the other
  const rast=k=>{const P=plan[k-1];for(const i of tiles[k]){const d=dist[i],a=ang[i];base[i]=wallBand[i]?(P.gaps.some(g=>arc(a,g)*d<RINGS.gap)?0:1):(P.spokes.some(s=>arc(a,s)*d<RINGS.spoke)?1:0)}};
  for(let t=0;t<80;t++){
    const comp=new Int32Array(N).fill(-1);let nc=0;
    for(let s=0;s<N;s++){if(base[s]!==0||comp[s]>=0||layer[s]<0)continue;const st=[s];comp[s]=nc;while(st.length){const i=st.pop();for(const j of[i-1,i+1,i-W,i+W])if(comp[j]<0&&base[j]===0&&layer[j]>=0){comp[j]=nc;st.push(j)}}nc++}
    if(nc<=1)break;
    const main=comp[c*W+c],cand=[];
    for(let i=0;i<N;i++){if(!wallBand[i]||layer[i]<1)continue;const cs=[i-1,i+1,i-W,i+W].map(j=>comp[j]).filter(v=>v>=0);if(cs.includes(main)&&cs.some(v=>v!==main))cand.push(i)}
    if(!cand.length)break;
    const i=cand[(rng()*cand.length)|0];plan[layer[i]-1].gaps.push(ang[i]);rast(layer[i]);
  }
  return L;
}
// write ring k into g as it stands at quarter turns q (only that ring's tiles change)
export function ringsRaster(L,g,k,q){
  const W=L.W,c=L.c;for(const i of L.tiles[k]){const x=i%W,y=(i/W)|0,[bx,by]=ringsTurn(x,y,c,-q);g[i]=L.base[by*W+bx]}
}
// every open tile of the rings reachable from (sx,sy)? (4-connected, through g; tiles outside the rings are ignored)
export function ringsConnected(L,g,sx,sy){
  const W=L.W,N=W*W,seen=new Uint8Array(N),st=[sy*W+sx];seen[st[0]]=1;let n=1,open=0;
  for(let i=0;i<N;i++)if(L.layer[i]>=0&&g[i]===0)open++;
  while(st.length){const i=st.pop();for(const j of[i-1,i+1,i-W,i+W]){if(seen[j]||g[j]!==0)continue;seen[j]=1;if(L.layer[j]>=0)n++;st.push(j)}}
  return n>=open;
}
// every turn that keeps the whole maze in one piece: two rings, a quarter turn each, opposite ways
export function ringsOptions(L,g,sx,sy){
  const out=[],t=g.slice();
  for(let a=1;a<=RINGS.n;a++)for(let b=a+1;b<=RINGS.n;b++)for(const da of[1,-1]){
    ringsRaster(L,t,a,L.q[a]+da);ringsRaster(L,t,b,L.q[b]-da);
    if(ringsConnected(L,t,sx,sy))out.push({a,b,da});
    ringsRaster(L,t,a,L.q[a]);ringsRaster(L,t,b,L.q[b])}
  return out;
}
