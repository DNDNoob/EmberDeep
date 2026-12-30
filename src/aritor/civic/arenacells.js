// The cells of the Tega School under the seats of the Barbitseum (docs/aritor.md "The Barbitseum"): a dim hallway of rusty bars with the arena's
// light at its end, the pulleys along its ceiling that free every door at once when the horn sounds, the trainer's room, and the sick bay where
// whoever is carried out wakes. at:'barbitseum' puts it there (layout.js): local -z looks at the sand, 62 m from the middle of the arena.
// The people who matter are arena/games.js's; those here only fill the cells.
import {HALL_R} from '../arena/shape.js';
const PI=Math.PI,STONE=[0.235,0.205,0.165],DARK=[0.17,0.15,0.125],DAY=[0.6,0.8,0.9,0.7,0.5,0.6],MORN=[0,0.3,0.9,0.4,0,0];
const Z0=-14.6,N=7,W=27.8/N,X=2.4,BACK=6.6,cells=[],items=[],spots=[];
// who is where: [side, index]; side 1 is on the left as one walks out to the sand
export const CELL={self:[1,2],ezonai:[1,3],barna:[1,4],teg:[-1,3],vandian:[-1,4]};
const named=new Set(Object.values(CELL).map(String));
for(const s of [-1,1])for(let i=0;i<N;i++){
  const z=Z0+W*(i+0.5),dz=z+W/2-0.95;
  cells.push({side:s,i,x:s*(X+2.1),z,yaw:s*PI/2,door:{x:s*X,z:dz,w:1.2,axis:'z'},open:true});
  if(i)items.push({k:'partition',x:s*(X+BACK)/2,z:Z0+W*i,w:BACK-X});
  for(const [a,b] of [[Z0+W*i,dz-0.6],[dz+0.6,Z0+W*(i+1)]])if(b-a>0.1)items.push({k:'bars',x:s*X,z:(a+b)/2,yaw:PI/2,w:b-a});
  items.push({k:'cot',x:s*(BACK-1.1),z:z-W/2+0.6,yaw:PI/2},{k:'bucket',x:s*(BACK-0.4),z:z+W/2-0.4},{k:'straw',x:s*(X+1.7),z:z+0.2});
  if(named.has(String([s,i])))continue;
  const as={role:'fighter',body:(i+s)%3?'fighter':'brute'},q=(i*3+(s>0?1:0))%4;
  if(q===0){items.push({k:'stool',x:s*(X+2.4),z:z+0.5});spots.push({act:'sit',x:s*(X+2.4),z:z+0.5,yaw:s*PI/2,who:'carter',as,chance:DAY})}
  else spots.push({act:q===1?'stand':q===2?(i%2?'pray':'lean'):'watch',x:s*(X+1+q*0.3),z:z-0.2,yaw:s*PI/2+(q-2)*0.3,who:'carter',as,chance:MORN});
}
const FURN={
  // a beam along the ceiling, a wheel over each door with its rope down to the lock, and the windlass that pulls them all
  pulleys:{size:[0.4,27,0],draw(B,it,H){const {OAK,DARKOAK}=H.colors;B.wood(DARKOAK).at(0,3.3,0,0.2,0.18,27.4);B.cloth([0.42,0.33,0.2]).rod([[0.13,3.24,-13.5],[0.13,3.24,13.4]],0.018,5).rod([[-0.13,3.24,-13.5],[-0.13,3.24,13.4]],0.018,5);
    for(const s of [-1,1])for(let i=0;i<N;i++){const z=Z0+W*(i+1)-0.95-it.z;B.wood(OAK).rod([[s*0.1,3.36,z],[s*X,3.36,z]],0.035,5);B.iron();B.k.push({x:s*(X-0.18),y:3.2,z});B.ring(0,0,0,0.085,0.022,12);B.ball(0,0,0,0.03);B.k.pop();B.cloth([0.42,0.33,0.2]).rod([[s*0.13,3.24,z],[s*(X-0.18),3.28,z],[s*(X-0.1),2.5,z+0.4]],0.012,4);B.iron().at(s*(X-0.06),2.38,z+0.45,0.1,0.16,0.12)}}},
  windlass:{size:[1.1,0.6,1.3],draw(B,it,H){const {OAK,DARKOAK}=H.colors;B.wood(DARKOAK);for(const s of [-1,1])B.at(s*0.5,0,0,0.1,1.25,0.5);B.wood(OAK);B.k.push({y:0.95,roll:0});B.rod([[-0.6,0.95,0],[0.6,0.95,0]],0.045,7);B.k.pop();B.cloth([0.42,0.33,0.2]);B.rod([[-0.35,0.95,0],[0.35,0.95,0]],0.13,10);B.wood(OAK);for(let i=0;i<4;i++){const a=i*PI/2+0.4;B.rod([[0.62,0.95,0],[0.62,0.95+Math.sin(a)*0.42,Math.cos(a)*0.42]],0.025,5)}}},
  // hammers, spears and shields on the wall, and a tall board with the day's names chalked on it
  arms:{size:[2.4,0.5,1.9],draw(B,it,H){H.draw.rack(B,{L:2.4});B.wood(H.colors.OAK);for(let i=0;i<4;i++){const x=-0.8+i*0.5;B.wood(H.colors.PINE).rod([[x,0.1,-0.22],[x,1.05,-0.1]],0.02,5);B.m(H.MAT.WIVER,[0.24,0.25,0.27]).at(x,1.0,-0.1,0.13,0.14,0.26)}}},
  roll:{size:[1.7,0.1,0],draw(B,it,H){B.wood(H.colors.DARKOAK).box(-0.85,0.95,-0.06,0.85,2.35,0);B.paint([0.035,0.045,0.04]).box(-0.78,1.02,-0.07,0.78,2.28,-0.06);B.paint([0.55,0.52,0.45]);for(let i=0;i<9;i++)for(const s of [-0.38,0.38])B.box(s-0.3,2.1-i*0.12,-0.076,s-0.3+0.28+((i*7+s*10)&3)*0.09,2.125-i*0.12,-0.07)}},
};
export default {
  id:'arenacells',name:'Cells of the Tega School',at:'barbitseum',size:[42,38.5],stone:STONE,
  blocks:[{x0:-7.2,x1:7.2,z0:-17,z1:20.8,h:4.2,roof:'flat'},{x0:7.2,x1:20.9,z0:13.6,z1:17.4,h:4.2,roof:'flat'},{x0:-14.2,x1:-7.2,z0:13.2,z1:20.8,h:4.2,roof:'flat'}],
  rooms:[
    {id:'cells',x0:-BACK,x1:BACK,z0:Z0,z1:13.2,h:3.7,floor:'flag',wall:DARK,see:'front'},
    {id:'trainer',x0:-BACK,x1:BACK,z0:13.8,z1:20.2,h:3.6,floor:'flag',wall:STONE,see:'none'},
    {id:'sick bay',x0:-13.6,x1:-7.2,z0:13.8,z1:20.2,h:3.2,floor:'flag',wall:[0.33,0.29,0.23],see:'none'},
    {id:'passage',x0:7.2,x1:20.3,z0:14.2,z1:16.8,h:3.1,floor:'flag',wall:STONE,see:'none'}],
  doors:[
    {x:0,z:-15.8,axis:'x',w:3,h:3.3,t:2.4,out:[0,-1]},{x:0,z:13.5,axis:'x',w:2.6,h:2.8,t:0.6},{x:-6.9,z:17,axis:'z',w:1.5,h:2.5,t:0.6},{x:6.9,z:15.5,axis:'z',w:2,h:2.6,t:0.6},{x:20.6,z:15.5,axis:'z',w:2.2,h:2.8,t:0.6,out:[1,0]}],
  windows:[],cells,furniture:FURN,
  items:[...items,{k:'pulleys',x:0,z:-0.7},{k:'windlass',x:-4.6,z:14.6,yaw:PI},
    ...[-12.6,-4.7,3.3,11.2].flatMap(z=>[-1,1].map(s=>({k:'torch',x:s*(X-0.04),z,yaw:s*PI/2,y:0.25}))),...[[-0.6,-9],[0.9,2.4],[-0.9,8]].map(([x,z])=>({k:'puddle',x,z})),
    // the trainer's room: arms along the wall, his table and the roll of the day
    {k:'arms',x:-3.4,z:19.85},{k:'arms',x:3.6,z:19.85},{k:'shields',x:0.1,z:20.1,w:2.4},{k:'table',x:3.6,z:17.2,w:1.9,yaw:PI/2},{k:'stool',x:4.7,z:17.2,yaw:PI/2},{k:'roll',x:4.6,z:13.92,yaw:PI,w:1.7},{k:'chest',x:6.2,z:19.4,yaw:PI/2},{k:'torch',x:-1.6,z:20.1},{k:'torch',x:6.5,z:18.6,yaw:PI/2},{k:'barrel',x:-6.1,z:19.6},{k:'brazier',x:-5.9,z:16.2},
    // the sick bay
    {k:'cot',x:-12.9,z:14.9},{k:'cot',x:-10.9,z:14.9},{k:'cot',x:-12.9,z:19.1},{k:'shelf',x:-9.9,z:19.9,w:2.2},{k:'stool',x:-11.6,z:16.6,yaw:PI/2},{k:'bucket',x:-7.7,z:19.8},{k:'torch',x:-10.4,z:13.9,yaw:PI},{k:'bench',x:-7.55,z:14.9,yaw:PI/2,w:1.6},
    {k:'torch',x:10.6,z:14.3,yaw:PI},{k:'torch',x:17,z:14.3,yaw:PI},{k:'bench',x:13.6,z:16.5,w:2.4}],
  spots:[...spots,{act:'guard',x:19.2,z:14.7,yaw:-PI/2,who:'guard',chance:[1,1,1,1,1,1]}],
  lamps:[...[-12.6,-4.7,3.3,11.2].flatMap(z=>[[-X+0.3,2.5,z,0.75,1],[X-0.3,2.5,z,0.75,1]]),[-1.6,2.4,19.7,1,1],[6.1,2.4,18.6,1,1],[-5.9,0.9,16.2,0.8,1],[-10.4,2.4,14.4,1.1,1],[10.6,2.4,14.7,0.8,1],[17,2.4,14.7,0.8,1]],
};
if(HALL_R!==62)throw new Error('arenacells.js is laid out 62 m from the middle');
