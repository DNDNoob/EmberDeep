// The host's AI for everyone in the room (src/ai/host-relay.js): the host says what it shares, a guest asks the host's AI helper
// or voice server, the host answers. The relay checks every field itself; these rules only say who may send which.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('ai',{
  aiHost:{from:'host',handle(m,from,ctx){ctx.aiRelay.onMessage(m,from);ctx.mpVoiceUI()}},
  aiAns:{from:'host',handle(m,from,ctx){ctx.aiRelay.onMessage(m,from)}},
  aiAsk:{from:'peer',handle(m,from,ctx){ctx.aiRelay.onMessage(m,from)}},
  aiSay:{from:'peer',handle(m,from,ctx){ctx.aiRelay.onMessage(m,from)}},
});
