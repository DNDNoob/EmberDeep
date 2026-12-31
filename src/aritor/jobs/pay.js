// What a job pays in setil (docs/aritor.md "Jobs"): its tier's pay, and about two setil for every minute of walking it asks. The minutes are an
// estimate from the job's own places, in the order they are written, from the job board: straight lines a little longer than the crow's, at the
// walker's pace, and a flat allowance for every ferry crossing. Pure: the same job in the same city always pays the same.
//   travelMinutes(spots,{start,stop,stage}) -> minutes   spots: [{x,z}] in order; stop(p) -> the ferry stop that serves p (0: the mainland);
//   stage: where the mainland boards the ferry
import {MOST_EXTRA,rewardOf} from './rules.js';

export const PER_MINUTE=2,WALK=7,DETOUR=1.3,FERRY_SECONDS=210;

export function travelMinutes(spots,{start,stop=()=>0,stage=start}){
  let from=start,seconds=0;
  const walk=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)*DETOUR/WALK;
  for(const to of spots){
    const a=stop(from),b=stop(to);
    if(a===b)seconds+=walk(from,to);
    else seconds+=FERRY_SECONDS+(a?0:walk(from,stage))+(b?0:walk(stage,to));
    from=to;
  }
  return seconds/60;
}
export const payFor=(job,minutes)=>rewardOf(job).setil+Math.max(0,Math.min(MOST_EXTRA,Math.round(PER_MINUTE*minutes)||0));
