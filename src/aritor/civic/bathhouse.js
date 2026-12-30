// The bathhouse: in under a tiled arch, the changing room to one side and the rubbing tables to the other, then the warm hall with its great
// pool under a dome pierced with little panes, the hot room west of it, the cold one east, a steam room behind, and out of the bathers'
// sight the furnace that heats it all. One wades in anywhere: the pools are a step deep. Everyone wears a linen shift or a wrap.
import {kit} from '../../assets/aritor-civic-kit.js';
import {bathKit} from '../../assets/aritor-bath-kit.js';
import {sacredKit} from '../../assets/aritor-temple-kit.js';
import {nimroot} from '../nimroot.js';
const PI=Math.PI,OUT={l:[-1,0],r:[1,0],b:[0,1],f:[0,-1]};
const ROSE=[0.58,0.36,0.24],HONEY=[0.62,0.50,0.32],COOL=[0.42,0.50,0.48],LIME=[0.62,0.55,0.42];
const DAY=[0.9,0.6,0,0.5,0.9,1],SOME=[0.7,0.4,0,0.3,0.5,0.7],FEW=[0.4,0.3,0,0.15,0.35,0.5],WORK=[1,0.8,0.3,0.7,1,1];
const door=(x,z,axis,w,h,t,o)=>({x,z,axis,w,h,t,arch:true,...o});
const pane=(side,x,z,h,sill,o)=>({pane:o?.cool?'plain2':'plain',x,z,axis:side==='l'||side==='r'?'z':'x',w:h*0.5,sill,head:sill+h,t:0.6,out:OUT[side],...o});
const S=(act,x,z,yaw,who,chance,o)=>({act,x,z,yaw,who,chance,...o});
// a bather: m or f. In the water they stand on its bed, or sit on the rim with their feet in
const B=(act,x,z,yaw,sex,chance,o)=>S(act,x,z,yaw,sex==='m'?'townsman':'townswoman',chance,{as:{role:'bather',body:sex==='m'?'robe':'gown'},...o}),WET={y:-0.5};
// glazed tiles along a wall: n s w e, from a to b
const tiles=(side,at,a,b,o)=>({k:'dado',w:b-a,yaw:{n:PI,s:0,w:-PI/2,e:PI/2}[side],...(side==='n'||side==='s'?{x:(a+b)/2,z:at+(side==='n'?0.03:-0.03)}:{z:(a+b)/2,x:at+(side==='w'?0.03:-0.03)}),...o});
const ledge=(x,z,yaw,w,o)=>({k:'ledge',x,z,yaw,w,...o}),lamp=(x,z,y,drop,s=1)=>({k:'pierced',x,z,y,drop,s});
const POOLS=[
  {x0:-3.2,x1:3.2,z0:-1.2,z1:5.2,color:[0.07,0.34,0.34],bed:[0.14,0.40,0.38],steam:0.35},
  {x0:-14.1,x1:-9.4,z0:-0.4,z1:4.2,color:[0.10,0.32,0.28],bed:[0.36,0.30,0.18],band:[0.42,0.14,0.06],steam:1.3},
  {x0:9.5,x1:14.3,z0:-2.6,z1:4.2,color:[0.04,0.24,0.36],bed:[0.08,0.24,0.38],band:[0.58,0.52,0.40]}];
