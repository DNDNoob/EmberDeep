// Thrown potions.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {potInfo} from '../potions.js';
import {defineMessages} from './registry.js';

defineMessages('potions',{
  pt:{from:'any',handle(m,from,ctx){const {inRun,here,potLand}=ctx;if(!inRun||!here||!potInfo(m.id)||![m.x,m.z].every(Number.isFinite))return;potLand(m,false);}},
  pth:{from:'any',handle(m,from,ctx){
    const {inRun,here,POT}=ctx;
    if(!inRun||!here||!potInfo(m.id)||!Array.isArray(m.a)||!m.a.every(Number.isFinite))return;const a=m.a;POT.proj.push({id:m.id,x:a[0],y:a[1],z:a[2],vx:a[3],vy:a[4],vz:a[5],t:0,mine:false,rot:0});
  }},
});
