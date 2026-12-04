// The minimap (canvas #map): the small follow map, or the whole floor when the map key is held open (mapBig). Draws the seen tiles, doors, traps,
// items, creatures, the party, the haunted house's walls per story, the castle's upper floor, the scout drone, and the static the Back Rooms add.
// H is HUD_CTX (game.js): live getters for F, P, R, MP, touch and mapBig, plus ps, potSeen and mpShown.
import {mobDef} from '../mobs/index.js';
import {BOSSES} from '../bosses.js';
import {INGREDIENTS} from '../potions.js';
import {hauntedStory,courtyardAt} from '../haunted-house.js';
import {CHORD_NOTES} from '../maze-puzzles.js';
let mapCv=null,mctx=null,mapMode='';
function drawCastleUpperMap(H,c,castle,ts,ox,oy,dot){
  const {P,F}=H;
  if(!P.down){
    const px=Math.floor(P.x),pz=Math.floor(P.z);
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      if(dx*dx+dz*dz>6)continue;
      const i=(pz+dz)*F.W+px+dx;
      if(castle.mapTiles.has(i))castle.upperSeen.add(i);
    }
  }
  c.fillStyle='#627986';
  for(const i of castle.upperSeen)for(const tile of castle.mapTiles.get(i)){
    c.fillRect(ox+tile.x0*ts,oy+tile.z0*ts,(tile.x1-tile.x0)*ts+.45,(tile.z1-tile.z0)*ts+.45);
  }
  for(const it of F.items){
    if(it.got||!(it.y>1.30)||!castle.upperSeen.has(it.ty*F.W+it.tx)&&!(F.reveal&&it.type==='shard'))continue;
    dot(it.x,it.z,it.type==='shard'?Math.max(3,ts*.4):Math.max(1.6,ts*.22),it.type==='shard'?'#7fe9ff':'#ff9a2e');
  }
}
function drawCastleMapMarkers(H,c,castle,upper,ts,ox,oy,size){
  const {F,mapBig}=H;
  c.save();
  c.textBaseline='middle';c.textAlign='center';
  c.fillStyle='#f4d197';c.font='bold '+Math.max(9,ts*.87)+'px monospace';
  const marker=(x,z,symbol,color)=>{
    const i=Math.floor(z)*F.W+Math.floor(x);
    if(upper?castle.upperSeen.has(i):F.seen[i]){
      c.fillStyle=color;c.fillText(symbol,ox+x*ts,oy+z*ts);
    }
  };
  for(const stair of castle.stairs)marker(upper?stair.landingX+.45:stair.x,stair.z,'↕','#f4d197');
  for(const ladder of castle.ladders){
    const offset=upper?-.28:.65;
    marker(ladder.x+ladder.nx*offset,ladder.z+ladder.nz*offset,'≡','#8ee3d2');
  }
  c.fillStyle='#111b21';c.fillRect(5,5,upper?90:98,18);
  c.fillStyle='#e8d9b7';c.font='11px monospace';c.textAlign='left';
  c.fillText(upper?'UPPER FLOOR':'GROUND FLOOR',10,14);
  if(mapBig){
    c.fillStyle='#f4d197';c.fillText('↕ Stairs',12,size-14);
    c.fillStyle='#8ee3d2';c.fillText('≡ Ladder',79,size-14);
  }
  c.restore();
}
export function drawMap(H){
  const {P,F,R,MP,touch,mapBig,ps,potSeen,mpShown}=H;
  if(!mapCv){mapCv=document.getElementById('map');mctx=mapCv.getContext('2d')}
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const size=mapBig?Math.round(Math.min(innerHeight*0.82,innerWidth*(touch.on?0.9:0.6),760)):(touch.on?130:190);
  const mode=size+':'+dpr;
  if(mode!==mapMode){mapMode=mode;mapCv.width=mapCv.height=Math.round(size*dpr);mapCv.style.width=mapCv.style.height=size+'px';mapCv.classList.toggle('big',mapBig)}
  const c=mctx;c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,size,size);c.fillStyle='rgba(8,6,10,'+(mapBig?0.9:0.7)+')';c.fillRect(0,0,size,size);
  const castle=F.castle,upper=!!castle&&P.y>1.30;
  const h=F.haunted,story=h?hauntedStory(P.y):0;
  let ts,ox,oy;
  if(mapBig&&upper){
    const {x0,x1,z0,z1}=castle.upperBounds;
    ts=(size-76)/Math.max(x1-x0,z1-z0);ox=size/2-(x0+x1)*ts/2;oy=size/2-(z0+z1)*ts/2;
  }else if(mapBig){ts=size/Math.max(F.W,F.H);ox=(size-F.W*ts)/2;oy=(size-F.H*ts)/2}
  else{ts=touch.on?7:9;ox=size/2-P.x*ts;oy=size/2-P.z*ts}
  const x0=Math.max(0,Math.floor(-ox/ts)),x1=Math.min(F.W-1,Math.ceil((size-ox)/ts));
  const y0=Math.max(0,Math.floor(-oy/ts)),y1=Math.min(F.H-1,Math.ceil((size-oy)/ts));
  const dot=(x,z,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(ox+x*ts,oy+z*ts,r,0,7);c.fill()};
  if(upper)drawCastleUpperMap(H,c,castle,ts,ox,oy,dot);
  else{
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*F.W+x;
    if(!F.seen[i]||h&&story&&courtyardAt(x+.5,y+.5))continue;
    c.fillStyle=F.safeMask[i]?'#c79a4e':F.scout?.mapped[i]?'#40696d':'#7d7263';
    c.fillRect(ox+x*ts,oy+y*ts,ts+0.5,ts+0.5);
  }
  if(F.door){const D=F.door,W2=F.W;if(F.seen[D.ty*W2+D.tx-1]||F.seen[D.ty*W2+D.tx+1]||F.seen[(D.ty-1)*W2+D.tx]||F.seen[(D.ty+1)*W2+D.tx]){c.fillStyle='#b5762a';c.fillRect(ox+D.tx*ts,oy+D.ty*ts,ts,ts)}}
  for(const D of F.sdoors)if(F.seen[D.ty*F.W+D.tx]){c.fillStyle=D.used?'#4a4038':'#c58bff';c.fillRect(ox+(D.tx+0.5+D.dx*0.5)*ts-ts*0.25,oy+(D.ty+0.5+D.dz*0.5)*ts-ts*0.25,ts*0.5,ts*0.5)}
  c.fillStyle='#c0392b';
  for(const tr of F.traps)if(!story&&F.seen[tr.ty*F.W+tr.tx])c.fillRect(ox+(tr.tx+0.3)*ts,oy+(tr.ty+0.3)*ts,ts*0.4,ts*0.4);
  if(F.latch&&!story){const L=F.latch,mark=(q,col)=>{if(F.seen[q[1]*F.W+q[0]]||F.reveal)dot(q[0]+0.5,q[1]+0.5,Math.max(2,ts*0.28),col)};if(L.kind==='chord'&&L.plates)for(const p of L.plates)mark(p,CHORD_NOTES[p[2]].hex);else if(L.plates)for(const p of L.plates)mark(p,'#d7c4a2');else{mark(L.a,'#e7c27a');mark(L.b,'#9fd7ff')}}
  if(F.lift&&F.seen[F.lift.tz*F.W+F.lift.tx]){
    c.fillStyle='#79dcca';
    c.fillRect(ox+(F.lift.tx+0.23)*ts,oy+(F.lift.tz+0.23)*ts,ts*0.54,ts*0.54);
  }
  if(!story&&(F.seen[F.exit.ty*F.W+F.exit.tx]||F.reveal)){c.fillStyle=P.shards>=3?'#5dff9a':'#ff4a3a';c.fillRect(ox+F.exit.tx*ts,oy+F.exit.ty*ts,ts,ts)}
  for(const it of F.items){
    if(it.got||castle&&it.y>1.30||h&&hauntedStory(it.y||0)!==story||(!F.seen[it.ty*F.W+it.tx]&&!(F.reveal&&it.type==='shard')&&!(it.type==='gem'&&ps('gems'))))continue;
    if(it.type==='ingr'){const g=INGREDIENTS[it.ing].col;dot(it.x,it.z,Math.max(1.6,ts*0.2),'rgb('+g.map(v=>Math.round(Math.min(1,v)*255)).join(',')+')');continue}
    dot(it.x,it.z,(it.type==='shard'||it.type==='key')?Math.max(3,ts*0.4):Math.max(1.6,ts*0.22),it.type==='shard'?'#7fe9ff':it.type==='key'?'#ffd35a':it.type==='oil'?'#ff9a2e':it.type==='gem'?'#ffd84a':it.type==='heart'?'#ff5a6a':'#ffffff');
  }
  if(F.safe&&F.seen[F.safe.ty*F.W+F.safe.tx+1])dot(F.safe.x,F.safe.z,Math.max(2.5,ts*0.3),'#ff8a2a');
  for(const n of F.npcs)if(F.seen[Math.floor(n.z)*F.W+Math.floor(n.x)]){c.fillStyle=n.type==='lurk'&&n.aggro?'#ff2a4a':n.type==='keeper'?'#ffe0a0':'#8ff0d0';c.fillRect(ox+n.x*ts-2.5,oy+n.z*ts-2.5,5,5)}
  for(const s of F.shades)if(!story&&(s.vis||s.x>0&&(potSeen(s)||s.type===6)))dot(s.x,s.z,Math.max(3,ts*0.4),s.type===2?'#5aa8ff':s.type===6?(s.role==='add'?'#ff9060':BOSSES[s.boss].col):mobDef(s.type)?.mapColor||(s.state===1?'#ff2a4a':'#a07cff'));
  }
  if(castle)drawCastleMapMarkers(H,c,castle,upper,ts,ox,oy,size);
  if(h){
    c.strokeStyle='#272226';c.lineWidth=Math.max(1,ts*.14);c.beginPath();
    for(const w of h.walls)if(w.level===story){
      for(let lo=w.lo;lo<w.hi;lo=Math.min(w.hi,Math.floor(lo+.001)+1)){
        const hi=Math.min(w.hi,Math.floor(lo+.001)+1),u=(lo+hi)/2;
        const x=w.axis==='x'?w.at:u,z=w.axis==='x'?u:w.at;
        if(!F.seen[Math.floor(z+.06)*F.W+Math.floor(x+.06)]&&!F.seen[Math.floor(z-.06)*F.W+Math.floor(x-.06)])continue;
        c.moveTo(ox+(w.axis==='x'?w.at:lo)*ts,oy+(w.axis==='x'?lo:w.at)*ts);
        c.lineTo(ox+(w.axis==='x'?w.at:hi)*ts,oy+(w.axis==='x'?hi:w.at)*ts);
      }
    }
    c.stroke();c.fillStyle='#17171e';c.fillRect(5,5,108,18);
    c.font='11px monospace';c.fillStyle='#ecd9ab';c.fillText(['GROUND FLOOR','SECOND FLOOR','THIRD FLOOR'][story],10,18);
  }
  for(const p of MP.peers.values()){if(!mpShown(p)||castle&&upper!==(p.ry>1.30)||h&&hauntedStory(p.ry)!==story)continue;
    c.save();c.translate(ox+p.rx*ts,oy+p.rz*ts);c.rotate(p.ryaw);c.fillStyle=p.down?'#777':p.hex;
    c.beginPath();c.moveTo(5,0);c.lineTo(-3.5,3.5);c.lineTo(-1.5,0);c.lineTo(-3.5,-3.5);c.closePath();c.fill();c.restore()}
  if(!P.down){
  c.save();c.translate(ox+P.x*ts,oy+P.z*ts);c.rotate(P.yaw);
  c.fillStyle='#ffc27a';c.beginPath();c.moveTo(6,0);c.lineTo(-4,4);c.lineTo(-2,0);c.lineTo(-4,-4);c.closePath();c.fill();c.restore();
  }
  if(F.back&&!F.scout){
    const S2=mapCv.width,tk=Math.floor(R.time*7),r=k=>{const v=Math.sin(tk*12.9898+k*78.233)*43758.5453;return v-Math.floor(v)};
    c.setTransform(1,0,0,1,0,0);
    if(F.blk===2){c.fillStyle='#050406';c.fillRect(0,0,S2,S2)}
    else if(r(0)<0.4||F.blk===1)for(let i=0;i<3;i++){const y=Math.floor(r(1+i)*S2),h=Math.floor(3+r(4+i)*S2*0.09),dx=Math.floor((r(7+i)-0.5)*S2*0.3);c.drawImage(mapCv,0,y,S2,h,dx,y,S2,h)}
    c.fillStyle='rgba(255,240,170,0.45)';for(let i=0;i<(F.blk===2?90:36);i++)c.fillRect(Math.random()*S2,Math.random()*S2,2*dpr,dpr);
  }
  if(F.scout){
    const scout=F.scout;
    dot(scout.x,scout.z,Math.max(2.5,ts*.3),'#52eeff');
    for(const m of scout.contacts){
      const x=ox+m.x*ts,z=oy+m.z*ts,r=Math.max(3.4,ts*.42);
      c.strokeStyle='#ff6477';c.lineWidth=1.5;c.beginPath();
      c.moveTo(x,z-r);c.lineTo(x+r,z);c.lineTo(x,z+r);c.lineTo(x-r,z);c.closePath();c.stroke();
    }
  }
}


export default {
  id:'map',order:200,
  visible:c=>c.state!=='room'&&!c.ROOMS.watching,
  draw(g,c){drawMap(c)}
};
