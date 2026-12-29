// Where the party's riders are on something that goes about (ferries, carriages): each tells the room's 'aboard' message where they are in its
// own frame, and everyone draws them there. A kind that is not ours is left alone. Pure.
//   createAboard({valid(q),place(p,x,z) -> {x,y,z}}) -> {recv(id,q), tick(dt), peer(id), list, tell(dt,q,send)}
const STALE=6;
export function createAboard({valid,place}){
  const peers=new Map();let beat=0,sent=false;
  return {
    list:peers,
    recv(id,q){if(q===null)peers.delete(String(id));else if(valid(q)){const p=peers.get(String(id)),same=p&&p.k===q.k&&p.c===q.c;peers.set(String(id),{...q,left:STALE,sx:same?p.sx:q.lx,sz:same?p.sz:q.lz})}},
    tick(dt){for(const p of peers.values())p.left-=dt;for(const [id,p] of peers)if(p.left<0)peers.delete(id)},
    peer(id){const p=peers.get(String(id));if(!p)return null;p.sx+=(p.lx-p.sx)*0.2;p.sz+=(p.lz-p.sz)*0.2;return {...place(p,p.sx,p.sz),moving:Math.hypot(p.lx-p.sx,p.lz-p.sz)}},
    // our own, five times a second while aboard and once on getting off
    tell(dt,q,send){if(!send)return;const on=!!q;beat+=dt;if(on?beat>0.2:sent){beat=0;sent=on;send(q)}},
  };
}
