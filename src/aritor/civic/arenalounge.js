// The nobles' lounge under the seats of the Barbitseum (docs/aritor.md "The lounge"): dark, red with faddras lanterns, dice on the tables, and on
// tables and wall the Gado mirrors, which show the sand. Yellow pipes of gadinium with mirrors in their bends lace the ceiling and bring the
// pictures in. at:'barbitseum' puts it behind the nobles' seats (layout.js, arena/shape.js LOUNGE_AT): local -z looks at the sand, 62 m from the
// middle of the arena. The pictures themselves are arena/gado.js's, and the company at the middle table is arena/lounge.js's.
import {HALL_R} from '../arena/shape.js';
import {kit} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,TAU=PI*2,WALL=[0.150,0.060,0.045],STONE=[0.235,0.205,0.165],DARKWOOD=[0.085,0.040,0.022],RED=[0.20,0.018,0.016],SILVER=[0.50,0.53,0.56],GADINIUM=[0.40,0.185,0.012];
// the round mirrors, in tables: x, z of the table's middle; the third is the company's
export const TABLES=[[-7.4,1.4],[3.2,1.0],[-2.0,3.6],[-7.6,7.6],[3.2,7.4]];
export const RING={r:0.56,y:0.803};                                 // the glass in a table, and how high it lies
export const WALLGLASS={x:-2.0,y:2.14,z:-4.74,w:4.7,h:2.64};         // and the great one on the wall toward the sand
// who sits and stands round the company's table, and the way one of them leaves in a hurry
export const COMPANY={aritea:[-2.45,2.36,PI-0.30],dantin:[-1.05,2.38,PI+0.42],vania:[-3.34,4.05,-PI/2-0.25,'seat'],yetan:[-0.64,3.95,PI/2+0.2,'seat'],kalri:[-1.75,5.02,0.10]};
export const LEAVES=[[0.3,6.2],[0.7,12.9],[6.9,15.5],[19.6,15.5]];
const EVE=[0.8,0.55,0.12,0.4,0.9,0.95],DAY=[1,0.9,0.4,0.7,1,1];
const FURN={
  gadotable:{size:[1.7,1.7,0.86],draw(B,it,H){B.wood(DARKWOOD).cyl(0,0.70,0,0.86,0.86,0.075,30).cyl(0,0,0,0.42,0.50,0.06,16).turned(0,0.06,0,[[0.20,0],[0.11,0.16],[0.09,0.36],[0.17,0.56],[0.30,0.64]],14);
    B.m(13,GADINIUM).ring(0,0.70,0,0.865,0.014,36,true).ring(0,0.80,0,RING.r+0.035,0.036,40,true);B.m(13,SILVER.map(v=>v*0.5)).cyl(0,0.775,0,RING.r+0.01,RING.r+0.01,0.018,32);
    // the pipe that feeds it comes up the leg and round under the ring
    B.m(13,GADINIUM).rod([[0.18,0,0.02],[0.18,0.30,0.02],[0.12,0.62,0.02],[0.12,0.70,0.02]],0.026,8);for(let i=0;i<4;i++){const a=i*TAU/4+0.4;B.ball(Math.cos(a)*(RING.r+0.035),0.835,Math.sin(a)*(RING.r+0.035),0.026,0.02,0.026,8,5)}
    if(it.cups)for(const [a,r] of [[0.6,0.74],[2.4,0.73],[4.1,0.75]]){B.m(13,[0.45,0.33,0.10]).turned(Math.cos(a)*r,0.775,Math.sin(a)*r,[[0.030,0],[0.008,0.012],[0.007,0.05],[0.032,0.075],[0.034,0.115],[0.029,0.115]],10)}}},
  gadowall:{size:[5.3,0.26,0],draw(B){const w=WALLGLASS.w/2,h=WALLGLASS.h/2,y=WALLGLASS.y;B.wood(DARKWOOD).box(-w-0.34,y-h-0.30,-0.02,w+0.34,y+h+0.26,0.10);B.m(13,GADINIUM);
    for(const s of [-1,1]){B.box(s*(w+0.10)-0.09,y-h-0.18,-0.13,s*(w+0.10)+0.09,y+h+0.18,-0.02);B.box(-w-0.19,y+s*(h+0.09)-0.09,-0.13,w+0.19,y+s*(h+0.09)+0.09,-0.02);for(const t of [-1,1])B.ball(s*(w+0.10),y+t*(h+0.09),-0.13,0.14,0.14,0.06,14,8)}
    B.m(13,SILVER.map(v=>v*0.3)).box(-w,y-h,-0.045,w,y+h,-0.02)}},
  // the ceiling: a trunk from the wall by the sand, a branch and a drop over every table, a mirror in every bend
  gadopipes:{size:[16,20,0],draw(B,it){const Y=3.42,gold=()=>B.m(13,GADINIUM),glass=(x,y,z,yaw,pitch=0)=>{B.k.push({x,y,z,yaw,pitch});gold().ball(0,0,0,0.115,0.115,0.035,14,6);B.m(13,SILVER).ball(0,0,-0.022,0.088,0.088,0.022,14,6);B.k.pop()};
    const o=(x,z)=>[x-it.x,z-it.z],run=(L,r=0.05)=>gold().rod(L.map(([x,y,z])=>{const [a,b]=o(x,z);return [a,y,b]}),r,9);
    for(const [dx,r] of [[-0.34,0.055],[0,0.075],[0.34,0.055]])run([[-2+dx,Y+0.1,-4.9],[-2+dx,Y+0.1,12.4]],r);
    for(let z=-3.8;z<12.5;z+=2.05){const [a,b]=o(-2,z);B.iron().box(a-0.46,Y+0.0,b-0.02,a+0.46,Y+0.03,b+0.02);for(const s of [-0.44,0.44])B.box(a+s-0.015,Y,b-0.02,a+s+0.015,Y+0.42,b+0.02)}
    for(const [i,[x,z]] of TABLES.entries()){const s=x<-2?-1:1,y=Y-0.08*(i%2);if(Math.abs(x+2)>0.5){run([[-2+s*0.34,y,z-0.35],[x,y,z-0.35]],0.042);run([[-2,y-0.12,z+0.3],[x-s*0.6,y-0.12,z+0.3],[x-s*0.2,y-0.12,z+0.02]],0.03);const [a,b]=o(-2+s*0.34,z-0.35);glass(a,y,b,s*PI/4)}
      // the drop, a cage of three rods and a lens that hangs over the ring
      run([[x,y,z-0.35],[x,y-0.02,z],[x,2.62,z]],0.042);const [a,b]=o(x,z);glass(a,y+0.02,b-0.16,0,PI/4);gold().turned(a,2.36,b,[[0.17,0],[0.19,0.03],[0.12,0.12],[0.05,0.24],[0.042,0.27]],14);B.m(13,SILVER).ball(a,2.37,b,0.155,0.03,0.155,16,6);for(let j=0;j<3;j++){const q=j*TAU/3;gold().rod([[a+Math.cos(q)*0.05,2.72,b+Math.sin(q)*0.05],[a+Math.cos(q)*0.17,2.55,b+Math.sin(q)*0.17],[a+Math.cos(q)*0.175,2.38,b+Math.sin(q)*0.175]],0.009,5)}}
    // and along the walls to the lamps' side, out to whoever pays for them in the city
    run([[-2.34,Y+0.1,12.4],[-2.34,Y+0.1,14.2],[-10.45,Y+0.1,14.2],[-10.45,0.3,14.2]],0.045);run([[-1.66,Y+0.1,12.4],[-1.66,Y+0.1,13.6],[6.4,Y+0.1,13.6],[6.4,3.1,13.6]],0.045);const [a,b]=o(-2.34,14.2);glass(a,Y+0.1,b,-PI/4);const [c,d]=o(-1.66,13.6);glass(c,Y+0.1,d,PI/4)}},
  redlamp:{size:[0.3,0.3,0],draw(B){B.iron().box(-0.07,2.02,-0.02,0.07,2.36,0.03).rod([[0,2.28,0],[0,2.34,-0.20],[0,2.26,-0.26]],0.014,6).cyl(0,2.20,-0.26,0.075,0.045,0.05,8).cyl(0,1.90,-0.26,0.065,0.075,0.035,8);for(let i=0;i<6;i++){const a=i*TAU/6;B.rod([[Math.cos(a)*0.073,1.93,-0.26+Math.sin(a)*0.073],[Math.cos(a)*0.073,2.21,-0.26+Math.sin(a)*0.073]],0.006,4)}
    B.glow([1,0.085,0.022]).ball(0,2.06,-0.26,0.055,0.125,0.055,10,7)}},
  // a green cloth, a rail to throw against, dice, and what is staked
  dicetable:{size:[2.0,1.15,0.9],draw(B){B.wood(DARKWOOD);for(const a of [-1,1])for(const b of [-1,1])B.at(a*0.88,0,b*0.46,0.1,0.74,0.1);B.at(0,0.72,0,2.0,0.08,1.15);for(const b of [-1,1])B.at(0,0.80,b*0.55,2.0,0.07,0.05);for(const a of [-1,1])B.at(a*0.975,0.80,0,0.05,0.07,1.15);B.cloth([0.10,0.012,0.02]).at(0,0.80,0,1.88,0.008,1.03);
    B.paint([0.60,0.54,0.40]).ring(0.35,0.810,0,0.22,0.006,28,true);for(const [x,z,y] of [[0.30,0.05,0.3],[0.44,-0.08,1.1],[-0.38,0.20,0.7]]){B.k.push({x,y:0.835,z,yaw:y});B.paint([0.62,0.57,0.46]).box(-0.022,-0.022,-0.022,0.022,0.022,0.022);B.paint([0.03,0.02,0.02]).box(-0.005,0.022,-0.005,0.005,0.0235,0.005);B.k.pop()}
    B.m(13,[0.45,0.17,0.07]);for(const [x,z,n] of [[-0.62,-0.22,4],[-0.55,-0.12,2],[-0.72,-0.14,6],[0.74,0.28,5],[0.66,0.34,3]])B.cyl(x,0.808,z,0.024,0.024,0.009*n,9);B.wood([0.30,0.17,0.07]).turned(-0.10,0.808,-0.24,[[0.038,0],[0.045,0.02],[0.040,0.10],[0.034,0.10],[0.036,0.02]],12)}},
  couch:{size:[2.2,0.8,0.8],seats:[-0.6,0.6],draw(B,it){const L=it.L;B.wood(DARKWOOD).at(0,0,0,L,0.24,0.74).at(0,0.24,0.34,L,0.62,0.08);for(const a of [-1,1]){B.at(a*(L/2-0.05),0.24,0,0.1,0.32,0.74);B.gold().ball(a*(L/2-0.05),0.60,-0.32,0.05,0.05,0.05,9,6)}B.cloth(RED).box(-L/2+0.1,0.24,-0.36,L/2-0.1,0.44,0.28);for(let i=0;i<3;i++)B.ball(-L/3+i*L/3,0.66,0.26,L/6.6,0.20,0.09,12,7)}},
  bottles:{size:[2.6,0.4,2.2],draw(B,it,H){B.wood(DARKWOOD);for(const a of [-1,0,1])B.at(a*1.26,0,0,0.07,2.2,0.38);B.at(0,0,0.17,2.6,2.2,0.04);for(const y of [0.55,1.05,1.55,2.05]){B.wood([0.20,0.11,0.05]).at(0,y,0,2.5,0.04,0.38);B.gold();if(y<2)for(let i=0;i<13;i++){const x=-1.14+i*0.19;if(Math.abs(x)<0.06||B.R()<0.2)continue;const h=0.18+B.R()*0.14,g=[[0.05,0.10,0.04],[0.12,0.02,0.02],[0.20,0.10,0.03],[0.05,0.06,0.09]][B.R()*4|0];B.m(15,g).turned(x,y+0.04,B.R()*0.1-0.06,[[0.048,0],[0.055,0.02],[0.05,h*0.6],[0.018,h*0.8],[0.018,h]],8)}}}},
};
const lamp=(x,z,yaw)=>({k:'redlamp',x,z,yaw}),lampAt=(x,z,yaw)=>[x-Math.sin(yaw)*0.34,2.08,z-Math.cos(yaw)*0.34,1.15,1];
const LAMPS=[[-6.6,-4.86,PI],[2.6,-4.86,PI],[-10.56,-0.6,-PI/2],[-10.56,6.4,-PI/2],[-10.56,12.4,-PI/2],[6.56,0.6,PI/2],[6.56,8.2,PI/2],[-7.4,16.76,0],[3.4,16.76,0]];
const chair=(x,z,yaw)=>({k:'chair',x,z,yaw}),noble=(act,x,z,yaw,o={})=>({act,x,z,yaw,who:'noble',chance:EVE,...o});
export default {
  id:'arenalounge',name:'Lounge of the Barbitseum',at:'barbitseum',size:[42,36],stone:STONE,
  blocks:[{x0:-11.2,x1:7.2,z0:-5.5,z1:17.4,h:4.2,roof:'flat'},{x0:7.2,x1:20.9,z0:13.6,z1:17.4,h:4.2,roof:'flat'}],
  // (light 2.24: red lamps, material.js)
  rooms:[{id:'lounge',x0:-10.6,x1:6.6,z0:-4.9,z1:16.8,h:3.86,floor:'plank',wall:WALL,see:'none',light:2.24},{id:'passage',x0:7.2,x1:20.3,z0:14.2,z1:16.8,h:3.1,floor:'flag',wall:STONE,see:'none'}],
  doors:[{x:6.9,z:15.5,axis:'z',w:2,h:2.7,t:0.6},{x:20.6,z:15.5,axis:'z',w:2.2,h:2.8,t:0.6,out:[1,0]}],
  windows:[],furniture:{...FURN,...kit('counter','kegs','rug','plinth','screen','bamboo')},
  items:[{k:'gadowall',x:WALLGLASS.x,z:-4.86,yaw:PI},{k:'gadopipes',x:-2,z:4},...TABLES.map(([x,z],i)=>({k:'gadotable',x,z,cups:i!==1})),
    {k:'rug',x:-2,z:3.6,w:4.6,d:4.2},{k:'rug',x:-2.4,z:9.8,w:4.4,d:3.2},...LAMPS.map(l=>lamp(...l)),
    {k:'dicetable',x:-2.6,z:9.9},{k:'dicetable',x:-8.4,z:12.2,yaw:PI/2},
    {k:'couch',x:-10.05,z:-3.2,yaw:PI/2*3,w:2.0},{k:'couch',x:6.05,z:-3.0,yaw:PI/2,w:2.2},{k:'couch',x:6.05,z:3.2,yaw:PI/2,w:2.2},{k:'couch',x:-10.05,z:4.6,yaw:-PI/2,w:2.2},
    // the bar
    {k:'counter',x:-3.6,z:14.7,w:4.6},{k:'bottles',x:-4.4,z:16.55},{k:'kegs',x:-1.7,z:16.3},
    // chairs at the mirrors
    chair(-8.62,1.4,-PI/2),chair(-7.4,2.66,0),chair(3.2,2.26,0),chair(1.98,1.0,-PI/2),chair(COMPANY.vania[0],COMPANY.vania[1],COMPANY.vania[2]),chair(COMPANY.yetan[0],COMPANY.yetan[1],COMPANY.yetan[2]),chair(-7.6,8.86,0),chair(-6.4,7.6,PI/2),chair(4.42,7.4,PI/2),chair(3.2,8.66,0),chair(2.0,7.6,-PI/2),
    // by the door: a shield on a stand, a screen, a tree in a tub
    {k:'plinth',x:5.7,z:12.3,t:'shield',yaw:PI/2},{k:'screen',x:2.6,z:11.2,yaw:0.12,w:2.8},{k:'plinth',x:-10.0,z:14.9,t:'helm',yaw:-PI/2},{k:'bamboo',x:5.8,z:7.0},{k:'bamboo',x:-9.9,z:8.2},{k:'rug',x:3.6,z:14.9,w:4.2,d:2.2},{k:'couch',x:6.05,z:9.4,yaw:PI/2,w:2.2},
    {k:'torch',x:10.6,z:14.3,yaw:PI},{k:'torch',x:17,z:14.3,yaw:PI},{k:'bench',x:13.6,z:16.5,w:2.4}],
  spots:[noble('sit',-8.62,1.4,-PI/2),noble('watch',-6.35,0.65,PI/2+0.6),noble('sit',3.2,2.26,0),noble('drink',1.98,1.0,-PI/2),noble('watch',4.2,0.2,PI/2+0.7),
    noble('sit',-7.6,8.86,0),noble('watch',-8.7,7.0,-PI/2-0.4),noble('sit',4.42,7.4,PI/2),noble('drink',3.2,8.66,0),
    // the dice
    noble('talk',-3.2,8.9,PI),noble('watch',-1.9,8.95,PI),noble('stand',-2.5,10.95,0),noble('talk',-7.55,12.9,PI/2),noble('watch',-9.4,11.7,-PI/2),noble('stand',-7.5,11.6,PI/2),
    noble('sit',5.95,3.75,PI/2),noble('drink',-9.95,5.15,-PI/2),
    {act:'keep',x:-3.8,z:15.65,yaw:0,who:'keeper',say:'keeper',chance:DAY},{act:'stand',x:0.4,z:11.4,yaw:0.5,who:'servant',chance:DAY},{act:'guard',x:8.1,z:14.7,yaw:-PI/2,who:'guard',chance:[1,1,1,1,1,1]}],
  words:{keeper:{role:'the keeper of the lounge',work:'I pour gobum wine for people who are losing money.',lines:['Keep your hand outside the ring, please. The picture runs like water if you put a finger in it.','The pipes go right through the seats and up to the rim. There is a man up there who turns the scopes all day.','Some of the taverns pay to have a pipe of their own. Ask what it costs, and you will see why it is only some.','All bets go through the clerks, officially. What is said over a dice table is only talk.','Chilled gobum, or not chilled. Those are the two kinds.']}},
  // (and what the mirror gives back to the faces over it)
  lamps:[...LAMPS.map(l=>lampAt(...l)),[-2,1.25,3.6,0.9],[10.6,2.4,14.7,0.8,1],[17,2.4,14.7,0.8,1]],
};
if(HALL_R!==62)throw new Error('arenalounge.js is laid out 62 m from the middle');
