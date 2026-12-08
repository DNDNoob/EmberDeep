// The Child's Song singer (the glitch's model): a small figure in a pale gown with its back half turned, mouth opening to the tune. Moved here
// unchanged from drawSinger in src/game.js; the glitch that draws it (GL.figs, kind 'song') is src/glitches/song.js, which sets f.yaw to face you.
function draw(f,t,ctx){
  const {seg,ball,rYaw}=ctx;
  const skin=[0.96,0.82,0.74,1],gown=[0.82,0.84,0.88,2],hair=[0.2,0.14,0.12,5],shoe=[0.15,0.12,0.1,3],mouth=[0.62,0.22,0.24,1];
  const yaw=f.yaw,open=0.006+Math.max(0,Math.sin(t*8))*0.016,sc=0.7;
  const paint=(ox,oz)=>{
    const B={p:[f.x+ox,f.y||0,f.z+oz],R:rYaw(yaw),lo:[0,0,0]};
    ball(B,[0.03*sc,0.02,0.03*sc],[0.035*sc,0.015,0.045*sc],shoe,true);
    ball(B,[-0.03*sc,0.02,-0.01*sc],[0.035*sc,0.015,0.045*sc],shoe,true);
    seg(B,[0,0.05,0],[0,0.46*sc,0],0.1*sc,0.075*sc,gown);
    ball(B,[0.01*sc,0.58*sc,0],[0.075*sc,0.082*sc,0.07*sc],skin);
    ball(B,[-0.015*sc,0.64*sc,-0.01*sc],[0.08*sc,0.04*sc,0.072*sc],hair);
    ball(B,[0.055*sc,0.55*sc,0],[0.012*sc,open,0.018*sc],mouth,true);
  };
  if(((t*7)|0)%8===0)paint(Math.cos(yaw+1.4)*0.12,Math.sin(yaw+1.4)*0.12);
  paint(0,0);
}

export default {id:'singer',draw};
