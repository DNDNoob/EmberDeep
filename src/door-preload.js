// Strange doors open with no wait: the rooms behind the doors nearest the player are built ahead of time, quietly, in idle time on the
// floor (ROOMS.preload in src/rooms.js: a scene of their own, shaders compiled in the background, one frame drawn off screen). When the
// player walks through, the room is already there. Every door room gets this from its descriptor; a room whose build touches the page
// or other state outside its scene opts out with preload:false (see "Preloading" in docs/strange-doors.md).
//
// ctx (from src/game.js):
//   rooms        the room manager (createRooms)
//   roomDef      kind -> descriptor
//   floor()      the floor being played (null in the lobby)
//   player()     {x,z} on that floor
//   seedOf(door) the seed the door's room is built with (doorSeed)
//   idle()       true when nothing else is going on: the floor is being played, no loading screen, no room open
//   limit        how many rooms to keep built at once
export function createDoorPreloader(ctx){
  const {rooms,roomDef}=ctx;
  let timer=0,running=false,again=false;
  const failed=new Set();   // rooms that threw while built ahead: built on the spot as before, and not tried again
  // the unused doors with a room that can be built ahead, nearest first, one per kind (a floor holds one door of each kind)
  function wanted(n=ctx.limit){
    const F=ctx.floor(),p=ctx.player();
    if(!F?.sdoors?.length||!p)return [];
    const seen=new Set();
    return F.sdoors.filter(d=>!d.used&&rooms.preloadable(d.kind))
      .map(d=>({door:d,kind:d.kind,seed:ctx.seedOf(d),dist:Math.hypot(d.tx+0.5-p.x,d.ty+0.5-p.z)}))
      .filter(w=>!failed.has(rooms.preloadKey(w.kind,w.seed)))
      .sort((a,b)=>a.dist-b.dist)
      .filter(w=>!seen.has(w.kind)&&seen.add(w.kind))
      .slice(0,n);
  }
  const later=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:1500}):setTimeout(fn,200);
  // one room per idle slot: drop the rooms no longer wanted, then build the nearest one that is missing and wait for it to warm
  async function step(){
    if(!ctx.floor())return;   // the lobby: the next floor starts again with reset()
    if(!ctx.idle()){setTimeout(kick,1000);return}
    const want=wanted(),floor=ctx.floor();
    // keep what is built for one door more than the limit, so walking between two doors does not rebuild them in turn
    rooms.dropPreloads(new Set(wanted(ctx.limit+1).map(w=>rooms.preloadKey(w.kind,w.seed))));
    const next=want.find(w=>!rooms.preloadState(w.kind,w.seed));
    if(!next)return;
    // a room that bakes heavy scenery first (descriptor warm) is built once its bake is done, so it opens on the real scenery
    try{await roomDef(next.kind)?.warm?.(next.seed)}catch(e){}
    if(ctx.floor()!==floor||next.door.used)return void kick();
    await new Promise(res=>later(res));
    if(!ctx.idle()||ctx.floor()!==floor||next.door.used)return void kick();
    const st=rooms.preload(next.kind,next.seed);
    if(st)await st.ready;
    else if(ctx.idle())failed.add(rooms.preloadKey(next.kind,next.seed));
    kick();
  }
  // ask for the next step (soon, in idle time); safe to call as often as you like, every step of the player included
  function kick(){
    if(running){again=true;return}
    if(timer)return;
    timer=setTimeout(()=>{
      timer=0;running=true;again=false;
      step().catch(e=>console.warn('Door preload',e)).finally(()=>{running=false;if(again)kick()});
    },400);
  }
  // build the wanted rooms right away, one after another (behind a loading screen that is up anyway); resolves when they are warm
  async function now(){
    if(running)return;
    running=true;
    try{
      for(const w of wanted()){
        // a room that bakes scenery first could hold the loading screen for seconds: it is left to the idle steps
        if(rooms.preloadState(w.kind,w.seed)||roomDef(w.kind)?.warm)continue;
        const st=rooms.preload(w.kind,w.seed);
        if(st)await st.ready;else failed.add(rooms.preloadKey(w.kind,w.seed));
      }
    }catch(e){console.warn('Door preload',e)}
    finally{running=false;kick()}
  }
  return {
    kick,now,
    // the floor changed (or the run ended): forget the old floor's rooms, then start on the new one
    reset(){rooms.dropPreloads();failed.clear();kick()},
    state:()=>({wanted:wanted().map(w=>w.kind),built:rooms.preloads(),hits:rooms.preloadHits}),
  };
}
