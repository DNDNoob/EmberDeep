// Floor type 'glass' (The Glass Forest): an open crystal wood. Trails wind between groves of see-through trees, widen into glades,
// fork and rejoin, with a few dead-end spurs (glassLayout below). The scenery lives in src/glass-forest.js. Collision is the tile grid,
// like any maze. See src/floors/index.js for the hook list.
import {decorateGlass,glassAir,disposeGlass} from '../glass-forest.js';
import {keepLargest} from '../lib/carve.js';

// Layout hook. Trail junctions on a jittered triangular net are linked by a random spanning tree (the journey) and some extra
// links (the loops and forks), with a few stubs that go nowhere. The whole picture is then drawn through a slow warp, so every trail
// winds, and what is left between the trails is the groves. A few junctions open into glades with trees to weave around.
export function glassLayout({W,H,rng,ri,idx,DIRS}){
  let out=null;
  for(let attempt=0;attempt<12;attempt++){
    const g=new Uint8Array(W*H).fill(1);
    // the junctions: rows of a triangular net, each one nudged
    const rows=Math.max(3,Math.round((H-5)/5.6)+1),cols=Math.max(3,Math.round((W-5)/6.4)+1),dx=(W-6)/(cols-.5),dy=(H-6)/(rows-1),nodes=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)
      nodes.push({x:3+(i+(j&1)*.5)*dx+(rng()-.5)*2.4,y:3+j*dy+(rng()-.5)*2.4});
    const links=[];
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)
      if(Math.hypot(nodes[i].x-nodes[j].x,nodes[i].y-nodes[j].y)<Math.max(dx,dy)*1.3)links.push({i,j,w:rng()});
    links.sort((p,q)=>p.w-q.w);
    const up=nodes.map((_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i};
    // a trail is a bent line of two pieces
    const trails=[],trail=(a,b,r,part=1)=>{
      const bend=(rng()<.5?-1:1)*(.12+rng()*.22),mx=(a.x+b.x)/2-(b.y-a.y)*bend,my=(a.y+b.y)/2+(b.x-a.x)*bend;
      trails.push([a.x,a.y,mx,my,r]);
      if(part===1)trails.push([mx,my,b.x,b.y,r]);
    };
    const extra=.07+attempt%3*.05;
    for(const l of links){const a=root(l.i),b=root(l.j),r=1.04+rng()*.32+(attempt%4)*.035;
      if(a!==b){up[a]=b;trail(nodes[l.i],nodes[l.j],r)}
      else if(l.w>0&&rng()<extra)trail(nodes[l.i],nodes[l.j],r);
      else if(rng()<.09)trail(nodes[l.i],nodes[l.j],.95,.5);   // a stub
    }
    // glades: round clearings at a few junctions, well apart
    const glades=[];
    for(let n=0;n<80&&glades.length<4;n++){const c=nodes[ri(nodes.length)];
      if(glades.every(o=>Math.hypot(o.x-c.x,o.y-c.y)>11))glades.push({x:c.x,y:c.y,r:2.6+rng()*.9})}
    // the warp, and a ragged tree line round the edge
    const ph=[];for(let i=0;i<6;i++)ph.push(rng()*6.28);
    const amp=1.4;
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const cx=x+.5,cy=y+.5;
      const px=cx+amp*(Math.sin(cy*.62+ph[0])*.7+Math.sin((cx+cy)*.37+ph[1])*.45);
      const py=cy+amp*(Math.sin(cx*.58+ph[2])*.7+Math.sin((cx-cy)*.41+ph[3])*.45);
      const d=Math.min(x,y,W-1-x,H-1-y),along=Math.min(x,W-1-x)<Math.min(y,H-1-y)?y:x;
      if(d<1.2+.9*Math.sin(along*.6+ph[4]+(x<W/2?0:2))+.5*Math.sin(along*1.4+ph[5])-.3)continue;
      let open=glades.some(c=>Math.hypot(px-c.x,py-c.y)<c.r);
      for(let k=0;!open&&k<trails.length;k++){
        const [ax,ay,bx,by,r]=trails[k],vx=bx-ax,vy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*vx+(py-ay)*vy)/(vx*vx+vy*vy||1)));
        open=Math.hypot(px-ax-vx*t,py-ay-vy*t)<r;
      }
      if(open)g[idx(x,y)]=0;
    }
    // trees to weave around, in the glades and wide forks: only where all eight tiles about them are open, so nothing is closed off
    const clear=(x,y,skip)=>{for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const k=idx(x+i,y+j);if(g[k]&&k!==skip)return false}return true};
    const spots=[];for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++)if(!g[idx(x,y)])spots.push([x,y]);
    for(let i=spots.length-1;i>0;i--){const j=ri(i+1),t=spots[i];spots[i]=spots[j];spots[j]=t}
    for(const [x,y] of spots){
      if(!clear(x,y)||(!glades.some(c=>Math.hypot(x+.5-c.x,y+.5-c.y)<c.r)&&rng()>.06))continue;
      g[idx(x,y)]=1;
      for(let n=ri(3),cx=x,cy=y;n>0;n--){const d=DIRS[ri(4)],nx=cx+d[0],ny=cy+d[1];   // usually a little grove
        if(nx<2||ny<2||nx>W-3||ny>H-3||g[idx(nx,ny)]||!clear(nx,ny,idx(cx,cy)))break;
        g[idx(nx,ny)]=1;cx=nx;cy=ny}
    }
    // two trees touching only at their corners look like a way through that is not one
    for(let y=1;y<H-2;y++)for(let x=1;x<W-2;x++){
      const a=g[idx(x,y)],b=g[idx(x+1,y)],c=g[idx(x,y+1)],d=g[idx(x+1,y+1)];
      if(a===d&&b===c&&a!==b)g[a?idx(x,y):idx(x+1,y)]=0;
    }
    breakStraights(g,W,H,rng);
    const n=keepLargest(g,W,H),share=n/((W-2)*(H-2));
    const open=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)])open.push([x,y]);
    // start near one edge of the wood, so the far side is a real walk
    const rim=nodes.filter(q=>!g[idx(q.x|0,q.y|0)]).sort((p,q)=>Math.hypot(q.x-W/2,q.y-H/2)-Math.hypot(p.x-W/2,p.y-H/2));
    if(!rim.length)continue;
    const s=rim[ri(Math.min(5,rim.length))],stx=s.x|0,sty=s.y|0;
    // cells: where the shards, the way down and the other things may be
    out={g,stx,sty,cells:open.filter(c=>(c[0]+c[1])%2===0)};
    if(share>=.515&&share<=.6&&detour(g,W,H,stx,sty,out.cells)>=1.4)break;
  }
  return out;
}

