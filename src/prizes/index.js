// The carnival's prize shelf: everything tickets can buy, one row each. Pure data (no THREE, no page), so node can test it.
//   src/prizes/pocket.js  what a prize does once it is yours (in the maze)      src/prizes/view.js   how the maze shows it
//   src/assets/prizes.js  the models (the shelf's pictures and the lobby use them too)      src/prizes/icons.js  the pictures
// TO ADD A PRIZE: a row here, a model of the same id in src/assets/prizes.js, and its behavior in pocket.js (USE for something you use up or
// hold, or a hook in tick/hurt/...). Ids are saved, so never rename one.
//
//   id, name, cost (tickets), line (one or two short sentences for the shelf)
//   kind   'use'   used from the pocket (the quick key or the bag); spend:true uses one up
//          'wear'  put on and taken off in the bag, seen by everyone; slot: only one per slot
//          'auto'  waits in the pocket and goes off by itself
//          'home'  lives in the lobby or your bunk room      'gift'  handed over at once, nothing to carry
//   cap    how many fit in the pocket (1 unless given); once: sold a single time
export const PRIZES=[
  {id:'candy',name:'Cotton candy',cost:25,kind:'use',spend:true,cap:9,line:'Your breath comes right back, and for five seconds running costs nothing.'},
  {id:'cushion',name:'Whoopee cushion',cost:40,kind:'use',spend:true,cap:9,line:'Leave it on the floor. Everything that hears it has to go and look.'},
  {id:'fish',name:'Goldfish in a bag',cost:50,kind:'auto',cap:1,line:'Carry him ten floors down. Every knock you take spills water; a sanctuary tops him up.'},
  {id:'glow',name:'Glow necklace',cost:60,kind:'wear',slot:'neck',once:true,line:'A little green light that never runs out, even when your torch does.'},
  {id:'pie',name:'Pie to go',cost:75,kind:'use',spend:true,cap:6,line:'One face, one pie, six seconds of peace and quiet.'},
  {id:'balloon',name:'Balloon',cost:100,kind:'wear',slot:'string',cap:3,line:'Tie it on. It lifts you off one set of spikes or eases one long drop, then pops.'},
  {id:'nose',name:'Clown nose',cost:120,kind:'wear',slot:'face',once:true,line:'Honks when you jump. Everyone can hear it.'},
  {id:'buzzer',name:'Joy buzzer',cost:150,kind:'auto',cap:3,line:'The next thing that lays a hand on you gets the shock instead.'},
  {id:'boater',name:'Straw boater',cost:175,kind:'wear',slot:'hat',once:true,line:'As worn by every barker on the midway. Very dashing.'},
  {id:'popcorn',name:'Popcorn trail',cost:200,kind:'use',spend:true,cap:5,line:'A hole in the bag. Popcorn marks everywhere you walk on this floor.'},
  {id:'bear',name:'Plush bear',cost:250,kind:'home',once:true,line:'He will be waiting on your bunk. Give him a squeeze.'},
  {id:'mallet',name:'Rubber mallet',cost:300,kind:'gift',once:true,line:'A weapon, technically. Weak, quick, and it knocks everything silly.'},
  {id:'dice',name:'Loaded dice',cost:350,kind:'auto',cap:3,line:'Throw them at the Wheel of Misfortune while it turns, and it spins again.'},
  {id:'pig',name:'Racing pig',cost:400,kind:'wear',slot:'pet',once:true,line:'Retired, and yours. He trots along behind you and fetches gems he can smell.'},
  {id:'mirror',name:'Hand mirror',cost:450,kind:'use',once:true,line:'Hold it up to see what is behind you.'},
  {id:'pass',name:'Season pass',cost:500,kind:'home',once:true,line:'A free coin every time you come through the gate.'},
  {id:'organ',name:'Band organ',cost:600,kind:'home',once:true,line:'Delivered to your lobby. Plays our waltz whenever you like.'},
  {id:'golden',name:'Golden ticket',cost:750,kind:'use',spend:true,cap:3,line:'Tear it in the maze, and the nearest strange door leads here.'},
  {id:'tonic',name:'Strongman\'s Tonic',cost:1000,kind:'gift',once:true,line:'Drink it once and be strong for good: walk up to a monster, lift it over your head, and throw it.'},
  {id:'moon',name:'Piece of the moon',cost:1500,kind:'use',once:true,line:'Set it down and it lights the whole room. Your torch does not burn beside it.'},
  {id:'coat',name:'Ringmaster\'s coat',cost:2500,kind:'wear',slot:'body',once:true,line:'Top hat included. The clowns know what it means.'},
];
const BY_ID=Object.fromEntries(PRIZES.map(p=>[p.id,p]));
export const prizeDef=id=>BY_ID[id]||null;
export const capOf=p=>p.cap||1;

// how each worn thing travels to other players: one bit apiece, in a field of its own next to the look
export const WEAR={nose:1,boater:2,coat:4,glow:8,balloon:16,fish:32,pig:64,popcorn:128,heave:256};
export const wearing=(bits,id)=>!!((bits|0)&WEAR[id]);
export const cleanWear=v=>Number.isInteger(v)&&v>0&&v<512?v:0;

export const FISH={floors:10,spill:0.34,fill:0.22,tickets:150};

/** A clean pocket from whatever was saved. */
export function normalizePocket(q){
  const s=q&&typeof q==='object'?q:{},n={},on={};
  for(const p of PRIZES){
    const v=Math.floor(+(s.n?.[p.id])||0);if(v>0)n[p.id]=Math.min(v,capOf(p));
    if(n[p.id]&&p.kind==='wear'&&s.on?.[p.id])on[p.id]=1;
  }
  const f=s.fish,fish=n.fish?{water:Number.isFinite(f?.water)?Math.min(1,Math.max(0.05,f.water)):1,floors:Math.min(FISH.floors,Math.max(0,Math.floor(+f?.floors||0)))}:null;
  return {n,on,fish,bowl:!!s.bowl,quick:BY_ID[s.quick]?.kind==='use'?s.quick:''};
}
