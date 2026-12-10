// Phone calls between players (src/phone-calls.js owns the call state).
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('phone',{
  phoneCall:{from:'any',handle(m,from,ctx){const {phoneCalls}=ctx;phoneCalls.receive(m,from);}},
});
