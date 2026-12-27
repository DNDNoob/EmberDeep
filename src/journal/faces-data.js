// What the townspeople the player has met look like, for their portraits: the save 'aritorFaces', {v:1, faces:{<person id>:[seed, role,
// people, body, old, dull]}} -- what aritorLook (assets/aritor-people.js) needs to make the same person again (life.js lookOf).
// Written by aritor/people/society.js for those met, and kept as they were last seen. Pure; a broken or foreign save gives nothing.
import {ARITOR_BODIES,PEOPLES} from '../assets/aritor-people.js';

export const FACES_KEY='aritorFaces',FACES_KEPT=400;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const cleanFace=f=>Array.isArray(f)&&Number.isInteger(f[0])&&typeof f[1]==='string'&&/^[a-z]{1,12}$/.test(f[1])&&
  (f[2]===''||typeof f[2]==='string'&&own(PEOPLES,f[2]))&&typeof f[3]==='string'&&own(ARITOR_BODIES,f[3])&&(f[4]===0||f[4]===1)&&Number.isFinite(f[5])&&f[5]>0&&f[5]<=1
  ?f.slice(0,6):null;
export function cleanFaces(value){
  const faces=new Map(),saved=value&&value.v===1&&value.faces&&typeof value.faces==='object'?value.faces:{};
  for(const [id,f] of Object.entries(saved).slice(-FACES_KEPT)){const q=id!=='__proto__'&&cleanFace(f);if(q)faces.set(id,q)}
  return faces;
}
// -> the model spec of a portrait (game.js journalModel; the 'aritor-person' catalog entry takes it as it is)
export const faceLook=([seed,role,people,body,old,dull])=>({model:'aritor-person',seed,role,...(people&&{people}),body,old:!!old,dull});
