// Ambassador Yetan's embassy of Nandoor: white walls and dark green tiled roofs whose corners lift, a moon door, a court with a pond and
// bamboo, screens, low tables, a tea room, a scroll room, red paper lanterns, attendants in long flowing robes.
import {kit,plaque,upturned} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.62,0.57,0.45],RED=[0.22,0.02,0.015],DAY=[1,0.9,0.3,0.7,1,1],ON=[1,1,0.7,0.9,1,1];
const n=(act,x,z,yaw,o)=>({act,x,z,yaw,who:'noble',chance:DAY,as:{people:'nandooran',body:'gown'},...o});
const lantern=(x,z,y,drop)=>({k:'paperlantern',x,z,y,drop});
export default {
  id:'embassy',hang:[[5.2,3.8,-10,'embassy',{w:0.9}]],name:'Embassy of Nandoor',size:[25,23],stone:[0.60,0.55,0.44],
  blocks:[{x0:-11,x1:-3.7,z0:-10,z1:-4.3,h:4,roof:'flat'},{x0:-3.7,x1:3.7,z0:-10,z1:-4.3,h:4.8,roof:'flat'},{x0:3.7,x1:11,z0:-10,z1:-4.3,h:4,roof:'flat'},{x0:-11,x1:-4,z0:-4.3,z1:10,h:3.8,roof:'flat'},{x0:4,x1:11,z0:-4.3,z1:10,h:3.8,roof:'flat'},{x0:-4,x1:4,z0:5,z1:10,h:4.6,roof:'flat'}],
  rooms:[
    {id:'vestibule',x0:-3.4,x1:3.4,z0:-9.4,z1:-4.6,h:3.8,floor:'flag',see:'front',wall:WALL},
    {id:'reception',x0:-10.4,x1:-4,z0:-9.4,z1:-4.6,h:3.3,floor:'plank',see:'front',wall:[0.34,0.06,0.04]},
    {id:'writing',x0:4,x1:10.4,z0:-9.4,z1:-4.6,h:3.3,floor:'plank',see:'front',wall:WALL},
    {id:'tearoom',x0:-10.4,x1:-4.6,z0:-4,z1:9.4,h:3.2,floor:'plank',see:'front',wall:[0.50,0.46,0.30]},
    {id:'scrollroom',x0:4.6,x1:10.4,z0:-4,z1:9.4,h:3.2,floor:'plank',see:'front',wall:[0.28,0.36,0.30]},
    {id:'hall',x0:-3.4,x1:3.4,z0:5.6,z1:9.4,h:3.8,floor:'plank',see:'front',wall:[0.42,0.10,0.05]}],
  doors:[{x:0,z:-9.7,axis:'x',w:2.4,h:2.8,t:0.6,out:[0,-1]},{x:0,z:-4.3,axis:'x',w:2.4,h:2.8,t:0.6,out:[0,1]},{x:-3.7,z:-7,axis:'z',w:1.3,h:2.5,t:0.6},{x:3.7,z:-7,axis:'z',w:1.3,h:2.5,t:0.6},
    {x:-7.5,z:-4.3,axis:'x',w:1.4,h:2.5,t:0.6},{x:7.5,z:-4.3,axis:'x',w:1.4,h:2.5,t:0.6},{x:-4.3,z:1,axis:'z',w:2.2,h:2.6,t:0.6,out:[1,0]},{x:4.3,z:1,axis:'z',w:2.2,h:2.6,t:0.6,out:[-1,0]},{x:0,z:5.3,axis:'x',w:2.6,h:2.8,t:0.6,out:[0,-1]}],
  windows:[...[-8.8,-5.8,5.8,8.8].map(x=>({x,z:-9.7,axis:'x',w:1.1,sill:1.2,head:2.5,t:0.6,out:[0,-1],bars:true})),...[-2,4,7].flatMap(z=>[{x:-4.3,z,axis:'z',w:1.1,sill:0.9,head:2.4,t:0.6,out:[1,0]},{x:4.3,z,axis:'z',w:1.1,sill:0.9,head:2.4,t:0.6,out:[-1,0]}]),
    ...[-6,1,6].flatMap(z=>[{x:-10.7,z,axis:'z',w:1,sill:1.3,head:2.4,t:0.6,out:[-1,0]},{x:10.7,z,axis:'z',w:1,sill:1.3,head:2.4,t:0.6,out:[1,0]}])],
  walls:[],
  furniture:kit('screen','lowtable','cushion','wallscroll','scrollrack','paperlantern','pond','bamboo','rug'),
  items:[
    {k:'screen',x:0,z:-6.2,w:2.2},{k:'bamboo',x:-2.8,z:-8.8},{k:'bamboo',x:2.8,z:-8.8},{k:'bench',x:-3.1,z:-5.4,yaw:-PI/2,w:1.2},{k:'bench',x:3.1,z:-5.4,yaw:PI/2,w:1.2},lantern(-1.6,-8,2.6,1.2),lantern(1.6,-8,2.6,1.2),{k:'wallscroll',x:-2.4,z:-4.66},{k:'wallscroll',x:2.4,z:-4.66},
    // receiving
    {k:'rug',x:-7.2,z:-7,w:4,d:2.8},{k:'lowtable',x:-7.2,z:-7},{k:'chair',x:-8.6,z:-7,yaw:-PI/2},{k:'chair',x:-5.8,z:-7,yaw:PI/2},{k:'screen',x:-7.2,z:-9,yaw:PI,w:2.8},{k:'wallscroll',x:-10.34,z:-7,yaw:-PI/2},{k:'wallscroll',x:-9.6,z:-4.66},{k:'wallscroll',x:-5.4,z:-4.66},lantern(-7.2,-7,2.5,0.8),{k:'thing',t:'flowerjar',x:-10,z:-5,y:0},
    // the ambassador's desk
    {k:'desk',x:7.4,z:-6.8,yaw:0},{k:'chair',x:7.4,z:-5.9},{k:'scrollrack',x:10.15,z:-7,yaw:PI/2},{k:'shelf',x:8.6,z:-9.15,yaw:PI,w:1.6},{k:'wallscroll',x:5,z:-4.66},{k:'wallscroll',x:10,z:-4.66},{k:'thing',t:'inkwell',x:7.8,z:-6.8,y:0.79},{k:'thing',t:'brush',x:7,z:-6.7,y:0.79},{k:'bamboo',x:4.6,z:-8.8},lantern(5.6,-6,2.5,0.8),
    // tea
    {k:'rug',x:-7.5,z:0,w:3.6,d:2.8,c:[0.05,0.10,0.07]},{k:'lowtable',x:-7.5,z:0},...[[-7.5,-1,0],[-7.5,1,1],[-8.7,0,2],[-6.3,0,3]].map(([x,z,i])=>({k:'cushion',x,z,c:i&1?[0.22,0.02,0.03]:[0.20,0.14,0.03]})),{k:'lowtable',x:-7.5,z:5},...[[-7.5,4],[-7.5,6]].map(([x,z])=>({k:'cushion',x,z})),{k:'screen',x:-7.5,z:2.8,w:3},{k:'screen',x:-9.8,z:7.6,yaw:-PI/2,w:2.4},{k:'brazier',x:-9.6,z:-3},{k:'shelf',x:-7.5,z:9.15,w:2.4},{k:'wallscroll',x:-10.34,z:-1.6,yaw:-PI/2},{k:'wallscroll',x:-10.34,z:3.4,yaw:-PI/2},{k:'bamboo',x:-5.4,z:8.8},lantern(-7.5,0,2.4,0.8),lantern(-7.5,5,2.4,0.8),{k:'thing',t:'kettle',x:-9,z:9.1,y:0.69},
    // scrolls
    ...[-1.8,3.4,5.8].map(z=>({k:'scrollrack',x:10.15,z,yaw:PI/2,w:2})),{k:'scrollrack',x:7.5,z:9.15,w:3},{k:'table',x:7.4,z:2,yaw:PI/2,w:2.6},{k:'stool',x:6.4,z:2.6},{k:'stool',x:8.4,z:1.4},{k:'thing',t:'scrolls',x:7.4,z:1.4,y:0.83},{k:'thing',t:'openbook',x:7.4,z:2.6,y:0.83},{k:'thing',t:'oillamp',x:7.4,z:3.1,y:0.83},{k:'screen',x:7.5,z:6,w:2.8},{k:'wallscroll',x:5.6,z:9.34},lantern(7.4,2,2.4,0.8),
    // the hall at the head of the court
    {k:'rug',x:0,z:7.6,w:4,d:2.6},{k:'screen',x:0,z:9,w:3.6},{k:'chair',x:0,z:8.2},{k:'cushion',x:-1.6,z:7},{k:'cushion',x:1.6,z:7},{k:'lowtable',x:0,z:6.9,w:1},{k:'bamboo',x:-2.9,z:9},{k:'bamboo',x:2.9,z:9},lantern(-2,7,2.8,1),lantern(2,7,2.8,1),
    // the court
    {k:'pond',x:-1.4,z:-0.4,w:3,d:2.8,out:true},{k:'bamboo',x:3.2,z:-3.2,out:true},{k:'bamboo',x:-3.2,z:-3.2,out:true},{k:'bamboo',x:3.2,z:4,out:true},{k:'bench',x:2.6,z:-1,yaw:PI/2,w:1.6,out:true},{k:'herbs',x:0,z:0,out:true,solid:false}].filter(i=>i.k!=='herbs'),
  spots:[
    n('stand',2,-6.8,-0.3,{chance:ON,as:{people:'nandooran',body:'robe'}}),
    n('sit',-8.6,-7,-PI/2,{as:{people:'nandooran',body:'robe'},chance:ON}),n('sit',-5.8,-7,PI/2,{who:'scholar',as:null}),
    n('sit',7.4,-5.9,0,{chance:ON,as:{people:'nandooran',body:'robe'}}),
    n('floor',-7.5,-1,PI),n('floor',-7.5,1,0),n('floor',-7.5,6,0),n('stand',-9,7,0.5),
    n('sit',6.4,2.6,-PI/2,{as:{people:'nandooran',body:'robe'}}),n('read',8.8,4.6,-PI/2),
    n('sit',0,8.2,0,{chance:[0.9,0.8,0.1,0.5,0.6,0.9]}),
    n('stand',1,2.6,0.6,{out:true}),n('sweep',-2.4,3,-0.4,{out:true}),
    {act:'guard',x:-2.4,z:-10.6,yaw:0,who:'guard',out:true,as:{people:'nandooran'}},{act:'guard',x:2.4,z:-10.6,yaw:0,who:'guard',out:true,as:{people:'nandooran'}}],
  lamps:[[0,2.6,-7,1.2,1],[-7.2,2.5,-7,1.1,1],[7.4,2.5,-6.5,1.1,1],[-7.5,2.4,0,1,1],[-7.5,2.4,5,0.8,1],[7.4,2.4,2,1.1,1],[0,2.8,7.5,1.1,1]],
  exterior(X,lod){
    const k=X.k,B=X.B;
    upturned(X,-11,-4.6,-10,-4,4.4,1.3);upturned(X,4.6,11,-10,-4,4.4,1.3);upturned(X,-4.6,4.6,-10.1,-4,5.5,1.7);
    for(const s of [-1,1]){k.push({x:s*7.5,z:3,yaw:PI/2});upturned(X,-7.2,7.2,-3.5,3.5,4.2,1.2);k.pop()}
    upturned(X,-4.2,4.2,5,10,5,1.5);
    if(lod>1)return;
    // the moon door: a ring of stone and the corners of the opening filled round
    for(const [z,f] of [[-9.98,-1],[-4.02,1]]){
      const cy=1.45,R=1.42;X.stone(0.98);
      for(const s of [-1,1])for(const t of [-1,1]){const cx=s*1.2,yc=t>0?2.8:0;if(t<0)continue;const P=[];for(let i=0;i<=8;i++){const a=(t>0?0:0)+i/8*PI/2;P.push([s*Math.sin(a)*1.2,cy+Math.cos(a)*1.35,z])}for(let i=0;i<8;i++){k.tri([cx,yc,z],P[i],P[i+1]);k.tri([cx,yc,z],P[i+1],P[i])}}
      const Q=[];for(let i=0;i<=40;i++){const a=i/40*PI*2;Q.push([Math.sin(a)*R,Math.max(0.02,cy+Math.cos(a)*R),z+f*0.05])}k.mat(1,{color:[0.12,0.13,0.12],seed:0.4});k.tube(Q,0.14,{seg:6,caps:false})}
    for(const x of [-3.5,3.5,-10.8,10.8]){B.paint(RED).cyl(x,-0.3,-10.25,0.16,0.15,x*x<20?5:4.2,10)}
    plaque(X,0,3.85,-10.05,'knot',0.55);
    if(!lod){for(const x of [-2.4,2.4]){B.glow([1,0.30,0.08]).ball(x,2.9,-10.45,0.26,0.32,0.26,12,8);B.paint(RED).cyl(x,3.18,-10.45,0.12,0.12,0.07,8).cyl(x,2.53,-10.45,0.12,0.12,0.07,8);B.iron().rod([[x,3.2,-10.45],[x,3.6,-10]],0.012,4)}
      for(const x of [-7.3,7.3]){B.paint(RED).box(x-2.6,0.55,-10.04,x+2.6,0.7,-10).box(x-2.6,2.95,-10.04,x+2.6,3.08,-10)}}
  },
};
