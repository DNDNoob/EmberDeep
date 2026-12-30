// The grain stores on the docks: a tall gabled warehouse with a hoist beam over its loading doors, two round silos, the hopper floor, bins,
// the public scales, the sacks, the clerk and the cat.
import {kit,plaque,cone,hip,awning} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.40,0.31,0.18],DAY=[0.8,0.4,0,0.4,1,1],ON=[1,1,0.6,0.8,1,1];
const p=(act,x,z,yaw,o)=>({act,x,z,yaw,who:'porter',chance:DAY,...o});
export default {
  id:'granary',hang:[[5.2,4.5,-6,'granary']],name:'Grain Stores',size:[39,24],stone:[0.44,0.30,0.14],
  blocks:[{x0:-12,x1:12,z0:-6,z1:10,h:7.6,roof:'flat'}],
  rooms:[
    {id:'scaleroom',x0:-11.4,x1:-5.6,z0:-5.4,z1:1.4,h:3.8,floor:'flag',see:'front',wall:WALL},
    {id:'binroom',x0:-11.4,x1:-5.6,z0:2,z1:9.4,h:4.6,floor:'plank',see:'front',wall:WALL},
    {id:'hopperfloor',x0:-5,x1:5,z0:-5.4,z1:9.4,h:6.6,floor:'plank',see:'front',wall:WALL},
    {id:'clerk',x0:5.6,x1:11.4,z0:-5.4,z1:1.4,h:3.4,floor:'plank',see:'front',wall:[0.50,0.42,0.28]},
    {id:'sackstore',x0:5.6,x1:11.4,z0:2,z1:9.4,h:4.6,floor:'plank',see:'front',wall:WALL}],
  doors:[{x:0,z:-5.7,axis:'x',w:3.2,h:3.4,t:0.6,out:[0,-1]},{x:8.5,z:-5.7,axis:'x',w:1.3,h:2.4,t:0.6,out:[0,-1]},{x:-5.3,z:-2,axis:'z',w:2,h:2.8,t:0.6},{x:-5.3,z:6,axis:'z',w:1.8,h:2.8,t:0.6},{x:5.3,z:-2,axis:'z',w:1.4,h:2.5,t:0.6},{x:5.3,z:6,axis:'z',w:2,h:2.8,t:0.6}],
  windows:[{x:-8.5,z:-5.7,axis:'x',w:1.2,sill:1.3,head:2.7,t:0.6,out:[0,-1],bars:true},{x:6.8,z:-5.7,axis:'x',w:0.9,sill:1.3,head:2.5,t:0.6,out:[0,-1],bars:true},...[-3.2,3.2].map(x=>({x,z:-5.7,axis:'x',w:0.7,sill:4.2,head:5.4,t:0.6,out:[0,-1]})),
    ...[-1,6].flatMap(z=>[{x:-11.7,z,axis:'z',w:0.8,sill:2.4,head:3.4,t:0.6,out:[-1,0]},{x:11.7,z,axis:'z',w:0.8,sill:2.4,head:3.4,t:0.6,out:[1,0]}])],
  furniture:kit('bin','heap','sacks','hoist','hopper','balance','weights','cat','crates'),
  items:[
    {k:'hopper',x:0,z:3},{k:'hoist',x:0,z:-1.4,top:6.4},{k:'heap',x:-3.6,z:8.2},{k:'heap',x:3.7,z:8.3,yaw:2},{k:'sacks',x:-4.5,z:2,yaw:-PI/2,w:2.6},{k:'sacks',x:4.5,z:1.6,yaw:PI/2,w:2.6},{k:'sacks',x:0,z:8.9,w:3},{k:'table',x:-3,z:-1,yaw:PI/2,w:1.8},{k:'thing',t:'scales',x:-3,z:-1,y:0.83},{k:'thing',t:'broom',x:4.9,z:-4,yaw:PI/2,y:0},{k:'thing',t:'ropecoil',x:-4.4,z:-4.6,y:0},{k:'thing',t:'basket',x:1.6,z:4.6,y:0},{k:'thing',t:'net',x:-4.94,z:4,yaw:-PI/2,y:2.4},
    {k:'balance',x:-8.6,z:-1.2,yaw:PI/2},{k:'weights',x:-10.8,z:-3.6,yaw:-PI/2},{k:'sacks',x:-8.4,z:-4.9,w:2.2,yaw:PI},{k:'desk',x:-8.4,z:0.8,w:1.3},{k:'stool',x:-6.6,z:0.6},{k:'thing',t:'openbook',x:-8.4,z:0.8,y:0.79},{k:'thing',t:'chalk',x:-11.34,z:-1,yaw:-PI/2,y:1.7},{k:'bench',x:-11,z:0.2,yaw:-PI/2,w:1.6},
    ...[3.4,6,8.4].map(z=>({k:'bin',x:-10.4,z,yaw:-PI/2})),{k:'bin',x:-6.6,z:8.4,yaw:PI/2},{k:'bin',x:-6.6,z:3.6,yaw:PI/2,w:1.8},{k:'cat',x:-7,z:8.3,y:1.25,yaw:PI/2,solid:false},{k:'thing',t:'bucket',x:-8,z:4,y:0},
    {k:'desk',x:8.6,z:-1.8,yaw:0},{k:'chair',x:8.6,z:-0.9},{k:'shelf',x:11.15,z:-2,yaw:PI/2},{k:'chest',x:10.6,z:0.9},{k:'bench',x:6,z:0.4,yaw:-PI/2,w:1.4},{k:'brazier',x:6.4,z:-4.6},{k:'thing',t:'openbook',x:8.4,z:-1.8,y:0.79},{k:'thing',t:'inkwell',x:9,z:-1.8,y:0.79},{k:'thing',t:'coins',x:8.8,z:-1.6,y:0.79},{k:'thing',t:'chalk',x:8.6,z:1.34,y:1.8},{k:'thing',t:'catbasket',x:10.7,z:-4.6,y:0},{k:'cat',x:8,z:-1.75,y:0.79,yaw:0.5,c:[0.06,0.05,0.045],solid:false},
    ...[[10.6,3,PI/2],[10.6,5.4,PI/2],[10.6,7.8,PI/2]].map(([x,z,yaw])=>({k:'sacks',x,z,yaw,w:2.2})),{k:'sacks',x:7.6,z:8.9,w:2.8},{k:'sacks',x:7.6,z:2.5,w:2.4,yaw:PI},{k:'crates',x:8.2,z:4.4},{k:'bench',x:6,z:8,yaw:-PI/2,w:1.2},
    {k:'sacks',x:-4,z:-7.4,w:2.2,out:true},{k:'crates',x:4.6,z:-7.6,out:true},{k:'barrel',x:11,z:-7,out:true},{k:'barrel',x:11.8,z:-7.3,out:true},{k:'cart',x:-10,z:-9,yaw:PI/2,out:true},{k:'bench',x:12.6,z:-4,yaw:PI/2,out:true}],
  spots:[
    p('load',2.2,-2,-PI/2),p('load',1.6,6,0.6),p('load',-2.6,6.6,PI),p('sweep',2.6,0,0.4,{who:'servant'}),p('stand',-2,-1,PI/2,{who:'keeper'}),
    p('stand',-8,-2.6,0,{who:'keeper'}),p('stand',-9.6,1,PI+0.4,{who:'vendor'}),p('load',-8.4,6,PI/2),
    p('sit',8.6,-0.9,0,{who:'keeper',chance:ON}),p('load',8,6.6,PI/2),p('sit',6,8,-PI/2),
    p('load',-6,-9,PI/2,{out:true}),p('load',3,-8,PI/2,{out:true})],
  lamps:[[0,5,-1,1.5],[0,5,5,1.3],[-8.5,3.2,-2,1.1],[-8.5,3.8,6,0.9],[8.5,2.9,-1.8,1.2],[8.5,3.8,6,0.9]],
  exterior(X,lod){
    const k=X.k,B=X.B;
    // the gable, its hoist beam, rope and load
    k.mat(3,{color:[0.34,0.10,0.04],seed:0.5});for(const s of [-1,1]){const a=[s*12.5,7.9,-6.5],b=[s*12.5,7.9,10.5],c=[0,11.6,10.5],d=[0,11.6,-6.5];s<0?k.quad(a,b,c,d):k.quad(d,c,b,a)}
    X.stone(1.02);k.tri([12,7.9,-5.98],[-12,7.9,-5.98],[0,11.45,-5.98]);k.tri([-12,7.9,9.98],[12,7.9,9.98],[0,11.45,9.98]);
    for(const s of [-1,1]){
      // silos
      X.stone(1.12);k.cyl(s*16,-0.8,3,3.1,3,8.4,lod?10:22,{caps:false});cone(X,s*16,3,3,7.6,3,[0.30,0.09,0.04]);
      if(lod<2){k.mat(4,{color:[0.09,0.05,0.025],seed:0.4});for(const y of [1.2,3.8,6.4])k.cyl(s*16,y,3,3.08,3.08,0.18,lod?10:22,{caps:false});for(const x of [2,12])X.buttress(s*x,-6,0,4.4,0.8)}}
    if(lod<2){B.wood([0.11,0.062,0.03]).box(-0.18,7.7,-8,0.18,8,-5.9).rod([[0,6.2,-6],[0,7.7,-7.5]],0.09,6);B.wood([0.20,0.11,0.05]).box(-1.1,4.6,-6.12,1.1,6.6,-5.98);B.iron().box(-0.02,4.6,-6.14,0.02,6.6,-6.12).ring(0,7.5,-7.8,0.16,0.04,14);
      B.cloth([0.29,0.215,0.115]).rod([[0,7.4,-7.8],[0,4.4,-7.8]],0.022,5);B.ball(0,4.1,-7.8,0.34,0.42,0.34,10,8);
      awning(X,0,-6.05,4.6,4.4,1.6,[0.05,0.10,0.14],[0.48,0.40,0.24])}
    plaque(X,0,9.4,-6.1,'ear',0.95);
    if(!lod){for(const x of [-2.2,2.2])X.lantern(x,2.8,-6.2);X.lantern(9.8,2.6,-6.2)}
  },
};
