// Where the city's civic buildings go: level ground reserved by plan.js before any street is laid, each with a road to its front,
// then listed in P.places as {id:'civic',site,x,z,y,yaw,w,d}. Data only. (x,z) is where it would like to stand, in meters;
// w runs along the street, d is its depth, both with a 3 m yard all round. The front faces the nearest street, or `toward`.
// The plan may move or shrink a site to fit: read the real ground from P.places, not from here.
import {mapX,mapZ} from './config.js';

const S=(id,px,py,w,d,district)=>({id,x:mapX(px),z:mapZ(py),w,d,district});
export const CIVIC=[
  S('barracks',1188,636,58,46,'market'),
  S('dungeon',1166,628,40,34,'market'),
  S('temple-old',540,668,26,34,'old'),
  S('temple-market',1135,728,26,34,'market'),
  S('temple-noble',1062,980,26,34,'noble'),
  S('temple-south',1385,1335,26,34,'south'),
  S('slavemarket',636,826,44,36,'harbor'),
  S('slavequarters',1545,962,40,30,'slum'),
  S('scholarsguild',962,492,34,28,'college'),
  S('smithsguild',1288,1438,34,30,'smith'),
  S('granary',566,824,46,30,'harbor'),
  S('embassy',985,915,30,28,'noble'),
  S('bathhouse',1195,548,38,32),
  S('healer',760,452,22,20,'common'),
  S('customs',520,806,28,22,'harbor'),
  S('mint',1214,722,28,26,'market'),
  S('cemetery',352,478,60,50,'common'),
  S('playhouse',1432,462,40,40,'arena'),
  S('inn',362,590,28,26,'gate'),
];
