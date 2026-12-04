// World Key: potion 97, tier 4, a buff (drink it).
export default {
  id: 97, kind: 'potion', name: 'World Key', tier: 4, col: '#00ffff', recipe: [85, 74],
  you: 'Opens a way down to the next floor for everyone.',
  mon: 'Same.',
  area: (c, X) => { const {R, descend, mpSend} = X; if(c.mine&&X.state==='play'){mpSend({k:'down',d:R.depth+1});descend(1,'The World Key turns')}},
  areaOnly: true,
};
