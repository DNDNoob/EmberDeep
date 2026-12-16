// The lobby's Room Builder door: the state of someone's build (request, phase, progress, ready), shown on the door's screen and lamp for everyone in the lobby.
// The sender owns the door's state. With the request text, seed and build id (req, seed, bid) every client builds the same room in the background.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {MAX_TEXT} from '../room-builder/plan.js';
import {defineMessages} from './registry.js';

const STATES=['idle','building','ready'];
defineMessages('room-builder',{
  rbuild:{from:'any',
    validate:m=>STATES.includes(m.st)&&typeof m.q==='string'&&typeof m.ph==='string'&&Number.isFinite(m.p),
    handle(m,from,ctx){
      const {roomBuilder,state}=ctx;
      if(state!=='title')return;   // the door is in the lobby
      // req (the full request), seed and bid (the build's id, newest wins) are optional: a client that sends them lets everyone build the same room
      const full=typeof m.req==='string'&&Number.isFinite(m.seed)&&typeof m.bid==='string'&&m.bid.length<=24;
      roomBuilder.receive({st:m.st,q:m.q.slice(0,60),ph:m.ph.slice(0,40),p:Math.max(0,Math.min(100,m.p)),name:typeof m.name==='string'?m.name.slice(0,24):'',
        ...(full?{req:m.req.slice(0,MAX_TEXT),seed:m.seed>>>0,bid:m.bid}:{})});
    }},
});
