// Floor type 'cavern' (The Great Caverns). See src/floors/index.js for the hook list.
// The Great Caverns are a few very large chambers joined by winding passages, with little grottos off to the side. Its mesh (domed
// vaults, rough rock, stalactites, crystals, pools) is in src/cavern-mesh.js.
import {buildCavern,disposeCavern,cavernLamps,clearance} from '../cavern-mesh.js';

// Layout hook: returns {g,stx,sty,cells}, or null when no cavern big enough came out (the floor then falls back to the maze).
export function cavernLayout({W,H,rng,ri,idx,DIRS}){
  for(let attempt=0;attempt<8;attempt++){
    const g=new Uint8Array(W*H).fill(1);
    // a round brush that never touches the border wall
    const dig=(x,y,r)=>{for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++)
      if(i>0&&j>0&&i<W-1&&j<H-1&&Math.hypot(i+0.5-x,j+0.5-y)<=r)g[idx(i,j)]=0};
    // a chamber with a lumpy rim: an ellipse whose radius wobbles with the angle
    const chamber=(c)=>{const a=rng()*6.28,b=rng()*6.28;
      for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const dx=(i+0.5-c.x)/c.sx,dy=(j+0.5-c.y)/c.sy,t=Math.atan2(dy,dx);
        if(Math.hypot(dx,dy)<c.r*(1+0.14*Math.sin(3*t+a)+0.09*Math.sin(5*t+b)))g[idx(i,j)]=0}};
    // a passage that wanders from a to b
    const passage=(a,b,r)=>{const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,amp=(rng()-0.5)*Math.min(7,len*0.6),ph=rng()*6.28;
      for(let t=0;t<=1;t+=0.4/len){const s=amp*Math.sin(Math.PI*t)+Math.sin(t*len*0.9+ph)*0.6*Math.sin(Math.PI*t);
        const x=a.x+dx*t-dy/len*s,y=a.y+dy*t+dx/len*s;
        dig(Math.max(1.6,Math.min(W-1.6,x)),Math.max(1.6,Math.min(H-1.6,y)),r)}};
    // where to put the next one: the candidate with the most room between it and what is already there
    const place=(list,r)=>{let best=null;
      for(let k=0;k<24;k++){const x=1+r+rng()*Math.max(0,W-2-2*r),y=1+r+rng()*Math.max(0,H-2-2*r);
        let gap=1e9;for(const c of list)gap=Math.min(gap,Math.hypot(c.x-x,c.y-y)-c.r-r);
        if(!best||gap>best.gap)best={x,y,r,gap}}
      return best};
    const halls=[],nHalls=Math.max(3,Math.min(6,Math.round(W*H/250))),big=Math.min(7,3.2+W*0.09);
    for(let n=0;n<nHalls;n++){
      const r=n===0?big:big*(0.6+rng()*0.3),c=place(halls,r);
      c.sx=0.85+rng()*0.35;c.sy=0.85+rng()*0.35;halls.push(c);chamber(c);
    }
    // join every hall to its nearest joined neighbor, then close one loop
    const joined=[halls[0]],left=halls.slice(1),links=new Set();
    while(left.length){
      let best=null;
      for(const a of joined)for(let k=0;k<left.length;k++){const d=Math.hypot(a.x-left[k].x,a.y-left[k].y);if(!best||d<best.d)best={a,k,d}}
      const b=left.splice(best.k,1)[0];passage(best.a,b,1.05+rng()*0.35);links.add(halls.indexOf(best.a)+':'+halls.indexOf(b));joined.push(b);
    }
    {let best=null;
      for(let i=0;i<halls.length;i++)for(let j=i+1;j<halls.length;j++){if(links.has(i+':'+j)||links.has(j+':'+i))continue;
        const d=Math.hypot(halls[i].x-halls[j].x,halls[i].y-halls[j].y);if(!best||d<best.d)best={i,j,d}}
      if(best)passage(halls[best.i],halls[best.j],1.0)}
    // side grottos on narrow crawls
    const all=halls.slice();
    for(let n=0,N=2+ri(3)+(W>29?2:0);n<N;n++){
      const c=place(all,1.6+rng()*0.9);if(c.gap<-0.5)continue;
      let near=halls[0];for(const h of halls)if(Math.hypot(h.x-c.x,h.y-c.y)<Math.hypot(near.x-c.x,near.y-c.y))near=h;
      c.sx=c.sy=1;all.push(c);chamber(c);passage(c,near,0.75);
    }
    // grind off the single teeth of rock the brushes leave
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){if(!g[idx(x,y)])continue;
      let n=0;for(const d of DIRS)if(!g[idx(x+d[0],y+d[1])])n++;if(n>=3)g[idx(x,y)]=0}
    // keep the largest connected part
    const lab=new Int32Array(W*H);let bestL=0,bestN=0,L=0;
    for(let i=0;i<W*H;i++){
      if(g[i]||lab[i])continue;
      L++;let n=0;const q=[i];lab[i]=L;
      while(q.length){const c=q.pop();n++;const cx=c%W,cy=(c/W)|0;
        for(const d of DIRS){const ni=idx(cx+d[0],cy+d[1]);if(!g[ni]&&!lab[ni]){lab[ni]=L;q.push(ni)}}}
      if(n>bestN){bestN=n;bestL=L}
    }
    if(bestN<W*H*0.3)continue;
    for(let i=0;i<W*H;i++)if(lab[i]!==bestL)g[i]=1;
    const open=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)])open.push([x,y]);
    const [stx,sty]=open[ri(open.length)];
    return {g,stx,sty,cells:open.filter(c=>(c[0]+c[1])%2===0)};
  }
  return null;
}

