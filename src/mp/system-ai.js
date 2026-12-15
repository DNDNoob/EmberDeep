// The lobby's System AI: the latest question and answer, shown on the terminal's screen for everyone in the lobby.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('system-ai',{
  sysai:{from:'any',
    validate:m=>typeof m.q==='string'&&typeof m.a==='string'&&m.q.length>0&&m.a.length>0,
    handle(m,from,ctx){
      const {systemAi,state}=ctx;
      if(state!=='title')return;   // the terminal is in the lobby
      systemAi.receive({q:m.q.slice(0,300),a:m.a.slice(0,600),name:typeof m.name==='string'?m.name.slice(0,24):''});
    }},
});
