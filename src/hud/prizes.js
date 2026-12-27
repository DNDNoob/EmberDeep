// The carnival prizes in your pocket: the one the quick key uses, how the goldfish is doing, and the strongman catching his breath. Also the touch
// button for the quick prize and the hasprize body class.
export default {
  id:'prizes',order:75,
  visible:()=>true,
  draw(g,c){
    const z=c.prizes,on=c.state==='play'&&!c.P.down;
    g.setHTML('prizeLine',on?z.line():'');
    g.body.classList.toggle('hasprize',on&&!!z.quick());
  }
};
