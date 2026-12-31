// The trees of the college quad, told once: the model can draw them as blobs (assets/aritor-landmarks.js), the city plants real ones there
// instead (trees.js) and their trunks are in the way (plan.js). Pure. Frame: the quad's own.
import {mulberry32} from '../lib/rng.js';

// the seed a landmark is built from when its place names none
export const seeded=p=>({...p,seed:p.seed??(Math.abs(Math.round(p.x*7+p.z*13))%997)+1});

// [{x,z,r (crown),kind,scale}]: three broadleaves along each corner's long side and an olive by the short one
export function quadTrees(p){
  const o=seeded(p),R=mulberry32(o.seed*7919+11),w=(o.w||104)/2,d=(o.d||84)/2,out=[],
    add=(x,z,r,kind)=>out.push({x,z,r,kind,scale:r*(kind==='olive'?.5:.33)});   // (a broad stands 9 m at scale 1, an olive 5.5)
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(let i=0;i<3;i++){const x=sx*(14+i*13+R()*3),z=sz*(d-12-R()*4);add(x,z,2.2+R(),'broad')}
    add(sx*(w-13),sz*(12+R()*5),3.2,'olive');
    for(let i=0;i<42;i++)R();   // (the stream the spots were first drawn from also set the flowers: they stay where they were)
  }
  return out;
}
