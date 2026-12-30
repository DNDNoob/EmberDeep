// The mint of Kosh: a squat fortress with a turret at each corner and one barred gate. The guards, the furnace, the cutting of blanks, the
// striking presses and the counting room. Setil of copper, duoa of silver, gado of pale gadinium gold.
import {kit,plaque} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.34,0.29,0.21],NAVY=[0.015,0.03,0.11],GOLD=[0.50,0.34,0.07],DAY=[0.9,0.6,0.1,0.5,1,1],ALL=[1,1,1,1,1,1];
const w=(act,x,z,yaw,o)=>({act,x,z,yaw,who:'smith',chance:DAY,...o});
export default {
  id:'mint',hang:[[4.8,4.3,-9,'mint']],name:'Mint of Kosh',size:[24,22],stone:[0.36,0.27,0.16],
  blocks:[{x0:-10,x1:10,z0:-9,z1:9,h:5.6,roof:'crenel'}],
  rooms:[
    {id:'furnaceroom',x0:-9.4,x1:-4.6,z0:-8.4,z1:8.4,h:4.6,floor:'flag',see:'front',wall:[0.24,0.19,0.14]},
    {id:'guardroom',x0:-4,x1:4,z0:-8.4,z1:-3.6,h:3.8,floor:'flag',see:'front',wall:WALL},
    {id:'blanks',x0:-4,x1:4,z0:-3,z1:2.4,h:3.8,floor:'flag',see:'front',wall:WALL},
    {id:'presses',x0:-4,x1:4,z0:3,z1:8.4,h:3.8,floor:'flag',see:'front',wall:WALL},
    {id:'counting',x0:4.6,x1:9.4,z0:-8.4,z1:8.4,h:3.6,floor:'plank',see:'front',wall:[0.46,0.37,0.22]}],
  doors:[{x:0,z:-8.7,axis:'x',w:2,h:2.8,t:0.6,out:[0,-1]},{x:0,z:-3.3,axis:'x',w:1.6,h:2.6,t:0.6},{x:0,z:2.7,axis:'x',w:1.8,h:2.7,t:0.6},{x:-4.3,z:0,axis:'z',w:1.6,h:2.6,t:0.6},{x:4.3,z:-6,axis:'z',w:1.3,h:2.5,t:0.6},{x:4.3,z:5.5,axis:'z',w:1.3,h:2.5,t:0.6}],
  windows:[...[-7,-2.8,2.8,7].map(x=>({x,z:-8.7,axis:'x',w:0.6,sill:2,head:3,t:0.6,out:[0,-1],bars:true})),...[-4,4].flatMap(z=>[{x:-9.7,z,axis:'z',w:0.6,sill:2.4,head:3.4,t:0.6,out:[-1,0],bars:true},{x:9.7,z,axis:'z',w:0.6,sill:2,head:3,t:0.6,out:[1,0],bars:true}])],
  furniture:kit('furnace','cutter','press','coinbench','ingots','vault','counter','balance','weights','crates','anvil','toolwall'),
  items:[
    {k:'furnace',x:-8.2,z:4,yaw:-PI/2},{k:'furnace',x:-8.4,z:-1.4,yaw:-PI/2,w:1.6},{k:'table',x:-6.6,z:-6,yaw:PI/2,w:2},{k:'thing',t:'hammertool',x:-6.6,z:-6.3,y:0.83},{k:'ingots',x:-8.8,z:-7.6,yaw:-PI/2},{k:'trough',x:-5.6,z:7.6},{k:'anvil',x:-6.4,z:2.4},{k:'thing',t:'bellows',x:-8.2,z:2.4,y:0},{k:'thing',t:'firewood',x:-8.6,z:7.6,y:0},{k:'toolwall',x:-7,z:8.34},{k:'barrel',x:-5,z:-8},
    {k:'table',x:-2.6,z:-6,w:1.4},{k:'stool',x:-2.6,z:-5.1},{k:'rack',x:2.6,z:-3.9},{k:'shields',x:-2.6,z:-3.66},{k:'bench',x:3.6,z:-7,yaw:PI/2,w:1.6},{k:'torch',x:-3.94,z:-6,yaw:-PI/2},{k:'bars',x:-2.2,z:-7.4,w:1.6,solid:false},{k:'thing',t:'mug',x:-2.6,z:-6,y:0.79},
    {k:'cutter',x:-1.6,z:-1.6},{k:'cutter',x:2,z:0.6,yaw:PI/2},{k:'ingots',x:3.2,z:-2.4},{k:'shelf',x:-2.4,z:2.15,w:1.8},{k:'stool',x:-1.6,z:-0.6},{k:'crates',x:3.2,z:1.9,w:1.2},
    ...[-2.4,0,2.4].map(x=>({k:'press',x,z:6.2})),{k:'table',x:-3.4,z:4,yaw:PI/2,w:1.4},{k:'thing',t:'coins',x:-3.4,z:4,y:0.83},{k:'chest',x:3.4,z:7.8},{k:'shelf',x:0,z:8.15,w:2.4},{k:'brazier',x:3.4,z:3.6},
    {k:'coinbench',x:7,z:-2,yaw:PI/2},{k:'coinbench',x:7,z:2,yaw:PI/2},{k:'stool',x:6,z:-2},{k:'stool',x:8,z:2},{k:'vault',x:7,z:8.15},{k:'balance',x:7,z:-6.4},{k:'chest',x:8.8,z:4.6,yaw:PI/2},{k:'chest',x:8.8,z:6,yaw:PI/2},{k:'shelf',x:9.15,z:-4,yaw:PI/2},{k:'weights',x:5.4,z:-8},{k:'bench',x:5,z:2,yaw:-PI/2,w:1.2},{k:'thing',t:'painting',x:4.66,z:-2,yaw:-PI/2,y:2},{k:'thing',t:'strongbox',x:8.8,z:0,y:0},
    {k:'crates',x:-7,z:-10,out:true},{k:'barrel',x:7.6,z:-9.8,out:true}],
  spots:[
    w('stand',-6.8,4,PI/2),w('stand',-7,-1.4,PI/2),w('hammer',-6.4,3.4,0),w('mend',-5.4,-6,PI/2),
    w('sit',-2.6,-5.1,0,{who:'guard',chance:ALL}),w('stand',1.4,-4.6,0.4,{who:'guard',chance:ALL}),
    w('sit',-1.6,-0.6,0),w('stand',0.8,0.6,-PI/2),
    w('hammer',-2.4,5.2,PI),w('stand',0,5.1,PI),w('hammer',2.4,5.2,PI),
    w('sit',6,-2,-PI/2,{who:'keeper'}),w('sit',8,2,PI/2,{who:'keeper'}),w('stand',7,-5,0,{who:'scholar'}),w('stand',5.4,6.4,PI,{who:'guard',chance:ALL}),
    {act:'guard',x:-1.9,z:-10,yaw:0,who:'guard',out:true},{act:'guard',x:1.9,z:-10,yaw:0,who:'guard',out:true}],
  lamps:[[-7,1,4,1.6,1],[-7,3.6,-5,0.8],[0,3.2,-6,1],[0,3.2,-0.5,1.1],[0,3.2,5,1.1],[7,3,-2,1.3],[7,3,5,0.9]],
  exterior(X,lod){
    for(const s of [-1,1])for(const z of [-9,9])X.tower(s*10,z,1.9,z<0?7.6:6.8);
    // the gatehouse: a raised block, a portcullis half down
    const k=X.k;X.stone(1.1);k.box(-2.6,5.6,-9.6,2.6,7.8,-7.6);X.crenels(-2.6,-9.45,2.6,-9.45,7.8);for(const s of [-1,1])X.buttress(s*2,-9,0,5.6,1.3);
    plaque(X,0,4.5,-9.15,'coin',0.95);
    if(lod<2){for(const x of [-6,-3.6,3.6,6])X.buttress(x,-9,0,1.6,0.6);X.bars(-1,1,2.2,2.9,-8.9)}
    for(const x of [-6,6])X.banner(x,4.9,-9.12,NAVY,GOLD);
    if(!lod){for(const x of [-1.6,1.6])X.lantern(x,2.7,-9.7);X.chimney(-7,4,9)}
  },
};
