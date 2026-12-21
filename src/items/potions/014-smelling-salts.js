// Smelling Salts: potion 14, tier 1, a buff (drink it).
export default {
  id: 14, kind: 'potion', name: 'Smelling Salts', tier: 1, col: '#f0f0c0', recipe: ['ember', 'bone'],
  reviveMsg: true,   // a splash message carrying rv:1 is handled by this potion's preLand, whichever potion it names
  you: 'Clears stun, sleep and chill; gets a downed friend up.',
  mon: 'Wakes it, and it goes for the thrower.',
  drink: (c, X) => { const {MP, P, POT, R, mpSend, potMe, r3} = X; POT.ps.hold=0;POT.ps.molasses=0;P.chill=0;if(c.drink&&MP.on)mpSend({k:'pt',d:R.depth,id:14,x:r3(P.x),z:r3(P.z),w:'t',by:potMe(),rv:1})},
  // Runs first when this lands (or when any splash carries the rv flag): a fallen friend is got back on their feet beside whoever used
  // the salts, and a downed one is woken. Returns true when nothing more should happen.
  preLand: (m, c, mine, X) => {
    const {MP, P, SPLASH, koUp, onTileChange, say, sfx} = X;
    if(m.rv||!c.drink&&P.down&&MP.on){
      if(P.down&&!mine){P.down=false;P.hp=Math.max(1,Math.round(X.maxHp()*0.15));P.inv=2.5;P.x=c.x;P.z=c.z;onTileChange();say('Smelling salts! You are back on your feet.',3);sfx('shard')}
      if(m.rv)return true;
    }
    if(!c.drink&&!mine&&P.ko>0&&Math.hypot(P.x-c.x,P.z-c.z)<SPLASH)koUp();
    return false;
  },
  splash: (s, c, X) => { const {pe} = X; for(const k of['sleep','dream','ice','web','stuck'])if(s.pe)delete s.pe[k];s.stun=0;s.calm=0;s.state=1;pe(s,'fast',10)},
};
