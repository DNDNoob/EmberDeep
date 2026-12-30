// A civic building. Pure data plus exterior(). Meters in the site's own frame: x along the street, z into the site, the front toward -z;
// y over the building's floor. yaw 0 faces the street (-z), PI faces back, -PI/2 faces +x, PI/2 faces -x.
// Keep everything inside `size` (the site less its yard, and 15% to spare for a site the plan had to shrink).
export default {
  id:'template',name:'Template',size:[20,16],
  stone:[0.40,0.35,0.28],   // the outside
  // the masses: outer walls, a roof, parapet. Whatever in a block is neither room nor door is solid wall
  blocks:[{x0:-8,x1:8,z0:-6,z1:6,h:4.6,roof:'flat'}],   // roof: 'flat' | 'crenel' | 'gable'
  // inner rooms. y: floor level; h: ceiling over it; floor: 'flag' | 'plank' | 'earth'; see: what shows of the city from inside, 'all' | 'front' | 'none'
  rooms:[{id:'hall',x0:-7.4,x1:7.4,z0:-5.4,z1:5.4,h:3.6,floor:'flag',wall:[0.55,0.48,0.36]}],
  // openings through the walls: (x,z) the middle of the wall, axis the way the wall runs, t its thickness
  doors:[{x:0,z:-5.7,axis:'x',w:2,h:2.7,t:0.6}],
  windows:[{x:-4,z:-5.7,axis:'x',w:1.2,sill:1.1,head:2.6,t:0.6}],
  // an upstairs: rooms, doors and windows with y 2.5 or more, a flight in steps, items and spots with lv:<that height>.  dome:<rise> on a room
  // furniture:{name:{size:[w,d,h],seats:[0],draw(B,it,H){}}} for pieces only this building has.  yard:true: an open yard, few or no rooms
  walls:[],   // yard walls: {x0,z0,x1,z1,h,t,crenel}
  steps:[],   // flights: {x,z,w,d,y0,y1} from y0 at the -z end to y1
  // furniture: k is a name in ITEMS (layout.js, its footprint) and in DRAW (assets/aritor-civic.js). out: stands in the open
  items:[{k:'table',x:0,z:1,yaw:0}],
  // people: act is one of life.js's; who a kind of person; chance by the hour [sunset,dusk,night,eclipse,midday,afternoon]
  spots:[{act:'stand',x:0,z:2,yaw:0,who:'keeper',chance:[1,1,0,1,1,1]}],
  lamps:[[0,3,0,1.2]],   // x, y, z, strength, 1 = a flame that flickers
  exterior(X,lod){X.hang(2.4,4.1,-6,'guard')},
};
