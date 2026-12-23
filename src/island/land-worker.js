// The island's seconds of arithmetic, off the page's own thread. Bundled on its own by build.mjs and started from land.js.
import {generateTerrain} from './terrain-gen.js';
import {generateCave} from './cave-gen.js';

const plain=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>typeof v!=='function'));
onmessage=async e=>{
  const {seed}=e.data,T=await generateTerrain(seed),{mesh,volume,drip,crystals,worms}=await generateCave(seed,{ground:T.heightAt}),land=plain(T);
  const move=[...Object.values(land),...Object.values(mesh),volume.light,volume.dir].filter(v=>ArrayBuffer.isView(v)).map(v=>v.buffer);
  postMessage({land,cave:{mesh,volume,drip,crystals,worms}},[...new Set(move)]);
};
