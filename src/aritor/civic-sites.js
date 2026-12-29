// Where the city's civic buildings go: level ground reserved by plan.js before any street is laid, each with a road to its front,
// then listed in P.places as {id:'civic',site,x,z,y,yaw,w,d}. Data only. (x,z) is where it would like to stand, in meters;
// w runs along the street, d is its depth, both with a 3 m yard all round. The front faces the nearest street, or `toward`.
// The plan may move or shrink a site to fit: read the real ground from P.places, not from here.
import {mapX,mapZ} from './config.js';

// `name` is what the journal's map calls it. `built`: it has a building (a descriptor in civic/index.js; the civic test checks the two
// agree); until then the map keeps quiet about the ground. `turf`: grass and trodden earth in the yard instead of paving.
const S=(id,px,py,w,d,district,name,built=false)=>({id,x:mapX(px),z:mapZ(py),w,d,district,name,built});
export const CIVIC=[
  S('barracks',1188,636,58,46,'market','Barracks',true),
  S('dungeon',1166,628,40,34,'market','Dungeon',true),
  S('temple-old',540,668,26,34,'old','Temple of Tega',true),
  S('temple-market',1135,728,26,34,'market','Temple of Vando',true),
  S('temple-noble',1062,980,26,34,'noble','Temple of Gado',true),
  S('temple-south',1385,1335,26,34,'south','Temple of Ari',true),
  S('slavemarket',636,826,44,36,'harbor','Slave Market',true),
  S('slavequarters',1545,962,40,30,'slum','Slave Quarters',true),
  S('scholarsguild',962,492,34,28,'college','Scholars Guild',true),
  S('smithsguild',1288,1438,34,30,'smith','Smithing Guild',true),
  S('granary',566,824,46,30,'harbor','Grain Stores',true),
  S('embassy',985,915,30,28,'noble','Embassy',true),
  S('bathhouse',1195,548,38,32,undefined,'Bathhouse',true),
  S('healer',760,452,22,20,'common','Healer',true),
  S('customs',520,806,28,22,'harbor','Customs House',true),
  S('mint',1214,722,28,26,'market','Mint',true),
  {...S('cemetery',352,478,60,50,'common','Cemetery',true),turf:true,
    trees:[[-3.6,-17.5,0.56],[3.6,-17.5,0.64],[-3.6,-12.6,0.71],[3.6,-12.6,0.59],[-3.6,-7.7,0.66],[3.6,-7.7,0.73],[-3.6,-1.6,0.61],[3.6,-1.6,0.68],[-8.4,12.6,0.76],[-8.6,17,0.63],[17.6,10.2,0.70],[-15.4,18.6,0.58]]},
  S('playhouse',1432,462,40,40,'arena','Playhouse',true),
  S('inn',362,590,28,26,'gate','Inn',true),
  S('temple-kalon',1262,1388,26,34,'smith','Temple of Kalon',true),
  S('temple-tomah',612,872,26,34,'harbor','Temple of Tomah',true),
  S('temple-fraya',1512,1040,26,34,'slum','Temple of Fraya',true),
];
