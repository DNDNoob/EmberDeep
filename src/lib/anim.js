// Shared creature animation helpers: pure functions of explicit numbers, no game state, no Three.js. Import these, never paste a copy
// (see "Reuse, don't copy" in AGENTS.md and docs/mobs.md). Each helper was distilled from math the creatures in src/game.js and
// src/mobs/ already ran, so moving a creature onto it must not change a vertex. Every parameter that used to be a literal is an
// argument, so a creature of any size or speed can use it.
//
// Still inline in other creatures (candidates for the next migrations; do not invent a second copy, add the option here):
//   breathing  chest/stomach rise `Math.sin(t*k+ph)*amp` (granny, librarian)               -> breathe() / sway() (the NPCs and the Keeper use breathe() now)
//   (the player forms in src/forms/ and the avatars in src/avatars/ now use hop(), gait(), stride(), sway() and blink() below)
//   blink      `((t*rate+ph)%1)<closed?0.1:1` (granny, now blink() below; the NPCs and the Keeper use it; the critters still write their own)
//   tick-side head turns (granny, fizz, watcher) already use turnToward()

/** Signed shortest angle from a to b, in (-PI, PI]. */
export const angDiff=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};

/** The signed step that closes a gap d by at most k: sign(d)*min(|d|,k). turnToward() is a+turnStep(angDiff(a,b),k); NPCs that need the step itself (the Keeper turning to face you) call it directly. */
export const turnStep=(d,k)=>Math.sign(d)*Math.min(Math.abs(d),k);

/** Ease angle a toward b by at most k radians (a pre-multiplied step: pass rate*dt). A missing a counts as 0. Head turns, body turns, aiming. */
export const turnToward=(a,b,k)=>{a=a||0;const d=angDiff(a,b);return a+turnStep(d,k)};

/**
 * Advance a walk or run cycle phase stored on the creature (s[key], default 'wk') by `rate` per drawn frame, frozen while stunned.
 * Returns the new phase. This is the `s.wk=(s.wk||0)+rate*(s.stun>0?0:1)` line the maze creatures all carried.
 */
export const walkPhase=(s,rate,stunned=false,key='wk')=>(s[key]=(s[key]||0)+rate*(stunned?0:1));

/** A sine swing: sin(phase*freq+off)*amp. Legs and arms (phase=walk, freq=3), idle sway and cloth ripple (phase=t, off=s.ph), hover bob. */
export const sway=(phase,amp,freq=1,off=0)=>Math.sin(phase*freq+off)*amp;

/** Eyes shut for a moment on a slow loop: `closed` is the share of each 1/rate-second cycle (offset by ph) the lids are down; returns `shut` then (a lid scale), else 1. */
export const blink=(t,rate,ph,closed,shut=0.1)=>((t*rate+ph)%1)<closed?shut:1;

/** The idle chest swell: sin(t*rate+ph), -1..1 (NPCs: rate 1.7, so their chest rises by `swell*0.004` m and the Keeper's staff arm swings on it). */
export const breathe=(t,ph,rate=1.7)=>sway(t,1,rate,ph);

/** The positive half of a sine, max(0,sin(phase*freq))*amp: a jaw that opens and shuts while someone talks, a hand that jabs forward. */
export const pulse=(phase,amp,freq=1)=>Math.max(0,Math.sin(phase*freq))*amp;

/** Rectified sine bob: |sin(phase*freq+off)|*amp. A walker's body rising on each footfall (phase=walk, freq=3). */
export const bob=(phase,amp,freq=1,off=0)=>Math.abs(Math.sin(phase*freq+off))*amp;

/** A walker's body rising on each footfall, written with a cosine: |cos(phase*freq)|*amp*mv, mv the 0..1 gait. The player forms and avatars (phase=walk). */
export const hop=(phase,amp,mv=1,freq=1)=>Math.abs(Math.cos(phase*freq))*amp*mv;

/** 0..1 gait from a speed: min(1, speed/top); a missing speed counts as 0. The player forms use it (top = the speed that is a full stride). */
export const gait=(spd,top)=>Math.min(1,(spd||0)/top);

/** A leg or arm swing scaled by the gait: sin(phase*freq)*mv. The player forms' feet (phase=walk, freq 1.2 to 1.4, mv=gait()). */
export const stride=(phase,freq,mv)=>Math.sin(phase*freq)*mv;

/** Position within a repeating cycle of `period` seconds, 0..1 (also right for negative t). */
export const cycle=(t,period)=>((t%period)+period)%period/period;

/** Component-wise blend of two equal-length arrays (joint angles, offsets): p+(q-p)*k. */
export const mixArr=(p,q,k)=>p.map((v,i)=>v+(q[i]-v)*k);

/**
 * A wind-up then a strike inside one looping cycle: for ph in [0,split) blend `a`->`b` (the slow wind-up), then `b`->`a` over the
 * rest (the fast strike). `a` and `b` are arrays or numbers per mixArr. (The troll beating on a wall: HIT->UP over 75%, UP->HIT over 25%.)
 */
export const windStrike=(ph,split,a,b)=>ph<split?mixArr(a,b,ph/split):mixArr(b,a,(ph-split)/(1-split));

/**
 * A per-frame ramp stored on the creature (s[key]): while `on`, climb by `step` per drawn frame up to 1; otherwise reset to 0.
 * Returns the current value. The troll's club raise (step 0.12) and any wind-up that should ease in instead of snapping.
 */
export const rampWhile=(s,key,on,step)=>on?(s[key]=Math.min(1,(s[key]||0)+step)):(s[key]=0);

// ---- the standard pose signature for catalog models (src/assets/creatures.js) ---------------------------------------------------
// Convention: model.userData.pose(t, {speed, state, attack, fallen, ...extra})
//   t       seconds of animation time (always first)
//   speed   0..1 gait: 0 standing, 1 flat out (the old run, pace, gait, stride or slow argument)
//   state   a behavior mode the model defines (number or string)
//   attack  0..1 strike progress
//   fallen  0..1 knocked down / dead
//   extra   any other option the model needs, by the name it always had (hop, rage, carrying, strike, dive, flying, ...)
// Leave an option out to get the model's default. The old positional form pose(t,a,b,c...) still works everywhere (call sites are
// unchanged); both forms reach the same code. Models call adaptPose(root,order) once, at the end of their builder.

/** True for the options-object form (a plain object, not an array). */
export const isPoseOptions=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);

/**
 * Let `root.userData.pose` also accept pose(t,{...options}). `order` lists the option name of each positional parameter after t, in the
 * old order, e.g. the moose's pose(t,gait,fallen) is adaptPose(root,['speed','fallen']). Unset options reach the model as undefined, so
 * its own default parameters apply. The original function stays at root.userData.poseRaw, and the order at root.userData.poseOrder.
 * A model whose pose already takes an options object (the ranger) is not wrapped.
 */
export function adaptPose(root,order){
  const raw=root.userData.pose;
  if(typeof raw!=='function'||root.userData.poseRaw)return root;
  root.userData.poseRaw=raw;root.userData.poseOrder=order;
  root.userData.pose=(t,...a)=>a.length===1&&isPoseOptions(a[0])?raw(t,...order.map(k=>a[0][k])):raw(t,...a);
  return root;
}
