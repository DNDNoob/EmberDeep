// Step builders for the sound tables (kept apart from src/sfx.js so the tables can import them without a cycle).
// t(freq,dur,type,vol,when,slide,pan) is a tone and n(dur,vol,freq,q,when) is a noise burst: the same arguments as the primitives in src/sfx.js.
export const t=(...a)=>['t',...a];
export const n=(...a)=>['n',...a];
