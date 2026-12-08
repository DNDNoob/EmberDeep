// The zombie moose and the line under the flashes: spike traps, the moose you ride or the one you released. Also the RIDE/DISMOUNT button
// label and the hasmoose body class.
export default {
  id:'pet',order:60,
  visible:()=>true,
  draw(g,c){
    const {P}=c;
    g.body.classList.toggle('hasmoose',P.moose&&!P.down&&c.state==='play');
    g.setText('tMoose',P.mounted?'DISMOUNT':'RIDE');
    const lure=c.mooseLures.get(c.MP.guest?c.MP.id:'');
    const pet=P.moose?(P.mounted?'Riding zombie moose · +25% speed':'Zombie moose')+
      (c.isTouchUi()?'':c.isPadUi()?' · ↑ ride / ↓ lure':' · R ride / G lure'):
      lure?.hp>0?'Released moose '+ '♥'.repeat(lure.hp)+'♡'.repeat(3-lure.hp):'';
    g.setText('mooseLine',[P.spikeTraps?P.spikeTraps+' spike trap'+(P.spikeTraps===1?'':'s'):'',pet].filter(Boolean).join(' · '));
  }
};
