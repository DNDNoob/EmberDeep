// Top-left: the floor's name, the depth line (a glitch can replace it), the score and the seed.
export default {
  id:'depth',order:10,
  visible:()=>true,
  draw(g,c){
    g.setText('depthName',c.F.name);
    g.setText('depthLine',c.GL.hudOv.depthLine||'Depth '+c.R.depth);
    g.setText('scoreLine','Score '+c.R.score);
    g.setText('seedLine','Seed '+c.R.seed);
  }
};
