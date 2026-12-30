// The Tega School (docs/aritor.md "The Tega School"): "built like an inverted fortress with walls designed to keep things in, not out", a wall ten
// feet high with the buildings built into it, all of them opening on the courtyard. at:'tega' puts it on the ground the plan keeps for it.
//   west: Fayodan's room by the gate, then the barracks, a hall of cells    back: the mess hall, one table down its length, and the kitchen
//   east: the armory, the skizat stable, the sauna    the far corner, out of sight round the end of the mess: the skideram tree and Barna's ground
// The people who matter are arena/school.js's; those here only fill the place, by the hour.
import {skideramTree} from '../../assets/aritor-landmarks.js';
const PI=Math.PI,TAU=PI*2,PLASTER=[0.50,0.44,0.35],STONE=[0.30,0.27,0.22],DARK=[0.215,0.195,0.165],BLACK=[0.030,0.028,0.026],CREAM=[0.52,0.45,0.31],TEGA=[0.085,0.078,0.074];
// chance by the hour: [sunset,dusk,night,eclipse,midday,afternoon]
const TRAIN=[0.5,0,0,0,0.25,1],MEAL=[0.35,1,0,0.5,1,0.1],ASLEEP=[0,0.25,1,0.4,0,0],IDLE=[0.9,0.3,0,0.3,0.4,0.8],ON=[1,1,1,1,1,1];
export const HALL={x:-22.2,z0:-7.4,z1:17.4},N=7,W=(HALL.z1-HALL.z0)/N,AISLE=1.2,BACK=5.2;
// whose cell is where: [side, index]; side 1 is on the left as one walks away from the gate. self: the crawler's
export const CELLS={barna:[1,5],ezonai:[1,4],vandian:[-1,5],twins:[-1,4],teg:[-1,6],sangi:[1,3],self:[1,2]};
// the poles of the courtyard and what stands round them (arena/duel.js runs the chase between them)
export const POLES=[[-6.2,-3.6],[-2.2,-6.0],[2.4,-3.2],[-3.6,0.6],[0.8,2.4],[5.6,1.2],[6.4,-7.0]],ROPE=[1.35,2.9],RING={x:11.2,z:-9.6,r:3.3},WELL={x:-10.6,z:4.2},TREE={x:21.6,z:12.4},CORNER={x:18.4,z:9.4},TABLE={x:-4.2,z:14.3,w:20.8};
export const YARD={x0:-16.2,x1:16.8,z0:-17.2,z1:10.4};
const cells=[],items=[],spots=[],named=new Set(Object.values(CELLS).map(String));
for(const s of [-1,1])for(let i=0;i<N;i++){
  const z=HALL.z0+W*(i+0.5),dz=z-W/2+0.95,hall=s>0&&i===0;   // (the first on the courtyard side is the way in)
  if(i)items.push({k:'partition',x:HALL.x+s*(AISLE+BACK)/2,z:HALL.z0+W*i,w:BACK-AISLE});
  if(hall)continue;
  cells.push({side:s,i,x:HALL.x+s*(AISLE+1.9),z,yaw:s*PI/2,door:{x:HALL.x+s*AISLE,z:dz,w:1.2,axis:'z'},open:true});
  for(const [a,b] of [[HALL.z0+W*i,dz-0.6],[dz+0.6,HALL.z0+W*(i+1)]])if(b-a>0.1)items.push({k:'bars',x:HALL.x+s*AISLE,z:(a+b)/2,yaw:PI/2,w:b-a});
  const mine=String([s,i])===String(CELLS.self),known=named.has(String([s,i]));
  if(known){items.push({k:'cot',x:HALL.x+s*(BACK-1.15),z:z+W/2-0.62,yaw:PI/2},{k:'stool',x:HALL.x+s*(BACK-0.6),z:z-W/2+0.6});if(!mine)items.push({k:'chest',x:HALL.x+s*(BACK-0.5),z:z-0.2,yaw:s*PI/2,w:0.8});}
  else for(const q of [-1,1]){items.push({k:'bunk',x:HALL.x+s*(BACK-1.15),z:z+q*(W/2-0.62),yaw:PI/2});spots.push({act:'lie',x:HALL.x+s*(BACK-1.15),z:z+q*(W/2-0.62),y:0.02,yaw:PI/2,who:'carter',as:{role:'fighter',cloth:TEGA,body:q>0?'fighter':'brute'},chance:ASLEEP})}
  items.push({k:'bucket',x:HALL.x+s*(BACK-0.35),z:z+(known?-W/2+1.3:0)});
}
// the long table: benches down both sides, and who sits there when it is time to eat
export const SPARE=[];   // the seats nobody has of a common day; at the feast they are taken too (arena/school.js)
const SEATS=9,seatX=i=>TABLE.x-TABLE.w/2+1.2+i*(TABLE.w-2.4)/(SEATS-1);
for(let i=0;i<SEATS;i++)for(const s of [-1,1]){items.push({k:'bench',x:seatX(i),z:TABLE.z+s*0.95,yaw:s<0?PI:0,w:2.1});
  for(const q of [-1,1]){const n=i*4+(s>0?2:0)+(q>0?1:0);if(i>=6&&s>0)continue;   // (left for those with names, and for the crawler)
    if(n%3===1)SPARE.push([seatX(i)+q*0.57,TABLE.z+s*0.95,s<0?PI:0]);else spots.push({act:n%5===2?'drink':'sit',x:seatX(i)+q*0.57,z:TABLE.z+s*0.95,yaw:s<0?PI:0,who:'carter',as:{role:'fighter',cloth:TEGA,body:n%4?'fighter':'brute'},chance:MEAL})}}
