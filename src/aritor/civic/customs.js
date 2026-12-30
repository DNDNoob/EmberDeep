// The customs house at the harbor: an arcade on the street, the long counter, the weighing floor, the sealed goods, the vault, and the harbor
// watch with its wide window under the lookout tower. Two Nefar traders wait with their papers.
import {kit,plaque,hip} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.50,0.42,0.27],SEA=[0.03,0.13,0.16],BONE=[0.55,0.47,0.30],DAY=[0.9,0.6,0.1,0.5,1,1],ON=[1,1,0.8,1,1,1];
const nefar=(act,x,z,yaw,body,o)=>({act,x,z,yaw,who:'noble',chance:DAY,as:{people:'nefarian',body},...o});
export default {
  id:'customs',hang:[[3.9,4.2,-9,'customs']],name:'Customs House',size:[24,19],stone:[0.31,0.34,0.26],
  blocks:[{x0:-11,x1:4,z0:-7,z1:1.3,h:4.6,roof:'flat'},{x0:4,x1:11,z0:-7,z1:1.3,h:5.6,roof:'crenel'},{x0:-11,x1:11,z0:1.3,z1:8,h:4.6,roof:'flat'}],
  rooms:[
    {id:'weighing',x0:-10.4,x1:-4.6,z0:-6.4,z1:1,h:4,floor:'flag',see:'front',wall:WALL},
    {id:'counter',x0:-4,x1:4,z0:-6.4,z1:1,h:4,floor:'flag',see:'front',wall:WALL},
    {id:'watch',x0:4.6,x1:10.4,z0:-6.4,z1:1,h:3.6,floor:'plank',see:'all',wall:[0.34,0.30,0.22]},
    {id:'sealed',x0:-10.4,x1:1,z0:1.6,z1:7.4,h:3.8,floor:'plank',see:'front',wall:[0.36,0.30,0.20]},
    {id:'vault',x0:1.6,x1:10.4,z0:1.6,z1:7.4,h:3,floor:'flag',see:'front',wall:[0.24,0.22,0.18]}],
  doors:[{x:0,z:-6.7,axis:'x',w:2.4,h:3,t:0.6,out:[0,-1]},{x:-4.3,z:-3,axis:'z',w:1.8,h:2.8,t:0.6},{x:4.3,z:-3,axis:'z',w:1.3,h:2.5,t:0.6},{x:-2.5,z:1.3,axis:'x',w:1.8,h:2.7,t:0.6},{x:2.8,z:1.3,axis:'x',w:1.2,h:2.4,t:0.6}],
  windows:[...[-8.6,-6,-2.8,2.8].map(x=>({x,z:-6.7,axis:'x',w:1.1,sill:1.2,head:2.8,t:0.6,out:[0,-1]})),{x:7.5,z:-6.7,axis:'x',w:3.4,sill:1,head:2.7,t:0.6,out:[0,-1]},{x:10.7,z:-2.6,axis:'z',w:3.4,sill:1,head:2.7,t:0.6,out:[1,0]},
    ...[-8,-2].map(x=>({x,z:7.7,axis:'x',w:0.8,sill:2.2,head:3,t:0.6,out:[0,1],bars:true})),{x:-10.7,z:-2.5,axis:'z',w:1.2,sill:1.3,head:2.8,t:0.6,out:[-1,0]}],
  furniture:kit('counter','balance','weights','crates','sacks','vault','chandelier','ingots','rug','gadoscope'),
  items:[
    {k:'counter',x:-1.4,z:-1.2,w:3.4},{k:'counter',x:2.4,z:-1.2,w:2,t:'strongbox'},{k:'stool',x:-1.4,z:-0.2},{k:'bench',x:-3.6,z:-5,yaw:-PI/2,w:2},{k:'bench',x:3.6,z:-5.2,yaw:PI/2,w:1.6},{k:'shelf',x:-0.2,z:0.75,w:2},{k:'thing',t:'chalk',x:1.2,z:0.94,y:2},{k:'thing',t:'starchart',x:-3.94,z:-0.4,yaw:-PI/2,y:2},{k:'thing',t:'modelboat',x:2,z:0.8,y:2.1},{k:'chandelier',x:0,z:-3,y:2.9,drop:1.05},{k:'thing',t:'potplant',x:3.4,z:-5.9,y:0},
    {k:'balance',x:-7.6,z:-2.4},{k:'weights',x:-9.8,z:-0.4},{k:'crates',x:-9.8,z:-4.6,yaw:-PI/2},{k:'sacks',x:-7.6,z:0.5,w:2.6},{k:'crates',x:-6,z:-5.8,yaw:PI,w:1.4},{k:'thing',t:'ropecoil',x:-5.2,z:0.4,y:0},{k:'thing',t:'net',x:-10.34,z:0,yaw:-PI/2,y:2.2},
    {k:'table',x:7.4,z:-4.6,w:2},{k:'stool',x:7.4,z:-3.6},{k:'thing',t:'scrolls',x:7,z:-4.6,y:0.79},{k:'thing',t:'modelboat',x:8,z:-4.6,y:0.79},{k:'gadoscope',x:9.3,z:-5},{k:'chair',x:9.2,z:-2,yaw:PI/2},{k:'shelf',x:8,z:0.75,w:2.2},{k:'thing',t:'starchart',x:5.4,z:0.94,y:2},{k:'brazier',x:5.2,z:-5.8},{k:'thing',t:'pegs',x:4.66,z:-0.6,yaw:-PI/2,y:1.7},{k:'thing',t:'coat',x:4.7,z:-0.9,yaw:-PI/2,y:1.6},
    {k:'crates',x:-9.6,z:4,yaw:-PI/2,w:2},{k:'crates',x:-9.4,z:6.8},{k:'crates',x:-7,z:6.8},{k:'sacks',x:-4.2,z:6.9,w:2.4},{k:'crates',x:-1.4,z:6.8},{k:'sacks',x:0.6,z:4,yaw:PI/2,w:2},{k:'crates',x:-6,z:4},{k:'table',x:-2.8,z:3.6,w:1.4},{k:'thing',t:'candlestick',x:-3.2,z:3.6,y:0.79},{k:'thing',t:'bottle',x:-2.6,z:3.6,y:0.79},{k:'barrel',x:-10,z:2.2},{k:'barrel',x:-9.2,z:2.2},
    {k:'vault',x:6,z:7.15},{k:'ingots',x:8.6,z:6.8},{k:'chest',x:9.8,z:3,yaw:PI/2},{k:'chest',x:9.8,z:4.4,yaw:PI/2},{k:'shelf',x:3.4,z:7.15,w:2},{k:'desk',x:6,z:4,yaw:0},{k:'stool',x:6,z:4.9},{k:'thing',t:'coins',x:5.6,z:4,y:0.79},{k:'thing',t:'strongbox',x:6.4,z:4,y:0.79},{k:'torch',x:10.34,z:6,yaw:PI/2},
    {k:'crates',x:-8,z:-8.2,out:true},{k:'sacks',x:8,z:-7.9,w:2.2,out:true},{k:'barrel',x:10,z:-8,out:true},{k:'bench',x:-4,z:-7.4,w:1.8,out:true}],
  spots:[
    {act:'sit',x:-1.4,z:-0.2,yaw:0,who:'keeper',chance:ON},{act:'stand',x:2.4,z:-0.2,yaw:0,who:'scholar',chance:DAY},
    nefar('talk',-1.8,-2.4,PI,'robe'),nefar('talk',-0.4,-2.5,PI-0.2,'gown'),
    {act:'sit',x:-3.6,z:-5,yaw:-PI/2,who:'sailor',chance:DAY},
    {act:'load',x:-7.6,z:-4,yaw:PI,who:'porter',chance:DAY},{act:'stand',x:-5.8,z:-1.6,yaw:PI/2,who:'keeper',chance:DAY},
    {act:'stand',x:8.3,z:-5.8,yaw:-PI/2,who:'guard',chance:ON},{act:'sit',x:7.4,z:-3.6,yaw:0,who:'guard',chance:ON},
    {act:'load',x:-4,z:5,yaw:0,who:'porter',chance:DAY},{act:'sit',x:6,z:4.9,yaw:0,who:'keeper',chance:DAY},{act:'stand',x:4,z:5.4,yaw:-PI/2,who:'guard',chance:ON},
    {act:'guard',x:1.9,z:-7.6,yaw:0,who:'guard',out:true}],
  lamps:[[0,3.2,-3,1.4,1],[-7.5,3.4,-2.5,1.1],[7.4,3,-3,0.8],[-4.5,3.2,4.5,0.9],[6,2.5,5,1,1]],
  exterior(X,lod){
    const k=X.k,B=X.B;
    // the arcade
    for(let i=0;i<=5;i++){const x=-10.6+i*2.9;X.stone(1,2);k.box(x-0.3,-0.3,-9,x+0.3,0.3,-8.4);k.cyl(x,0.3,-8.7,0.2,0.18,2.6,lod?6:12,{caps:false});k.box(x-0.3,2.9,-9,x+0.3,3.1,-8.4);if(i<5&&lod<2){X.arch(x+1.45,4,-8.7,2.5,0.9)}}
    k.mat(1,{color:BONE,seed:0.4});k.box(-10.9,4,-9,4.2,4.4,-8.4);
    k.mat(3,{color:[0.30,0.085,0.035],seed:0.5});k.quad([-11.2,4.3,-9.35],[-11.2,5.1,-6.9],[4.4,5.1,-6.9],[4.4,4.3,-9.35]);k.quad([4.4,4.3,-9.35],[4.4,5.1,-6.9],[-11.2,5.1,-6.9],[-11.2,4.3,-9.35]);
    hip(X,-11,4,-7,8,5.05,1.5,[0.30,0.085,0.035]);hip(X,4,11,1,8,5.05,1.1,[0.30,0.085,0.035],0.3);
    // the lookout over the watch room
    X.stone(1.04);k.box(5.2,5.6,-6,9.8,9.2,-1.4);
    k.mat(7,{seed:0.5});for(const x of [6.4,8.6]){k.box(x-0.5,7.6,-6.04,x+0.5,8.7,-6);k.box(9.8,7.6,-5.1+(x-6.4),9.84,8.7,-4.1+(x-6.4))}
    X.stone(1.2);k.box(5,9.2,-6.2,10,9.4,-1.2);hip(X,5,10,-6.2,-1.2,9.45,1.7,[0.05,0.12,0.15]);
    plaque(X,-0.1,5.1,-9.1,'key',0.55);X.sign(-0.1,3.55,-9.05,'harbor');
    if(lod<2){B.wood([0.11,0.062,0.03]).rod([[7.5,10.8,-3.7],[7.5,13.2,-3.7]],0.06,6);B.cloth(SEA,1.2);k.tri([7.5,13.1,-3.7],[7.5,12.2,-3.7],[9.3,12.65,-3.7]);k.tri([9.3,12.65,-3.7],[7.5,12.2,-3.7],[7.5,13.1,-3.7])}
    for(const x of [-7.7,7.6])X.banner(x,x<0?3.9:5,x<0?-9.05:-7.1,SEA,BONE);
    if(!lod)for(const x of [-1.6,1.6])X.lantern(x,2.6,-8.9);
  },
};
