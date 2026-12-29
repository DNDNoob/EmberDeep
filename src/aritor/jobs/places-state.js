// What a crawler's side quests have changed at their places (quest-places.js), worked out from the jobs' own saved state and nothing else: so it
// is kept in the crawler's save, is back after a load, and is gone for one who never took the job or gave it up. A finished island keeps its
// roots and the young one, a finished hymn stays readable; the garden goes back to the hour. A party sees each other's work while its holder is
// there (merge). Pure.
import {parts} from './rules.js';
import {jobDef} from './index.js';

export const COVERS=6,STALKS=11;
export const blank=()=>({read:[],c:Array(COVERS).fill(null),g:0,l:1,r:0,p:0,y:0});
const tag=(id,t)=>jobDef(id).steps.findIndex(s=>s.tag===t);
const count=a=>Object.keys(a.k).length;
export function placeState(S,{day=0,koshid=false}={}){
  const o=blank(),A=S.active;
  if(koshid&&(A.windows||S.done.windows))o.read=['all'];
  const s=A.sparks;
  if(s){const g=tag('sparks','gather'),c=tag('sparks','cover');
    for(let j=0;j<parts(jobDef('sparks').steps[g]).length;j++)if(s.i>g||s.i===g&&s.k[j])o.g|=1<<j;
    // (before Lissan is found the gardeners see to their own beds)
    if(s.i>=g)o.c=o.c.map((_,j)=>s.i>c||s.i===c&&s.k[j]?1:0)}
  const r=A.roots;
  if(S.done.roots)Object.assign(o,{l:0,r:1,p:6,y:1});
  else if(r){const n=parts(jobDef('roots').steps[tag('roots','load')]).length,l=tag('roots','load'),p=tag('roots','pods'),y=tag('roots','young');
    o.l=r.i>l?0:r.i===l?1-count(r)/n:1;o.r=r.i>tag('roots','roots')?1:0;o.p=r.i>p?6:0;
    // the young island is up from the next day after the seeds went in
    o.y=r.i>y||r.i===y&&day>r.last?1:0}
  return o;
}
export const changed=o=>o.g!==0||o.r>0||o.p>0||o.y>0||o.l<1||o.c.some(v=>v!==null);
// a friend's, checked
export function cleanPlaces(d){
  if(!d||!Array.isArray(d.c)||d.c.length!==COVERS)return null;
  const n=(v,max,def)=>Number.isFinite(v)?Math.max(0,Math.min(max,v)):def;
  return {read:[],c:d.c.map(v=>v===0||v===1?v:null),g:n(d.g,(1<<STALKS)-1,0)|0,l:n(d.l,1,1),r:n(d.r,1,0),p:n(d.p,6,0)|0,y:n(d.y,1,0)};
}
// what is seen: the most that anyone here has done
export function merge(mine,others){
  const o={...mine,c:mine.c.slice()};
  for(const q of others){for(let i=0;i<COVERS;i++)if(q.c[i]!==null)o.c[i]=Math.max(o.c[i]??0,q.c[i]);o.g|=q.g;o.l=Math.min(o.l,q.l);o.r=Math.max(o.r,q.r);o.p=Math.max(o.p,q.p);o.y=Math.max(o.y,q.y)}
  return o;
}
// put it on the places. Only what differs is touched, so the view is not told to look again for nothing
export function showPlaces(T,o){
  if(!T)return;
  for(const w of T.windows){const text=o.read.length?w.line:w.koshid;if(w.text!==text)T.inscribe(w.god,o.read.length?w.line:null)}
  for(const [i,c] of (T.blossoms?.covers||[]).entries())if(c.want!==o.c[i])T.cover(i,o.c[i]);
  for(const [i,f] of T.faddras.entries()){const on=!!(o.g>>i&1);if(f.gathered!==on)T.gather(i,on)}
  const D=T.island;if(!D)return;
  D.load(o.l);D.roots(o.r);D.young(o.y);if(D.state.pods!==o.p)D.pods.set(o.p);
}
