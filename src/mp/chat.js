// Chat lines and emotes.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {EMOTES} from '../emotes.js';
import {defineMessages} from './registry.js';

defineMessages('chat',{
  emo:{from:'any',handle(m,from,ctx){const {p,R}=ctx;const e=m.e|0;p.emote=e>=0&&e<EMOTES.length?{id:e,t0:R.time}:null;}},
  chat:{from:'any',handle(m,from,ctx){const {chatLine,p,sfx}=ctx;const t=String(m.t||'').slice(0,200);if(t){chatLine(p.name,p.hex,t);if(!ctx.chatOpen&&ctx.state==='play')sfx('pick')}}},
});
