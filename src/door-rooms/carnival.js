// Door room: an evening carnival behind a red and white striped door. Twenty-nine games, pies, a ticket booth, clowns, and rides over the fence. The
// visit is src/carnival.js; the games' rules are src/carnival/rules.js. A plain shared visit: everyone plays with their own purse, and the host
// passes a big win, a pie in the face or a dunking on to the others.
import {carnivalRoom} from '../carnival.js';
import {GAMES} from '../carnival/rules.js';
import {RIDES} from '../carnival/rides.js';
import {createDesk} from '../carnival/match.js';
import {ITEM} from '../kart/shop.js';
import {cleanMessage} from '../show/rules.js';
import {normalizeLook,validLook} from '../kart/look.js';

export default {
  id:'carnival',name:'an evening carnival',look:'carnival',action:'USE',fadeIn:0.9,
  hostEvent:(m,id,room,io)=>{
    const d=m.data,all=(kind,data)=>io.publish('input',{i:m.i,id,kind,data,all:true});
    room.opened??=performance.now();   // the visit's clock, for the sun, the weather and the rides
    if(m.kind==='clock')io.publish('input',{i:m.i,id:'',kind:'clock',data:{T:(performance.now()-room.opened)/1000},all:true},id);
    if(m.kind==='ride'&&d&&typeof d.r==='string'){if(!d.r)all('ride',{r:''});else if(d.r==='suit')all('ride',{r:'suit',c:d.c?1:0,s:0});else if(Object.hasOwn(RIDES,d.r)&&Number.isInteger(d.c)&&d.c>=0&&d.c<20&&Number.isInteger(d.s)&&d.s>=0&&d.s<RIDES[d.r].seats)all('ride',{r:d.r,c:d.c,s:d.s})}
    if(m.kind==='win'&&d&&typeof d.g==='string'&&(d.g==='kart'||Object.hasOwn(GAMES,d.g))&&Number.isInteger(d.n)&&d.n>0&&d.n<=200)io.publish('input',{i:m.i,id,kind:'win',data:{g:d.g,n:d.n},all:true});
    if(m.kind==='kart'&&d&&typeof d==='object'){   // the go-karts: who is over there, what they drive, where they are
      if(d.a==='in'||d.a==='out')all('kart',{a:d.a});
      else if(d.a==='look'&&validLook(d.q))all('kart',{a:'look',q:normalizeLook(d.q)});
      else if((d.a==='use'||d.a==='hit')&&Number.isInteger(d.n)&&Number.isInteger(d.s)&&d.s>=0&&d.s<8&&Number.isInteger(d.id)&&d.id>=0&&d.id<1e5&&typeof d.k==='string'&&(Object.hasOwn(ITEM,d.k)||d.a==='hit'&&d.k==='pop')){   // something used in a race, somebody hit by it
        if(d.a==='hit')all('kart',{a:'hit',n:d.n,s:d.s,k:d.k,id:d.id});else if(Array.isArray(d.q)&&d.q.length===6&&d.q.every(Number.isFinite))all('kart',{a:'use',n:d.n,s:d.s,k:d.k,id:d.id,q:d.q})}
      else if(d.a==='fin'&&Number.isFinite(d.t)&&d.t>0)all('kart',{a:'fin',t:d.t});
      else if(d.a==='at'&&Number.isInteger(d.n)&&Array.isArray(d.k)&&d.k.length<=8&&d.k.every(q=>Array.isArray(q)&&q.length===10&&q.every(Number.isFinite)&&Number.isInteger(q[0])&&q[0]>=0&&q[0]<8))all('kart',{a:'at',n:d.n,k:d.k});
    }
    if(m.kind==='duel'){room.desk??=createDesk();for(const q of room.desk.on(id,d,k=>room.members?.has(k)??true,(Math.random()*4294967296)>>>0))all('duel',q)}   // friends playing one stand against each other
    if(m.kind==='show'){const q=cleanMessage(d);if(q)all('show',q)}   // what is on behind the shutter
    if((m.kind==='pie'||m.kind==='dunk')&&d&&typeof d.to==='string'&&d.to.length<80&&d.to!==id)io.publish('input',{i:m.i,id,kind:m.kind,data:{to:d.to},all:true});
  },
  mobs:['carnival-clown','racing-pig','lab-robot','follower'],
  achievements:[
    {id:'carnival',title:'Step right up',desc:'Played a game at the carnival'},
    {id:'carnivalStriker',title:'Over the moon',desc:'Hit the High Striker a little too hard'},
    {id:'carnivalHang',title:'Iron grip',desc:'Hung on for a full minute at the Dead Hang'},
    {id:'carnivalClaw',title:'Totally fair',desc:'Won the biggest roll in the claw machine'},
    {id:'carnivalPeak',title:'Head in the clouds',desc:'Reached the top of Cloud Peak'},
    {id:'carnivalWingsuit',title:'The quick way down',desc:'Flew a wingsuit off Cloud Peak and landed on the target'},
    {id:'carnivalPie',title:'Just desserts',desc:'Put a pie in five different faces at the carnival'},
    {id:'carnivalTreasure',title:'Pushed its luck',desc:'Tipped something heavy out of the Coin Pusher'},
    {id:'carnivalKart',title:'Pole position',desc:'Won a go-kart race at the carnival'},
    {id:'carnivalTuned',title:'Under the hood',desc:'Bought every upgrade for your go-kart'},
    {id:'carnivalDressed',title:'Overdressed',desc:'Wore something from every rail of the go-kart wardrobe at once'},
    {id:'carnivalRides',title:'Keep your arms inside',desc:'Took every ride at the carnival'},
    {id:'carnivalDuel',title:'Bragging rights',desc:'Beat a friend at a carnival game'},
    {id:'carnivalShow',title:'Fabulous prizes',desc:'Won something heavy at the carnival'},
    {id:'carnivalAll',title:'The whole midway',desc:'Won tickets at every carnival game'}],
  // coins, tickets and achievements are settled the moment they are earned; there is only the walk home left
  ended:(res,ctx)=>{
    if(res.k==='dead'){if(res.practice||ctx.archiving())ctx.say('You would never have left the audience.',4);else ctx.kill('GOOD NIGHT, EVERYBODY','never left the audience','carnival');return}
    ctx.say('You step back into the maze, smelling of popcorn.',3);ctx.sfx('door');
  },
  build:c=>carnivalRoom({group:c.group,scene:c.scene,cam:c.cam,renderer:c.renderer,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
