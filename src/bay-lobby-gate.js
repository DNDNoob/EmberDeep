export const lobbyReleaseSeconds=4;

// The tower starts a short release. A crewmate can latch it open from the threshold.
export function createBayLobbyGate(){
  let seconds=0,open=0,holder='',sealed=false;
  function release(){
    if(sealed||holder)return false;
    seconds=lobbyReleaseSeconds;return true;
  }
  function hold(id){
    if(sealed||holder||seconds<=0||open<.92)return false;
    holder=id;return true;
  }
  function drop(id){if(holder===id){holder='';seconds=0}}
  function finish(id){
    if(holder!==id)return false;
    drop(id);sealed=true;return true;
  }
  function step(dt){
    seconds=Math.max(0,seconds-dt);
    open=Math.max(0,Math.min(1,open+(holder||seconds>0?1:-1)*dt/.48));
  }
  function apply(state){({seconds,open,holder,sealed}=state)}
  return {release,hold,drop,finish,step,apply,get state(){return {seconds,open,holder,sealed}}};
}
