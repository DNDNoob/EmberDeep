// The multiplayer status line (who is here, who is down).
export default {
  id:'party',order:100,
  visible:()=>true,
  draw(g,c){g.setText('mpLine',c.mpHudLine())}
};
