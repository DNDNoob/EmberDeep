// Shared scalar math helpers. Import these, never paste a copy (see "Reuse, don't copy" in AGENTS.md).

export const TAU=Math.PI*2;

// clamp(v,a,b): ternary form. Callers that rely on THREE.MathUtils.clamp semantics (max of min and min of max) use clampMM; they only differ when a>b.
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
// the same as THREE.MathUtils.clamp(value,min,max): Math.max(min,Math.min(max,value))
export const clampMM=(v,a,b)=>Math.max(a,Math.min(b,v));

export const lerp=(a,b,t)=>a+(b-a)*t;
// the XP a skill's rank is reached at, the curve every skill goes up on: rank N at 25*N*(N+1) (50, 150, 300...). The caller caps the rank
export const rankXp=rank=>25*rank*(rank+1);
// GLSL-style name for lerp
export const mix=lerp;

// GLSL smoothstep(edge0,edge1,x): note the edges come first (THREE.MathUtils.smoothstep takes x first)
export const smoothstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};

// cubic ease on 0..1 that clamps outside the range (u in, eased u out)
export const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
