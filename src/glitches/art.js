// Glitch Archive TV drawing helpers (docs/glitches.md). A descriptor's archive.animation(f) draws one frame of its looping CRT
// illustration; f = {ctx, width, height, tick} (tick counts twelfths of a second). Plain canvas 2D only: no THREE, no game state.
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const DEFAULT_STROKE='#72c9b6';

// The shared view down a corridor with receding frames. opts: drift (0..1 forward motion), figure ('walker' | 'stiff' | null),
// hole (draw the missing wall), label (small caption bottom left).
export function corridor(f,{drift=0,figure=null,hole=false,label=''}={}){
  const {ctx,width}=f;
  ctx.strokeStyle=DEFAULT_STROKE;
  for(const side of [-1,1]){
    ctx.beginPath();ctx.moveTo(width/2,87);ctx.lineTo(width/2+side*214,218);ctx.stroke();
    ctx.beginPath();ctx.moveTo(width/2,87);ctx.lineTo(width/2+side*200,-15);ctx.stroke();
  }
  for(let i=0;i<5;i++){
    const p=((i+drift)/5)**2,w=25+p*330;
    ctx.strokeRect(width/2-w/2,84-p*70,w,42+p*130);
  }
  if(hole&&f.tick%42>=16){
    ctx.fillStyle='#090b14';ctx.fillRect(251,68,78,127);
    ctx.strokeStyle='#d3ae89';ctx.setLineDash([5,4]);
    ctx.strokeRect(251,68,78,127);ctx.setLineDash([]);
  }
  if(figure){
    const x=figure==='stiff'?192:192+40*Math.sin(drift*6.28)*(f.tick%5===0?-1:1);
    ctx.fillStyle='#e4a9b9';ctx.fillRect(x-6,92,12,12);ctx.fillRect(x-3,107,6,37);
    ctx.fillRect(x-18,110,36,4);ctx.fillRect(x-10,142,5,18);ctx.fillRect(x+5,142,5,18);
  }
  if(label){
    ctx.fillStyle='#e7b599';ctx.font='13px monospace';
    ctx.fillText(label,24,194);
  }
}
// Forward motion for the plain corridor loops: 28 steps, optionally faster.
export const drift28=(tick,speed=1)=>((tick*speed)%28)/28;
