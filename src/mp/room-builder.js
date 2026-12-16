// The lobby's Room Builder door: the state of someone's build (request, phase, progress, ready), shown on the door's screen and lamp for everyone in the lobby.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

const STATES=['idle','building','ready'];
defineMessages('room-builder',{
  rbuild:{from:'any',
    validate:m=>STATES.includes(m.st)&&typeof m.q==='string'&&typeof m.ph==='string'&&Number.isFinite(m.p),
    handle(m,from,ctx){
      const {roomBuilder,state}=ctx;
      if(state!=='title')return;   // the door is in the lobby
      roomBuilder.receive({st:m.st,q:m.q.slice(0,60),ph:m.ph.slice(0,40),p:Math.max(0,Math.min(100,m.p)),name:typeof m.name==='string'?m.name.slice(0,24):''});
    }},
});
