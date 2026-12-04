// Floor type 'arena' (a boss's hall). See src/floors/index.js for the hook list.
import {bossAt} from '../bosses.js';

// Layout hook: one big open hall, walls all round; you come in at the south end and the way down is at the north end.
// c.BA is the boss ({i,cyc}); c.bossLayoutAt(i,ch) lists the tiles a boss layout marks with that character.
export function arenaLayout({W,H,cw,idx,BA,bossLayoutAt}){
  let g=null,stx=1,sty=1;const cells=[];
  // the boss's arena: one big open hall, walls all round, you come in at the south end and the way down is at the north end
  g=new Uint8Array(W*H).fill(1);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)g[idx(x,y)]=0;
  for(const c of bossLayoutAt(BA.i,'#'))g[idx(c[0],c[1])]=1;   // some arenas are not open halls (the greenhouse, the showroom)
  stx=cw;sty=H-2;
  for(let y=1;y<H-1;y+=2)for(let x=1;x<W-1;x+=2)if(!g[idx(x,y)])cells.push([x,y]);
  return {g,stx,sty,cells};
}

export default {
  kind:'arena',label:'Boss arena',archiveEntry:false,bossHall:true,
  at:depth=>!!bossAt(depth),
  noDoors:true,safe:false,gate:false,pockets:false,
  noPlace:{fizz:1,critter:1,troll:1,granny:1},
  yaw:-Math.PI/2,              // into the arena, toward the boss
  layout:arenaLayout,
  spawn(){},                   // the boss brings its own creatures
  pillars({g,idx,BA,W,H,pillars,bossPillars}){for(const c of bossPillars(BA.i,W,H)){g[idx(c[0],c[1])]=3;pillars.push([c[0]+0.5,c[1]+0.5])}},
};
