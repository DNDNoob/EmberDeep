// How a chunk of material holds together (docs/voxel.md). A voxel is a chunk, not an atom, so two things matter:
//   the BOND inside it (what its atoms are doing), which goes with melting, boiling and reacting, and
//   the GRIP between it and its neighbors (how its grains are joined), which decides digging, collapsing and flowing.
// Granite is silicate crystals grown into each other (network bonds, interlocked grip). Mud is the same kind of hard mineral grain,
// but the grains only touch through films of water (film grip), so it slumps. Engine properties are derived here, not set per material.

// inner: how strong the bond is, 0..10. grip: what a solid chunk of it does unless the material says otherwise.
export const BONDS={
  network:{label:'covalent network',inner:10,grip:'interlocked'},
  metallic:{label:'metallic',inner:7,grip:'welded'},
  ionic:{label:'ionic',inner:6,grip:'crystal'},
  molecular:{label:'molecular',inner:2,grip:'waxy'},
  hydrogen:{label:'hydrogen bonds',inner:3,grip:'crystal'},
  film:{label:'water films',inner:1,grip:'film'},
  loose:{label:'loose contact',inner:0,grip:'contact'},
  none:{label:'no bonds',inner:0,grip:'contact'},
};
// hardness: swings to break. span: meters a solid reaches sideways from its support. slide: how readily a loose piece tumbles.
const G=(hardness,span,slide,powder=false)=>({hardness,span,slide,powder});
export const GRIPS={
  adamant:G(6,6,0.05),       // one continuous network, as in diamond
  interlocked:G(3,3,0.1),    // crystals grown into each other: granite, quartz
  welded:G(4,4,0.05),        // metal grains that share their electrons
  soft:G(2,2,0.1),           // soft, low-melting metals
  fiber:G(2,4,0.1),          // long chains lying along the grain: wood
  fused:G(2,2,0.1),          // glass
  crystal:G(2,1.5,0.3),      // brittle crystals: salt, calcite, ice
  foliage:G(1,1.4,0.5),
  waxy:G(1,0.6,0.5),         // molecules barely holding on: sugar, wax, sulfur
  packed:G(1,0.3,0.8),       // soil pressed together
  contact:G(1,0,1,true),     // grains that only rest on one another: sand
  damp:G(1,0,0.15,true),     // a little water between grains: wet sand
  film:G(1,0,0.08,true),     // grains swimming in water films: mud
};
export function gripProps(name){
  const g=GRIPS[name];
  if(!g)throw new Error('voxel: unknown grip '+name);
  return{hardness:g.hardness,bond:g.span,slide:g.slide,powder:g.powder};
}
export const ROOM_T=25;
// phase at temperature T from melting and boiling points (null: not known, or it breaks down first)
export const phaseAt=(melt,boil,T=ROOM_T)=>boil!=null&&boil<=T?'gas':melt!=null&&melt<=T?'liquid':'solid';
// the engine's properties for a substance: {bondType, grip?, melt, boil}
export function derive({bondType,grip,melt,boil}){
  const b=BONDS[bondType]||BONDS.none;
  const gripName=grip||(bondType==='metallic'&&melt!=null&&melt<500?'soft':b.grip);
  const g=gripProps(gripName),state=phaseAt(melt,boil);
  const phase=state==='solid'?(g.powder?'powder':'solid'):state;
  return{phase,grip:gripName,hardness:g.hardness,bond:phase==='solid'?g.bond:0,slide:g.slide};
}
