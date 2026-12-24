// Adaptive resolution: fed every frame's time, it answers the render scale (1 down to 0.5) for the scene being drawn. Pure (no page, no
// renderer), so tools/adaptive_test.mjs can drive it. Each scene kind ('maze', 'room:<kind>') keeps its own scale for the session: a heavy
// room never leaves the floor blurry, and a heavy floor never follows you into a room.
//   frame(scene,dt,measuring): scene is the key being drawn (null keeps the last one, e.g. while paused); measuring is false while the
//   frame says nothing about drawing speed (loading, building, paused, hidden tab).
export function createAdaptiveScale({min=0.5,step=0.1,slow=47,fast=57,goodWindows=4,grace=1.5,gap=1}={}){
  const scenes=new Map(),tenth=v=>Math.round(v*1000)/1000;
  let key='maze',acc=0,n=0,worst=0,wait=grace,fps=0,pinned=null;
  const of=k=>{let s=scenes.get(k);if(!s)scenes.set(k,s={rs:1,ceil:1,good:0,lastRaise:-99,clock:0});return s};
  const window=()=>{acc=0;n=0;worst=0};
  const restart=()=>{window();wait=grace};   // the next second or so is not judged: shaders compile, buffers are made
  function judge(s){
    // the longest frame of the window is left out, so one hitch never counts
    const rate=(n-1)/(acc-worst);
    s.clock+=acc;
    if(rate<slow&&s.rs>min){
      if(s.clock-s.lastRaise<6)s.ceil=Math.max(min,tenth(s.rs-step));   // the last raise was one too many: do not try it again
      s.rs=Math.max(min,tenth(s.rs-step));s.good=0;
    }else if(rate>=fast){
      s.good++;
      if(s.good>=goodWindows&&s.rs<s.ceil-0.001){s.rs=Math.min(s.ceil,tenth(s.rs+step));s.good=0;s.lastRaise=s.clock}
    }else s.good=0;
  }
  const scale=()=>pinned??of(key).rs;
  return {
    frame(scene,dt,measuring=true){
      if(scene&&scene!==key){key=scene;restart()}
      // a gap this long is a hidden tab or a stall, not a frame rate
      if(!measuring||!(dt>0)||dt>gap){restart();return scale()}
      acc+=dt;n++;worst=Math.max(worst,dt);
      const settling=wait>0;
      if(settling&&(wait-=dt)<=0){fps=n/acc;window();return scale()}
      if(acc>=1){
        fps=n/acc;
        if(!settling&&n>1&&pinned===null)judge(of(key));
        window();
      }
      return scale();
    },
    get fps(){return fps},
    get scale(){return scale()},
    reset(scene){scenes.delete(scene)},
    pin(v){pinned=v??null},   // tests and probes: hold one scale; pin(null) lets go
  };
}
