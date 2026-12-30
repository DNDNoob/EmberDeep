// The Scholars Guild hall: a porch of columns on pale plaster, the reading hall under its high ceiling, a lecture room, the instrument room
// under the dome (a gadoscope, an armillary), the archive and the porter's lodge. Scholars wear green with blue and yellow stripes.
import {kit,plaque,hip} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.52,0.45,0.30],GREEN=[0.02,0.13,0.06],BLUE=[0.45,0.34,0.05],DAY=[0.8,0.7,0.3,0.6,1,1],ON=[1,1,0.6,0.8,1,1];
const sch=(act,x,z,yaw,o)=>({act,x,z,yaw,who:'scholar',chance:DAY,...o});
export default {
  id:'scholarsguild',hang:[[8.6,4.4,-8,'scholarsguild']],name:'Scholars Guild',size:[28,23],stone:[0.50,0.43,0.28],
  blocks:[{x0:-13,x1:-4.3,z0:-8,z1:10,h:5,roof:'flat'},{x0:-4.3,x1:4.7,z0:-8,z1:10,h:6.6,roof:'flat'},{x0:4.7,x1:13,z0:-8,z1:10,h:5,roof:'flat'}],
  rooms:[
    {id:'porter',x0:-12.4,x1:-4.6,z0:-7.4,z1:-2.4,h:3.4,floor:'plank',see:'front',wall:WALL},
    {id:'lecture',x0:-12.4,x1:-4.6,z0:-1.8,z1:9.4,h:4,floor:'plank',see:'front',wall:[0.30,0.36,0.27]},
    {id:'reading',x0:-4,x1:4.4,z0:-7.4,z1:9.4,h:5.8,floor:'flag',see:'front',wall:WALL},
    {id:'instruments',x0:5,x1:12.4,z0:-7.4,z1:2,h:3.6,dome:1.3,floor:'flag',see:'front',wall:[0.10,0.14,0.24]},
    {id:'archive',x0:5,x1:12.4,z0:2.6,z1:9.4,h:3.4,floor:'plank',see:'front',wall:[0.36,0.29,0.19]}],
  doors:[{x:0,z:-7.7,axis:'x',w:2.2,h:3.1,t:0.6,out:[0,-1]},{x:-4.3,z:-5,axis:'z',w:1.3,h:2.5,t:0.6},{x:-4.3,z:3,axis:'z',w:1.8,h:2.7,t:0.6},{x:4.7,z:-2.6,axis:'z',w:1.8,h:2.8,t:0.6},{x:4.7,z:6,axis:'z',w:1.3,h:2.5,t:0.6}],
  windows:[...[-10.6,-6.6,7,10.6].map(x=>({x,z:-7.7,axis:'x',w:1.2,sill:1.1,head:3,t:0.6,out:[0,-1]})),...[-2.6,2.6].map(x=>({x,z:-7.7,axis:'x',w:0.9,sill:1.4,head:3.8,t:0.6,out:[0,-1]})),
    ...[1.5,6].map(z=>({x:-12.7,z,axis:'z',w:1.2,sill:1.2,head:3,t:0.6,out:[-1,0]})),...[-4,-0.6].map(z=>({x:12.7,z,axis:'z',w:1,sill:1.4,head:2.9,t:0.6,out:[1,0]})),...[-2,2].map(x=>({x,z:9.7,axis:'x',w:1.2,sill:2,head:4.4,t:0.6,out:[0,1]}))],
  furniture:kit('bookcase','lectern','blackboard','gadoscope','armillary','chandelier','rug','scrollrack'),
  items:[
    // porter
    {k:'desk',x:-8.4,z:-5.2,yaw:0},{k:'chair',x:-8.4,z:-4.3},{k:'bench',x:-12,z:-5,yaw:-PI/2,w:1.8},{k:'chest',x:-11.8,z:-6.9,yaw:PI},{k:'thing',t:'pegs',x:-10,z:-2.46,y:1.7},{k:'thing',t:'coat',x:-10.3,z:-2.48,y:1.6},{k:'thing',t:'oillamp',x:-8.9,z:-5.2,y:0.79},{k:'shelf',x:-6.4,z:-2.7,w:1.8},{k:'brazier',x:-5.4,z:-6.6},
    // lecture: rows of benches before the board
    {k:'blackboard',x:-8.5,z:9.34},{k:'lectern',x:-10,z:7.6,yaw:PI-0.3},...[0.4,2.2,4,5.6].flatMap(z=>[{k:'bench',x:-10.6,z,yaw:PI,w:2},{k:'bench',x:-6.6,z,yaw:PI,w:2}]),{k:'thing',t:'starchart',x:-12.34,z:4,yaw:-PI/2,y:2},{k:'thing',t:'starchart',x:-12.34,z:-0.4,yaw:-PI/2,y:2},{k:'armillary',x:-5.6,z:8.4},
    // reading hall
    ...[-4.2,0,4.4].map(z=>({k:'table',x:0,z,yaw:PI/2,w:3})),...[-4.2,0,4.4].flatMap(z=>[{k:'bench',x:-0.9,z,yaw:-PI/2,w:2.6},{k:'bench',x:0.9,z,yaw:PI/2,w:2.6},{k:'thing',t:'openbook',x:-0.2,z:z-0.7,y:0.83},{k:'thing',t:'bookstack',x:0.15,z:z+0.3,y:0.83},{k:'thing',t:'candlestick',x:0,z:z+1.1,y:0.83}]),
    ...[-6,-1,6.4].map(z=>({k:'bookcase',x:-3.75,z,yaw:-PI/2,w:1.8})),...[0.4,2.6,8].map(z=>({k:'bookcase',x:4.15,z,yaw:PI/2,w:1.8})),{k:'bookcase',x:-2.6,z:9.15},{k:'bookcase',x:2.6,z:9.15},{k:'thing',t:'portrait',x:0,z:9.34,y:3},{k:'armillary',x:0,z:8.2},
    {k:'chandelier',x:0,z:-2,y:3.9,drop:1.9},{k:'chandelier',x:0,z:3.5,y:3.9,drop:1.9},
    // instruments
    {k:'gadoscope',x:9.4,z:-2.4,yaw:0.7},{k:'armillary',x:6.2,z:0.9},{k:'table',x:11.6,z:-3,yaw:PI/2,w:2.2},{k:'thing',t:'scrolls',x:11.6,z:-2.6,y:0.83},{k:'thing',t:'scales',x:11.6,z:-3.8,y:0.83},{k:'stool',x:10.6,z:-3},{k:'thing',t:'starchart',x:8.6,z:1.94,y:2},{k:'thing',t:'starchart',x:8,z:-7.34,yaw:PI,y:2.2},{k:'thing',t:'disc',x:12.34,z:-6,yaw:PI/2,y:2},{k:'shelf',x:12.1,z:0.6,yaw:PI/2},{k:'thing',t:'modelboat',x:12,z:0.4,y:2.05},
    // archive
    {k:'scrollrack',x:6.8,z:9.15},{k:'scrollrack',x:9,z:9.15},{k:'bookcase',x:12.15,z:5,yaw:PI/2,w:2.4},{k:'bookcase',x:12.15,z:7.6,yaw:PI/2},{k:'scrollrack',x:8,z:2.85,yaw:PI},{k:'desk',x:8.4,z:6.2,yaw:0},{k:'chair',x:8.4,z:7.1},{k:'chest',x:11,z:3,yaw:PI},{k:'thing',t:'scrolls',x:10,z:3,y:0},{k:'thing',t:'bookstack',x:5.6,z:8.6,y:0}],
  spots:[
    {act:'sit',x:-8.4,z:-4.3,yaw:0,who:'servant',chance:ON},
    sch('stand',-9,8,PI-0.4),sch('sit',-10.6,0.4,PI),sch('sit',-6.6,2.2,PI),sch('sit',-10.2,4,PI),sch('sit',-6.2,4,PI),
    sch('sit',-0.9,-4.2,-PI/2),sch('sit',0.9,0,PI/2),sch('sit',-0.9,4.4,-PI/2),sch('sit',0.9,4.9,PI/2),sch('read',-2.8,-1,PI/2),sch('stand',2.6,7,0.8),
    sch('stand',8.4,-1.4,-PI/2-0.6,{chance:[1,1,0.9,1,0.5,0.8]}),sch('sit',10.6,-3,-PI/2),sch('sit',8.4,7.1,0)],
  lamps:[[-8.4,3,-5,1.1],[-8.5,3.6,3,1.2],[-8.5,3.4,8,0.7],[0,4.2,-2,1.5,1],[0,4.2,3.5,1.3,1],[8.7,3.8,-2.7,0.9],[8.6,3,6,0.9]],
  exterior(X,lod){
    X.stairs(0,-9.9,10.4,1.4,-0.35,0.12);
    X.colonnade(-4.6,4.6,-9.8,4.6,4,0.26);
    // the pediment over the porch
    const k=X.k;X.stone(1.15,2);k.box(-5.2,5.1,-10.3,5.2,5.3,-7.9);k.tri([5.2,5.3,-10.2],[-5.2,5.3,-10.2],[0,6.9,-10.2]);
    k.mat(3,{color:[0.30,0.085,0.038],seed:0.5});k.quad([-5.5,5.3,-10.45],[-5.5,5.3,-8],[0,7.05,-8],[0,7.05,-10.45]);k.quad([0,7.05,-10.45],[0,7.05,-8],[5.5,5.3,-8],[5.5,5.3,-10.45]);
    plaque(X,0,5.95,-10.28,'star',0.55);
    // the dome over the instruments, a lantern turret on it, and tiled roofs on the wings
    X.stone(1.1);k.cyl(8.7,5,-2.7,3.6,3.5,1.3,lod?10:24);if(!lod){k.mat(7,{seed:0.4});for(let i=0;i<8;i++){const a=i/8*PI*2+0.3;k.push({x:8.7+Math.cos(a)*3.55,z:-2.7+Math.sin(a)*3.55,yaw:-a});k.box(-0.06,5.3,-0.3,0.06,6,0.3);k.pop()}}
    X.dome(8.7,6.3,-2.7,3.5,3,11,[0.07,0.19,0.17]);
    hip(X,-13,-4.5,-8,10,5.45,1.4,undefined,0.2);hip(X,5.2,13,2.4,10,5.45,1.2,undefined,0.2);hip(X,-4,5,-8,10,7.05,1.8);
    for(const x of [-12.2,-5])X.banner(x,4.6,-8.1,GREEN,BLUE);
    if(!lod){for(const x of [-1.9,1.9])X.lantern(x,2.9,-8.2)}
  },
};
