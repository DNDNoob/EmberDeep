// The Turbo 6000 G scout drone's status line.
export default {
  id:'scout',order:70,
  visible:()=>true,
  draw(g,c){
    const scout=c.F?.scout;
    g.setText('scoutLine',scout?'Turbo 6000 G · '+(scout.contacts.length?scout.contacts.length+' hostile'+(scout.contacts.length===1?'':'s')+' marked':'scouting'):'');
  }
};
