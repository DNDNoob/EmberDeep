// The rules of the blocky island's tag game, shared by the host of a shared visit (src/door-rooms/blockIsle.js) and the scene
// (src/block-isle.js). Pure: no three.js, no DOM.
//
// A round: one visitor pulls the sword and is the Law. COUNT seconds for everyone else to hide, then HUNT seconds of chasing.
// In a shared visit the host keeps the round on room.shared, which also reaches late joiners:
//   {r, law, npc, tagged:[ids], over:''|'law'|'hiders'|'gone', age}   age = seconds since the pull, read when it is sent
// npc is true when the Law was alone at the pull: the islanders are the hiders, and only the Law's machine knows where they are.
export const COUNT=20,HUNT=180,REACH=2.6;

// the host's distance check allows for the pose being a tenth of a second or so old
const HOST_REACH=REACH+0.9;
export function strikeLands(from,to){
  if(!Array.isArray(from)||!Array.isArray(to))return false;
  const dx=to[0]-from[0],dz=to[2]-from[2],d=Math.hypot(dx,dz);
  if(!(d<=HOST_REACH)||Math.abs(to[1]-from[1])>2.4)return false;
  return d<0.7||(Math.sin(from[3])*dx-Math.cos(from[3])*dz)/d>0.1;
}

const active=q=>!!q&&!q.over;
// end a round whose Law has left, whose friends arrived mid solo round, or whose hiders are all caught
function settle(q,members){
  if(!active(q))return false;
  if(!members.has(q.law)){q.over='gone';return true}
  if(q.npc){if(members.size>1){q.over='gone';return true}return false}
  const hiders=[...members.keys()].filter(id=>id!==q.law);
  if(!hiders.length){q.over='gone';return true}
  if(hiders.every(id=>q.tagged.includes(id))){q.over='law';return true}
  return false;
}

// One room event from member `id`. q is the current round (or null); members is the room's Map; pose(id) is the latest pose the host saw.
// Returns {q, changed}: the round to keep, and whether to send it out.
export function ruleEvent(q,members,id,kind,data,pose,now=Date.now()){
  let changed=settle(q,members);
  if(kind==='pull'){
    if(!active(q)){
      const r=(q?.r||0)+1,t0=now;
      q={r,law:id,npc:members.size===1,tagged:[],over:'',get age(){return (Date.now()-t0)/1000}};
      changed=true;
    }
  }else if(active(q)){
    if(kind==='strike'){
      if(id===q.law&&!q.npc&&q.age>=COUNT-0.5&&data!==id&&members.has(data)&&!q.tagged.includes(data)&&strikeLands(pose(id),pose(data))){
        q.tagged=[...q.tagged,data];changed=true;settle(q,members);
      }
    }else if(kind==='time'){
      if(q.age>=COUNT+HUNT-1){q.over='hiders';changed=true}
    }else if(kind==='end'){
      if(id===q.law&&q.npc&&q.age>=COUNT-0.5){q.over='law';changed=true}
    }
  }
  return {q,changed};
}