export const PLACES=[6,7,8].flatMap(i=>[-1,1].map(q=>[seatX(i)+q*0.57,TABLE.z+0.95]));
const F=(act,x,z,yaw,chance,o={})=>({act,x,z,yaw,who:'carter',as:{role:'fighter',cloth:TEGA,body:(Math.round(x*3+z*7)&3)?'fighter':'brute'},chance,out:true,...o});
const FURN={
  pole:{size:[0.44,0.44,2.5],draw(B,it,H){B.wood([0.26,0.17,0.085]).cyl(0,0,0,0.21,0.18,2.5,9);B.wood(H.colors.DARKOAK).cyl(0,2.46,0,0.2,0.12,0.1,9);B.cloth([0.40,0.31,0.18]);for(const y of [0.95,1.02,1.09,1.16])B.ring(0,y,0,0.215,0.03,12,true);
    B.wood([0.36,0.26,0.15]);for(let i=0;i<6;i++){const a=B.R()*TAU,y=1.3+B.R()*0.8;B.at(Math.cos(a)*0.185,y,Math.sin(a)*0.185,0.05,0.03,0.05)}}},
  // a coil of rope left lying; arena/duel.js hides it once somebody has picked it up
  dirt:{size:[1,1,0],draw(B,it){B.paint(it.c||[0.33,0.255,0.165]);const n=44,S=v=>Math.sign(v)*Math.pow(Math.abs(v),it.L>12?0.62:1),P=[],R=it.L/2,Q=it.D/2;for(let i=0;i<n;i++){const a=i/n*TAU,r=0.94+0.05*Math.sin(a*3+it.x)+B.R()*0.03;P.push([S(Math.cos(a))*R*r,0.012,S(Math.sin(a))*Q*r])}B.k.poly(P.reverse(),[0,1,0])}},
  ringstones:{size:[RING.r*2,RING.r*2,0],draw(B,it,H){B.m(H.MAT.STONE,[0.36,0.33,0.28]);for(let i=0;i<30;i++){const a=(i+0.5)/30*TAU;B.k.push({x:Math.cos(a)*RING.r,y:0,z:Math.sin(a)*RING.r,yaw:-a});B.box(-0.13,-0.05,-0.31,0.13,0.10+(i*7%5)*0.012,0.31);B.k.pop()}}},
  // the well over the arispring: a broad curb, wiver set in it, and the frame for the bucket
  well:{size:[3.1,3.1,0.95],draw(B,it,H){const {OAK,DARKOAK}=H.colors;B.m(H.MAT.MARBLE,[0.44,0.41,0.35]).turned(0,0,0,[[1.45,0],[1.5,0.72],[1.62,0.78],[1.62,0.95],[1.12,0.95],[1.12,0.3]],24);B.m(H.MAT.WIVER,[0.24,0.27,0.31]).turned(0,0,0,[[1.13,0.93],[1.13,0.62]],24);
    B.wood(OAK);for(const s of [-1,1])B.at(s*1.34,0.9,0,0.16,1.75,0.16);B.wood(DARKOAK).rod([[-1.5,2.45,0],[1.5,2.45,0]],0.075,7);B.wood(OAK).rod([[1.5,2.45,0],[1.62,2.45,0],[1.62,2.15,0]],0.025,5);B.cloth([0.42,0.33,0.2]).rod([[0.1,2.42,0],[0.1,1.25,0]],0.014,5);B.k.push({x:0.1,y:0.95,z:0});H.draw.bucket(B);B.k.pop();
    B.k.mat(3,{color:[0.30,0.085,0.038],seed:0.4});B.k.gable(-1.75,-0.85,1.75,0.85,2.6,0.62,{over:0.2})}},
  longtable:{size:[TABLE.w,1.15,0.9],draw(B,it,H){const h=0.76,L=TABLE.w,{OAK,DARKOAK}=H.colors;B.wood(OAK);for(const z of [-0.38,0,0.38])B.box(-L/2,h,z-0.185,L/2,h+0.075,z+0.185);B.wood(DARKOAK);for(let x=-L/2+0.6;x<L/2;x+=2.45){for(const s of [-1,1])B.at(x,0,s*0.42,0.13,h,0.13);B.at(x,0.62,0,0.12,0.1,1.0)}B.box(-L/2+0.6,0.2,-0.05,L/2-0.6,0.28,0.05);
    for(let x=-L/2+0.35;x<L/2-0.2;x+=0.42){const q=B.R(),z=(B.R()-0.5)*0.8;if(q<0.28)H.tankard(B,x,h+0.075,z);else if(q<0.86)H.thing(B,['bowl','plate','jug','loaf','board','mug','bowl'][B.R()*7|0],B.R,x,h+0.075,z)}}},
  saunastove:{size:[1.5,1.2,1.3],draw(B,it,H){B.m(H.MAT.STONE,[0.24,0.21,0.18]).at(0,0,0,1.5,0.85,1.2);B.paint([0.01,0.008,0.007],0.2).at(0,0.12,-0.6,0.6,0.45,0.03);B.glow([1,0.36,0.06]).ball(0,0.24,-0.57,0.22,0.1,0.05,8,5);B.m(H.MAT.ROCK,[0.15,0.145,0.14]);for(let i=0;i<34;i++)B.ball((B.R()-0.5)*1.2,0.86+B.R()*0.24,(B.R()-0.5)*0.9,0.10+B.R()*0.07,0.08+B.R()*0.04,0.10+B.R()*0.06,6,5)}},
  tier:{size:[4,0.75,0.5],seats:[-0.7,0,0.7],draw(B,it,H){B.wood([0.40,0.27,0.15]);for(let z=-it.D/2;z<it.D/2-0.05;z+=0.19)B.box(-it.L/2,0.39,z,it.L/2,0.44,z+0.16);B.wood([0.28,0.18,0.10]);for(let x=-it.L/2+0.1;x<=it.L/2;x+=(it.L-0.2)/3)B.box(x-0.05,0,-it.D/2+0.06,x+0.05,0.39,it.D/2)}},
  // wooden arms: swords, staves and round shields of plank
  woodarms:{size:[2.2,0.45,1.8],draw(B,it,H){const {OAK,DARKOAK,PINE}=H.colors;B.wood(DARKOAK);for(const a of [-1,1])B.at(a*(it.L/2-0.05),0,0.05,0.09,1.5,0.3);for(const y of [0.18,1.05])B.at(0,y,0.05,it.L,0.08,0.16);
    for(let x=-it.L/2+0.25,i=0;x<it.L/2-0.15;x+=0.23,i++){B.wood(i&1?PINE:OAK);if(i%3===2)B.rod([[x,0.02,-0.1],[x,1.85,0.02]],0.022,6);else{B.box(x-0.03,0.28,-0.12,x+0.03,1.12,-0.09);B.box(x-0.11,1.12,-0.125,x+0.11,1.16,-0.085);B.rod([[x,1.16,-0.105],[x,1.34,-0.105]],0.017,6)}}}},
  // a stall for a skizat: a high rail, straw, and a trough. (arena/school.js puts the animals in)
  pen:{size:[3.2,0.3,1.5],draw(B,it,H){B.wood(H.colors.DARKOAK);for(const a of [-1,1])B.at(a*(it.L/2-0.07),0,0,0.14,1.75,0.14);B.wood(H.colors.OAK);for(const y of [0.42,0.92,1.42])B.box(-it.L/2,y,-0.04,it.L/2,y+0.14,0.04)}},
  slatecount:{size:[2.4,0.1,0],draw(B,it,H){B.wood(H.colors.DARKOAK).box(-1.2,1.0,-0.06,1.2,2.5,0);B.paint([0.035,0.045,0.04]).box(-1.12,1.08,-0.07,1.12,2.42,-0.06);B.paint([0.55,0.52,0.45]);B.box(-0.55,2.27,-0.076,0.55,2.31,-0.07);for(let i=0;i<8;i++){B.box(-1.02,2.1-i*0.125,-0.076,-0.98+((i*5)%4)*0.1,2.13-i*0.125,-0.07);B.box(-0.5,2.1-i*0.125,-0.076,0.1+((i*7)%5)*0.09,2.13-i*0.125,-0.07);for(let j=0;j<8-i;j++)B.box(0.72+j*0.045,2.07-i*0.125,-0.076,0.74+j*0.045,2.15-i*0.125,-0.07)}}},
  // the school's cloth on a wall
  blackcloth:{size:[1,0.15,0],draw(B,it,H){B.iron().rod([[-0.5,3,-0.06],[0.5,3,-0.06]],0.022,5);B.cloth(BLACK).box(-0.4,1.55,-0.05,0.4,2.98,-0.03);B.cloth(CREAM).box(-0.4,2.45,-0.056,0.4,2.62,-0.05).box(-0.06,1.55,-0.056,0.06,2.45,-0.05)}},
  basket:{size:[0.6,0.6,0],draw(B,it,H){H.thing(B,'basket',B.R,0,0,0,1.6)}},
};
export default {
  id:'tegaschool',hang:[[2.6,3.92,-18.3,'tega']],name:'Tega School',at:'tega',own:true,closed:true,yard:true,size:[56,36],stone:PLASTER,mat:0,
  blocks:[{x0:-28,x1:-16.4,z0:-18,z1:18,h:3.7,roof:'gable'},{x0:-16.4,x1:14,z0:10.6,z1:18,h:4.4,roof:'gable'},{x0:17,x1:28,z0:-18,z1:6,h:3.6,roof:'gable'}],
  rooms:[
    {id:'office',x0:-27.4,x1:-17,z0:-17.4,z1:-8,h:3.1,floor:'plank',see:'front',wall:[0.46,0.37,0.26]},
    {id:'barracks',x0:HALL.x-BACK,x1:HALL.x+BACK,z0:HALL.z0,z1:HALL.z1,h:3.2,floor:'flag',see:'none',wall:DARK},
    {id:'mess',x0:-15.8,x1:7.4,z0:11.2,z1:17.4,h:3.9,floor:'flag',see:'none',wall:[0.44,0.38,0.29]},
    {id:'kitchen',x0:8,x1:13.4,z0:11.2,z1:17.4,h:3.6,floor:'flag',see:'none',wall:[0.40,0.34,0.26]},
    {id:'armory',x0:17.6,x1:27.4,z0:-17.4,z1:-11.8,h:3.1,floor:'flag',see:'none',wall:STONE},
    {id:'stable',x0:17.6,x1:27.4,z0:-11.2,z1:-1.4,h:3.1,floor:'earth',see:'none',wall:[0.33,0.27,0.19]},
    {id:'sauna',x0:17.6,x1:27.4,z0:-0.8,z1:5.4,h:2.7,floor:'plank',see:'none',wall:[0.34,0.23,0.13],wmat:4}],
  doors:[
    {x:-16.7,z:-12.6,axis:'z',w:1.6,h:2.5,t:0.6,out:[1,0]},{x:-16.7,z:HALL.z0+W/2,axis:'z',w:1.9,h:2.6,t:0.7,out:[1,0]},
    {x:-10.4,z:10.9,axis:'x',w:2,h:2.7,t:0.6,out:[0,-1]},{x:2.6,z:10.9,axis:'x',w:2,h:2.7,t:0.6,out:[0,-1]},{x:7.7,z:14.3,axis:'z',w:1.5,h:2.5,t:0.6},{x:13.7,z:15.6,axis:'z',w:1.4,h:2.5,t:0.6,out:[1,0]},
    {x:17.3,z:-14.4,axis:'z',w:1.7,h:2.5,t:0.6,out:[-1,0]},{x:17.3,z:-6.3,axis:'z',w:3,h:2.8,t:0.6,out:[-1,0]},{x:17.3,z:2.4,axis:'z',w:1.3,h:2.3,t:0.6,out:[-1,0]}],
  windows:[
    {x:-16.7,z:-9.6,axis:'z',w:1.1,sill:1.2,head:2.4,t:0.6,out:[1,0]},{x:-22.2,z:-17.7,axis:'x',w:1.0,sill:1.6,head:2.5,t:0.6,out:[0,-1],bars:true},
    ...[-6.6,-1.4,6.1].map(x=>({x,z:10.9,axis:'x',w:1.2,sill:1.3,head:2.7,t:0.6,out:[0,-1]})),...[-13,-8,-3,2].map(x=>({x,z:17.7,axis:'x',w:0.8,sill:2.3,head:3.1,t:0.6,out:[0,1],bars:true})),
    ...[2,3,4,5,6].map(i=>({x:-16.7,z:HALL.z0+W*(i+0.5),axis:'z',w:0.6,sill:1.9,head:2.5,t:0.7,out:[1,0],bars:true})),{x:17.3,z:-10,axis:'z',w:0.9,sill:1.5,head:2.4,t:0.6,out:[-1,0],bars:true}],
  walls:[{x0:-16.4,z0:-17.7,x1:-3,z1:-17.7,h:3.05,t:0.7},{x0:3,z0:-17.7,x1:17,z1:-17.7,h:3.05,t:0.7},{x0:27.7,z0:6,x1:27.7,z1:18,h:3.05,t:0.7},{x0:14,z0:17.7,x1:28,z1:17.7,h:3.05,t:0.7}],
  steps:[],cells,furniture:FURN,
  yardlamps:[[-3.9,2.7,-17.1,1],[3.9,2.7,-17.1,1],[-16,2.6,-4,0.8],[-3.9,2.7,10.2,1.1],[16.6,2.6,-1,0.8]],
  items:[...items,
    // his room: the desk he counts at, the season chalked up behind it, his own hammer and shield from when he fought
    {k:'desk',x:-22.6,z:-12.4,yaw:-PI/2},{k:'chair',x:-23.7,z:-12.4,yaw:-PI/2},{k:'slatecount',x:-27.34,z:-12.4,yaw:-PI/2},{k:'shelf',x:-25.8,z:-8.3,w:2.2},{k:'chest',x:-26.8,z:-16.6,yaw:-PI/2},{k:'shields',x:-20.2,z:-8.06,w:1.4},{k:'stand',x:-18.2,z:-16.6},{k:'cot',x:-24.6,z:-16.7,yaw:PI/2},{k:'brazier',x:-19,z:-9},
    ...[-5.6,0.4,7.4,14.4].map((z,i)=>({k:'torch',x:HALL.x+(i&1?-1:1)*(AISLE-0.04),z,yaw:(i&1?-1:1)*PI/2,y:0.2})),{k:'puddle',x:HALL.x+0.3,z:5},{k:'map',x:HALL.x,z:17.36,w:1.4},
    {k:'longtable',x:TABLE.x,z:TABLE.z},{k:'hearth',x:-4.2,z:17.0,yaw:0},{k:'barrel',x:-15.3,z:16.8},{k:'barrel',x:-15.3,z:16},{k:'barrel',x:-14.5,z:16.9},{k:'table',x:-13.2,z:11.8,w:1.9,d:0.8},{k:'bench',x:-13.2,z:12.75,w:1.6},{k:'blackcloth',x:-11,z:17.34},{k:'blackcloth',x:2.4,z:17.34},...[-14,-7.4,1,6.6].map(x=>({k:'torch',x,z:17.32})),
    {k:'hearth',x:10.6,z:16.95,yaw:0},{k:'table',x:10.8,z:14.2,w:2.4},{k:'shelf',x:8.4,z:12.1,yaw:-PI/2,w:1.6},{k:'shelf',x:11.4,z:11.5,yaw:PI,w:2.2},{k:'barrel',x:12.9,z:12.2},{k:'barrel',x:12.9,z:13},
    {k:'woodarms',x:20,z:-17.05,yaw:PI},{k:'woodarms',x:23,z:-17.05,yaw:PI},{k:'rack',x:21,z:-12.2,w:2.4},{k:'shields',x:24.6,z:-11.86,w:2.6},{k:'stand',x:26.6,z:-16.4},{k:'stand',x:26.6,z:-14.8},{k:'stand',x:26.6,z:-13.2},{k:'chest',x:25.4,z:-17},{k:'torch',x:19.4,z:-11.9},
    // the stable: three stalls along the back wall
    ...[-7.9,-4.7].map(z=>({k:'pen',x:25.4,z,w:3.9})),...[-9.6,-6.3,-3.1].flatMap((z,i)=>[{k:'straw',x:25,z,w:2.4},{k:'pen',x:23.3,z,yaw:PI/2,w:i===1?2.2:3.0}]),{k:'trough',x:18.4,z:-10.6},{k:'hay',x:19,z:-2.2},{k:'hay',x:20.5,z:-1.9},{k:'torch',x:20.8,z:-1.5},
    {k:'saunastove',x:26.3,z:2.4,yaw:PI/2},{k:'tier',x:22.6,z:5,w:7},{k:'tier',x:22,z:-0.4,w:6,yaw:PI},{k:'bucket',x:25,z:0.4},{k:'bucket',x:25.1,z:4.2},
    // the courtyard
    ...POLES.map(([x,z])=>({k:'pole',x,z,out:true})),{k:'dirt',x:0.2,z:-3.6,w:32,d:25,out:true},{k:'dirt',x:RING.x,z:RING.z,w:6.6,d:6.6,c:[0.50,0.40,0.26],out:true},{k:'dirt',x:21,z:12,w:11,d:10,out:true},{k:'ringstones',x:RING.x,z:RING.z,out:true},{k:'well',x:WELL.x,z:WELL.z,out:true},
    ...[-6.8,-0.6].flatMap(x=>[{k:'table',x,z:7.9,w:2.4,out:true},{k:'bench',x,z:7.05,yaw:PI,w:2.1,out:true},{k:'bench',x,z:8.75,w:2.1,out:true}]),{k:'bench',x:8.6,z:9.9,w:2.4,out:true},{k:'bench',x:-15.7,z:0.6,yaw:-PI/2,w:2.4,out:true},
    {k:'woodarms',x:12.6,z:9.95,out:true},{k:'dummy',x:14.6,z:3.6,out:true},{k:'dummy',x:14.8,z:6.2,out:true},{k:'butt',x:-13,z:-15.9,yaw:PI,out:true},{k:'barrel',x:5.2,z:-16.6,out:true},{k:'dummy',x:25.4,z:8.4,out:true},{k:'bench',x:26.9,z:12.2,yaw:PI/2,w:2,out:true},{k:'woodarms',x:19,z:17,w:1.6,out:true}],
  spots:[...spots,
    {act:'guard',x:-3.6,z:-19.3,yaw:0,who:'guard',chance:ON,out:true},{act:'guard',x:3.6,z:-19.3,yaw:0,who:'guard',chance:ON,out:true},{act:'guard',x:-4.6,z:-16.2,yaw:PI,who:'guard',chance:ON,out:true},
    {act:'keep',x:10.8,z:15.6,yaw:0,who:'servant',chance:[1,1,0.2,1,1,1]},{act:'sweep',x:12.2,z:13,yaw:1,who:'servant',chance:[0.8,0.6,0,0.5,0.7,0.9]},{act:'load',x:19.4,z:-9.2,yaw:-PI/2,who:'servant',chance:[0.8,0.2,0,0.2,0.7,0.8]},
    F('sit',-7.4,7.05,PI,IDLE),F('sit',-6.2,8.75,0,IDLE),F('sit',0,8.75,0,IDLE),F('sit',8.1,9.9,0,IDLE),F('lean',-15.4,-6.6,-PI/2,IDLE),F('watch',9.8,-5.3,0.3,TRAIN),F('watch',13.6,-5.6,-0.3,TRAIN),F('floor',-13.4,8.8,0.6,IDLE),
    F('sword',14.6,2.5,PI,TRAIN),F('spear',-13,-13,0,TRAIN),
    ...[-0.7,0.7].map(q=>({act:'sit',x:22.6+q*3.2,z:5,y:0,yaw:0,who:'carter',as:{role:'fighter',cloth:TEGA,body:'brute'},chance:[0.9,0.8,0,0.4,0.1,0.4]}))],
  lamps:[[-22.4,2.6,-12.6,1.4],[-19,0.9,-9.2,0.7,1],...[-5.6,0.4,7.4,14.4].map((z,i)=>[HALL.x+(i&1?-1:1)*(AISLE-0.35),2.4,z,0.8,1]),[-4.2,0.8,16.4,1.3,1],...[-14,-7.4,1,6.6].map(x=>[x,2.4,16.9,0.8,1]),[10.6,0.8,16.3,1,1],[10.8,3,13.6,0.8],[19.4,2.4,-12.4,0.9,1],[20.8,2.4,-2,0.8,1],[25.5,0.6,2.4,1,1],[21,2.3,2.4,0.5]],
  exterior(X,lod){
    const B=X.B,k=X.k;X.gateArch(0,-17.7,5.2,3.9);
    // spikes along the top of the wall, turned inward
    if(!lod){B.iron();for(let x=-15.6;x<16.6;x+=0.7)if(Math.abs(x)>3.6)B.rod([[x,3.15,-17.5],[x,3.55,-17.05]],0.022,4);for(let x=14.6;x<27.5;x+=0.7)B.rod([[x,3.15,17.5],[x,3.55,17.05]],0.022,4);for(let z=6.6;z<17.4;z+=0.7)B.rod([[27.5,3.15,z],[27.05,3.55,z]],0.022,4)}
    if(lod<2){for(const x of [-13.5,-8,8,13.5])X.banner(x,2.95,-18.05,BLACK,CREAM);k.push({z:10.55});for(const x of [-14.2,-4,4.9,12.4])X.banner(x,3.7,0,BLACK,CREAM);k.pop()}
    if(!lod){for(const [x,z] of [[-3.9,-17.1],[3.9,-17.1],[-3.9,10.2],[-16,-4],[16.6,-1]])X.lantern(x,2.7,z);X.chimney(-4.2,17.2,6.4);X.chimney(10.6,17.2,6.2);X.chimney(26.3,2.4,5.6)}
    skideramTree(k,TREE.x,TREE.z,lod);
  },
};
