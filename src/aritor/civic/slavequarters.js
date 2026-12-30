// Where the city's slaves sleep: two long low ranges of cracked plaster, straw pallets close together, one cook fire, a water trough, wash
// lines across the yard. An overseer's room by the way in. Quiet and worn.
import {kit,vine} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.34,0.27,0.18],DAY=[0.6,0.8,0.2,0.4,0.4,0.6],ALL=[1,1,1,1,1,1],NIGHT=[0.2,0.6,1,0.8,0.1,0.1],EVE=[1,1,0.1,0.5,0.3,0.5];
const slave=(act,x,z,yaw,people,o)=>({act,x,z,yaw,who:'pauper',chance:EVE,as:{role:'slave',body:x>2.3?x*3%2<1?'matron':'weaver':'carter',dull:0.55,people},...o});
const xs=[-14.3,-12.7,-11.1,-9.5,-5,-3.4],xr=[3.4,5,9.5,11.1,12.7,14.3],N=['majan','reshavi','braskite','attarian','spadillite','nandooran'];
export default {
  id:'slavequarters',hang:[[-9.2,3.75,-11,'slavequarters',{w:0.9}]],name:'Slave Quarters',size:[34,24],stone:[0.46,0.38,0.25],
  blocks:[{x0:-16,x1:16,z0:3,z1:11,h:3.1,roof:'flat'},{x0:-16,x1:-8,z0:-11,z1:-3,h:3.8,roof:'gable'},{x0:8,x1:16,z0:-11,z1:-3,h:2.9,roof:'flat'}],
  rooms:[
    {id:'overseer',x0:-15.4,x1:-8.6,z0:-10.4,z1:-3.6,h:3,floor:'plank',see:'front',wall:WALL},
    {id:'cookroom',x0:8.6,x1:15.4,z0:-10.4,z1:-3.6,h:2.6,floor:'earth',see:'front',wall:[0.19,0.15,0.11]},
    {id:'westsleep',x0:-15.4,x1:-2.6,z0:3.6,z1:10.4,h:2.7,floor:'earth',see:'front',wall:WALL},
    {id:'commonroom',x0:-2,x1:2,z0:3.6,z1:10.4,h:2.7,floor:'earth',see:'front',wall:WALL},
    {id:'eastsleep',x0:2.6,x1:15.4,z0:3.6,z1:10.4,h:2.7,floor:'earth',see:'front',wall:WALL}],
  doors:[{x:-8.3,z:-7,axis:'z',w:1.3,h:2.3,t:0.6,out:[1,0]},{x:8.3,z:-7,axis:'z',w:1.8,h:2.3,t:0.6,out:[-1,0]},
    {x:-7,z:3.3,axis:'x',w:1.5,h:2.3,t:0.6,out:[0,-1]},{x:0,z:3.3,axis:'x',w:1.8,h:2.3,t:0.6,out:[0,-1]},{x:7,z:3.3,axis:'x',w:1.5,h:2.3,t:0.6,out:[0,-1]}],
  windows:[{x:-12,z:-10.7,axis:'x',w:0.9,sill:1.3,head:2.4,t:0.6,out:[0,-1],bars:true},{x:12,z:-10.7,axis:'x',w:0.7,sill:1.5,head:2.2,t:0.6,out:[0,-1]},
    ...[-13,-10.5,-4,4,10.5,13].map(x=>({x,z:3.3,axis:'x',w:0.6,sill:1.4,head:2,t:0.6,out:[0,-1],bars:true})),...[-12,-6,6,12].map(x=>({x,z:10.7,axis:'x',w:0.5,sill:1.7,head:2.2,t:0.6,out:[0,1]}))],
  walls:[{x0:-8,z0:-11,x1:-2,z1:-11,h:1.9},{x0:2,z0:-11,x1:8,z1:-11,h:1.9},{x0:-16,z0:-3,x1:-16,z1:3,h:2.5},{x0:16,z0:-3,x1:16,z1:3,h:2.5}],
  furniture:kit('pallet','jars','washline'),
  items:[
    {k:'table',x:-12,z:-6.4,w:1.6},{k:'stool',x:-12,z:-5.5},{k:'bunk',x:-14.8,z:-8.6},{k:'shelf',x:-10.5,z:-3.85},{k:'chest',x:-14.8,z:-4.2},{k:'chain',x:-9,z:-3.66},{k:'brazier',x:-9.4,z:-9.6},{k:'thing',t:'pegs',x:-15.34,z:-5.4,yaw:-PI/2,y:1.7},{k:'thing',t:'oillamp',x:-12.4,z:-6.4,y:0.79},
    {k:'hearth',x:15,z:-7,yaw:PI/2},{k:'table',x:11.4,z:-8.6,w:1.8},{k:'bench',x:11.4,z:-9.6,w:1.6,yaw:PI},{k:'shelf',x:12,z:-3.85,w:2.4},{k:'jars',x:9.6,z:-4.2},{k:'thing',t:'cookpot',x:11,z:-8.6,y:0.79},{k:'thing',t:'loaf',x:12,z:-8.5,y:0.79},{k:'thing',t:'onions',x:13,z:-10.3,yaw:PI,y:2},{k:'thing',t:'firewood',x:14.6,z:-4.4,y:0},
    ...xs.flatMap(x=>[{k:'pallet',x,z:9.3,yaw:0}]),...xr.map(x=>({k:'pallet',x,z:9.3,yaw:0})),...[-13,-4].map(x=>({k:'pallet',x,z:4.8,yaw:PI/2})),...[4,13].map(x=>({k:'pallet',x,z:4.8,yaw:PI/2})),
    {k:'bench',x:-15,z:7,yaw:-PI/2},{k:'bench',x:15,z:7,yaw:PI/2},{k:'bucket',x:-8.4,z:4},{k:'bucket',x:8.4,z:4},{k:'straw',x:-8,z:8},{k:'straw',x:7,z:7},
    ...[-12,-6,6,12].map((x,i)=>({k:'thing',t:i%2?'coat':'blanket',x,z:10.34,y:1.4})),
    {k:'table',x:0,z:7,w:1.8},{k:'bench',x:0,z:7.9,w:1.6},{k:'bench',x:0,z:6.1,w:1.6,yaw:PI},{k:'jars',x:-1,z:10},{k:'thing',t:'bowl',x:-0.4,z:7,y:0.79},{k:'thing',t:'jug',x:0.4,z:7,y:0.79},{k:'thing',t:'shrine',x:1,z:10.34,y:1.3},
    ...[...xs,...xr].map((x,i)=>i%2?{k:'thing',t:'blanket',x:x+0.1,z:8.3,y:0,yaw:0.3}:{k:'thing',t:i%4?'bowl':'shoes',x:x+0.7,z:8.9,y:0}),
    {k:'washline',x:-6,z:-2,yaw:0.15,w:4,out:true},{k:'washline',x:5,z:-0.5,yaw:-0.2,w:4,out:true},{k:'trough',x:0,z:-2.5,yaw:PI/2,out:true},{k:'jars',x:-15.2,z:1,yaw:PI/2,out:true},{k:'bench',x:15.2,z:0,yaw:PI/2,out:true},{k:'barrel',x:7.4,z:-10.2,out:true},{k:'hay',x:-6,z:-9.8,out:true}],
  spots:[
    {act:'sit',x:-12,z:-5.5,yaw:0,who:'guard',chance:ALL},{act:'keep',x:13.2,z:-7,yaw:-PI/2,who:'servant',chance:[1,1,0,0.6,0.7,1],as:{role:'slave',dull:0.55}},
    ...[...xs,...xr].map((x,i)=>slave('lie',x,9.3,0,N[i%6],{y:0.02,chance:i%5===4?[0,0.1,0.5,0.2,0,0]:NIGHT})),
    slave('floor',-7,6,0.6,'reshavi'),slave('floor',-11,6.6,-0.8,'braskite'),slave('floor',6,6,-0.4,'majan'),slave('floor',11,7,1,'attarian'),slave('sit',0,7.9,0,'spadillite'),slave('sit',0,6.1,PI,'majan'),slave('sit',-15,7,-PI/2,'nandooran'),
    slave('stand',-6,-3.2,0,'attarian',{out:true,chance:DAY}),slave('floor',-10,1,0.3,'majan',{out:true,chance:DAY}),slave('sit',15.2,0,PI/2,'reshavi',{out:true,chance:DAY}),
    {act:'guard',x:-1.2,z:-11.4,yaw:0,who:'guard',out:true}],
  lamps:[[-12,2.6,-6.4,1],[14.6,1,-7,1.3,1],[-9,2.3,7,0.45],[0,2.3,7,0.9,1],[9,2.3,7,0.45]],
  exterior(X,lod){
    X.gateArch(0,-11,4.4,2.4);
    if(lod>1)return;
    const {B,k}=X;
    // patches where the plaster has fallen, pots and washing on the flat roof
    if(!lod){for(const [x,y,z] of [[-14,1,2.99],[-1.9,2.2,2.99],[5.6,0.8,2.99],[14,1.6,2.99],[-4,1.4,-11.32]]){k.mat(1,{color:[0.27,0.16,0.09],seed:x*0.07%1});for(let i=0;i<5;i++)k.sphere(x+(B.R()-0.5)*0.9,y+(B.R()-0.5)*0.5,z,0.22+B.R()*0.2,0.14+B.R()*0.16,0.02,{seg:7,rings:4})}
      for(const x of [-13,-6,3,12]){k.mat(15,{color:[0.30,0.11,0.05],seed:x*0.1%1});k.sphere(x,3.55,4+B.R()*2,0.3,0.34,0.3,{seg:10,rings:6})}
      vine(X,-6,-11.3,1.6,2.6,[0.5,0.3,0.05],30);X.lantern(-2.4,2.2,-11.45);
      B.wood([0.11,0.062,0.03]);for(const x of [-7,0,7]){for(const s of [-1,1])B.rod([[x+s*1.2,-0.1,1.7],[x+s*1.2,2.5,1.7]],0.06,6);B.cloth([0.22,0.17,0.10],0.6);k.quad([x-1.35,2.45,1.6],[x-1.35,2.75,3],[x+1.35,2.75,3],[x+1.35,2.45,1.6]);k.quad([x+1.35,2.45,1.6],[x+1.35,2.75,3],[x-1.35,2.75,3],[x-1.35,2.45,1.6])}}
  },
};
