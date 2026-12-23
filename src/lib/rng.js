// Shared seeded random generators and string hashes. Import these, never paste a copy (see "Reuse, don't copy" in AGENTS.md).
// The math here is frozen: the same seed must give the same maze, prop or room on every machine, so change nothing without a migration plan.

// mulberry32: a small fast PRNG. mulberry32(seed) returns a function that yields floats in [0,1).
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// FNV-1a over the UTF-16 code units of a string; the usual way to turn a seed string into a mulberry32 seed.
export function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

// a linear congruential generator (Numerical Recipes constants): cheaper and rougher than mulberry32, used for terrain jitter and star fields.
// Its sequence differs from mulberry32, so it is a separate export, not an alias.
export const lcg=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;

// a hash of an integer 2D point (and seed) to [0,1), and smooth value noise on it (the Still Wood's hills, horizon mountains, the meadow)
export function hash2(x,z,seed){
  let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^(seed|0);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export function valueNoise2(u,v,s){
  const iu=Math.floor(u),iv=Math.floor(v),a=u-iu,b=v-iv,fu=a*a*(3-2*a),fv=b*b*(3-2*b);
  const p=hash2(iu,iv,s),q=hash2(iu+1,iv,s),r=hash2(iu,iv+1,s),t=hash2(iu+1,iv+1,s),x0=p+(q-p)*fu,x1=r+(t-r)*fu;
  return x0+(x1-x0)*fv;
}
