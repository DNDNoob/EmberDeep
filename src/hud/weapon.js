// Bottom-right, second line: flashes, the pickaxe and the weapon in hand. Also the body classes the touch buttons and CSS key off:
// hasweapon, haunted-combat and haspick (the moose's classes are in pet.js).
export default {
  id:'weapon',order:50,
  visible:()=>true,
  draw(g,c){
    const {P,F,WEAPON}=c,held=c.wHeld(),play=c.state==='play';
    g.setText('flashes','✦ '+P.flash+' flash'+(P.flash===1?'':'es')+(P.pick>0?'   ⛏ '+P.pick:'')+(held?'   ⚔ '+WEAPON[held].name:''));
    g.body.classList.toggle('hasweapon',!!held&&play);
    g.body.classList.toggle('haunted-combat',!!F.haunted&&play);
    g.body.classList.toggle('haspick',P.pick>0&&play);
  }
};
