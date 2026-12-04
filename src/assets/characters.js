// Character models: the player-facing people. Import them from here, never from the kit files directly.
//   rangerModel()                       a ranger as a plain THREE.Group of primitives (src/ranger-model.js)
//   KEEPER + bakeRecipe(KEEPER) ...     the Keeper, a sculpted NPC recipe (src/npc_recipes.js) baked by the NPC kit (src/npc_kit.js);
//                                       posing is in src/characters/keeper.js, so the catalog entry hands back the baked parts
//   groundskeeperModel()                the haunted house's Groundskeeper: a merged, vertex-colored model that stalks the courtyard;
//                                       pose(t,{state,x,z,face}) places it and bobs it while it chases (src/characters/groundskeeper.js decides when)
// npc_*.js and sculpt.js stay where they are: build.mjs hashes them (and src/assets/props.js) into the bake-cache key.
export {rangerModel} from '../ranger-model.js';
export {KEEPER} from '../npc_recipes.js';
export {bakeRecipe,bakeRecipeIdle,bakeIsDone,bakeStarted,bakeExport,bakePrime,KIT_HASH} from '../npc_kit.js';

// The Groundskeeper (haunted house): the courtyard's guard, in a green coat and a wide hat, with a bone-pale face, glowing eyes and a long pole in one hand.
// Built from the batcher in src/lib/batch.js, vertex-colored, one body mesh plus a glow child for the eyes.
import {batch} from '../lib/batch.js';
import {painted,glow} from '../lib/materials.js';
import {adaptPose,bob} from '../lib/anim.js';
export function groundskeeperModel(){
  const coat=0x37483e,hide=0x524a44,bone=0xb5a691,iron=0x303638,gold=0xbb8f53,brown=0x6c3e31;
  const b=batch(painted({roughness:.89})),g=batch();
  b.ellipsoid(coat,0,.53,0,.27,.37,.21);
  for(const x of [-.11,.11]){
    b.box(hide,x,.18,0,.13,.35,.13);
    b.box(iron,x,.065,.041,.16,.13,.24);
  }
  b.ellipsoid(bone,0,.87,.034,.135,.145,.123);
  b.box(hide,0,.97,.027,.34,.047,.30);
  b.ellipsoid(hide,0,1.02,.014,.13,.10,.116);
  b.box(iron,0,.47,.16,.43,.059,.12);
  b.box(gold,0,.47,.23,.082,.066,.022);
  for(const x of [-.05,.05])g.ellipsoid(0xf5a55d,x,.873,.145,.023,.018,.014);
  b.pipe(coat,[-.19,.69,.01],[-.26,.46,.21],.075);
  b.pipe(coat,[.19,.69,.04],[.34,.61,.22],.077);
  b.ellipsoid(bone,.34,.60,.24,.062,.059,.067);
  b.pipe(brown,[.34,.3,.24],[.34,1.43,.28],.025);
  b.pipe(iron,[.23,1.40,.27],[.45,1.40,.27],.026);
  for(const x of [.23,.34,.45])b.pipe(iron,[x,1.40,.27],[x,1.59,.30],.015);
  const mesh=b.mesh();
  mesh.add(g.mesh(glow({vertexColors:true})));
  // state 1 = chasing: it bobs on every stride; face is the heading in the maze's x/z plane
  mesh.userData.pose=(t,state=0,x=0,z=0,face=0)=>{mesh.position.set(x,state?bob(t,.05,13):0,z);mesh.rotation.y=Math.PI/2-face};
  return adaptPose(mesh,['state','x','z','face']);
}
