// Chaos Draught: potion 90, tier 3, a debuff (throw it).
// A random tier 1-2 effect on everything in reach (the area potions, Blink, Murky Sludge, Recall and the Swap Draught are left out).
function randomEffect(c, list, X) {
  const {meIn, itemDef} = X;
  const pool=[];for(let i=1;i<=70;i++)if(i!==40&&i!==60&&i!==70&&i!==38&&itemDef(i)&&!itemDef(i).area)pool.push(i);
  if(meIn(c,8))({...itemDef(pool[(Math.random()*pool.length)|0])}).drink?.(c,X);
  for(const s of list)itemDef(pool[(Math.random()*pool.length)|0]).splash?.(s,c,X);
}
export default {
  id: 90, kind: 'potion', name: 'Chaos Draught', tier: 3, col: '#ff40ff', recipe: [65, 61], debuff: true,
  you: 'A random tier 1-2 effect on everything within 8 m.',
  mon: 'A random tier 1-2 effect on everything within 8 m.',
  area: (c, X) => { const {potBurst, potMons} = X; potBurst(c.x,0.5,c.z,[1,0.3,1],50,4);randomEffect(c,potMons(c.x,c.z,8,false),X)},
  areaOnly: true,
};
