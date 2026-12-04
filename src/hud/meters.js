// Bottom-left: the torch (fuel) and stamina bars.
export default {
  id:'meters',order:30,
  visible:()=>true,
  draw(g,c){g.setW('fuelFill',c.P.fuel);g.setW('stamFill',c.P.stam)}
};
