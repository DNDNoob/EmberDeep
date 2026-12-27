// What the go-kart paddock sells, all of it for carnival tickets: upgrades that stay on your kart, things to use once in a race, and things to wear. Pure
// data and the few rules about owning them; how an upgrade drives and what an item does is src/kart/race.js, what a wearable looks like src/assets/kart-wear.js.

/** Bolt-on parts. mod: what it does to KART's numbers in race.js. Bought once, then fitted or taken off as you like. */
export const UPGRADES=[
  {id:'engine', name:'Big-Bore Engine',  cost:120,line:'4% more top speed.',mod:{top:1.04}},
  {id:'gears',  name:'Launch Gears',     cost:60, line:'Gets back up to speed 35% quicker.',mod:{acc:1.35}},
  {id:'slicks', name:'Slick Tires',      cost:70, line:'Turns 12% tighter when you are not drifting.',mod:{turn:1.12}},
  {id:'plates', name:'Drift Plates',     cost:90, line:'Drifts charge 30% faster.',mod:{charge:1.3}},
  {id:'turbo',  name:'Twin Turbo',       cost:110,line:'Every boost lasts a third longer.',mod:{boost:1.33}},
  {id:'knobbly',name:'Knobbly Treads',   cost:50, line:'Grass hardly slows you at all.',mod:{grass:0.82}},
  {id:'bull',   name:'Bull Bar',         cost:55, line:'You shove, they bounce. Hay bales sting less, too.',mod:{bull:1}},
  {id:'springs',name:'Stunt Springs',    cost:65, line:'Bigger jumps, and a boost every time you land one.',mod:{springs:1}},
  {id:'scoop',  name:'Slipstream Scoop', cost:80, line:'Tuck in behind a kart and it tows you along.',mod:{scoop:1}},
  {id:'rack',   name:'Cargo Rack',       cost:75, line:'Carry three items into a race instead of two.',mod:{slots:1}},
];
/** Things to use in a race. trap: left on the road behind you. */
export const ITEMS=[
  {id:'soda',   name:'Shaken Soda',      cost:6, line:'Pull the tab and hold on. The biggest boost there is.'},
  {id:'popcorn',name:'Buttered Popcorn', cost:4, line:'Spill it behind you. Whoever drives through it goes round and round.',trap:true},
  {id:'pie',    name:'Cream Pie',        cost:6, line:'Flies up the road at the kart in front and gets them right in the face.'},
  {id:'floss',  name:'Cotton Candy',     cost:4, line:'A sticky pink cloud for the ones behind. It slows them to a crawl.',trap:true},
  {id:'bubble', name:'Giant Bubble',     cost:5, line:'Ten seconds inside a bubble. It takes the next hit for you.'},
  {id:'magnet', name:'Horseshoe Magnet', cost:7, line:'Drags you up to the kart in front, and holds it back.'},
  {id:'horn',   name:'Clown Horn',       cost:5, line:'Honk! Everybody near you jumps out of the way.'},
  {id:'pogo',   name:'Pogo Stick',       cost:5, line:'Straight up and over whatever is in the way, with a boost where you land.'},
  {id:'jack',   name:'Jack-in-the-Box',  cost:7, line:'Leave it on the road. It goes off under the next kart along.',trap:true},
  {id:'lucky',  name:'Lucky Ticket',     cost:8, line:'Play it in the race. Finish in the top three and the prize is doubled.'},
];
export const SLOTS=[['head','Hats'],['face','Faces'],['back','Backs'],['nose','Noses'],['tail','Tails'],['wheel','Wheels'],['trail','Trails']];
const w=(slot,rows)=>rows.map(([id,name,cost,line])=>({id,slot,name,cost,line}));
/** Fifty things to be seen in, one to a slot. The first three slots are yours, on foot as well; the rest are your kart's. */
export const WEARS=[
  ...w('head',[['propeller','Propeller Beanie',30,'Spins faster the faster you go.'],['party','Party Hat',15,'It is always somebody\'s birthday.'],['topper','Top Hat',45,'For arriving in style.'],['cowboy','Ten-Gallon Hat',40,'Holds rather less than that.'],['viking','Horned Helmet',60,'Row, row, row your kart.'],['wizard','Wizard Hat',55,'The stars are glued on. The wisdom is extra.'],['chef','Chef\'s Hat',35,'Somebody has to serve the pies.'],['crown','Crown',150,'Heavy is the head, light is the kart.'],
    ['pirate','Pirate Hat',60,'Comes with a small skull.'],['bunny','Bunny Ears',40,'They stream out behind you.'],['fin','Shark Fin',45,'Seen from the front it is already too late.'],['cone','Traffic Cone',20,'Borrowed. Definitely borrowed.'],['flowers','Flower Crown',35,'Picked beside turn four.'],['mohawk','Mohawk',50,'Hair raising.'],['halo','Halo',90,'You never threw a pie in your life.']]),
  ...w('face',[['stars','Star Glasses',25,'The future is bright.'],['monocle','Monocle',30,'I say, was that a hairpin?'],['mustache','Handlebar Mustache',20,'Steers by itself.'],['mask','Snorkel Mask',35,'For wet races.'],['patch','Eye Patch',20,'Goes with the hat.'],['beard','Big Beard',35,'Warm, and aerodynamic.'],['threed','3D Glasses',20,'Everything is coming right at you.']]),
  ...w('back',[['cape','Hero Cape',60,'It flaps. That is all it does, and it is enough.'],['wings','Butterfly Wings',80,'They flutter when you boost.'],['jetpack','Jetpack',95,'Does not work. Looks as if it might.'],['scarf','Long Scarf',30,'Knitted by somebody who could not stop.'],['teddy','Teddy Backpack',45,'He is holding on tight.'],['shell','Turtle Shell',55,'Slow and steady. Well, steady.'],['key','Wind-up Key',50,'Somebody has to keep you going.'],['bow','Big Bow Tie',20,'It spins.']]),
  ...w('nose',[['duck','Rubber Duck',30,'It squeaks over bumps.'],['horns','Steer Horns',40,'Very wide. Mind the doorways.'],['jaws','Shark Jaws',55,'The kart in front will keep checking its mirrors.'],['swan','Golden Swan',120,'Rather grand for a hood ornament.'],['pumpkin','Jack-o\'-Lantern',35,'Glows after dark.'],['dino','Dinosaur Head',75,'Extinct, and still faster than some.']]),
  ...w('tail',[['balloons','Balloon Bunch',35,'Six of them, straining at their strings.'],['jolly','Pirate Flag',30,'Give no quarter.'],['fox','Fox Tail',30,'Swishes in the bends.'],['cans','Tin Cans',15,'Just raced.'],['disco','Disco Ball',85,'Bring your own music.']]),
  ...w('wheel',[['gold','Gold Rims',90,'They were on sale.'],['swirl','Lollipop Rims',45,'Do not lick them.'],['spokes','Star Rims',50,'Five points each.'],['neon','Neon Rims',120,'Best seen at night.'],['wagon','Wagon Wheels',40,'A bumpy ride, beautifully done.']]),
  ...w('trail',[['confetti','Confetti Trail',60,'A party leaves with you.'],['bubbles','Bubble Trail',50,'From a very clean engine.'],['rainbow','Rainbow Trail',140,'Seven colors of showing off.'],['flames','Hot Rod Flames',100,'Out of both pipes, all the time.']]),
];
const by=list=>Object.fromEntries(list.map(q=>[q.id,q]));
export const UPGRADE=by(UPGRADES),ITEM=by(ITEMS),WEAR=by(WEARS);
export const RACE_COINS=1,MAX_ITEM=9;
const known=(a,map)=>Array.isArray(a)?[...new Set(a.filter(id=>typeof id==='string'&&Object.hasOwn(map,id)))]:[];
/** A clean kit from whatever was saved: race tickets, parts owned and fitted, items in the locker and packed for the next race, wearables owned. */
export function normalizeKit(q){
  const p=q&&typeof q==='object'?q:{},own=known(p.own,UPGRADE),bag=Object.fromEntries(ITEMS.map(i=>[i.id,Number.isInteger(p.bag?.[i.id])?Math.max(0,Math.min(MAX_ITEM,p.bag[i.id])):0]));
  const kit={passes:Number.isInteger(p.passes)?Math.max(0,Math.min(99,p.passes)):0,own,fit:known(p.fit,UPGRADE).filter(id=>own.includes(id)),bag,pack:[],wears:known(p.wears,WEAR)};
  kit.pack=repack(kit,Array.isArray(p.pack)?p.pack:[]);return kit;
}
export const slotsOf=kit=>2+(kit.fit.includes('rack')?1:0);
/** What is packed, cut down to what there is room for and what is in the locker. */
export function repack(kit,pack){const left={...kit.bag},out=[];for(const id of pack){if(out.length>=slotsOf(kit))break;if(typeof id==='string'&&Object.hasOwn(ITEM,id)&&left[id]>0){left[id]--;out.push(id)}}return out}
/** Put one more of an item in for the next race, or take one out. Returns whether anything changed. */
export function packItem(kit,id,on){
  if(on){if(kit.pack.length>=slotsOf(kit)||kit.pack.filter(q=>q===id).length>=(kit.bag[id]|0))return false;kit.pack.push(id);return true}
  const i=kit.pack.lastIndexOf(id);if(i<0)return false;kit.pack.splice(i,1);return true;
}
/** All the fitted parts together, as multipliers and switches for a kart. */
export function modsOf(fit){const m={top:1,acc:1,turn:1,charge:1,boost:1,grass:0,bull:0,springs:0,scoop:0,slots:0,parts:0};for(const id of fit){const u=UPGRADE[id];if(!u)continue;m.parts++;for(const k in u.mod)m[k]=['top','acc','turn','charge','boost'].includes(k)?m[k]*u.mod[k]:u.mod[k]}return m}
/** What is worn, slot by slot, with anything unknown or in the wrong place left off. */
export function normalizeOn(on){const out={};if(on&&typeof on==='object')for(const [s] of SLOTS)if(typeof on[s]==='string'&&Object.hasOwn(WEAR,on[s])&&WEAR[on[s]].slot===s)out[s]=on[s];return out}
