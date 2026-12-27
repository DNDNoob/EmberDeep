// The last few seconds of a run, kept so that somebody else can watch them later: where you walked, what was near you, and the bit of maze you were in.
// Pure (no THREE, no page). game.js records (step) and cuts the tape when you die (cut, saved as 'lastDeath'); viewOf turns a saved one into a stage:
// the corner of the maze with an open side toward whoever is watching. In all of it x and z are maze cells and yaw 0 looks along +x.
import {clamp} from './lib/math.js';

const EVERY=0.12,KEEP=54,N=11,HALF=5,NEAR=6;
const r2=v=>Math.round(v*100)/100;
export function createLastRun(){
  let tape=[],wait=0;
  return {
    /** me: {x,z,yaw}; mobs: things with x, z and type. */
    step(dt,me,mobs){
      if((wait-=dt)>0)return;wait=EVERY;
      const last=tape.at(-1);if(last&&Math.hypot(last.x-me.x,last.z-me.z)>3)tape=[];   // carried off somewhere else: what came before was another place
      tape.push({x:me.x,z:me.z,yaw:me.yaw,by:mobs.filter(s=>s.x>0&&Math.hypot(s.x-me.x,s.z-me.z)<NEAR).map(s=>({s,x:s.x,z:s.z}))});if(tape.length>KEEP)tape.shift();
    },
    clear(){tape=[]},
    /** What is worth keeping, or null: {depth, rows, path, foe}. open(x,z): can one stand in that cell? */
    cut(depth,open){
      const end=tape.at(-1);if(!end||tape.length<4)return null;
      const x0=Math.floor(end.x)-HALF,z0=Math.floor(end.z)-HALF,rows=[];for(let j=0;j<N;j++){let r='';for(let i=0;i<N;i++)r+=open(x0+i,z0+j)?'.':'#';rows.push(r)}
      let foe=null,b=2.4;for(const q of end.by){const d=Math.hypot(q.x-end.x,q.z-end.z);if(d<b){b=d;foe=q.s}}
      return {depth,rows,path:tape.map(q=>[r2(q.x-x0),r2(q.z-z0),r2(q.yaw)]),foe:foe?{type:foe.type|0,path:tape.map(q=>{const f=q.by.find(e=>e.s===foe);return f?[r2(f.x-x0),r2(f.z-z0)]:null})}:null};
    },
  };
}
const pair=p=>Array.isArray(p)&&p.length>=2&&p.every(Number.isFinite);
/** Is a saved one whole? */
export const validRun=q=>!!q&&Number.isInteger(q.depth)&&q.depth>0&&Array.isArray(q.rows)&&q.rows.length===N&&q.rows.every(r=>typeof r==='string'&&/^[.#]{11}$/.test(r))&&
  Array.isArray(q.path)&&q.path.length>=4&&q.path.length<=KEEP&&q.path.every(p=>pair(p)&&p.length===3)&&
  (!q.foe||Number.isInteger(q.foe.type)&&Array.isArray(q.foe.path)&&q.foe.path.length===q.path.length&&q.foe.path.every(p=>p===null||pair(p)));
/** A saved run as a stage: {rows, path, foe, every}. The last row is the side it is watched from; the quarter turn with the clearest view is picked. */
export function viewOf(q){
  const turn=k=>{
    let rows=q.rows,pt=([x,z,a=0])=>[x,z,a];
    for(let i=0;i<k;i++){const was=rows,f=pt;rows=was.map((_,j)=>[...was].map((_,c)=>was[N-1-c][j]).join(''));pt=p=>{const [x,z,a]=f(p);return [N-z,x,a+Math.PI/2]}}
    const e=pt(q.path.at(-1)),i=clamp(Math.floor(e[0]),0,N-1),j=clamp(Math.floor(e[1]),0,N-1);let n=0;while(n<2&&j+n+1<N&&rows[j+n+1][i]==='.')n++;return {rows,pt,i,j,n};
  };
  const v=[0,1,2,3].map(turn).sort((a,b)=>b.n-a.n)[0],x0=clamp(v.i-3,0,N-7),z0=clamp(v.j-3,0,N-1),z1=v.j+v.n,put=p=>{const [x,z,a]=v.pt(p);return [x-x0,z-z0,a]};
  return {rows:v.rows.slice(z0,z1+1).map(r=>r.slice(x0,x0+7)),path:q.path.map(put),foe:q.foe?{type:q.foe.type,path:q.foe.path.map(p=>p&&put(p))}:null,every:EVERY};
}