// nimroot: its seed rests in the quiet room, neither near the furnace nor the cold pool; from there it goes over the doors to every spout
const Y=2.65,T=[9.2,Y,6.7],down=(x,z)=>[[x,Y,z],[x,1.98,z]],NIM={seed:{x:9.2,z:6.8,yaw:PI,s:1.15},runs:[{from:'seed',use:'graft',r:0.06,pts:[[9.2,1.22,6.7],T]},
  {from:'graft',use:'spout',r:0.055,pts:[T,[9.2,Y,5.3],[7.7,Y,5.3],[7.7,Y,-3.915],...down(11.9,-3.915)]},
  {from:'graft',use:'spout',r:0.055,pts:[T,[6.1,Y,6.7],[6.1,Y,7.915],...down(2.6,7.915)]},{from:'graft',use:'spout',r:0.055,pts:[[2.6,Y,7.915],...down(-2.6,7.915)]},
  {from:'graft',use:'spout',r:0.055,pts:[[-2.6,Y,7.915],[-6.1,Y,7.915],[-6.1,Y,4.6],[-7.7,Y,4.6],[-7.7,Y,5.315],...down(-11.2,5.315)]},{from:'graft',use:'spout',pts:[[-6.1,Y,4.6],[-6.1,Y,-3.9],[-2.4,Y,-3.9],...down(-2.4,-5.325)]}]};
