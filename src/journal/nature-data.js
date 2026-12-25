// The Nature chapter's save, 'aritorNature': {v:1, seen:{<species id>:{where, at}}}. The first sighting of each is kept and never
// written over. Pure; a broken or foreign save gives an empty book. Never changes what it is given.
import {SPECIES} from './nature-species.js';

export const NATURE_KEY='aritorNature';
export function cleanNature(value){
  const seen={},saved=value&&value.v===1&&value.seen&&typeof value.seen==='object'?value.seen:{};
  for(const {id} of SPECIES){
    const e=Object.prototype.hasOwnProperty.call(saved,id)&&saved[id];if(!e||typeof e!=='object')continue;
    const where=typeof e.where==='string'?e.where.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,160):'';
    seen[id]={where,at:Number.isFinite(e.at)&&e.at>0?Math.floor(e.at):0};
  }
  return {v:1,seen};
}
