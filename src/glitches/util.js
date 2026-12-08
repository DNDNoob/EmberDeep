// Small helpers the glitch descriptors share. They read the floor through the ctx (GLITCH_CTX in src/game.js).
// An open maze cell: not a wall, not a safe room, not a pocket.
export const glOpen=(c,x,y)=>{const F=c.F;return x>0&&y>0&&x<F.W-1&&y<F.H-1&&F.g[y*F.W+x]===0&&!F.safeMask[y*F.W+x]&&!F.pocketMask[y*F.W+x]};
// A cell with a trap or the floor's door on it.
export const glTrapAt=(c,x,y)=>{const F=c.F;return F.traps.some(tr=>tr.tx===x&&tr.ty===y)||(F.door&&F.door.tx===x&&F.door.ty===y)};
