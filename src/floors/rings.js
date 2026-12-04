// Floor type 'rings' (the Turning Rings; the ring rules live in src/rings.js). See src/floors/index.js for the hook list.
import {RINGS,ringsHalf,ringsLayout} from '../rings.js';
import {mulberry32,hashStr} from '../lib/rng.js';

// Layout hook: ten rings round a middle room; you come in at the bottom of the outermost ring. Returns {g,stx,sty,cells,RL}.
export function ringsFloorLayout({W,H,depth,seedStr,idx}){
  let g=null,stx=1,sty=1,RL=null;const cells=[];
  // the Turning Rings (src/rings.js): ten rings round a middle room; you come in at the bottom of the outermost ring
  RL=ringsLayout(mulberry32(hashStr(seedStr+'#rings'+depth)),W);g=new Uint8Array(W*H).fill(1);
  for(let i=0;i<W*H;i++)if(RL.layer[i]>=0)g[i]=RL.base[i];
  stx=RL.c;sty=RL.c;for(let y=H-1;y>RL.c;y--)if(RL.layer[y*W+RL.c]===RINGS.n&&!g[y*W+RL.c]){sty=y;break}
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!g[idx(x,y)])cells.push([x,y]);
  return {g,stx,sty,cells,RL};
}

export default {
  kind:'rings',label:'The Turning Rings',previewDepth:6,genTitle:'The Turning Rings',
  at:depth=>depth>=6&&depth%8===6,
  noDoors:true,safe:false,pillars:false,pockets:false,litter:false,
  half:ringsHalf,              // half the width in cells (the other floors use min(8+depth,20))
  cellCount:400,               // item and sconce budgets count this many cells
  layout:ringsFloorLayout,
};