export default nimroot({
  id:'bathhouse',hang:[[3.6,4.3,-12.6,'bathhouse']],name:'Bathhouse',size:[32.4,27],stone:[0.50,0.40,0.27],
  blocks:[{x0:-16,x1:16,z0:-12.6,z1:-4.6,h:5.2,roof:'flat'},{x0:-7,x1:7,z0:-4.6,z1:8.6,h:5.6,roof:'flat',eye:{x:0,z:2,r:6.4}},
    {x0:-16,x1:-7,z0:-4.6,z1:6,h:5.0,roof:'flat'},{x0:7,x1:16,z0:-4.6,z1:6,h:5.0,roof:'flat'},{x0:-16,x1:-7,z0:6,z1:12.8,h:4.4,roof:'flat'},{x0:7,x1:16,z0:6,z1:12.8,h:4.4,roof:'flat'},{x0:-7,x1:7,z0:8.6,z1:12.8,h:4.4,roof:'flat'}],
  rooms:[
    {id:'warm hall',x0:-6.2,x1:6.2,z0:-4,z1:8,h:4.4,drum:0.6,dome:3.6,paint:'bare',bare:{mat:0,color:[0.60,0.47,0.31]},eye:{r:0.85,pane:'plain'},floor:'marble',pave:[0.56,0.49,0.38],see:'none',wall:HONEY,wmat:0,still:true},
    {id:'entrance',x0:-3.6,x1:3.6,z0:-12,z1:-5.2,h:3.6,dome:0.9,floor:'marble',pave:[0.56,0.49,0.38],see:'front',wall:LIME,wmat:0},
    {id:'changing room',x0:-15.4,x1:-4.2,z0:-12,z1:-5.2,h:3.0,vault:1.7,verse:false,bare:{mat:0,color:[0.58,0.47,0.32]},floor:'marble',pave:[0.50,0.42,0.31],see:'front',wall:HONEY,wmat:0},
    {id:'rubbing room',x0:4.2,x1:15.4,z0:-12,z1:-5.2,h:3.0,vault:1.7,verse:false,bare:{mat:0,color:[0.58,0.42,0.29]},floor:'marble',pave:[0.50,0.42,0.31],see:'front',wall:ROSE,wmat:0},
    {id:'hot room',x0:-15.4,x1:-7.6,z0:-4,z1:5.4,h:2.9,vault:1.9,verse:false,bare:{mat:0,color:[0.56,0.34,0.21]},floor:'marble',pave:[0.52,0.40,0.28],see:'none',wall:ROSE,wmat:0,still:true},
    {id:'cold room',x0:7.6,x1:15.4,z0:-4,z1:5.4,h:2.9,vault:1.9,verse:false,bare:{mat:0,color:[0.46,0.52,0.50]},floor:'marble',pave:[0.50,0.51,0.47],see:'none',wall:COOL,wmat:0,still:true},
    {id:'steam room',x0:-3.4,x1:3.4,z0:9.2,z1:12.2,h:2.5,vault:1.3,verse:false,bare:{mat:0,color:[0.50,0.31,0.20]},floor:'marble',pave:[0.46,0.37,0.27],see:'none',wall:ROSE,wmat:0,still:true},
    {id:'furnace',x0:-15.4,x1:-7.6,z0:6.6,z1:12.2,h:3.7,floor:'flag',see:'none',wall:[0.24,0.14,0.09]},
    {id:'quiet room',x0:7.6,x1:15.4,z0:6.6,z1:12.2,h:3.2,floor:'plank',see:'front',wall:[0.50,0.42,0.28]}],
  doors:[door(0,-12.3,'x',2.4,3.2,0.6,{out:[0,-1]}),door(0,-4.6,'x',2.2,2.9,1.2),door(-3.9,-8.6,'z',1.6,2.5,0.6),door(3.9,-8.6,'z',1.6,2.5,0.6),
    door(-6.9,1,'z',1.6,2.4,1.4),door(6.9,1,'z',1.6,2.4,1.4),door(0,8.6,'x',1.4,2.3,1.2),{x:-13.9,z:6,axis:'x',w:1.1,h:2.1,t:1.2},{x:11.4,z:6,axis:'x',w:1.4,h:2.3,t:1.2}],
  windows:[pane('l',-15.7,-10.6,1.5,1.4),pane('l',-15.7,-6.8,1.5,1.4),pane('r',15.7,-10.6,1.5,1.4),pane('r',15.7,-6.8,1.5,1.4),pane('l',-15.7,-2.4,1.2,1.75),pane('l',-15.7,2.4,1.2,1.75),pane('r',15.7,-2.4,1.2,1.75,{cool:true}),pane('r',15.7,2.4,1.2,1.75,{cool:true}),pane('r',15.7,9.4,1.4,1.2)],
  skylights:[{x:0,z:2,y:8.6,r:0.85,pane:'plain'},{x:-11.75,z:1.9,y:4.8,r:0.55,pane:'plain'},{x:11.9,z:0.8,y:4.8,r:0.6,pane:'plain2'}],
  pools:POOLS,steams:[{x0:-3,x1:3,z0:9.4,z1:12,y:0.3,steam:1.5}],
  words:{servant:{role:'a bath attendant',work:'I carry towels, mind the lamps and keep the floors dry, or dry enough.',lines:['Warm pool, hot pool, cold pool. In that order, and slowly.','Every drop you sit in came through the nimroot. It is clean before it ever meets the stone.','The nimroot seed sleeps in the quiet room. Too near the furnace and it would die, too near the cold pool and it would sulk.','People ask what the spike in the seed is for. It tells the root to stay the size it is.','Mind the wet stone by the arch.']},
    fire:{role:'the stoker here',work:'I feed the furnace, so that everybody else can sit in warm water.',lines:['Two loads by noon, two more by dusk.','They keep the nimroot seed well away from me. Too much heat and it dies.','Warm in winter, this job. Warm in summer, too.']},
    bench:{lines:['I come for the heat and stay for the talk.','The cold pool first, my mother said. My mother was wrong.','Sweet, this water. That is the nimroot.','One more minute. I said that a while ago.','Nobody looks important in a linen wrap. I find that restful.']}},
  furniture:{...kit('thing','rug','washstand','bookcase','cushion'),...bathKit('dado','mosaic','spout','hotstone','ledge','massage','oils','niches','towels','boiler','woodpile','jars','leavings','pierced','stars'),...sacredKit('pillar','posy')},
  items:[
    // the way in: a sun in little stones, the keeper's desk, a fountain to rinse one's hands
    {k:'mosaic',t:'sun',x:0,z:-8.6,w:4.4,d:4.4,s:0.075},{k:'desk',x:2.6,z:-10.6,yaw:PI,w:1.4},{k:'towels',x:-2.7,z:-11.6,yaw:PI,w:1.3},{k:'spout',x:-2.4,z:-5.5,w:1},{k:'posy',x:2.9,z:-5.7,s:1.8},{k:'posy',x:1.75,z:-5.6},lamp(0,-8.6,3.1,1.2,1.1),
    tiles('w',-3.6,-12,-9.5,{hh:1.36}),tiles('w',-3.6,-7.7,-5.2,{hh:1.36}),tiles('e',3.6,-12,-9.5,{hh:1.36}),tiles('e',3.6,-7.7,-5.2,{hh:1.36}),
    // changing
    {k:'niches',x:-12.1,z:-5.48,w:5.4},{k:'niches',x:-6.9,z:-5.48,w:3.8},{k:'niches',x:-9.8,z:-11.7,yaw:PI,w:6.2},ledge(-9.8,-8.6,0,3.4),ledge(-9.8,-8.0,PI,3.4),{k:'mosaic',t:'stars',x:-9.8,z:-8.3,w:7.6,d:4,s:0.10},tiles('w',-15.4,-12,-5.2,{hh:1.02,a:'ochre',b:'clay'}),lamp(-12.6,-8.4,3.1,1.4),lamp(-7,-8.4,3.1,1.4),{k:'jars',x:-14.7,z:-11.5,yaw:PI,w:1},{k:'thing',t:'mirror',x:-4.24,z:-6.4,yaw:PI/2,y:1.6},{k:'leavings',x:-8.8,z:-7.3},{k:'posy',x:-14.9,z:-5.7},
    // the tables
    ...[6.4,9.0,11.6].map((x,i)=>({k:'massage',x,z:-6.7,yaw:0,c:[[0.30,0.12,0.06],[0.08,0.17,0.17],[0.30,0.20,0.08]][i]})),{k:'oils',x:7.6,z:-11.6,yaw:PI,w:2.2},{k:'oils',x:11.6,z:-11.6,yaw:PI,w:1.6},{k:'towels',x:14.9,z:-8.7,yaw:PI/2,w:1.6},{k:'jars',x:14.2,z:-5.6,w:1.5},{k:'mosaic',t:'checks',x:9.4,z:-9.6,w:8,d:2.0,s:0.11},ledge(5.4,-11.6,PI,1.6),
    tiles('s',-5.2,4.2,15.4,{hh:1.36,a:'clay',b:'ochre'}),tiles('n',-12,4.2,15.4,{hh:1.36,a:'clay',b:'ochre'}),lamp(7.6,-8.8,3.1,1.4),lamp(12,-8.8,3.1,1.4),
    // the warm hall: columns, benches in the corners, a frieze of tiles, the panes of the dome
    {k:'stars',x:0,z:2,rx:6.2,rz:6,base:5.0,rise:3.6,t:'plain2'},...[-4.75,4.75].flatMap(x=>[-2.7,6.7].map(z=>({k:'pillar',x,z,hh:4.4,r:0.3,order:'corinthian',m:[0.60,0.55,0.46]}))),
    tiles('n',-4,-6.2,-1.35),tiles('n',-4,1.35,6.2),tiles('s',8,-6.2,-0.95),tiles('s',8,0.95,6.2),tiles('w',-6.2,-4,0),tiles('w',-6.2,2,8),tiles('e',6.2,-4,0),tiles('e',6.2,2,8),
    ledge(-5.85,4.6,-PI/2,3),ledge(5.85,4.6,PI/2,3),ledge(-3.0,-3.62,PI,2.2),ledge(3.0,-3.62,PI,2.2),{k:'mosaic',t:'sea',x:0,z:-2.72,w:5.6,d:1.7,s:0.07},{k:'mosaic',t:'checks',x:0,z:6.6,w:6.6,d:1.6,s:0.1},{k:'mosaic',t:'checks',x:-4.65,z:2,w:1.9,d:7,s:0.1},{k:'mosaic',t:'checks',x:4.65,z:2,w:1.9,d:7,s:0.1},
    {k:'spout',x:-2.6,z:7.72},{k:'spout',x:2.6,z:7.72},{k:'leavings',x:3.9,z:-0.6,yaw:PI/2},{k:'leavings',x:-3.95,z:3.6,yaw:-PI/2},...[[-4.6,0.4],[4.6,3.6]].map(([x,z])=>lamp(x,z,2.7,3.4,1.1)),lamp(0,2,4.0,4.2,1.5),
    // hot
    tiles('n',-4,-15.4,-7.6,{a:'clay',b:'ochre'}),tiles('s',5.4,-13.3,-7.6,{a:'clay',b:'ochre'}),tiles('w',-15.4,-4,5.4,{a:'clay',b:'ochre'}),tiles('e',-7.6,-4,0,{a:'clay',b:'ochre'}),tiles('e',-7.6,2,5.4,{a:'clay',b:'ochre'}),
    {k:'mosaic',t:'stars',x:-11.6,z:-2.3,w:6.4,d:2.6,s:0.10},ledge(-11.8,-3.62,PI,4.4,{a:'clay'}),{k:'spout',x:-11.2,z:5.14},lamp(-9,-2.4,3.0,1.4),lamp(-13.6,-2.2,3.0,1.4),{k:'leavings',x:-9.0,z:-0.9},{k:'candles',x:-8.0,z:4.9,yaw:0.7},
    // cold
    tiles('n',-4,7.6,15.4,{a:'blue',b:'sea'}),tiles('s',5.4,7.6,10.6,{a:'blue',b:'sea'}),tiles('s',5.4,12.2,15.4,{a:'blue',b:'sea'}),tiles('e',15.4,-4,5.4,{a:'blue',b:'sea'}),tiles('w',7.6,-4,0,{a:'blue',b:'sea'}),tiles('w',7.6,2,5.4,{a:'blue',b:'sea'}),
    {k:'spout',x:11.9,z:-3.74,yaw:PI},{k:'mosaic',t:'checks',x:8.55,z:0.7,w:1.4,d:7.6,s:0.1},lamp(8.7,-2.6,3.0,1.4),lamp(12,4.8,2.9,1.6),{k:'posy',x:8.0,z:-3.6,s:1.7},{k:'posy',x:14.9,z:4.9,s:1.7},{k:'towels',x:14.2,z:5.1,w:0.9},
    // steam
    {k:'hotstone',x:0,z:11.15,w:1.6,d:1.6},ledge(-2.55,11.9,0,1.5,{a:'clay'}),ledge(2.55,11.9,0,1.5,{a:'clay'}),lamp(-2.3,10.3,2.5,1.1,0.8),tiles('w',-3.4,9.2,12.2,{hh:1.36,a:'clay',b:'ochre'}),tiles('e',3.4,9.2,12.2,{hh:1.36,a:'clay',b:'ochre'}),
    // the furnace
    {k:'boiler',x:-10.6,z:11.1,w:3.6,d:2.1},{k:'woodpile',x:-14.9,z:10.2,yaw:-PI/2,w:3},{k:'woodpile',x:-8.0,z:7.9,yaw:PI/2,w:1.8},{k:'thing',t:'firewood',x:-12.8,z:9.0,y:0},{k:'bucket',x:-13,z:11.6},{k:'thing',t:'broom',x:-7.75,z:9.4,yaw:PI/2,y:0},{k:'barrel',x:-10.4,z:7.1},{k:'stool',x:-9.4,z:7.6,yaw:0.4},{k:'torch',x:-11.7,z:6.68,yaw:PI},
    // to lie down after
    ...[8.7,10.4].map(x=>({k:'cot',x,z:11.1})),{k:'rug',x:10.8,z:8.6,w:4,d:2.2,c:[0.05,0.13,0.14]},{k:'table',x:13.6,z:11.4,w:1.6},{k:'chair',x:13.6,z:10.4,yaw:PI},{k:'bench',x:14.9,z:8.9,yaw:PI/2,w:2},{k:'thing',t:'fruitbowl',x:13.3,z:11.4,y:0.8},{k:'thing',t:'jug',x:14,z:11.4,y:0.8},{k:'posy',x:8.0,z:7.0,s:1.8},{k:'thing',t:'painting',x:7.66,z:9.4,yaw:-PI/2,y:1.9}],
  perches:[...[-1.8,0.2,2.2].map(x=>({x,z:-1.42,yaw:PI,y:-0.5,seat:0.5})),{x:-3.42,z:0.2,yaw:-PI/2,y:-0.5,seat:0.5},{x:3.42,z:2.0,yaw:PI/2,y:-0.5,seat:0.5},{x:-9.18,z:0.8,yaw:PI/2,y:-0.5,seat:0.5},{x:9.28,z:3.2,yaw:-PI/2,y:-0.5,seat:0.5}],
  spots:[S('stand',2.6,-11.45,PI,'keeper',WORK,{say:'servant'}),S('stand',-1.4,-11.0,0.6,'servant',DAY),
    B('stand',-7.4,-9.9,PI-0.4,'m',FEW),B('sit',-9.0,-8.68,0,'f',SOME),B('sit',-11.0,-7.92,PI,'m',SOME),S('sweep',-13.4,-9.4,1,'servant',FEW),
    S('keep',9.95,-6.7,PI/2,'servant',DAY),B('lie',9.0,-6.7,0,'m',SOME,{y:0.22}),B('sit',5.4,-11.55,PI,'f',SOME),B('talk',13.2,-9.4,1.2,'f',FEW),
    // round the warm pool, and in it
    B('sit',-3.42,2.2,-PI/2,'f',DAY,WET),B('sit',-3.42,3.3,-PI/2,'f',SOME,WET),B('sit',3.42,0.4,PI/2,'m',DAY,WET),B('sit',1.2,5.42,0,'m',SOME,WET),B('talk',1.6,1.6,PI/2,'m',DAY,WET),B('talk',0.5,1.7,-PI/2,'f',DAY,WET),B('stand',-1.2,3.9,2.4,'m',FEW,WET),
    B('sit',5.8,4.6,PI/2,'m',SOME),B('sit',-3.0,-3.58,PI,'f',FEW),
    B('sit',-9.18,2.6,PI/2,'m',DAY,WET),B('sit',-14.32,1.2,-PI/2,'m',SOME,WET),B('stand',-11.6,1.9,0.8,'f',SOME,WET),B('sit',-10.8,-3.58,PI,'f',SOME),
    B('stand',12.2,1.4,PI,'m',SOME,WET),B('sit',9.28,1.6,-PI/2,'f',DAY,WET),B('sit',-2.6,11.86,0,'m',SOME),B('sit',2.6,11.86,0,'m',FEW),
    S('load',-10.0,9.1,PI,'porter',WORK,{y:0,say:'fire'}),S('sit',-9.4,7.6,0.4,'porter',FEW,{say:'fire'}),B('lie',8.7,11.1,0,'f',FEW,{y:0.02}),B('sit',14.9,8.9,PI/2,'m',SOME)],
  lamps:[[0,3.0,-8.6,1.5],[-12.6,3.0,-8.4,1.2],[-7,3.0,-8.4,1.2],[7.6,3.0,-8.8,1.2],[12,3.0,-8.8,1.2],[0,3.9,2,2.4],[-4.6,2.6,0.4,1.0],[4.6,2.6,3.6,1.0],[-11.3,2.8,-2.3,1.7],[8.7,2.9,-2.6,1.4],[-10.6,0.7,9.8,2.2,1],[-2.3,2.4,10.3,0.9],[11,2.8,9.4,0.8]],
  *exterior(X,lod){
    const {k,B}=X,C=[0.57,0.46,0.31],plaster=(q=1)=>k.mat(0,{color:C.map(v=>v*q),seed:0.42}),TEAL=[0.055,0.19,0.18];
    // vaulted roofs of the wings: long low barrels, plastered, a rib at each end
    const barrel=function*(x0,x1,z0,z1,y,rise,along){const n=lod?6:14,P=i=>{const a=Math.PI*(1-i/n);return [Math.cos(a),Math.sin(a)*rise]};plaster(0.96);
      for(let i=0;i<n;i++){const [a,ya]=P(i),[c,yc]=P(i+1),m=along?(x0+x1)/2:(z0+z1)/2,h=along?(x1-x0)/2:(z1-z0)/2;
        if(along)k.quad([m+a*h,y+ya,z1],[m+c*h,y+yc,z1],[m+c*h,y+yc,z0],[m+a*h,y+ya,z0]);else k.quad([x0,y+ya,m+a*h],[x0,y+yc,m+c*h],[x1,y+yc,m+c*h],[x1,y+ya,m+a*h])}
      const E=(q,dir)=>k.poly(Array.from({length:n+1},(_,i)=>{const [a,h]=P(i);return along?[(x0+x1)/2+a*(x1-x0)/2,y+h,q]:[q,y+h,(z0+z1)/2+a*(z1-z0)/2]}),along?[0,0,dir]:[dir,0,0]);
      if(along){E(z0,-1);E(z1,1)}else{E(x0,-1);E(x1,1)}
      if(!lod){X.stone(1.2);for(const q of along?[z0,(z0+z1)/2,z1]:[x0,(x0+x1)/2,x1])k.tube(Array.from({length:n+1},(_,i)=>{const [a,h]=P(i);return along?[(x0+x1)/2+a*(x1-x0)/2,y+h,q]:[q,y+h,(z0+z1)/2+a*(z1-z0)/2]}),0.13,{seg:5})}yield};
    yield*barrel(-15.6,-7.4,-4.2,5.7,5.1,1.7,true);yield*barrel(7.4,15.6,-4.2,5.7,5.1,1.7,true);yield*barrel(-15.6,-4,-12.2,-5,5.3,1.3,false);yield*barrel(4,15.6,-12.2,-5,5.3,1.3,false);
    // the great dome on its drum, studded with glass; small ones over the entrance and the steam
    const n=lod?16:40;plaster(1.05);k.cyl(0,5.6,2,6.85,6.75,0.9,n,{caps:false});X.stone(1.2);k.cyl(0,6.45,2,7.0,7.0,0.2,n);yield;X.dome(0,6.6,2,6.75,3.7,11,[0.15,0.27,0.25]);yield;X.dome(0,5.3,-8.6,2.9,1.7,11,[0.15,0.27,0.25]);X.dome(0,4.5,10.7,1.9,1.4,11,[0.15,0.27,0.25]);
    if(lod<2){for(const [q,m,r] of [[0.36,6,0.2],[0.60,10,0.18],[0.82,14,0.15]])for(let i=0;i<m;i++){const a=(i+(m%4)*0.25)/m*PI*2,x=Math.cos(a)*q*6.75,z=2+Math.sin(a)*q*6.75,y=6.62+Math.sqrt(1-q*q)*3.7;k.mat(8,{color:[0.55,0.36,0.14],seed:0.4,y:-0.5});k.sphere(x,y,z,r,r*0.7,r,{seg:lod?5:8,rings:lod?3:5})}yield}
    // the stack over the furnace, sooty at the lip
    X.stone(0.75);k.cyl(-10.6,4.3,11.3,0.95,0.62,6.6,lod?8:14,{caps:false});X.stone(1.0);k.cyl(-10.6,10.8,11.3,0.78,0.78,0.35,lod?8:14);k.mat(15,{color:[0.02,0.018,0.016]});k.disc(-10.6,11.16,11.3,0.6,10);
    // the front: a tall tiled arch standing forward of the wall
    X.stone(1.12);for(const s of [-1,1])k.box(s*2.6-0.75,-0.8,-13.15,s*2.6+0.75,5.9,-12.5);k.box(-3.35,4.9,-13.15,3.35,6.7,-12.5);X.stone(1.28);k.box(-3.6,6.7,-13.3,3.6,6.98,-12.4);yield;
    if(lod>1)return;
    X.arch(0,5.0,-13.12,4.0,1.7);
    if(lod){k.mat(15,{color:TEAL});k.box(-3.2,5.15,-13.2,3.2,6.5,-13.15);return}
    // its face in glazed tiles, and a band of them along the wall
    const T=[[0.05,0.24,0.24],[0.035,0.16,0.20],[0.56,0.50,0.38],[0.50,0.30,0.07]],tile=(x,y,z,w,h,c)=>{B.paint(c.map(v=>v*(0.78+B.R()*0.4)),0.8);k.quad([x+w-0.012,y+0.012,z],[x+0.012,y+0.012,z],[x+0.012,y+h-0.012,z],[x+w-0.012,y+h-0.012,z])};
    for(const s of [-1,1])for(let j=0;j<21;j++)for(let i=0;i<4;i++){const e=i===0||i===3||j===20;tile(s*2.6-0.52+i*0.26,0.35+j*0.26,-13.165,0.26,0.26,e?T[1]:(i+j)&1?T[0]:T[2])}yield;
    for(let i=0;i<24;i++)for(let j=0;j<5;j++){if(Math.abs(i-11.5)<4.2&&j<5&&Math.hypot(i-11.5,(j-2)*0.4)<4.2)continue;tile(-3.12+i*0.26,5.2+j*0.26,-13.165,0.26,0.26,j===0||j===4?T[1]:(i+j)%3===0?T[3]:(i+j)&1?T[0]:T[2])}
    X.stone(1.3);B.m(1,[0.56,0.48,0.34]).box(-1.02,5.15,-13.24,1.02,6.55,-13.15);wavesign(X,0,5.86,-13.28);yield;
    for(let i=0;i<46;i++)for(const s of [-1,1]){const x=s>0?3.75+i*0.26:-3.75-(i+1)*0.26;for(let j=0;j<2;j++)tile(x,3.7+j*0.26,-12.63,0.26,0.26,(i+j)&1?T[0]:T[2])}yield;
    // blind arches down the front, a bench and tubs of green under them, lanterns by the door
    for(const s of [-1,1])for(const x of [6.2,9.8,13.4]){X.arch(s*x,3.3,-12.6,2.3,1.0);B.paint(T[1],0.7);k.box(s*x-1.05,0.6,-12.62,s*x+1.05,2.35,-12.6,{faces:'n'});B.m(15,[0.33,0.14,0.07]).turned(s*(x+1.75),-0.1,-12.98,[[0.18,0],[0.30,0.3],[0.27,0.52],[0.31,0.56],[0.24,0.55]],12);for(let i=0;i<9;i++)B.m(10,[0.05,0.11,0.025]).ball(s*(x+1.75)+(B.R()-0.5)*0.4,0.62+B.R()*0.55,-12.98+(B.R()-0.5)*0.35,0.17,0.15,0.17,7,5)}
    X.lantern(-1.75,3.3,-13.3);X.lantern(1.75,3.3,-13.3);yield;
  },
},NIM);
// a carved wave over the door, in place of lettering
function wavesign(X,x,y,z){const {B}=X;B.m(5,[0.72,0.55,0.20]);for(let j=0;j<3;j++)B.k.tube(Array.from({length:22},(_,i)=>[x-0.78+i*0.074,y-0.34+j*0.3+Math.sin(i*0.9+j*1.4)*0.075,z]),0.035,{seg:5});B.ball(x+0.55,y+0.45,z,0.1,0.1,0.03,12,6)}
