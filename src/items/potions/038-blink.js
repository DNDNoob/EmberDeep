// Blink: potion 38, tier 1, a buff (drink it).
// Teleport the drinker up to d meters straight ahead, stopping at the first wall.
function blink(d, X) {
  const {P, blocked, onTileChange, sfx} = X;
  const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);let k=0;
  for(let s=0.1;s<=d;s+=0.1){if(blocked(P.x+fx*s,P.z+fz*s))break;k=s}
  P.x+=fx*k;P.z+=fz*k;onTileChange();sfx('noclip');
}
export default {
  id: 38, kind: 'potion', name: 'Blink', tier: 1, col: '#a0f0ff', recipe: ['wisp', 'bat'],
  you: 'Teleport 4 m forward.',
  mon: 'Teleported 4 m away from the splash.',
  drink: (c, X) => { const {POT} = X; return blink(4*POT.m, X); },
  splash: (s, c, X) => { const {POT, potPlace} = X; const dx=s.x-c.x,dz=s.z-c.z,d=Math.hypot(dx,dz)||1,k=4*POT.m;potPlace(s,s.x+dx/d*k,s.z+dz/d*k)},
};
