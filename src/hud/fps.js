// Top-left: the frame rate and render scale readout (empty until the game has measured one).
export default {
  id:'fps',order:110,
  visible:()=>true,
  draw(g,c){const f=c.fpsShown;g.setText('fps',f?Math.round(f)+' fps · '+Math.round(c.rs*100)+'% res':'')}
};
