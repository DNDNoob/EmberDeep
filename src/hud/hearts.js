// Bottom-left: health as hit points (src/health.js): a bar with "HP now / max", red near death, "limping" while P.half is set,
// and the last hit's damage for a moment after it lands. (The panel and its element keep the old name, 'hearts'.)
import {hpBar} from '../health.js';
export default {
  id:'hearts',order:20,
  visible:()=>true,
  draw(g,c){
    const P=c.P,hit=P.lastHit&&performance.now()-P.lastHit.t<1400?' <b style="color:#ff6a6a">-'+P.lastHit.n+'</b>':'';
    g.setHTML('hearts',hpBar(P.hp,c.maxHp())+(P.half?' <i>limping</i>':'')+hit);
  }
};