const AIR={amb:[0.034,0.052,0.09],fog:[0.056,0.105,0.19],density:0.046};

export default {
  kind:'cavern',label:'The Great Caverns',previewDepth:42,title:'The Great Caverns',
  bi:2,biForced:true,ix:0,      // always the cool blue rock of the Frostvault (plain): warm biomes at these depths turn the halls to mud
  at:depth=>depth>=42&&(depth%48===42||depth%48===10),
  wet:1,                       // the wall textures are always dripping
  gate:false,                  // no locked gate on a cavern floor
  sconceDiv:34,noBanners:true,wallProps:false,   // nothing hangs on a chain: the roof is far overhead
  half:depth=>Math.min(10+depth,20),   // a little wider than other floors: chambers need room
  layout:cavernLayout,
  torchK:1.2,
  air:()=>AIR,                 // thin blue haze and a lifted ambient: the far side of a hall and its roof read, and it is still a dark cave
  ownPillars:true,             // the columns are part of the cave mesh
  mesh:F=>F.sdoors?buildCavern(F):undefined,   // a passing landing has no doors list: it takes the plain quads
  ownsMesh:mesh=>!!mesh.userData.cavern,
  disposeMesh:disposeCavern,
  lamps:{list:cavernLamps,col:[.38,.72,.8],power:1.1},
  safe:'free',
  pillars(c){   // columns of stone out in the halls, from the floor's own rng
    const {g,W,H,stx,sty,idx,rng,pillars}=c,room=clearance(g,W,H);
    for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
      // only on the odd tiles: shards, gems and everything else are placed on the even ones, and must not end up inside the rock
      if((x+y)%2===0||g[idx(x,y)]||room(x+0.5,y+0.5)<2||(x===stx&&y===sty))continue;
      if(rng()<0.09&&!pillars.some(q=>Math.hypot(q[0]-x-0.5,q[1]-y-0.5)<3.2)){g[idx(x,y)]=3;pillars.push([x+0.5,y+0.5])}
    }
  },
  trapCells({g,W,H,safeMask,d0,idx}){   // spike traps may sit on any checkerboard tile of a cavern, not just corridors
    const tc=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)]&&!safeMask[idx(x,y)]&&(x+y)%2===1&&d0[idx(x,y)]>4)tc.push([x,y]);
    return tc;
  },
  propTypes:special=>['bones','bones','sack',special,special,special,'urn'],
};
