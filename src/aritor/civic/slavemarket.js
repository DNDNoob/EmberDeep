// The slave market, told soberly (the books are against it): grim walls, the pens with their gates, a plain block in the yard, the ledger
// desk, guards, and tired people of many nations with cropped hair. Nothing to buy, no crowd, no violence, no children.
import {kit,plaque} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.33,0.29,0.23],DIM=[0.24,0.21,0.17],DAY=[0.9,0.6,0.1,0.5,1,1],ALL=[1,1,1,1,1,1],NIGHT=[0.1,0.3,1,0.6,0,0];
const tired=(act,x,z,yaw,people,o)=>({act,x,z,yaw,who:'pauper',chance:ALL,as:{role:'slave',body:x>1.5?x*3%2<1?'matron':'weaver':'carter',dull:0.55,people},...o});
const pallets=(xs,z)=>xs.map(x=>({k:'pallet',x,z,yaw:0}));
export default {
  id:'slavemarket',hang:[[-8.5,4.1,-13,'slavemarket']],name:'Slave Market',size:[36,30],stone:[0.30,0.23,0.18],
  blocks:[{x0:-16,x1:-6,z0:-13,z1:-5,h:4.2,roof:'flat'},{x0:6,x1:16,z0:-13,z1:-5,h:5.4,roof:'crenel'},{x0:-16,x1:16,z0:5,z1:13,h:3.5,roof:'flat'}],
  rooms:[
    {id:'office',x0:-15.4,x1:-6.6,z0:-12.4,z1:-5.6,h:3.4,floor:'plank',see:'front',wall:WALL},
    {id:'guardroom',x0:6.6,x1:15.4,z0:-12.4,z1:-5.6,h:3.4,floor:'flag',see:'front',wall:WALL},
    {id:'menpen',x0:-15.4,x1:-3,z0:5.6,z1:12.4,h:3,floor:'earth',see:'front',wall:DIM},
    {id:'washroom',x0:-2.4,x1:2.4,z0:5.6,z1:12.4,h:3,floor:'flag',see:'front',wall:DIM},
    {id:'womenpen',x0:3,x1:15.4,z0:5.6,z1:12.4,h:3,floor:'earth',see:'front',wall:DIM}],
  doors:[{x:-6.3,z:-8,axis:'z',w:1.4,h:2.5,t:0.6,out:[1,0]},{x:6.3,z:-8,axis:'z',w:1.4,h:2.5,t:0.6,out:[-1,0]},
    {x:-9,z:5.3,axis:'x',w:2,h:2.5,t:0.6,out:[0,-1]},{x:0,z:5.3,axis:'x',w:1.4,h:2.4,t:0.6,out:[0,-1]},{x:9,z:5.3,axis:'x',w:2,h:2.5,t:0.6,out:[0,-1]}],
  windows:[...[-13,-9,9,13].map(x=>({x,z:-12.7,axis:'x',w:0.7,sill:1.6,head:2.6,t:0.6,out:[0,-1],bars:true})),
    ...[-13,-5,5,13].map(x=>({x,z:5.3,axis:'x',w:1,sill:1.5,head:2.3,t:0.6,out:[0,-1],bars:true})),
    ...[-12,-7,7,12].map(x=>({x,z:12.7,axis:'x',w:0.7,sill:1.9,head:2.5,t:0.6,out:[0,1],bars:true}))],
  walls:[{x0:-6,z0:-13,x1:-2,z1:-13,h:4,crenel:true},{x0:2,z0:-13,x1:6,z1:-13,h:4,crenel:true},{x0:-16,z0:-5,x1:-16,z1:5,h:3.6},{x0:16,z0:-5,x1:16,z1:5,h:3.6}],
  furniture:kit('block','pallet','jars','washline','counter'),
  items:[
    // the ledger office
    {k:'desk',x:-11,z:-9.4,yaw:0},{k:'chair',x:-11,z:-8.5},{k:'shelf',x:-15.15,z:-10,yaw:-PI/2},{k:'shelf',x:-15.15,z:-7.6,yaw:-PI/2},{k:'chest',x:-8,z:-12,yaw:PI},{k:'map',x:-11,z:-5.66},{k:'bench',x:-13,z:-12,yaw:PI,w:1.8},{k:'stool',x:-9.4,z:-10.6},{k:'brazier',x:-7.4,z:-6.4},
    {k:'thing',t:'strongbox',x:-14,z:-6,y:0},{k:'thing',t:'oillamp',x:-11.5,z:-9.45,y:0.79},{k:'thing',t:'coins',x:-10.6,z:-9.3,y:0.79},{k:'thing',t:'racks',x:-13.5,z:-5.66,y:1.6},
    // the guardroom
    {k:'table',x:11,z:-9,w:1.8},{k:'bench',x:11,z:-8.1,w:1.6},{k:'stool',x:11,z:-10},{k:'rack',x:8.4,z:-5.9},{k:'shields',x:12.5,z:-5.66},{k:'barrel',x:14.8,z:-11.8},{k:'chest',x:14.8,z:-7,yaw:PI/2},{k:'brazier',x:7.6,z:-11.4},{k:'bunk',x:14.6,z:-9.6,yaw:0},{k:'torch',x:13,z:-12.34,yaw:PI},{k:'thing',t:'pegs',x:6.66,z:-10.8,yaw:-PI/2,y:1.7},
    // the pens: straw pallets, a water jar, a bench, a bucket
    ...pallets([-14.4,-13.1,-11.8,-6.2,-4.6],11.3),...pallets([4.4,5.8,11.6,13,14.4],11.3),{k:'bench',x:-14.9,z:8,yaw:-PI/2},{k:'bench',x:14.9,z:8,yaw:PI/2},{k:'jars',x:-9,z:11.9},{k:'jars',x:9,z:11.9},{k:'bucket',x:-3.5,z:6.1},{k:'bucket',x:3.5,z:6.1},
    {k:'bars',x:-10.4,z:9.6,w:0.08,yaw:PI/2,d:0.1,solid:false},{k:'chain',x:-8,z:12.34},{k:'chain',x:8,z:12.34},{k:'straw',x:-8.4,z:8.6},{k:'straw',x:10,z:8.2},{k:'torch',x:-3.06,z:8.5,yaw:PI/2},{k:'torch',x:3.06,z:8.5,yaw:-PI/2},
    // the washroom
    {k:'trough',x:0,z:11.8},{k:'bench',x:-1.9,z:8.6,yaw:-PI/2,w:1.8},{k:'bucket',x:1.6,z:10.6},{k:'jars',x:1.5,z:7,yaw:PI/2},{k:'thing',t:'towel',x:2.34,z:9,yaw:PI/2,y:1.5},{k:'thing',t:'linen',x:-1.9,z:11.8,y:0},{k:'puddle',x:0,z:10},
    // the yard
    {k:'block',x:0,z:-0.5,out:true},{k:'desk',x:-4.4,z:-1.5,yaw:PI/2,out:true},{k:'stool',x:-5.2,z:-1.5,yaw:-PI/2,out:true},{k:'bench',x:-15.2,z:0,yaw:-PI/2,out:true},{k:'bench',x:15.2,z:0,yaw:PI/2,out:true},
    {k:'washline',x:11,z:1.5,yaw:0.2,out:true},{k:'jars',x:-14.6,z:3.8,out:true},{k:'trough',x:12,z:-3.6,out:true},{k:'brazier',x:4,z:-10,out:true},{k:'barrel',x:-5.2,z:-11.8,out:true},{k:'hay',x:14,z:3,out:true}],
  spots:[
    {act:'sit',x:-11,z:-8.5,yaw:0,who:'keeper',chance:DAY},{act:'stand',x:-9,z:-10.6,yaw:PI/2,who:'vendor',chance:[0.6,0.2,0,0.3,0.9,0.8]},
    {act:'sit',x:11,z:-8.1,yaw:0,who:'guard',chance:ALL},{act:'sit',x:11,z:-10,yaw:PI,who:'guard',chance:DAY},
    tired('floor',-12.4,8.6,-1,'majan'),tired('floor',-7,10,0.4,'reshavi'),tired('floor',-5,8,1.2,'attarian'),tired('sit',-14.9,8,-PI/2,'spadillite'),tired('lie',-13.1,11.3,0,'braskite',{y:0.02,chance:NIGHT}),tired('lie',-6.2,11.3,0,'nandooran',{y:0.02,chance:NIGHT}),
    tired('floor',7,9.6,-0.3,'braskite'),tired('floor',12,8.4,0.8,'reshavi'),tired('sit',14.9,8,PI/2,'majan'),tired('lie',13,11.3,0,'attarian',{y:0.02,chance:NIGHT}),
    tired('stand',0.4,9.8,0,'spadillite',{chance:DAY}),
    tired('stand',2.6,2.4,0.3,'majan',{out:true,chance:DAY}),tired('stand',3.8,2.6,0.1,'reshavi',{out:true,chance:DAY}),tired('floor',-11,3,PI,'braskite',{out:true,chance:DAY}),
    {act:'guard',x:5.2,z:2,yaw:PI/2,who:'guard',out:true},{act:'guard',x:-1.4,z:-11.6,yaw:0,who:'guard',out:true},{act:'guard',x:1.4,z:-11.6,yaw:0,who:'guard',out:true},{act:'sit',x:-5.2,z:-1.5,yaw:-PI/2,who:'keeper',out:true,chance:DAY}],
  lamps:[[-11,2.8,-9,1.2],[11,2.8,-9,1.2],[13,2,-12.1,0.6,1],[-3.4,2.3,8.5,0.8,1],[-12,2.6,9,0.35],[0,2.6,9,0.7],[3.4,2.3,8.5,0.8,1],[12,2.6,9,0.35]],
  exterior(X,lod){
    X.gateArch(0,-13,4.6,3.8);
    for(const x of [-16,-11,-6,6,11,16])X.buttress(x,-13,0,3.2,0.7);
    X.sign(0,5,-13.45,'chains');
    if(!lod){for(const s of [-1,1]){X.lantern(s*3,3,-13.6);X.bars(s*3.4,s*5.4,1.2,2.8,-13.45)}
      // the gates of the pens, standing open against the wall
      X.B.iron();for(const x of [-9,9])for(const s of [-1,1]){X.k.push({x:x+s*1.05,z:4.95,yaw:s>0?0.25:Math.PI-0.25});X.bars(0,0.95,0.15,2.4,0);X.k.pop()}}
  },
};
