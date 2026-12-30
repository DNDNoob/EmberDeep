// Strange-door creatures recorded in the Mob Archive. Maze shades stay in game.js.
// A creature that exists only behind a strange door is added here by default.
// Order is the order of the exhibits: keep new ids at the end.
// Each entry needs a spotted o.mob(id, seed) call in its room and a case model
// in room-mob-exhibits.js. See "Record a room-only creature" in docs/strange-doors.md.
export const ROOM_MOBS={
  guest:{name:'The Guest',room:'mirror'},
  teens:{name:'Teenagers',room:'theater'},
  moose:{name:'Moose',room:'moose'},
  goose:{name:'Canada Goose',room:'moose'},
  mother:{name:'Mother Goose',room:'moose'},
  nightthing:{name:'The Night Thing',room:'hamlet'},
  ranger:{name:'Ranger Robot',room:'rangerOverlook'},
  'red-squirrel':{name:'Red Squirrel',room:'stillwood'},
  honeybee:{name:'Honeybee',room:'stillwood'},
  'red-fox':{name:'Red Fox',room:'stillwood'},
  'woodland-rabbit':{name:'Woodland Rabbit',room:'stillwood'},
  'pond-frog':{name:'Pond Frog',room:'stillwood'},
  'pond-fish':{name:'Pond Fish',room:'stillwood'},
  rootwalker:{name:'Rootwalker',room:'stillwood'},
  'honey-bear':{name:'The Honey Runner',room:'stillwood'},
  'stillwood-queen':{name:'Still Wood Bee Queen',room:'stillwood'},
  floodwarden:{name:'The Floodwarden',room:'lampWorks'},
  islander:{name:'Islander',room:'blockIsle'},
  'island-tern':{name:'Bay Tern',room:'island'},
  'island-turtle':{name:'Lagoon Turtle',room:'island'},
  'island-fish':{name:'Reef Fish',room:'island'},
  'island-butterfly':{name:'Blue Butterfly',room:'island'},
  'island-whale':{name:'Humpback Whale',room:'island'},
  'island-dolphin':{name:'Bay Dolphin',room:'island'},
  'island-ray':{name:'Manta Ray',room:'island'},
  'island-macaw':{name:'Scarlet Macaw',room:'island'},
  'island-crab':{name:'Ghost Crab',room:'island'},
  'island-fowl':{name:'Jungle Fowl',room:'island'},
  'island-bat':{name:'Fruit Bat',room:'island'},
  siegeGrunt:{name:'Ember Grunt',room:'keepSiege'},
  siegeRunner:{name:'Ember Runner',room:'keepSiege'},
  siegeBrute:{name:'Ember Brute',room:'keepSiege'},
  siegeGuard:{name:'Keep Guard',room:'keepSiege'},
  siegeShield:{name:'Ember Shieldbearer',room:'keepSiege'},
  siegeShaman:{name:'Ember Shaman',room:'keepSiege'},
  siegeSapper:{name:'Powder Sapper',room:'keepSiege'},
  siegeBat:{name:'Cinder Bat',room:'keepSiege'},
  siegeMagma:{name:'Magma Slug',room:'keepSiege'},
  siegeWarlord:{name:'Ember Warlord',room:'keepSiege'},
  siegeArcher:{name:'Keep Archer',room:'keepSiege'},
  siegeChampion:{name:'Keep Champion',room:'keepSiege'},
  'carnival-clown':{name:'Carnival Clown',room:'carnival'},
  'racing-pig':{name:'Racing Pig',room:'carnival'},
  'lab-robot':{name:'The Caretaker',room:'carnival'},
  follower:{name:'The Torchbearers',room:'carnival'},
  'aritor-tidewalker':{name:'Tidewalker',room:'aritor'},
  'aritor-padayipm':{name:'Padayipm',room:'aritor'},
  'aritor-basodor':{name:'Basodor',room:'aritor'},
  'aritor-bruskav':{name:'Bruskav',room:'aritor'},
  'aritor-jecooth':{name:'Jecooth',room:'aritor'},
  'aritor-horse':{name:'Koshan Horse',room:'aritor'},
  'aritor-skotter':{name:'Skotter',room:'aritor'},
  'aritor-goat':{name:'Setil Goat',room:'aritor'},
  'aritor-dog':{name:'City Dog',room:'aritor'},
  'aritor-cat':{name:'City Cat',room:'aritor'},
  'aritor-pig':{name:'Farm Pig',room:'aritor'},
  'aritor-donkey':{name:'Donkey',room:'aritor'},
  'aritor-deer':{name:'Koshan Deer',room:'aritor'},
  'aritor-rabbit':{name:'Meadow Rabbit',room:'aritor'},
  'aritor-dragon':{name:'Wild Dragon',room:'aritor'},
  'aritor-flomgogem':{name:'Flomgogem',room:'aritor'},
  'aritor-treeosk':{name:'Tree Osk',room:'aritor'},
  'aritor-vinebug':{name:'Vine Bug',room:'aritor'},
  'aritor-skizat':{name:'Skizat',room:'aritor'},
  'aritor-panther':{name:'Majan Panther',room:'aritor'},
};

// Same cone the maze uses: in front of the look direction and within maxDist.
// Pure so the archive rules can be tested without three.
export function spotted(eye,dir,target,maxDist=12,minDot=0.52){
  const dx=target[0]-eye[0],dy=target[1]-eye[1],dz=target[2]-eye[2];
  const d=Math.hypot(dx,dy,dz);
  if(!(d>1e-4)||d>maxDist)return false;
  const len=Math.hypot(dir[0],dir[1],dir[2])||1;
  return (dx*dir[0]+dy*dir[1]+dz*dir[2])/(d*len)>=minDot;
}
