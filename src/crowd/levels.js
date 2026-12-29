// Who in a crowd is drawn how well. Pure arithmetic, no three.js: a scene hands over its people each frame and reads back their levels.
//
// (a person marked `lite` is never drawn in full)
// Three levels. 2 is the full person (every hair and fold, a face of their own), 1 a light copy of the same person, 0 a few hundred triangles
// in the same clothes and colors. Full people are dear, so at most `cap` are drawn at once, the nearest first; `spare` more are dressed ahead
// of time, unseen, so that stepping closer never waits. A change of level melts over `fade` seconds instead of popping.
//
//   const levels=createLevels({cap:6});
//   levels.update(dt,people,eye,heading)      people: objects with x,y,z and `on` (near: how much their distance counts, 1); heading: {x,z} the way the camera looks, optional
//   levels.of(p) -> {full,mid,far,slot}       how much of each level shows, 0..1 (full+mid+far is 1), and the full copy's slot or -1
//
// A slot is a full copy somebody holds. `onSlot(slot,p)` is called when a person takes one (dress it then) and `onSlot(slot,null)` when it is free.
const DEFAULTS={
  cap:6,        // full people drawn at once
  most:99,      // fewer than that for a while, where there is much else to draw (options.most, changed as it runs; the rest melt)
  spare:2,      // more that are dressed and waiting
  near:7,       // meters inside which a person may be full
  ready:11,     // meters inside which they are dressed ahead
  mid:26,       // meters inside which they are at least the light copy
  hold:1.18,    // how much farther a level is kept than it is taken, so nobody flickers on the line
  fade:0.35,    // seconds a change takes
  behind:1.7,   // people behind the camera count as this much farther
  dressing:1,   // people dressed a frame at most
};
export function createLevels(options={}){
  const O={...DEFAULTS,...options},slots=Array.from({length:O.cap+O.spare},()=>null),state=new Map(),list=[];
  const stats={full:0,ready:0,mid:0,far:0,changes:0};
  const fresh=()=>({full:0,mid:0,far:1,slot:-1,d:Infinity,rank:0,want:0,seen:false,wasMid:false,isNew:true});
  const free=s=>{const q=slots[s];if(!q)return;const S=state.get(q);if(S)S.slot=-1;slots[s]=null;O.onSlot?.(s,null)};
  const to=(v,goal,step)=>v<goal?Math.min(goal,v+step):Math.max(goal,v-step);
  function update(dt,people,eye,heading){
    list.length=0;for(const S of state.values())S.seen=false;
    const hl=heading?Math.hypot(heading.x,heading.z)||1:1;
    for(const p of people){
      if(!p||p.on===false)continue;
      let S=state.get(p);if(!S)state.set(p,S=fresh());
      const dx=p.x-eye.x,dy=(p.y||0)-(eye.y||0),dz=p.z-eye.z,d=Math.hypot(dx,dy,dz)*(p.near??1);
      S.seen=true;S.d=d;
      // someone just out of sight can wait; someone with a full copy already keeps it unless another is clearly nearer
      const back=heading&&d>1.5&&(dx*heading.x+dz*heading.z)/hl<-0.2*d;
      S.rank=d*(back?O.behind:1)/(S.want?O.hold:1);S.p=p;list.push(S);
    }
    for(const [p,S] of state)if(!S.seen){if(S.slot>=0)free(S.slot);state.delete(p)}
    list.sort((a,b)=>a.rank-b.rank);
    // the nearest `cap` inside `near` are full; those after them, a little farther out, are only made ready
    let full=0,held=0,dressed=0;
    for(const S of list){
      const k=S.slot>=0?O.hold:1;
      S.keep=held<slots.length&&S.d<O.ready*k&&!S.p.lite;if(S.keep)held++;
      S.want=S.keep&&full<O.cap&&full<O.most&&S.d<O.near*(S.full>0?O.hold:1)?1:0;if(S.want)full++;
    }
    // a copy goes back only once it has melted away
    for(const S of list)if(S.slot>=0&&!S.keep&&S.full<=0)free(S.slot);
    for(const S of list){
      if(S.slot<0&&S.keep&&dressed<O.dressing){const s=slots.indexOf(null);if(s>=0){slots[s]=S.p;S.slot=s;dressed++;O.onSlot?.(s,S.p)}}
    }
    stats.full=stats.ready=stats.mid=stats.far=0;
    for(const S of list){
      const step=O.fade>0?dt/O.fade:1,was=S.full;
      S.full=S.slot>=0&&(!O.isReady||O.isReady(S.slot))?to(S.full,S.want,step):S.slot>=0?S.full:0;
      if(was===0&&S.full>0)stats.changes++;
      S.wasMid=S.d<O.mid*(S.wasMid?O.hold:1);
      // someone who has just appeared is at once what they should be; anyone else melts
      const rest=1-S.full;S.share=S.isNew?(S.wasMid?1:0):to(S.share,S.wasMid?1:0,step);S.isNew=false;
      S.mid=rest*S.share;S.far=rest-S.mid;
      if(S.full>0)stats.full++;else if(S.slot>=0)stats.ready++;if(S.mid>0)stats.mid++;if(S.far>0)stats.far++;
    }
    return stats;
  }
  const NONE={full:0,mid:0,far:0,slot:-1};
    // change the cap while it runs (a settings change, a speed test): everyone gives their copy back and the nearest take them again
  const setCap=n=>{for(let s=0;s<slots.length;s++)free(s);O.cap=n;slots.length=n+O.spare;slots.fill(null);for(const S of state.values()){S.full=0;S.want=0}};
  return {update,setCap,of:p=>state.get(p)||NONE,slots,stats,options:O,clear(){for(let s=0;s<slots.length;s++)free(s);state.clear()}};
}
