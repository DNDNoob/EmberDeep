// The City Guard barracks: a front range on the street (captain's office, guardroom, armory), a wing with the mess and the bunk room,
// the drill yard behind with dummies and butts, and a stable in the corner. The Guard's colors are deep red and gray.
const RED=[0.23,0.020,0.025],DAY=[0.9,0.8,0.5,0.7,1,1],ON=[1,1,0.8,1,1,1],ASLEEP=[0.05,0.4,1,0.5,0.15,0.1],MEAL=[0.9,0.7,0.05,0.5,0.8,0.5],DRILL=[0.5,0.05,0,0,1,0.9];
const WALL=[0.55,0.49,0.38];
const beds=[...[5.2,8.6,12,15.4].map(z=>({k:'bunk',x:-21.3,z,yaw:-Math.PI/2})),...[10.2,12.4,15.9].map(z=>({k:'bunk',x:-13.7,z,yaw:Math.PI/2}))];
export default {
  id:'barracks',hang:[[-10.6,4.3,-18,'barracks']],name:'City Guard Barracks',size:[48,38],stone:[0.36,0.32,0.27],
  blocks:[{x0:-23,x1:11,z0:-18,z1:-9,h:5.2,roof:'crenel'},{x0:-23,x1:-12,z0:-9,z1:18,h:4.4,roof:'gable'}],
  rooms:[
    {id:'office',x0:-22.4,x1:-15,z0:-17.4,z1:-9.6,h:3.6,floor:'plank',see:'front',wall:WALL},
    {id:'guardroom',x0:-14.4,x1:1,z0:-17.4,z1:-9.6,h:3.8,floor:'flag',see:'front',wall:WALL},
    {id:'armory',x0:1.6,x1:10.4,z0:-17.4,z1:-9.6,h:3.6,floor:'flag',see:'front',wall:[0.36,0.33,0.28]},
    {id:'mess',x0:-22.4,x1:-12.6,z0:-8.6,z1:3,h:3.6,floor:'plank',see:'none',wall:WALL},
    {id:'bunkroom',x0:-22.4,x1:-12.6,z0:3.6,z1:17.4,h:3.4,floor:'plank',see:'none',wall:WALL}],
  doors:[
    {x:-6,z:-17.7,axis:'x',w:2.2,h:2.9,t:0.6,out:[0,-1]},{x:-6,z:-9.3,axis:'x',w:2,h:2.8,t:0.6,out:[0,1]},
    {x:-14.7,z:-13.5,axis:'z',w:1.4,h:2.5,t:0.6},{x:1.3,z:-13.5,axis:'z',w:1.5,h:2.5,t:0.6},
    {x:-12.3,z:-3,axis:'z',w:1.8,h:2.6,t:0.6,out:[1,0]},{x:-12.3,z:7,axis:'z',w:1.6,h:2.6,t:0.6,out:[1,0]},{x:-17.5,z:3.3,axis:'x',w:1.6,h:2.5,t:0.6}],
  windows:[
    ...[-19,-11.5,-1.8,4.5,8].map(x=>({x,z:-17.7,axis:'x',w:1.1,sill:1.3,head:2.7,t:0.6,out:[0,-1],bars:x>2})),
    ...[-6,0].map(z=>({x:-22.7,z,axis:'z',w:1.1,sill:1.3,head:2.6,t:0.6,out:[-1,0]})),
    ...[7,12,15.4].map(z=>({x:-22.7,z,axis:'z',w:0.9,sill:1.9,head:2.8,t:0.6,out:[-1,0]})),
    {x:-12.3,z:1,axis:'z',w:1.1,sill:1.3,head:2.6,t:0.6,out:[1,0]},{x:-12.3,z:14,axis:'z',w:1.1,sill:1.3,head:2.6,t:0.6,out:[1,0]}],
  walls:[{x0:11,z0:-17.7,x1:12,z1:-17.7,h:3.6},{x0:16,z0:-17.7,x1:23,z1:-17.7,h:3.6},{x0:23,z0:-17.7,x1:23,z1:18,h:3.6},{x0:-12,z0:18,x1:23,z1:18,h:3.6}],
  steps:[],
  items:[
    // the guardroom: the desk facing the door, the wanted board behind it
    {k:'desk',x:-9.5,z:-13.2,yaw:0},{k:'chair',x:-9.5,z:-12.3,yaw:0},{k:'wanted',x:-10.2,z:-9.66,yaw:0},{k:'banner',x:-13.2,z:-9.68},{k:'banner',x:-2.8,z:-9.68},
    {k:'bench',x:-13.9,z:-16,yaw:-Math.PI/2},{k:'bench',x:-1.5,z:-16.9,yaw:Math.PI},{k:'rack',x:-1.6,z:-10,yaw:0},{k:'brazier',x:-1,z:-15},{k:'barrel',x:0.4,z:-10.4},
    // the captain
    {k:'desk',x:-19.5,z:-12.5,yaw:0},{k:'chair',x:-19.5,z:-11.6},{k:'map',x:-18.8,z:-9.66},{k:'banner',x:-21.5,z:-9.68},{k:'shelf',x:-22.1,z:-15,yaw:-Math.PI/2},{k:'chest',x:-16,z:-17,yaw:Math.PI},{k:'chair',x:-18.6,z:-14.2,yaw:Math.PI},
    // the armory
    {k:'rack',x:4,z:-10,yaw:0},{k:'rack',x:7.6,z:-10,yaw:0},{k:'shields',x:10.3,z:-13.5,yaw:Math.PI/2},{k:'stand',x:3,z:-16.8},{k:'stand',x:4.4,z:-16.8},{k:'stand',x:5.8,z:-16.8},{k:'shelf',x:9.9,z:-16,yaw:Math.PI/2},{k:'chest',x:8,z:-16.9,yaw:Math.PI},{k:'rack',x:5.8,z:-13.4,yaw:0},{k:'barrel',x:9.8,z:-10.4},
    // the mess
    {k:'table',x:-18.6,z:-4.6,yaw:Math.PI/2},{k:'bench',x:-19.45,z:-4.6,yaw:Math.PI/2},{k:'bench',x:-17.75,z:-4.6,yaw:-Math.PI/2},
    {k:'table',x:-15.6,z:-4.6,yaw:Math.PI/2,d:0.9},{k:'bench',x:-16.4,z:-4.6,yaw:Math.PI/2,w:2},{k:'bench',x:-14.8,z:-4.6,yaw:-Math.PI/2},
    {k:'hearth',x:-19,z:-8.15,yaw:Math.PI},{k:'shelf',x:-22.1,z:-3,yaw:-Math.PI/2},{k:'barrel',x:-21.9,z:1.8},{k:'barrel',x:-21.1,z:2.4},{k:'table',x:-15,z:1.6,w:1.8},{k:'banner',x:-22.32,z:-3,yaw:-Math.PI/2,y:1.6},
    // the bunk room
    ...beds,{k:'chest',x:-21.9,z:17,yaw:Math.PI},{k:'brazier',x:-17.5,z:10.5},{k:'rack',x:-17,z:17,yaw:Math.PI},{k:'chest',x:-13.4,z:4.2},{k:'table',x:-17.6,z:14,w:1.4},{k:'stool',x:-17.6,z:13},
    // the drill yard
    ...[-4,0,4].map(x=>({k:'dummy',x,z:2,out:true})),...[2,7,12].map(x=>({k:'butt',x,z:16.4,out:true})),{k:'rack',x:-6,z:17.2,yaw:Math.PI,out:true},{k:'bench',x:22.3,z:6,yaw:Math.PI/2,out:true},{k:'barrel',x:22,z:9,out:true},
    {k:'stall',x:20,z:-14.6,yaw:Math.PI,out:true,solid:false},{k:'trough',x:20,z:-11,out:true},{k:'hay',x:17,z:-16.4,out:true},{k:'hay',x:22,z:-7,out:true}],
  spots:[
    {act:'sit',x:-9.5,z:-12.3,yaw:0,who:'guard',chance:ON},{act:'stand',x:-4,z:-14,yaw:Math.PI/2,who:'guard',chance:DAY},
    {act:'sit',x:-13.9,z:-15.5,yaw:-Math.PI/2,who:'guard',chance:DAY},{act:'talk',x:-12.7,z:-15.3,yaw:Math.PI/2,who:'guard',chance:DAY},
    {act:'sit',x:-19.5,z:-11.6,yaw:0,who:'guard',chance:[0.9,0.6,0.1,0.5,1,1]},
    {act:'mend',x:4,z:-11,yaw:Math.PI,who:'smith',chance:DAY},
    ...[-5.2,-4].map(z=>({act:'drink',x:-19.45,z,yaw:-Math.PI/2,who:'guard',chance:MEAL})),{act:'drink',x:-17.75,z:-4.6,yaw:Math.PI/2,who:'guard',chance:MEAL},{act:'drink',x:-14.8,z:-5,yaw:Math.PI/2,who:'guard',chance:MEAL},
    {act:'keep',x:-19,z:-7,yaw:0,who:'keeper',chance:DAY},
    ...beds.map((b,i)=>({act:'lie',x:b.x,z:b.z,y:0.02,yaw:b.yaw,who:'guard',chance:i%3===2?[0,0.1,0.6,0.2,0,0]:ASLEEP})),
    ...[-4,0,4].map(x=>({act:'hammer',x,z:0.9,yaw:Math.PI,who:'guard',chance:DRILL,out:true})),
    {act:'stand',x:7,z:5,yaw:Math.PI,who:'guard',chance:DRILL,out:true},{act:'stand',x:12,z:5,yaw:Math.PI,who:'guard',chance:DRILL,out:true},
    {act:'talk',x:-2,z:-4,yaw:-Math.PI/2,who:'guard',chance:DRILL,out:true},{act:'sweep',x:19,z:-10,yaw:0,who:'servant',chance:DAY,out:true},
    {act:'guard',x:-8,z:-19.2,yaw:0,who:'guard',out:true},{act:'guard',x:-4,z:-19.2,yaw:0,who:'guard',out:true}],
  lamps:[[-9,3,-13.4,1.5],[-2,3,-13.4,1],[-18.7,2.9,-13,1.2],[6,2.9,-13.5,1.1],[-17.5,2.9,-3,1.4],[-19,0.9,-7.2,1.4,1],[-17.5,2.8,9,0.9],[-17.5,2.8,14.5,0.6],[-1,1.2,-15,0.8,1]],
  exterior(X,lod){
    X.gateArch(14,-17.7,4,3.6);
    for(const x of [-23,-15,3,11])X.buttress(x,-18,0,3.6);
    for(const x of [-8.3,-3.7])X.banner(x,4.6,-18.12,RED,[0.33,0.33,0.34]);
    for(const x of [-21,-13.4,1.5,9.5])X.banner(x,4.4,-18.12,RED,[0.33,0.33,0.34]);
    X.sign(-6,4.3,-18.1,'guard');
    if(!lod){for(const x of [-7.6,-4.4])X.lantern(x,2.7,-18.2);X.lantern(11.6,2.9,-18.1);X.lantern(16.4,2.9,-18.1);X.chimney(-19,-8.5,6.6)}
  },
};
