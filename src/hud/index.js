// The HUD registry: every on-screen panel the game redraws each frame while a floor is being played, one file per panel in this folder.
// game.js's drawHUD() is only a loop over HUD_PANELS (in `order`) with the shared writers (hudG) and HUD_CTX; it never draws inline.
// Add a panel by copying an existing file, giving it a unique id and an order, and appending it below; see docs/hud.md.
//
// A panel ({...} default export) declares:
//   id          unique name
//   order       draw order, ascending (the gaps are for inserting a panel between two others without renumbering)
//   visible(c)  true when the panel should draw this frame; c is HUD_CTX
//   draw(g,c)   draws the panel. g is hudG (setText, setHTML, setW, body, $), the cached DOM writers; c is HUD_CTX (game.js): live getters for
//               F, P, R, MP, GL, state, wallet, mapBig and friends, and the helper functions the panels call (maxHp, wHeld, plLevel, ...)
// Panels import from src/lib/ or other shared modules, never from game.js.
import depth from './depth.js';
import hearts from './hearts.js';
import meters from './meters.js';
import shards from './shards.js';
import weapon from './weapon.js';
import pet from './pet.js';
import scout from './scout.js';
import prizes from './prizes.js';
import keys from './keys.js';
import wallet from './wallet.js';
import party from './party.js';
import ears from './ears.js';
import fps from './fps.js';
import map from './map.js';
import {hudG} from './dom.js';

export const HUD_PANELS=[depth,hearts,meters,shards,weapon,pet,scout,prizes,keys,wallet,party,ears,fps,map].sort((a,b)=>a.order-b.order);
export {hudG,hudCache,setText,setHTML,setW} from './dom.js';
export {drawMap} from './map.js';
export function drawPanels(ctx){
  for(const p of HUD_PANELS)if(p.visible(ctx))p.draw(hudG,ctx);
}
