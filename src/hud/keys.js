// The gate key and the ward stone you carry.
export default {
  id:'keys',order:80,
  visible:()=>true,
  draw(g,c){const P=c.P;g.setText('keysLine',(P.keys?'⚷ gate key':'')+(P.ward?(P.keys?' · ':'')+'◈ ward stone':''))}
};