// no 1-wide corridor runs straight for more than five tiles: open the side of its middle
function breakStraights(g,W,H,rng){
  for(let pass=0;pass<4;pass++)for(const [along,across] of [[1,W],[W,1]])
    for(let a=1;a<(along===1?H:W)-1;a++){
      let run=0;
      for(let b=1;b<(along===1?W:H)-1;b++){
        const i=a*across+b*along;
        run=!g[i]&&g[i-across]===1&&g[i+across]===1?run+1:0;
        if(run<6)continue;
        const m=i-2*along,side=a>1&&(a>=(along===1?H:W)-2||rng()<0.5)?-across:across;
        g[m+side]=0;run=2;
      }
    }
}

// how much longer the walk to the farthest cell is than the straight line to it
function detour(g,W,H,stx,sty,cells){
  const d=new Int32Array(W*H).fill(-1),q=[sty*W+stx];d[q[0]]=0;
  for(let h=0;h<q.length;h++){const c=q[h];for(const n of [c-1,c+1,c-W,c+W])if(!g[n]&&d[n]<0){d[n]=d[c]+1;q.push(n)}}
  let far=null,best=0;for(const [x,y] of cells)if(d[y*W+x]>best){best=d[y*W+x];far=[x,y]}
  return far?best/Math.hypot(far[0]-stx,far[1]-sty):0;
}

export default {
  kind:'glass',label:'The Glass Forest',title:'The Glass Forest',previewDepth:18,bi:2,
  at:depth=>depth%48===18,
  layout:glassLayout,
  safe:'free',
  gate:false,                                          // trails loop: there is no one way through to lock
  trapCells({g,W,H,safeMask,d0,idx}){   // spikes beside the trees, on the trails
    const tc=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)]&&!safeMask[idx(x,y)]&&(x+y)%2===1&&d0[idx(x,y)]>4&&
      (g[idx(x-1,y)]===1||g[idx(x+1,y)]===1||g[idx(x,y-1)]===1||g[idx(x,y+1)]===1))tc.push([x,y]);
    return tc;
  },
  openSky:true,                                        // crystal trees instead of stone walls, sky instead of a ceiling
  sconces:false,wallProps:false,noBanners:true,        // nothing solid to fix them to
  pillars:false,pockets:false,rubble:false,litter:false,
  propTypes:()=>['bones','sack','bones','urn'],
  groundQuad:(F,x,y)=>!!F.seen&&!(F.safe?.room&&F.safeMask[y*F.W+x]),   // the forest floor is one sheet; the sanctuary keeps its own
  decorate:decorateGlass,
  air:glassAir,
  env:.4,                                              // the crystal wants something to reflect
  lamps:{list:F=>F.glassLamps||[],col:[.34,.82,1],power:1.15},
  ownsMesh:mesh=>!!mesh.userData.glassForest,
  disposeMesh:disposeGlass,
};
