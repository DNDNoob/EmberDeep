// Character models: the player-facing people. Import them from here, never from the kit files directly.
//   rangerModel()                       a ranger as a plain THREE.Group of primitives (src/ranger-model.js)
//   KEEPER + bakeRecipe(KEEPER) ...     the Keeper, a sculpted NPC recipe (src/npc_recipes.js) baked by the NPC kit (src/npc_kit.js);
//                                       posing stays in game.js (buildKeeperSculpt), so the catalog entry hands back the baked parts
// npc_*.js and sculpt.js stay where they are: build.mjs hashes them (and src/assets/props.js) into the bake-cache key.
export {rangerModel} from '../ranger-model.js';
export {KEEPER} from '../npc_recipes.js';
export {bakeRecipe,bakeRecipeIdle,bakeIsDone,bakeStarted,bakeExport,bakePrime,KIT_HASH} from '../npc_kit.js';
