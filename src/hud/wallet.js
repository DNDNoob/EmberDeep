// Bottom-right: the gem wallet and the player's level.
export default {
  id:'wallet',order:90,
  visible:()=>true,
  draw(g,c){const w=c.wallet;g.setText('embers','● '+w+(w===1?' gem':' gems')+' · Level '+c.plLevel())}
};
