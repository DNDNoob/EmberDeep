// Bottom-left: the hearts (a half heart while P.half is set; empty ones are the dim <i> tail).
export default {
  id:'hearts',order:20,
  visible:()=>true,
  draw(g,c){
    const P=c.P;
    const hp=Math.max(0,P.hp-(P.half?0.5:0)),full=Math.floor(hp),half=hp>full?1:0;
    g.setHTML('hearts','♥'.repeat(full)+(half?'<b class="half">♥</b>':'')+'<i>'+'♥'.repeat(Math.max(0,c.maxHp()-full-half))+'</i>');
  }
};
