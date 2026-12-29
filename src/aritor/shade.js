// Instanced shadow casters, map by map. A batch of trees or people is one draw in every shadow map it is told to cast into, even when nobody of it
// stands within that map: near the eye most kinds have none. A caster is {m: its mesh, A: instanced attribute (x,y,z first, scale fourth if `scaled`),
// r: how far it reaches from its middle, y: how high that is}. Pure arithmetic over the map's own camera, so nothing that would show is left out.
//   castInto(casters,cam)   before a map is drawn: shows the batches with somebody in it, hides the others
export function castInto(casters,cam){
  const e=cam.matrixWorldInverse.elements,half=cam.right;
  for(const q of casters){
    const n=q.m.geometry.instanceCount;let any=false;
    if(n>0){const a=q.A.array;for(let i=0;i<n;i++){const o=i*4,s=q.scaled?a[o+3]:1,x=a[o],y=a[o+1]+q.y*s,z=a[o+2],r=half+q.r*s;
      if(Math.abs(e[0]*x+e[4]*y+e[8]*z+e[12])<r&&Math.abs(e[1]*x+e[5]*y+e[9]*z+e[13])<r){any=true;break}}}
    q.m.visible=any;
  }
}
