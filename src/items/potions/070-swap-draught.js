// Swap Draught: potion 70, tier 2, a buff (drink it).
export default {
  id: 70, kind: 'potion', name: 'Swap Draught', tier: 2, col: '#c080ff', recipe: [38, 29],
  you: 'Swap places with the nearest creature.',
  mon: 'You and it swap places.',
  // The thrower works out which creature was hit, so every player swaps with the same one.
  throwMsg: (m, X) => {
    const {P, SPLASH, r3} = X;
    let bi=-1,bd=SPLASH;X.F.shades.forEach((s,j)=>{if(s.x>0&&!s.dead&&s.type!==3){const d=Math.hypot(s.x-m.x,s.z-m.z);if(d<bd){bd=d;bi=j}}});m.si=bi;m.ux=r3(P.x);m.uz=r3(P.z);
  },
  area: (c, X) => { const {MP, P, R, los, mpSend, onTileChange, potMe, potPlace, r3, say, sfx} = X; 
      const m=c.m;
      if(c.drink){   // swap with the nearest creature
        let best=null,bd=10;for(const s of X.F.shades)if(s.x>0&&!s.dead&&s.type!==3){const d=Math.hypot(s.x-P.x,s.z-P.z);if(d<bd&&los(P.x,P.z,s.x,s.z)){bd=d;best=s}}
        if(!c.mine)return;
        if(!best){say('Nothing near enough to swap with',2);return}
        const i=X.F.shades.indexOf(best),bx=best.x,bz=best.z;
        mpSend({k:'pt',d:R.depth,id:70,x:r3(bx),z:r3(bz),w:'t',by:potMe(),si:i,ux:r3(P.x),uz:r3(P.z),sw:1});
        if(!MP.guest)potPlace(best,P.x,P.z);
        P.x=bx;P.z=bz;onTileChange();sfx('noclip');return;
      }
      const s=X.F.shades[m.si];
      if(c.mine&&s&&s.x>0&&m.ux!=null&&!m.sw){P.x=s.x;P.z=s.z;onTileChange();sfx('noclip')}
      if(c.host&&s&&s.x>0&&m.ux!=null)potPlace(s,+m.ux,+m.uz);},
};
