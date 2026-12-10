// Corrupted HUD: the HUD lies. A wrong depth line, a wrong shard count, a garbled toast, or a chat line from nobody.
// The lie itself is drawn by the HUD panels from GL.hudOv (docs/hud.md).
const LINES=c=>[`The seal holds. ${4+((Math.random()*3)|0)} shards to go.`,'A sanctuary. Nothing can follow you here.','You rise again',`Depth ${c.R.depth}: ${c.F.name}`,'Your torch is out'];
function garble(s){const k='▒░█▓';let o='';for(const ch of s){const r=Math.random();o+=r<0.1?k[(Math.random()*4)|0]:r<0.14?ch+ch:r<0.17?'':ch}return o}
function randomEvent(c){
  const {R,P}=c;
  const r=Math.random();
  if(r<0.4){
    const wrong=['Depth 0','Depth -1','Depth '+(-R.depth),'Depth ∞','Depth '+(R.depth+Math.floor(20+Math.random()*60))][(Math.random()*5)|0];
    return {seq:{end:2.4,k:'depthLine',a:wrong}};
  }
  if(r<0.62)return {seq:{end:2,k:'shards',a:P.shards>=2?'◆ '+P.shards+' / 4 shards':'◆ '+(P.shards+1)+' / 3 shards'}};
  if(r<0.8){const lines=LINES(c);return {toast:garble(lines[(Math.random()*lines.length)|0])}}
  return {chat:['is anyone else down here','hello?','i can hear you walking','which way did you go'][(Math.random()*4)|0]};
}
function show(c,event){
  const {GL,MP}=c;
  if(!event)event=randomEvent(c);
  GL.hudEvent=event;
  if(event.seq)GL.hudSeq={t:0,...event.seq};
  else if(event.toast)c.say(event.toast,2.4);
  else{
    // A fake chat line uses the local display name in multiplayer.
    const nm=MP.on?c.myName():'Delver',col=MP.on?c.toHex(c.MP_COLS[c.hashStr(MP.id||'')%c.MP_COLS.length]):'#8f8a80';
    GL.chatT=15;c.chatLine(nm,col,event.chat);
    c.sfx('pick');
  }
  return true;
}

export default {
  id:'hud',
  name:'Corrupted HUD',
  director:{order:2,weight:4,max:2},
  start:c=>show(c),
  busy:c=>!!c.GL.hudSeq,
  record:c=>({id:'hud',data:{hud:c.GL.hudEvent}}),
  restore(c,snap){if(snap?.hud)return show(c,snap.hud)},
  order:{tick:2},
  tick(c,dt){
    const {GL}=c,S=GL.hudSeq;if(!S)return;
    S.t+=dt;
    if(S.t>=S.end){GL.hudSeq=null;GL.hudOv={};return}
    const on=Math.sin(S.t*23)+Math.sin(S.t*7.3)>0.2;
    GL.hudOv={};if(on)GL.hudOv[S.k]=S.a;
  },
  end(c){c.GL.hudOv={};c.GL.hudSeq=null},
  archive:{
    clip:'src/art/glitches/hud.webm',
    animation(f){
      const {ctx,tick}=f;
      ctx.strokeStyle='#ca78ac';
      ctx.fillStyle='#dc87b7';ctx.font='bold 26px monospace';
      ctx.fillText(tick%18<10?'DEPTH  -1':'D█PTH  ∞',48,109);
      ctx.fillText('◆ ◆ ◆ / 4',78,147);
    },
  },
};
