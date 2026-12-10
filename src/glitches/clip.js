// Passed Through a Wall: a small chance, once each time you slam into a wall at a full sprint, that the stone takes you. You are held inside
// it and then pushed through into the open cell beyond. The natural trigger is the sprint impact in the player step (src/game.js, which
// records it); start() here is the console hook, which forces it from the first direction with open stone beyond.
export default {
  id:'clip',
  name:'Passed Through a Wall',
  start(c){
    const {P,F}=c;
    if(!F)return false;
    for(let i=0;i<8;i++){
      const a=P.yaw+i*Math.PI/4,sp=c.MOVE.sprint;
      const dest=c.noclipDest({x:P.x,z:P.z,hitVX:Math.cos(a)*sp,hitVZ:Math.sin(a)*sp,sprint:true,fullSpeed:sp*0.9,roll:0,chance:1,cell:c.mazeCell,W:F.W,H:F.H});
      if(dest&&!c.blocked(dest.x,dest.z))return c.beginWallClip(dest,Math.cos(a)*sp,Math.sin(a)*sp,a);
    }
    return false;
  },
  // leaving the floor ends a clip in progress
  order:{end:-1},                      // the clip lets go before the other effects tear down
  end(c){c.endWallClip()},
  archive:{
    clip:'src/art/glitches/clip.webm',
    animation(f){
      const {ctx,width,tick}=f;
      const phase=tick%48,held=phase>=18&&phase<29;
      const progress=phase<18?phase/18:phase<29?1:Math.max(0,1-(phase-29)/11);
      const w=48+progress*290,h=48+progress*165,left=(width-w)/2,top=120-h/2;
      ctx.strokeStyle='#b49a7d';ctx.strokeRect(left,top,w,h);
      ctx.fillStyle=held?'#292231':'#543b37';ctx.fillRect(left+1,top+1,w-2,h-2);
      for(let row=1;row<5;row++){
        const y=top+h*row/5;
        ctx.strokeStyle='#211b25';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(left+w,y);ctx.stroke();
      }
      ctx.fillStyle=held?'#eab8a1':'#c4dfbc';ctx.font='13px monospace';
      ctx.fillText(held?'CAUGHT IN STONE':phase>=29?'PUSHED THROUGH':'APPROACHING WALL',25,172);
    },
  },
};
