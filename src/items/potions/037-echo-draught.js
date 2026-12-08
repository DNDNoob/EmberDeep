// Echo Draught: potion 37, tier 1, a buff (drink it).
export default {
  id: 37, kind: 'potion', name: 'Echo Draught', tier: 1, col: '#80a0c0', recipe: ['bat', 'statue'],
  you: 'A ping maps the halls and creatures near you.',
  mon: 'Disoriented: loses your trail.',
  drink: (c, X) => { const {P, psSet, tone} = X; for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++){const tx=P.tx+x,ty=P.ty+y;if(tx>=0&&ty>=0&&tx<X.F.W&&ty<X.F.H&&x*x+y*y<=64)X.F.seen[ty*X.F.W+tx]=1}psSet('xray',6);tone(1400,0.4,'sine',0.08);tone(1400,0.4,'sine',0.04,0.4)},
  splash: (s, c, X) => { const {pe} = X; return pe(s,'lost',20); },
};
