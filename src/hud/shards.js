// Bottom-right, first line: shards toward the three that break the seal (a glitch can replace the text).
export default {
  id:'shards',order:40,
  visible:()=>true,
  draw(g,c){g.setText('shards',c.GL.hudOv.shards||'◆ '+c.P.shards+' / 3 shards')}
};
