// An inn inside the city gate: a common room, a kitchen, the stair up to four bedrooms under a timber gallery, and the stable yard beside.
import {kit,plaque,hip,vine} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,U=3.5,WALL=[0.50,0.40,0.24],EVE=[1,1,0.7,0.8,0.7,0.8],DAY=[0.9,0.7,0.2,0.5,1,1],SLEEP=[0,0.1,1,0.5,0,0.1],ALL=[1,1,1,1,1,1];
const up=o=>({...o,lv:U}),room=(id,x0,x1,z0,z1,c)=>({id,x0,x1,z0,z1,y:U,h:3,floor:'plank',see:'front',wall:c});
const bedroom=(x,z,s,c)=>[up({k:'table',x:x-s*2.6,z:z-1.7,w:1,d:0.7}),up({k:'thing',t:'jug',x:x-s*2.6,z:z-1.7,y:0.79}),up({k:'thing',t:'boots',x:x-s*1.4,z:z+1,y:0}),up({k:'bed',x,z,yaw:s>0?PI/2:-PI/2,c}),up({k:'washstand',x:x+s*0.2,z:z-2,yaw:s>0?PI/2:-PI/2}),up({k:'chest',x,z:z+2.6}),up({k:'stool',x:x-s*1.9,z}),up({k:'rug',x:x-s*2,z,w:1.8,d:2}),up({k:'thing',t:'candle',x,z:z+2.6,y:0.57}),up({k:'thing',t:'painting',x:x+s*0.99,z,yaw:s>0?PI/2:-PI/2,y:1.9})];
export default {
  id:'inn',name:'The Traveler Inn',size:[24,18],stone:[0.52,0.36,0.14],
  blocks:[{x0:-12,x1:7,z0:-8,z1:7,h:6.8,roof:'flat'}],
  rooms:[
    {id:'common',x0:-11.4,x1:-3.6,z0:-7.4,z1:1,h:3.1,floor:'plank',see:'front',wall:WALL},
    {id:'kitchen',x0:-11.4,x1:-3.6,z0:1.6,z1:6.4,h:3.1,floor:'flag',see:'front',wall:[0.34,0.24,0.14]},
    {id:'stairhall',x0:-3,x1:1.2,z0:-7.4,z1:6.4,h:3.1,floor:'plank',see:'front',wall:WALL},
    {id:'snug',x0:1.8,x1:6.4,z0:-7.4,z1:6.4,h:3.1,floor:'plank',see:'front',wall:[0.34,0.14,0.08]},
    room('landing',-3,1.2,-7.4,6.4,WALL),room('roomone',-11.4,-3.6,-7.4,-0.6,[0.34,0.40,0.30]),room('roomtwo',-11.4,-3.6,0,6.4,[0.52,0.32,0.22]),room('roomthree',1.8,6.4,-7.4,-0.6,[0.28,0.34,0.44]),room('roomfour',1.8,6.4,0,6.4,[0.52,0.42,0.22])],
  doors:[{x:-1,z:-7.7,axis:'x',w:1.8,h:2.7,t:0.6,out:[0,-1]},{x:-3.3,z:-3,axis:'z',w:2,h:2.6,t:0.6},{x:-3.3,z:4.5,axis:'z',w:1.3,h:2.4,t:0.6},{x:1.5,z:-3,axis:'z',w:1.6,h:2.5,t:0.6},{x:-7,z:1.3,axis:'x',w:1.3,h:2.4,t:0.6},
    ...[[-3.3,-5],[-3.3,5],[1.5,-5],[1.5,5]].map(([x,z])=>({x,z,axis:'z',w:1.2,h:2.4,y:U,t:0.6}))],
  windows:[...[-9.6,-5.6,4].map(x=>({x,z:-7.7,axis:'x',w:1.3,sill:1,head:2.4,t:0.6,out:[0,-1]})),...[-9.6,-5.6,-1,4].map(x=>({x,z:-7.7,axis:'x',w:1.1,sill:1,head:2.3,y:U,t:0.6,out:[0,-1]})),
    ...[-3,4].flatMap(z=>[{x:-11.7,z,axis:'z',w:1,sill:1.1,head:2.4,t:0.6,out:[-1,0]},{x:-11.7,z,axis:'z',w:1,sill:1.1,head:2.3,y:U,t:0.6,out:[-1,0]},{x:6.7,z,axis:'z',w:1,sill:1.1,head:2.3,y:U,t:0.6,out:[1,0]}])],
  steps:[{x:-0.9,z:0.5,w:1.5,d:6,y0:0,y1:U}],
  walls:[{x0:7,z0:-7.7,x1:8,z1:-7.7,h:2.8},{x0:11,z0:-7.7,x1:11.8,z1:-7.7,h:2.8},{x0:11.8,z0:-7.7,x1:11.8,z1:7,h:2.8},{x0:7,z0:7,x1:11.8,z1:7,h:2.8}],
  furniture:kit('bed','washstand','wardrobe','kegs','chandelier','rug','counter'),
  items:[
    // common room: two long tables, the hearth, the kegs
    {k:'hearth',x:-11,z:-1,yaw:-PI/2},{k:'table',x:-8,z:-4.6,w:2.6},{k:'bench',x:-8,z:-3.7,w:2.4},{k:'bench',x:-8,z:-5.5,w:2.4,yaw:PI},{k:'table',x:-7.4,z:-1.2,w:2.2},{k:'bench',x:-7.4,z:-0.3,w:2},{k:'bench',x:-7.4,z:-2.1,w:2,yaw:PI},{k:'kegs',x:-5.6,z:0.55},{k:'barrel',x:-11,z:-6.8},{k:'chandelier',x:-7.6,z:-3,y:2.35,drop:0.7},
    {k:'thing',t:'mug',x:-8.6,z:-4.6,y:0.79},{k:'thing',t:'roast',x:-7.8,z:-4.6,y:0.79},{k:'thing',t:'jug',x:-7,z:-1.2,y:0.79},{k:'thing',t:'sausages',x:-9,z:0.94,y:2.4},{k:'thing',t:'painting',x:-9,z:-7.34,yaw:PI,y:1.9},{k:'thing',t:'shelf',x:-10,z:0.94,y:1.8},
    // kitchen
    {k:'hearth',x:-11,z:3.9,yaw:-PI/2},{k:'table',x:-7.4,z:3.8,w:2.2},{k:'shelf',x:-9.4,z:6.15,w:2},{k:'shelf',x:-6.6,z:6.15,w:2},{k:'barrel',x:-4.2,z:2.2},{k:'thing',t:'cheese',x:-8,z:3.8,y:0.79},{k:'thing',t:'loaf',x:-7.2,z:3.8,y:0.79},{k:'thing',t:'board',x:-6.6,z:3.8,y:0.79},{k:'thing',t:'onions',x:-5,z:6.34,y:2.2},{k:'thing',t:'herbs',x:-7.4,z:3.8,y:2.6},{k:'thing',t:'pan',x:-8,z:6.3,y:1.5},{k:'thing',t:'waterjar',x:-4.2,z:6,y:0},
    // hall
    {k:'counter',x:0.05,z:-5,yaw:PI/2,w:1.8},{k:'bench',x:-2.6,z:-5.6,yaw:-PI/2,w:1.6},{k:'thing',t:'pegs',x:-2.94,z:-0.6,yaw:-PI/2,y:1.7},{k:'thing',t:'coat',x:-2.9,z:-0.9,yaw:-PI/2,y:1.6},{k:'thing',t:'potplant',x:0.8,z:5.8,y:0},
    // snug
    {k:'table',x:4.2,z:-5,w:1.4},{k:'chair',x:3.1,z:-5,yaw:-PI/2},{k:'chair',x:5.3,z:-5,yaw:PI/2},{k:'table',x:4.2,z:1,w:1.4},{k:'chair',x:4.2,z:0.1,yaw:PI},{k:'chair',x:4.2,z:1.9},{k:'bench',x:6,z:4.6,yaw:PI/2,w:2},{k:'rug',x:4.2,z:-1.8,w:3,d:2.4},{k:'shelf',x:4,z:6.15,w:2.4},{k:'thing',t:'mug',x:4,z:-5,y:0.79},{k:'thing',t:'painting',x:6.34,z:-1.4,yaw:PI/2,y:1.9},{k:'thing',t:'mirror',x:1.86,z:2,yaw:-PI/2,y:1.7},
    // upstairs
    up({k:'bench',x:-2.6,z:-2,yaw:-PI/2,w:1.4}),up({k:'thing',t:'painting',x:-0.9,z:-7.34,yaw:PI,y:1.9}),up({k:'thing',t:'potplant',x:-2.4,z:6,y:0}),
    ...bedroom(-10.3,-4.6,-1,[0.10,0.16,0.10]),...bedroom(-10.3,2.6,-1,[0.22,0.05,0.03]),...bedroom(5.3,-4.6,1,[0.06,0.09,0.22]),...bedroom(5.3,2.6,1,[0.30,0.18,0.03]),
    up({k:'wardrobe',x:-7.6,z:-0.95}),up({k:'wardrobe',x:-7.6,z:6.05}),
    // the stable yard
    {k:'stall',x:9.4,z:5.2,w:4,d:2.6,out:true,solid:false},{k:'trough',x:11,z:1,yaw:PI/2,out:true},{k:'hay',x:10.8,z:-2,out:true},{k:'hay',x:8.4,z:5,out:true},{k:'barrel',x:7.6,z:-6.8,out:true},{k:'bench',x:-9.6,z:-8.6,w:2,out:true},{k:'barrel',x:-11.4,z:-8.6,out:true}],
  words:{keeper:{role:'an innkeeper',work:'I keep the beds aired, the stew on and the door open.',lines:['Supper is whatever is in the pot. It is a good pot.','The water here runs through nimroot older than the house. Travelers always ask why it tastes sweet.','I feed the nimroot muddy water once a month, and it feeds the rest of us the other days.','Boots off on the stairs, please. The floors remember.','There is a bed, if you do not mind the horses talking.']}},
  spots:[
    {act:'drink',x:-8.6,z:-3.7,yaw:0,who:'carter',chance:EVE},{act:'drink',x:-7.4,z:-5.5,yaw:PI,who:'sailor',chance:EVE},{act:'sit',x:-7.4,z:-0.3,yaw:0,who:'townsman',chance:EVE},{act:'sit',x:-6.8,z:-2.1,yaw:PI,who:'vendor',chance:EVE},
    {act:'keep',x:-9.4,z:3.9,yaw:PI/2,who:'keeper',say:'keeper',chance:DAY},{act:'stand',x:-7,z:2.8,yaw:PI,who:'servant',chance:DAY},
    {act:'stand',x:0.85,z:-5,yaw:PI/2,who:'keeper',say:'keeper',chance:ALL},{act:'sit',x:3.1,z:-5,yaw:-PI/2,who:'noble',chance:EVE},{act:'sit',x:4.2,z:1.9,yaw:0,who:'elder',chance:DAY},
    up({act:'lie',x:-10.3,z:-4.6,yaw:-PI/2,y:0.1,who:'carter',chance:SLEEP}),up({act:'lie',x:-10.3,z:2.6,yaw:-PI/2,y:0.1,who:'vendor',chance:SLEEP}),up({act:'lie',x:5.3,z:-4.6,yaw:PI/2,y:0.1,who:'sailor',chance:SLEEP}),up({act:'lie',x:5.3,z:2.6,yaw:PI/2,y:0.1,who:'townswoman',chance:SLEEP}),
    up({act:'sweep',x:-2.2,z:4.8,yaw:0,who:'servant',chance:DAY}),
    {act:'sweep',x:8.4,z:-1,yaw:0,who:'farmhand',chance:DAY,out:true}],
  lamps:[[-7.6,2.5,-3,1.5,1],[-10.6,0.9,-1,0.8,1],[-9,2.7,3.8,1.1,1],[-0.8,2.7,-4,1],[4.2,2.7,-2,1.1,1],[-0.9,5.8,-3,0.9,1],[-7.5,5.8,-4,0.6,1],[-7.5,5.8,3,0.6,1],[4.1,5.8,-4,0.6,1],[4.1,5.8,3,0.6,1]],
  exterior(X,lod){
    const k=X.k,B=X.B,OAK=[0.11,0.062,0.03];
    hip(X,-12,7,-8,7,7.2,2.6,[0.30,0.075,0.030],0.6);
    X.chimney(-11,-1,10);X.chimney(-11,3.9,9.6);
    X.gateArch(9.5,-7.7,3,2.9);
    if(lod>1)return;
    // the timber gallery over the front and the beams of the upper story
    B.wood(OAK);B.box(-12,3.3,-9,7,3.48,-8);for(let x=-11.8;x<=6.9;x+=2.35){B.rod([[x,2.6,-8],[x,3.3,-8.85]],0.07,5);B.box(x-0.06,3.5,-8.06,x+0.06,6.7,-7.98)}B.box(-12,4.45,-9,7,4.53,-8.92);if(!lod)for(let x=-12;x<=7;x+=0.32)B.box(x-0.025,3.48,-8.99,x+0.025,4.45,-8.94);B.box(-12,6.6,-8.1,7,6.74,-7.98);
    // the hanging sign
    B.iron().rod([[0.9,3.2,-9],[0.9,3.2,-10.1]],0.03,6);B.wood([0.20,0.11,0.05]).box(0.86,2.2,-10.05,0.94,3,-9.2);
    k.push({x:0.85,y:2.6,z:-9.62,yaw:PI/2});plaque(X,0,0,0,'bed',0.38);k.pop();
    if(!lod){for(const x of [-2.4,0.4])X.lantern(x,2.6,-8.1);vine(X,-11.4,-8.05,2,5,[0.55,0.08,0.05],90);vine(X,6.4,-8.05,1.2,4,[0.4,0.1,0.45],50);
      for(const x of [-9.6,-5.6,4]){B.wood(OAK).box(x-0.7,0.78,-8.22,x+0.7,0.95,-8);for(let i=0;i<9;i++){B.m(10,[0.05,0.12,0.025]).ball(x-0.55+i*0.14,1.02,-8.14,0.1,0.09,0.08,5,3);if(i%2)B.paint([0.5,0.04,0.02]).ball(x-0.55+i*0.14,1.1,-8.18,0.045,0.045,0.045,5,3)}}}
  },
};
