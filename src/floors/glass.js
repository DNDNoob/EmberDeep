// Floor type 'glass' (The Glass Forest): the ordinary braided maze, walled with see-through crystal trees. The scenery lives in
// src/glass-forest.js. Collision is the maze grid, like any maze. See src/floors/index.js for the hook list.
import {decorateGlass,glassAir,disposeGlass} from '../glass-forest.js';

export default {
  kind:'glass',label:'The Glass Forest',title:'The Glass Forest',previewDepth:18,bi:2,
  at:depth=>depth>=18&&depth%16===2,
  openSky:true,                                        // crystal trees instead of stone walls, sky instead of a ceiling
  sconces:false,wallProps:false,noBanners:true,        // nothing solid to fix them to
  pillars:false,pockets:false,rubble:false,litter:false,
  propTypes:()=>['bones','sack','bones','urn'],
  groundQuad:(F,x,y)=>!!F.seen&&!(F.safe?.room&&F.safeMask[y*F.W+x]),   // the forest floor is one sheet; the sanctuary keeps its own
  decorate:decorateGlass,
  air:glassAir,
  env:.4,                                              // the crystal wants something to reflect
  lamps:{list:F=>F.glassLamps||[],col:[.34,.82,1],power:1.15},
  ownsMesh:mesh=>!!mesh.userData.glassForest,
  disposeMesh:disposeGlass,
};
