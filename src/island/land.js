// The landform and the hollow in it, worked out in a worker so the game does not feel it; on the page itself, in small slices, where workers are not to be had.
import {generateTerrain,landQueries} from './terrain-gen.js';
import {generateCave,caveShape} from './cave-gen.js';

const SOURCE=typeof __LAND_WORKER__==='string'?__LAND_WORKER__:'';
const away=seed=>new Promise((res,rej)=>{
  const url=URL.createObjectURL(new Blob([SOURCE],{type:'text/javascript'})),w=new Worker(url),end=f=>v=>{w.terminate();URL.revokeObjectURL(url);f(v)};
  w.onmessage=end(e=>{const {land,cave}=e.data;res({T:landQueries(land),cave:Object.assign(caveShape(seed,cave.drip),cave)})});w.onerror=end(e=>rej(new Error(e.message||'worker')));w.postMessage({seed});
});
export async function makeLand(seed,tick){
  if(SOURCE&&typeof Worker==='function')try{return await away(seed)}catch(e){console.warn('island: working on the page instead',e.message)}
  const T=await generateTerrain(seed,{tick});return {T,cave:await generateCave(seed,{ground:T.heightAt,tick})};
}
