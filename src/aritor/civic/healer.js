// The healer's house: a small rose-plastered house with a walled herb garden at its side, a waiting room, the ward with its beds, the
// treatment table and the herb room.
import {kit,plaque,hip,awning,vine} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.52,0.45,0.30],DAY=[0.9,0.7,0.2,0.6,1,1],ALL=[1,1,1,1,1,1];
export default {
  id:'healer',hang:[[6.9,3.6,-7,'healer',{w:0.9}]],name:"Healer's House",size:[19,17],stone:[0.46,0.24,0.17],
  blocks:[{x0:-9,x1:9,z0:-2.7,z1:8,h:3.8,roof:'flat'},{x0:0,x1:9,z0:-7,z1:-2.7,h:3.6,roof:'flat'}],
  rooms:[
    {id:'ward',x0:-8.4,x1:0,z0:-2.4,z1:7.4,h:3.2,floor:'plank',see:'front',wall:WALL},
    {id:'waiting',x0:0.6,x1:8.4,z0:-6.4,z1:-3,h:3,floor:'flag',see:'front',wall:[0.34,0.40,0.28]},
    {id:'treatment',x0:0.6,x1:8.4,z0:-2.4,z1:2.6,h:3.2,floor:'flag',see:'front',wall:WALL},
    {id:'herbroom',x0:0.6,x1:8.4,z0:3.2,z1:7.4,h:3,floor:'plank',see:'front',wall:[0.34,0.26,0.16]}],
  doors:[{x:3.4,z:-6.7,axis:'x',w:1.5,h:2.6,t:0.6,out:[0,-1]},{x:3.4,z:-2.7,axis:'x',w:1.4,h:2.5,t:0.6},{x:-4,z:-2.7,axis:'x',w:1.6,h:2.5,t:0.6,out:[0,-1]},{x:0.3,z:0.4,axis:'z',w:1.5,h:2.5,t:0.6},{x:4.5,z:2.9,axis:'x',w:1.3,h:2.4,t:0.6}],
  windows:[{x:6.6,z:-6.7,axis:'x',w:1.3,sill:1,head:2.4,t:0.6,out:[0,-1]},...[-7,-1.4].map(x=>({x,z:-2.7,axis:'x',w:1.1,sill:1.1,head:2.5,t:0.6,out:[0,-1]})),...[0.5,4.5].map(z=>({x:-8.7,z,axis:'z',w:1.1,sill:1.2,head:2.5,t:0.6,out:[-1,0]})),...[-0.4,5.3].map(z=>({x:8.7,z,axis:'z',w:1,sill:1.3,head:2.4,t:0.6,out:[1,0]})),{x:-4,z:7.7,axis:'x',w:1.4,sill:1.3,head:2.5,t:0.6,out:[0,1]}],
  walls:[{x0:-9,z0:-8,x1:-5.2,z1:-8,h:1,t:0.4},{x0:-2.8,z0:-8,x1:-0.3,z1:-8,h:1,t:0.4},{x0:-9,z0:-8,x1:-9,z1:-3,h:1,t:0.4}],
  furniture:kit('bed','washstand','herbrack','drawers','slab','herbbed','screen','rug'),
  items:[
    ...[-7,-4.4,-1.8].map((x,i)=>({k:'bed',x,z:6.3,yaw:0,w:1.1,c:[[0.10,0.14,0.20],[0.22,0.07,0.05],[0.12,0.17,0.08]][i]})),{k:'bed',x:-7.3,z:2,yaw:-PI/2,w:1.1},
    ...[-5.7,-3.1].map(x=>({k:'washstand',x,z:7.1})),{k:'screen',x:-5.6,z:3.4,yaw:0,w:2.2},{k:'table',x:-3,z:1.2,w:1.5},{k:'stool',x:-3,z:0.3},{k:'stool',x:-6,z:5.6},{k:'stool',x:-1,z:5.4},{k:'thing',t:'bowl',x:-3.3,z:1.2,y:0.79},{k:'thing',t:'jug',x:-2.6,z:1.2,y:0.79},{k:'shelf',x:-8.15,z:-1,yaw:-PI/2},{k:'brazier',x:-0.7,z:-1.6},{k:'rug',x:-3.4,z:3.4,w:2.4,d:3},{k:'thing',t:'linen',x:-7.8,z:4,y:0},{k:'thing',t:'flowerjar',x:-7.4,z:-2,y:0},{k:'herbrack',x:-4,z:-1.8,y:2.4},{k:'thing',t:'painting',x:-0.06,z:4,yaw:PI/2,y:1.9},
    {k:'bench',x:1,z:-4.7,yaw:-PI/2,w:2.2},{k:'bench',x:6.4,z:-3.3,w:2.2},{k:'thing',t:'potplant',x:8,z:-6,y:0},{k:'thing',t:'waterjar',x:5.2,z:-6,y:0},{k:'herbrack',x:6.4,z:-4.8,y:2.3},{k:'thing',t:'painting',x:8.34,z:-4.8,yaw:PI/2,y:1.8},{k:'table',x:7.6,z:-5.4,w:0.8,d:0.6},{k:'thing',t:'jug',x:7.6,z:-5.4,y:0.79},
    {k:'slab',x:4.8,z:0},{k:'drawers',x:5.4,z:-2.15,yaw:PI},{k:'washstand',x:7.9,z:1.4,yaw:PI/2},{k:'stool',x:4.2,z:1.1},{k:'table',x:1.8,z:2.1,w:1.4,d:0.7},{k:'thing',t:'mortar',x:1.6,z:2.1,y:0.79},{k:'thing',t:'shears',x:2.2,z:2.1,y:0.79},{k:'herbrack',x:4.8,z:0,y:2.5},{k:'thing',t:'shelf',x:8.34,z:-1.8,yaw:PI/2,y:1.7},
    {k:'drawers',x:7,z:7.1},{k:'drawers',x:5,z:7.1},{k:'shelf',x:8.15,z:4.6,yaw:PI/2},{k:'shelf',x:2,z:7.15},{k:'table',x:3.6,z:5,w:2},{k:'stool',x:3.6,z:5.9},{k:'thing',t:'mortar',x:3.2,z:5,y:0.79},{k:'thing',t:'cookpot',x:4.2,z:5,y:0.79},{k:'herbrack',x:3.6,z:4.2,y:2.3},{k:'herbrack',x:6,z:5.4,y:2.3},{k:'thing',t:'basket',x:1.2,z:4,y:0},{k:'brazier',x:1.2,z:6},
    ...[[-7.2,-6.8],[-7.2,-4.8],[-1.8,-6.6]].map(([x,z])=>({k:'herbbed',x,z,out:true})),{k:'bench',x:-1.8,z:-3.4,w:1.6,out:true},{k:'barrel',x:-8.4,z:-3.5,out:true}],
  spots:[
    {act:'lie',x:-7,z:6.3,yaw:0,y:0.1,who:'elder',chance:ALL},{act:'lie',x:-1.8,z:6.3,yaw:0,y:0.1,who:'pauper',chance:ALL},{act:'lie',x:-7.3,z:2,yaw:-PI/2,y:0.1,who:'porter',chance:[0.5,0.7,1,0.7,0.4,0.5]},
    {act:'sit',x:-6,z:5.6,yaw:0.9+PI,who:'sercie',chance:ALL},{act:'stand',x:-3,z:2.2,yaw:0,who:'servant',chance:DAY},
    {act:'sit',x:1,z:-5.2,yaw:-PI/2,who:'townswoman',chance:DAY},{act:'sit',x:6,z:-3.3,yaw:0,who:'farmhand',chance:DAY},
    {act:'stand',x:4.8,z:1,yaw:0,who:'sercie',chance:DAY},{act:'sit',x:3.6,z:5.9,yaw:0,who:'servant',chance:DAY},
    {act:'mend',x:-5.6,z:-6,yaw:PI/2,who:'townswoman',chance:[0.6,0,0,0.3,0.9,0.9],out:true}],
  lamps:[[-4,2.9,3,1.2],[-7,2.2,6.8,0.6,1],[4.6,2.7,-4.8,1.1],[4.8,2.9,0,1.3],[4.4,2.7,5,1,1]],
  exterior(X,lod){
    hip(X,-9,9,-3,8,4.2,2.2,[0.32,0.09,0.035]);hip(X,0.3,9,-7,-3.2,4,1,[0.32,0.09,0.035],0.35);
    X.chimney(6.4,5,6.6);
    awning(X,3.4,-7.05,2.8,3,1.2,[0.03,0.16,0.08],[0.55,0.47,0.28]);
    plaque(X,1.3,2.5,-7.08,'leaf',0.45);
    if(!lod){vine(X,-8,-3.32,2,3.4,[0.5,0.06,0.2],80);vine(X,8.6,-7.3,1,3,[0.35,0.12,0.5],40);X.lantern(5,2.5,-7.2);
      // the arbor over the garden gate
      const B=X.B;B.wood([0.11,0.062,0.03]);for(const x of [-5,-3])B.rod([[x,-0.2,-8],[x,2.5,-8]],0.07,6);B.rod([[-5.3,2.5,-8],[-2.7,2.5,-8]],0.06,6);for(let i=0;i<28;i++){B.m(10,[0.05,0.11,0.025]).ball(-5.2+B.R()*2.4,2.55+B.R()*0.2,-8+(B.R()-0.5)*0.3,0.18,0.12,0.14,6,4)}}
  },
};
