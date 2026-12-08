// Hourglass: potion 79, tier 3, a buff (drink it).
// Back to where you were about ten seconds ago: place, hearts and torch.
function rewind(X) {
  const {P, POT, R, onTileChange, say, sfx} = X;
  const h=POT.hist.find(q=>R.time-q.t>=9.5)||POT.hist[POT.hist.length-1];
  if(!h){say('Nothing to rewind to',1.5);return}
  P.x=h.x;P.z=h.z;P.hp=Math.max(P.hp,h.hp);P.fuel=Math.max(P.fuel,h.fuel);P.vx=P.vz=0;onTileChange();
  sfx('noclip');say('Ten seconds back',2);
}
export default {
  id: 79, kind: 'potion', name: 'Hourglass', tier: 3, col: '#e0c080', recipe: [67, 60],
  you: 'Rewind 10 s: place, hearts and torch.',
  mon: 'Rewound to where it was 10 s ago.',
  drink: (c, X) => { return rewind(X); },
  splash: (s, c, X) => { const {potPlace} = X; const h=s.hist&&s.hist[0];if(h)potPlace(s,h[0],h[1])},
};
