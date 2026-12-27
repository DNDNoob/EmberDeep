// Kosh's coins (docs/aritor-trade.md "Coins"): 1 gado = 8 duoa = 64 setil. A purse is one whole number of setil; these are the words for a sum. Pure.
export const SETIL_PER={duoa:8,gado:64};
const whole=n=>Math.max(0,Math.floor(Number(n)||0));
const split=n=>{n=whole(n);return [[Math.floor(n/SETIL_PER.gado),'gado','g'],[Math.floor(n%SETIL_PER.gado/SETIL_PER.duoa),'duoa','d'],[n%SETIL_PER.duoa,'setil','s']].filter(c=>c[0])};
// "2 gado, 3 duoa and 1 setil"
export function coinWords(n){
  const w=split(n).map(([k,name])=>k+' '+name);
  return !w.length?'nothing':w.length<2?w[0]:w.slice(0,-1).join(', ')+' and '+w[w.length-1];
}
// for a slate: "2g 3d 1s"
export const coinShort=n=>split(n).map(([k,,c])=>k+c).join(' ')||'0s';
