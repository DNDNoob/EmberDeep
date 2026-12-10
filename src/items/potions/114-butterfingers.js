// Butterfingers: potion 114, tier 1, a debuff (throw it).
export default {
  id: 114, kind: 'potion', name: 'Butterfingers', tier: 1, col: '#e0c070', recipe: ['silk', 'pretzel'], debuff: true,
  you: 'You drop another potion from your belt.',
  mon: 'Fumbles: stunned 3 s and sheds a gem.',
  drink: (c, X) => { const {POT, beltTake, potInfo, say, sfx} = X; const o=POT.belt.map((b,i)=>i).filter(i=>i!==POT.sel);if(o.length){const i=o[(Math.random()*o.length)|0],nm=potInfo(POT.belt[i].id).name;beltTake(i);say('Butterfingers! You drop your '+nm,2.5);sfx('spike')}else say('Butterfingers! Luckily you had nothing else to drop',2)},
  splash: (s, c, X) => { const {potLoot} = X; s.stun=Math.max(s.stun,3);if(c.mine)potLoot(s.x,s.z,'gem',1)},
};
