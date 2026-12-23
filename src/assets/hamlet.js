// The hamlet door room's models. Feet/base at y=0, front faces +z, meters. Static parts merge into one mesh on the shared
// village material (procedural plaster, timber, thatch, stone, slate, cobbles, grass, cloth chosen per vertex by aKind);
// glowing panes, flames and moving parts are separate meshes. Nothing is baked at import; no model holds a light.
//
//   villageMaterial({unique,rim})
//   cottageModel({seed,w,d,storeys,roof:'thatch'|'slate',wall,smithy})   userData.size, .chimney, .doorAt; pose(t,{lit,shutters,door,forge})
//   chapelModel({seed})                                                  userData.walls, .rope; pose(t,{lit,ring})
//   lampPostModel()                                                      userData.head; pose(t,{lit})
//   wellHouseModel({seed})  gateModel({seed}) pose(t,{open})             stoneWallModel({length,seed})  cartModel({seed})
//   barrelsModel / marketTableModel / washingLineModel pose(t,{wind}) / scarecrowModel / signpostModel ({seed})
//   obsidianSwordModel()                                                 grip at origin, blade +y; pose(t,{glint})
//   villagerModel({role,seed})                                           pose(t,{speed,state,fallen,scared,attack}); states work, talk|chat, cheer, cower
//   speed is a 0..1 gait for villagers and the thing (values above 1 are read as m/s)
//   nightThingModel()                                                    userData.limbs; pose(t,{speed,state,attack,fallen,limbs,flinch})
//   nightThingLimb('armL'|'armR'|'legL'|'legR')                          pose(t,{twitch})
export {villageMaterial} from './hamlet-kit.js';
export {cottageModel} from './hamlet-cottage.js';
export {chapelModel} from './hamlet-chapel.js';
export {nightThingModel, nightThingLimb} from './hamlet-thing.js';
export {villagerModel} from './hamlet-villagers.js';
export {lampPostModel, wellHouseModel, gateModel, stoneWallModel, cartModel, barrelsModel, marketTableModel, washingLineModel, scarecrowModel, signpostModel, obsidianSwordModel} from './hamlet-props.js';
