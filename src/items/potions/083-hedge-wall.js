// Hedge Wall: potion 83, tier 3, a buff (drink it).
export default {
  id: 83, kind: 'potion', name: 'Hedge Wall', tier: 3, col: '#6a4a20', recipe: [65, 57],
  you: 'A wall of spikes that monsters can\'t pass, 30 s.',
  mon: 'A wall of spikes that monsters can\'t pass, 30 s.',
  area: (c, X) => { const {potZone} = X; const k=c.drink?1.4:0;potZone('hedge',{x:c.x+Math.cos(c.yaw)*k,z:c.z+Math.sin(c.yaw)*k,by:c.by,id:83},1.2,30)},
};
