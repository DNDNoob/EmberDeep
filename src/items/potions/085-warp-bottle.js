// Warp Bottle: potion 85, tier 3, a buff (drink it).
export default {
  id: 85, kind: 'potion', name: 'Warp Bottle', tier: 3, col: '#60ffff', recipe: [70, 60],
  you: 'A portal back to the sanctuary for 20 s.',
  mon: 'Sent far away.',
  drink: (c, X) => {},
  area: (c, X) => { const {potZone} = X; const k=c.drink?1.2:0;potZone('portal',{x:c.x+Math.cos(c.yaw)*k,z:c.z+Math.sin(c.yaw)*k,by:c.by,id:85},0.55,20)},
  areaOnly: true,
};
