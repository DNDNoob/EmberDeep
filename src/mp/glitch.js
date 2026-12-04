// Glitches that other players can see.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('glitch',{
  gl:{from:'any',handle(m,from,ctx){const {glRecv,p}=ctx;glRecv(m,p);}},
});
